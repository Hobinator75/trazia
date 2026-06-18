import { useCallback, useEffect, useRef, useState } from 'react';

import { configureAds, ensureConsent } from './index';
import { adUnits } from './units';

export type RewardedOutcome =
  | { kind: 'rewarded'; amount: number; type: string }
  | { kind: 'cancelled' }
  | { kind: 'unavailable' };

type Sdk = typeof import('react-native-google-mobile-ads');
type RewardedAdInstance = import('react-native-google-mobile-ads').RewardedAd;

// Quiet backoff between failed preloads (no fill / error). Starts at 30s,
// doubles up to 5 min. The native module is loaded lazily so this file stays
// node-safe (no test imports it, but keep the pattern consistent with the rest
// of lib/ads).
const RETRY_BASE_MS = 30_000;
const RETRY_MAX_MS = 5 * 60_000;

interface UseRewardedAd {
  // True only after an ad has actually finished loading. The UI must hide its
  // CTA entirely while this is false (App Review showed an error when a
  // "watch ad" button was tappable with no ad available — guideline 2.1a).
  isAdReady: boolean;
  // Shows the preloaded ad. Resolves once it closes. Returns 'unavailable'
  // without any user-facing error when nothing is loaded.
  showAd: () => Promise<RewardedOutcome>;
}

// Preloads a rewarded ad while `enabled` and exposes a hard `isAdReady` gate
// plus a `showAd()` that only does anything when an ad is genuinely loaded.
// All failure paths are silent (no console.error, no alert) — a missing ad is
// a normal state, not a crash.
export function useRewardedAd(enabled: boolean): UseRewardedAd {
  const [isAdReady, setIsAdReady] = useState(false);
  const controllerRef = useRef<{ show: () => Promise<RewardedOutcome> } | null>(null);

  useEffect(() => {
    if (!enabled) return;

    let mounted = true;
    let sdk: Sdk | null = null;
    let ad: RewardedAdInstance | null = null;
    let off: (() => void) | null = null;
    let earned: { amount: number; type: string } | null = null;
    let showResolve: ((o: RewardedOutcome) => void) | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelay = RETRY_BASE_MS;

    const setReady = (value: boolean): void => {
      if (mounted) setIsAdReady(value);
    };

    const scheduleRetry = (): void => {
      if (!mounted || retryTimer) return;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
        void load();
      }, retryDelay);
    };

    const load = async (): Promise<void> => {
      if (!mounted || !adUnits.rewarded) return;
      const { available } = await configureAds();
      if (!available) return scheduleRetry();
      // GDPR/UMP gate: no ad request without consent (audit S-4).
      const consent = await ensureConsent();
      if (!consent.canRequestAds) return scheduleRetry();
      if (!sdk) {
        try {
          sdk = await import('react-native-google-mobile-ads');
        } catch {
          return scheduleRetry();
        }
      }
      if (!mounted) return;

      off?.();
      earned = null;
      const activeSdk = sdk;
      // Request non-personalized ads unless the user positively consented to
      // personalization (GDPR/UMP); `consent` is resolved just above.
      ad = activeSdk.RewardedAd.createForAdRequest(adUnits.rewarded, {
        requestNonPersonalizedAdsOnly: !consent.personalizedAds,
      });
      off = ad.addAdEventsListener((event) => {
        if (event.type === activeSdk.RewardedAdEventType.EARNED_REWARD) {
          const p = event.payload as { amount?: number; type?: string } | undefined;
          earned = {
            amount: typeof p?.amount === 'number' ? p.amount : 0,
            type: typeof p?.type === 'string' ? p.type : '',
          };
        } else if (event.type === activeSdk.AdEventType.LOADED) {
          retryDelay = RETRY_BASE_MS;
          setReady(true);
        } else if (event.type === activeSdk.AdEventType.ERROR) {
          setReady(false);
          if (showResolve) {
            showResolve({ kind: 'unavailable' });
            showResolve = null;
          }
          scheduleRetry();
        } else if (event.type === activeSdk.AdEventType.CLOSED) {
          const outcome: RewardedOutcome = earned
            ? { kind: 'rewarded', ...earned }
            : { kind: 'cancelled' };
          earned = null;
          setReady(false);
          if (showResolve) {
            showResolve(outcome);
            showResolve = null;
          }
          // Preload the next one so a returning user can claim again later.
          void load();
        }
      });
      try {
        ad.load();
      } catch {
        scheduleRetry();
      }
    };

    const show = (): Promise<RewardedOutcome> =>
      new Promise<RewardedOutcome>((resolve) => {
        if (!ad) {
          resolve({ kind: 'unavailable' });
          return;
        }
        showResolve = resolve;
        ad.show().catch(() => {
          if (showResolve) {
            showResolve({ kind: 'unavailable' });
            showResolve = null;
          }
          setReady(false);
          scheduleRetry();
        });
      });

    controllerRef.current = { show };
    void load();

    return () => {
      mounted = false;
      if (retryTimer) clearTimeout(retryTimer);
      off?.();
      ad = null;
      controllerRef.current = null;
    };
  }, [enabled]);

  const showAd = useCallback(
    (): Promise<RewardedOutcome> =>
      controllerRef.current
        ? controllerRef.current.show()
        : Promise.resolve({ kind: 'unavailable' }),
    [],
  );

  return { isAdReady, showAd };
}
