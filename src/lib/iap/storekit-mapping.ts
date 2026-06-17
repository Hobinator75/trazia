// Pure mapping logic for the StoreKit 2 adapter. Deliberately free of any
// native imports (no react-native, no expo-iap) so it stays node-safe and
// unit-testable under vitest — mirrors how `lib/ads/*` keeps its logic out of
// the lazily-loaded native module. The adapter in `storekit.ts` does the
// native I/O and feeds normalized data through these functions.

import type { OfferingsView, ProductId } from './types';

// Auto-renewing subscriptions — fetched with StoreKit type 'subs'.
export const SUBSCRIPTION_PRODUCT_IDS = [
  'trazia_premium_monthly',
  'trazia_premium_yearly',
] as const satisfies readonly ProductId[];

// One-time non-consumable lifetime unlock — fetched with StoreKit type 'in-app'.
export const LIFETIME_PRODUCT_ID = 'trazia_premium_lifetime' satisfies ProductId;

// Every product we manage, across both StoreKit product types.
export const STOREKIT_PRODUCT_IDS = [
  ...SUBSCRIPTION_PRODUCT_IDS,
  LIFETIME_PRODUCT_ID,
] as const satisfies readonly ProductId[];

// Static German bullets, kept identical to the mock adapter's copy.
const YEARLY_BULLETS = [
  '7 Tage kostenlos testen',
  'Alle Premium-Features',
  'Cloud-Sync (in Phase 6)',
  'Werbefrei',
];
const MONTHLY_BULLETS = [
  'Unbegrenzt Fotos pro Reise',
  'Premium-Achievements + Wrapped-Story',
  'Werbefrei',
];
const LIFETIME_BULLETS = [
  'Einmal zahlen, für immer behalten',
  'Alle Premium-Features',
  'Kein Abo, keine Verlängerung',
  'Werbefrei',
];

// Approximate calendar-day length per StoreKit period unit. Used only to turn
// an introductory free-trial period into a "N Tage" badge — App Store Connect
// models the 7-day trial as a one-week period, so week→7 yields the expected 7.
const DAYS_PER_UNIT: Record<string, number> = {
  day: 1,
  week: 7,
  month: 30,
  year: 365,
};

// Introductory offer in a platform-agnostic shape (see normalizeStoreKitProduct).
export interface NormalizedIntroOffer {
  // StoreKit PaymentMode, e.g. 'free-trial' | 'pay-as-you-go' | 'pay-up-front'.
  paymentMode: string;
  periodUnit: string; // 'day' | 'week' | 'month' | 'year'
  periodValue: number; // e.g. 1 for a one-week period
  periodCount: number; // number of periods the offer repeats
}

// Platform-agnostic view of a StoreKit subscription product.
export interface NormalizedSubscription {
  id: ProductId;
  displayPrice: string; // localized, currency-formatted by StoreKit
  price: number | null; // numeric amount in `currency`, when StoreKit exposes it
  currency: string; // ISO 4217 currency code
  introOffer: NormalizedIntroOffer | null;
}

// Raw shape we read off an expo-iap subscription product. Structural (not the
// imported type) so this module never pulls in expo-iap at module load.
export interface RawStoreKitProduct {
  id: string;
  displayPrice?: string | null;
  price?: number | null;
  currency?: string | null;
  subscriptionInfoIOS?: {
    introductoryOffer?: {
      paymentMode?: string | null;
      period?: { unit?: string | null; value?: number | null } | null;
      periodCount?: number | null;
    } | null;
  } | null;
  // Flat iOS fallbacks (older StoreKit payloads without subscriptionInfoIOS).
  introductoryPricePaymentModeIOS?: string | null;
  introductoryPriceSubscriptionPeriodIOS?: string | null;
  introductoryPriceNumberOfPeriodsIOS?: string | null;
}

const isProductId = (id: string): id is ProductId =>
  (STOREKIT_PRODUCT_IDS as readonly string[]).includes(id);

// Extract the introductory offer, preferring the structured
// `subscriptionInfoIOS.introductoryOffer` and falling back to the flat fields.
const extractIntroOffer = (raw: RawStoreKitProduct): NormalizedIntroOffer | null => {
  const structured = raw.subscriptionInfoIOS?.introductoryOffer;
  if (structured?.period?.unit) {
    return {
      paymentMode: structured.paymentMode ?? '',
      periodUnit: structured.period.unit,
      periodValue: structured.period.value ?? 1,
      periodCount: structured.periodCount ?? 1,
    };
  }
  if (raw.introductoryPriceSubscriptionPeriodIOS) {
    return {
      paymentMode: raw.introductoryPricePaymentModeIOS ?? '',
      periodUnit: raw.introductoryPriceSubscriptionPeriodIOS,
      periodValue: 1,
      periodCount: Number.parseInt(raw.introductoryPriceNumberOfPeriodsIOS ?? '1', 10) || 1,
    };
  }
  return null;
};

export const normalizeStoreKitProduct = (
  raw: RawStoreKitProduct,
): NormalizedSubscription | null => {
  if (!isProductId(raw.id)) return null;
  return {
    id: raw.id,
    displayPrice: raw.displayPrice ?? '',
    price: typeof raw.price === 'number' ? raw.price : null,
    currency: raw.currency ?? '',
    introOffer: extractIntroOffer(raw),
  };
};

// Free-trial length in days, or undefined when there is no free trial.
export const introTrialDaysFrom = (intro: NormalizedIntroOffer | null): number | undefined => {
  if (!intro || intro.paymentMode !== 'free-trial') return undefined;
  const perUnit = DAYS_PER_UNIT[intro.periodUnit];
  if (!perUnit) return undefined;
  const value = intro.periodValue > 0 ? intro.periodValue : 1;
  const count = intro.periodCount > 0 ? intro.periodCount : 1;
  const days = perUnit * value * count;
  return days > 0 ? days : undefined;
};

// "≈ {price/12 in product currency} / Monat" for the yearly plan. Returns
// undefined when StoreKit didn't give us a numeric price/currency to divide.
export const yearlyPerMonthLabel = (price: number | null, currency: string): string | undefined => {
  if (price === null || !currency) return undefined;
  const perMonth = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency,
  }).format(price / 12);
  return `≈ ${perMonth} / Monat`;
};

// Map fetched subscription products to the OfferingsView the UI consumes.
export const mapToOfferings = (subscriptions: NormalizedSubscription[]): OfferingsView => {
  const view: OfferingsView = {};
  for (const sub of subscriptions) {
    if (sub.id === 'trazia_premium_monthly') {
      view.monthly = {
        id: sub.id,
        title: 'Trazia Premium · monatlich',
        priceLabel: sub.displayPrice,
        pricePerMonthLabel: `${sub.displayPrice} / Monat`,
        bullets: MONTHLY_BULLETS,
      };
    } else if (sub.id === 'trazia_premium_yearly') {
      const perMonth = yearlyPerMonthLabel(sub.price, sub.currency);
      const introDays = introTrialDaysFrom(sub.introOffer);
      view.yearly = {
        id: sub.id,
        title: 'Trazia Premium · jährlich',
        priceLabel: sub.displayPrice,
        ...(perMonth ? { pricePerMonthLabel: perMonth } : {}),
        ...(introDays !== undefined ? { introTrialDays: introDays } : {}),
        bullets: YEARLY_BULLETS,
      };
    } else if (sub.id === LIFETIME_PRODUCT_ID) {
      // Non-consumable one-time purchase: no per-month math, no trial.
      view.lifetime = {
        id: sub.id,
        title: 'Trazia Premium · einmalig',
        priceLabel: sub.displayPrice,
        bullets: LIFETIME_BULLETS,
      };
    }
  }
  return view;
};

// Pure entitlement derivation. Premium is active iff an auto-renewing
// subscription is currently active OR the lifetime non-consumable is owned.
// Lifetime always wins (it never expires). Kept pure so storekit.ts can feed
// it the raw StoreKit query results and we can unit-test every combination.
export const isPremiumActive = (params: {
  activeSubscriptionIds: string[];
  ownedProductIds: string[];
}): boolean => {
  const hasSub = params.activeSubscriptionIds.some((id) =>
    (SUBSCRIPTION_PRODUCT_IDS as readonly string[]).includes(id),
  );
  const hasLifetime = params.ownedProductIds.includes(LIFETIME_PRODUCT_ID);
  return hasSub || hasLifetime;
};
