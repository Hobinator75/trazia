// Lazy-loaded so the module is safe to import in environments where the
// native binding is absent (Expo Go, Node tests, web preview). Callers must
// gate on configureAds() resolving with `available: true`.

import { decideAdConsent, type AdConsentDecision, type ConsentStatusName } from './consent';

export type { AdConsentDecision as UmpStatus } from './consent';

let cachedSdk: typeof import('react-native-google-mobile-ads') | null = null;
let configurePromise: Promise<{ available: boolean }> | null = null;
let consentRequested = false;

async function loadSdk() {
  if (cachedSdk) return cachedSdk;
  try {
    cachedSdk = await import('react-native-google-mobile-ads');
    return cachedSdk;
  } catch {
    return null;
  }
}

export async function configureAds(): Promise<{ available: boolean }> {
  if (configurePromise) return configurePromise;
  configurePromise = (async () => {
    const sdk = await loadSdk();
    if (!sdk) return { available: false };
    try {
      await sdk.default().initialize();
      return { available: true };
    } catch {
      return { available: false };
    }
  })();
  return configurePromise;
}

type Sdk = NonNullable<Awaited<ReturnType<typeof loadSdk>>>;
type AdsConsentStatusValue = Awaited<
  ReturnType<Sdk['AdsConsent']['requestInfoUpdate']>
>['status'];

const DENIED: AdConsentDecision = { canRequestAds: false, personalizedAds: false };

// Map the SDK's AdsConsentStatus enum value to our pure status name.
function statusName(sdk: Sdk, status: AdsConsentStatusValue): ConsentStatusName {
  const S = sdk.AdsConsentStatus;
  if (status === S.OBTAINED) return 'OBTAINED';
  if (status === S.NOT_REQUIRED) return 'NOT_REQUIRED';
  if (status === S.REQUIRED) return 'REQUIRED';
  return 'UNKNOWN';
}

// Request the UMP consent form on first launch (GDPR/CCPA). The result carries
// BOTH whether we may request ads and whether they may be personalized —
// callers pass the latter through to `requestNonPersonalizedAdsOnly`. On any
// error/unknown the decision is defensive: no ads, and if later allowed,
// non-personalized.
let lastConsentResult: AdConsentDecision | null = null;

export async function ensureConsent(): Promise<AdConsentDecision> {
  if (consentRequested) return lastConsentResult ?? DENIED;
  consentRequested = true;
  const sdk = await loadSdk();
  if (!sdk) {
    lastConsentResult = DENIED;
    return lastConsentResult;
  }
  try {
    const info = await sdk.AdsConsent.requestInfoUpdate();
    let status: AdsConsentStatusValue = info.status;
    if (status === sdk.AdsConsentStatus.REQUIRED || status === sdk.AdsConsentStatus.UNKNOWN) {
      const result = await sdk.AdsConsent.loadAndShowConsentFormIfRequired();
      status = result.status;
    }
    const name = statusName(sdk, status);
    let selectPersonalisedAds: boolean | undefined;
    if (name === 'OBTAINED') {
      try {
        selectPersonalisedAds = (await sdk.AdsConsent.getUserChoices()).selectPersonalisedAds;
      } catch {
        // Choices unreadable → leave undefined → decided as non-personalized.
        selectPersonalisedAds = undefined;
      }
    }
    lastConsentResult = decideAdConsent({ status: name, selectPersonalisedAds });
    return lastConsentResult;
  } catch {
    lastConsentResult = DENIED;
    return lastConsentResult;
  }
}
