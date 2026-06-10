import { useEffect } from 'react';

import { configureIap } from '@/lib/iap';
import { getTemporaryEntitlement } from '@/lib/iap/temporaryEntitlement';
import { isAdFreeNow, isProActive, usePremiumStore } from '@/stores/premiumStore';

let configurePromise: Promise<void> | null = null;

const ensureConfigured = (): Promise<void> => {
  if (!configurePromise) {
    configurePromise = (async () => {
      await configureIap();
      // Hydrate the rewarded-trial entitlement once per process. The
      // store's `proTrialUntil` is the canonical "is the local trial
      // running?" signal — we don't poll, the timestamp self-expires.
      const entitlement = await getTemporaryEntitlement();
      usePremiumStore
        .getState()
        .setProTrialUntil(
          entitlement && entitlement.expiresAt > Date.now() ? entitlement.expiresAt : null,
        );
    })();
  }
  return configurePromise;
};

export interface PremiumState {
  isPremium: boolean;
  isAdFree: boolean;
  hydrating: boolean;
  // True if Pro is active via subscription OR an unexpired rewarded trial.
  isProActive: boolean;
  // Trial-only signal so the UI can show "Pro-Trial endet in 3 d 4 h".
  proTrialUntil: number | null;
}

export function useIsPremium(): PremiumState {
  const isPremium = usePremiumStore((s) => s.isPremium);
  const proTrialUntil = usePremiumStore((s) => s.proTrialUntil);
  const hydrating = usePremiumStore((s) => s.hydrating);

  useEffect(() => {
    // A configure failure must not become an unhandled rejection (audit B-9);
    // the store simply stays in its safe "not premium" default.
    ensureConfigured().catch(() => undefined);
  }, []);

  // Re-render at the trial-expiry instant: without this, ad-free/Pro
  // persisted past expiry until the next unrelated render (audit B-18).
  useEffect(() => {
    if (proTrialUntil === null) return;
    const remaining = proTrialUntil - Date.now();
    if (remaining <= 0) return;
    const timer = setTimeout(() => {
      usePremiumStore.getState().setProTrialUntil(null);
    }, remaining + 250);
    return () => clearTimeout(timer);
  }, [proTrialUntil]);

  const trialActive = proTrialUntil !== null && proTrialUntil > Date.now();
  return {
    isPremium,
    isAdFree: isPremium || trialActive,
    hydrating,
    isProActive: isPremium || trialActive,
    proTrialUntil,
  };
}

export { isAdFreeNow, isProActive };
