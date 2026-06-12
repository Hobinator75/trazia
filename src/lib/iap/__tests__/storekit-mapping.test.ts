import { describe, expect, it } from 'vitest';

import {
  introTrialDaysFrom,
  isPremiumActive,
  mapToOfferings,
  normalizeStoreKitProduct,
  yearlyPerMonthLabel,
  type NormalizedSubscription,
  type RawStoreKitProduct,
} from '../storekit-mapping';

// Lifetime is a non-consumable: no intro offer, just a one-time price.
const lifetimeRaw: RawStoreKitProduct = {
  id: 'trazia_premium_lifetime',
  displayPrice: '39,99 €',
  price: 39.99,
  currency: 'EUR',
};

// A 7-day free introductory offer is modelled in App Store Connect as a
// one-week period — week × value 1 × 1 period = 7 days.
const yearlyRaw: RawStoreKitProduct = {
  id: 'trazia_premium_yearly',
  displayPrice: '29,99 €',
  price: 29.99,
  currency: 'EUR',
  subscriptionInfoIOS: {
    introductoryOffer: {
      paymentMode: 'free-trial',
      period: { unit: 'week', value: 1 },
      periodCount: 1,
    },
  },
};

const monthlyRaw: RawStoreKitProduct = {
  id: 'trazia_premium_monthly',
  displayPrice: '4,99 €',
  price: 4.99,
  currency: 'EUR',
};

describe('normalizeStoreKitProduct', () => {
  it('rejects unknown product IDs', () => {
    expect(normalizeStoreKitProduct({ id: 'some_other_sku', displayPrice: '1 €' })).toBeNull();
  });

  it('extracts the structured introductory offer', () => {
    const n = normalizeStoreKitProduct(yearlyRaw);
    expect(n).toMatchObject({
      id: 'trazia_premium_yearly',
      displayPrice: '29,99 €',
      price: 29.99,
      currency: 'EUR',
      introOffer: { paymentMode: 'free-trial', periodUnit: 'week', periodValue: 1, periodCount: 1 },
    });
  });

  it('falls back to the flat iOS intro fields when subscriptionInfoIOS is absent', () => {
    const n = normalizeStoreKitProduct({
      id: 'trazia_premium_yearly',
      displayPrice: '29,99 €',
      price: 29.99,
      currency: 'EUR',
      introductoryPricePaymentModeIOS: 'free-trial',
      introductoryPriceSubscriptionPeriodIOS: 'week',
      introductoryPriceNumberOfPeriodsIOS: '1',
    });
    expect(n?.introOffer).toEqual({
      paymentMode: 'free-trial',
      periodUnit: 'week',
      periodValue: 1,
      periodCount: 1,
    });
  });

  it('returns a null intro offer when there is none', () => {
    expect(normalizeStoreKitProduct(monthlyRaw)?.introOffer).toBeNull();
  });

  it('treats a missing numeric price as null', () => {
    const n = normalizeStoreKitProduct({ id: 'trazia_premium_monthly', displayPrice: '4,99 €' });
    expect(n?.price).toBeNull();
  });
});

describe('introTrialDaysFrom', () => {
  it('converts a one-week free trial to 7 days', () => {
    expect(
      introTrialDaysFrom({
        paymentMode: 'free-trial',
        periodUnit: 'week',
        periodValue: 1,
        periodCount: 1,
      }),
    ).toBe(7);
  });

  it('multiplies value and period count', () => {
    expect(
      introTrialDaysFrom({
        paymentMode: 'free-trial',
        periodUnit: 'day',
        periodValue: 3,
        periodCount: 2,
      }),
    ).toBe(6);
  });

  it('is undefined for a non-free-trial offer (e.g. discounted intro price)', () => {
    expect(
      introTrialDaysFrom({
        paymentMode: 'pay-as-you-go',
        periodUnit: 'week',
        periodValue: 1,
        periodCount: 1,
      }),
    ).toBeUndefined();
  });

  it('is undefined when there is no offer', () => {
    expect(introTrialDaysFrom(null)).toBeUndefined();
  });

  it('is undefined for an unknown period unit', () => {
    expect(
      introTrialDaysFrom({
        paymentMode: 'free-trial',
        periodUnit: 'empty',
        periodValue: 1,
        periodCount: 1,
      }),
    ).toBeUndefined();
  });
});

describe('yearlyPerMonthLabel', () => {
  it('divides the yearly price by 12 in the product currency', () => {
    const label = yearlyPerMonthLabel(29.99, 'EUR');
    // 29.99 / 12 ≈ 2.499 → rounds to 2,50 € in de-DE formatting.
    expect(label).toMatch(/^≈ 2,50/);
    expect(label).toContain('€');
    expect(label?.endsWith('/ Monat')).toBe(true);
  });

  it('uses the product currency, not a hardcoded euro', () => {
    expect(yearlyPerMonthLabel(120, 'USD')).toContain('$');
  });

  it('is undefined without a numeric price', () => {
    expect(yearlyPerMonthLabel(null, 'EUR')).toBeUndefined();
  });
});

describe('mapToOfferings', () => {
  it('maps monthly and yearly subscriptions to the OfferingsView', () => {
    const subs = [normalizeStoreKitProduct(monthlyRaw), normalizeStoreKitProduct(yearlyRaw)].filter(
      (s): s is NormalizedSubscription => s !== null,
    );
    const view = mapToOfferings(subs);

    expect(view.monthly).toMatchObject({
      id: 'trazia_premium_monthly',
      title: 'Trazia Premium · monatlich',
      priceLabel: '4,99 €',
      pricePerMonthLabel: '4,99 € / Monat',
    });
    expect(view.monthly?.introTrialDays).toBeUndefined();
    expect(view.monthly?.bullets.length).toBeGreaterThan(0);

    expect(view.yearly).toMatchObject({
      id: 'trazia_premium_yearly',
      title: 'Trazia Premium · jährlich',
      priceLabel: '29,99 €',
      introTrialDays: 7,
    });
    expect(view.yearly?.pricePerMonthLabel).toMatch(/^≈ 2,50/);
  });

  it('omits per-month and intro-days when the data is absent', () => {
    const view = mapToOfferings([
      {
        id: 'trazia_premium_yearly',
        displayPrice: '29,99 €',
        price: null,
        currency: '',
        introOffer: null,
      },
    ]);
    expect(view.yearly?.priceLabel).toBe('29,99 €');
    expect(view.yearly?.pricePerMonthLabel).toBeUndefined();
    expect(view.yearly?.introTrialDays).toBeUndefined();
  });

  it('maps the lifetime non-consumable to a lifetime offering (no per-month, no trial)', () => {
    const lifetime = normalizeStoreKitProduct(lifetimeRaw);
    expect(lifetime).not.toBeNull();
    const view = mapToOfferings([lifetime as NormalizedSubscription]);
    expect(view.lifetime).toMatchObject({
      id: 'trazia_premium_lifetime',
      title: 'Trazia Premium · einmalig',
      priceLabel: '39,99 €',
    });
    expect(view.lifetime?.pricePerMonthLabel).toBeUndefined();
    expect(view.lifetime?.introTrialDays).toBeUndefined();
    expect(view.lifetime?.bullets.length).toBeGreaterThan(0);
  });

  it('omits lifetime when the product is not available (ASC not live yet)', () => {
    const subs = [normalizeStoreKitProduct(monthlyRaw), normalizeStoreKitProduct(yearlyRaw)].filter(
      (s): s is NormalizedSubscription => s !== null,
    );
    const view = mapToOfferings(subs);
    expect(view.lifetime).toBeUndefined();
    expect(view.monthly).toBeDefined();
    expect(view.yearly).toBeDefined();
  });
});

describe('isPremiumActive', () => {
  it('is true for an active subscription only', () => {
    expect(
      isPremiumActive({ activeSubscriptionIds: ['trazia_premium_monthly'], ownedProductIds: [] }),
    ).toBe(true);
  });

  it('is true for a lifetime purchase only', () => {
    expect(
      isPremiumActive({ activeSubscriptionIds: [], ownedProductIds: ['trazia_premium_lifetime'] }),
    ).toBe(true);
  });

  it('is true when both are present (lifetime wins, no expiry)', () => {
    expect(
      isPremiumActive({
        activeSubscriptionIds: ['trazia_premium_yearly'],
        ownedProductIds: ['trazia_premium_lifetime'],
      }),
    ).toBe(true);
  });

  it('is false with neither', () => {
    expect(isPremiumActive({ activeSubscriptionIds: [], ownedProductIds: [] })).toBe(false);
  });

  it('ignores unrelated product IDs', () => {
    expect(
      isPremiumActive({
        activeSubscriptionIds: ['some_other_sub'],
        ownedProductIds: ['some_other_iap'],
      }),
    ).toBe(false);
  });
});
