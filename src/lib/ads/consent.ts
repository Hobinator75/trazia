// Pure UMP-consent → ad-request mapping. Kept free of the native SDK so it is
// unit-testable; `index.ts` reads the live status/user-choices from the UMP
// SDK and feeds them in here. The rule is deliberately conservative: we only
// request *personalized* ads when we positively know the user allowed it.

export type ConsentStatusName = 'REQUIRED' | 'NOT_REQUIRED' | 'OBTAINED' | 'UNKNOWN';

export interface ConsentSignals {
  status: ConsentStatusName;
  // TCF Purpose 4 ("select personalised ads") consent, when it can be read
  // from the UMP SDK. Undefined when unknown/unreadable → treated as denied.
  selectPersonalisedAds?: boolean;
}

export interface AdConsentDecision {
  // Whether we may request ads at all.
  canRequestAds: boolean;
  // Whether those ads may be personalized. When false, callers must pass
  // `requestNonPersonalizedAdsOnly: true` to the ad request.
  personalizedAds: boolean;
}

export function decideAdConsent(signals: ConsentSignals): AdConsentDecision {
  const canRequestAds = signals.status === 'OBTAINED' || signals.status === 'NOT_REQUIRED';
  let personalizedAds: boolean;
  if (!canRequestAds) {
    personalizedAds = false;
  } else if (signals.status === 'NOT_REQUIRED') {
    // Outside the EEA / no GDPR consent required → personalization is allowed.
    personalizedAds = true;
  } else {
    // Consent was obtained: personalize ONLY if Purpose 4 was positively
    // granted. Anything else (denied / unknown / unreadable) → non-personalized.
    personalizedAds = signals.selectPersonalisedAds === true;
  }
  return { canRequestAds, personalizedAds };
}
