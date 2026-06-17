import { Platform } from 'react-native';

import { usePremiumStore } from '@/stores/premiumStore';

import { mockIap } from './mock';
import { isStoreKitAvailable, storeKitIap } from './storekit';
import type { IapAdapter, OfferingsView, ProductId, PurchaseResult } from './types';

export type { IapAdapter, IapPackage, OfferingsView, ProductId, PurchaseResult } from './types';

// Safe no-op adapter for the (unexpected) case where a *production* build can
// not load the native store module. We must NOT fall back to the mock here:
// the mock grants premium for free, so a packaging regression that drops the
// native binding would otherwise hand every user a free Pro unlock. Instead
// purchases/restores fail gracefully, no entitlement is ever granted, and the
// dev panel stays hidden (isMockIap() === false).
const unavailableIap: IapAdapter = {
  configure: async () => {
    usePremiumStore.getState().setIsPremium(false);
    usePremiumStore.getState().setHydrating(false);
  },
  refreshCustomerInfo: async () => {},
  getOfferings: async () => ({}),
  purchase: async () => ({ success: false, error: 'store-unavailable' }),
  restore: async () => ({ success: false, error: 'store-unavailable' }),
};

let activeAdapter: IapAdapter = mockIap;
let configured = false;

export const isMockIap = (): boolean => activeAdapter === mockIap;

// Pure StoreKit 2 (via expo-iap). On iOS/Android we use the StoreKit adapter
// whenever the native module loads and a real store connection comes up. The
// mock (which can grant premium for free) is ONLY ever used in __DEV__ /
// Expo Go / web / vitest where the native binding can't load. In a production
// build a missing binding falls through to `unavailableIap`, never the mock,
// so a packaging regression can't become a free-premium bypass.
export async function configureIap(): Promise<void> {
  if (configured) return;
  configured = true;
  if ((Platform.OS === 'ios' || Platform.OS === 'android') && (await isStoreKitAvailable())) {
    await storeKitIap.configure();
    activeAdapter = storeKitIap;
    return;
  }
  activeAdapter = __DEV__ ? mockIap : unavailableIap;
  await activeAdapter.configure();
}

export const refreshCustomerInfo = (): Promise<void> => activeAdapter.refreshCustomerInfo();
export const getOfferings = (): Promise<OfferingsView> => activeAdapter.getOfferings();
export const purchasePackage = (id: ProductId): Promise<PurchaseResult> =>
  activeAdapter.purchase(id);
export const restorePurchases = (): Promise<PurchaseResult> => activeAdapter.restore();

// Test/dev helper. Only does anything when the mock adapter is active.
export const setMockPremium = (value: boolean): void => {
  activeAdapter.setMockPremium?.(value);
};
