import { Platform } from 'react-native';

import { mockIap } from './mock';
import { isStoreKitAvailable, storeKitIap } from './storekit';
import type { IapAdapter, OfferingsView, ProductId, PurchaseResult } from './types';

export type { IapAdapter, IapPackage, OfferingsView, ProductId, PurchaseResult } from './types';

let activeAdapter: IapAdapter = mockIap;
let configured = false;

export const isMockIap = (): boolean => activeAdapter === mockIap;

// Pure StoreKit 2 (via expo-iap). On iOS/Android we use the StoreKit adapter
// whenever the native module loads and a real store connection comes up; we
// fall back to the mock only when the native module is unavailable (Expo Go,
// vitest, web). `configure()` never throws, so on failure isPremium stays in
// its safe default and we drop to the mock.
export async function configureIap(): Promise<void> {
  if (configured) return;
  configured = true;
  if ((Platform.OS === 'ios' || Platform.OS === 'android') && (await isStoreKitAvailable())) {
    await storeKitIap.configure();
    activeAdapter = storeKitIap;
    return;
  }
  await mockIap.configure();
  activeAdapter = mockIap;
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
