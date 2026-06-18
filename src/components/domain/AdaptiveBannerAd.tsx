import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useIsPremium } from '@/hooks/useIsPremium';
import { configureAds, ensureConsent } from '@/lib/ads';
import { adUnits } from '@/lib/ads/units';

type GMA = typeof import('react-native-google-mobile-ads');

export interface AdaptiveBannerAdProps {
  // Slot-style fallback height so the layout doesn't jump while the ad
  // module is still loading. Tuned to roughly match anchored adaptive
  // banners on phone widths.
  reservedHeight?: number;
}

export function AdaptiveBannerAd({ reservedHeight = 56 }: AdaptiveBannerAdProps) {
  const { isAdFree } = useIsPremium();
  const [sdk, setSdk] = useState<GMA | null>(null);
  // Default to non-personalized until consent resolves (defensive).
  const [personalizedAds, setPersonalizedAds] = useState(false);

  useEffect(() => {
    if (isAdFree) return;
    let cancelled = false;
    (async () => {
      try {
        const { available } = await configureAds();
        if (!available) return;
        // GDPR/UMP gate: don't render an ad view without consent (audit S-4).
        const consent = await ensureConsent();
        if (!consent.canRequestAds) return;
        const mod = await import('react-native-google-mobile-ads');
        if (!cancelled) {
          setPersonalizedAds(consent.personalizedAds);
          setSdk(mod);
        }
      } catch {
        // Native module missing — keep silent (audit B-9).
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdFree]);

  if (isAdFree) return null;
  // Production builds explicitly opt out of banner ads (adUnits.banner is
  // null on prod). Render nothing instead of crashing the SDK.
  if (adUnits.banner === null) return null;
  if (!sdk) return <View style={{ height: reservedHeight }} />;

  const { BannerAd, BannerAdSize } = sdk;
  return (
    <View style={{ alignItems: 'center', backgroundColor: 'transparent' }}>
      <BannerAd
        unitId={adUnits.banner}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: !personalizedAds }}
      />
    </View>
  );
}
