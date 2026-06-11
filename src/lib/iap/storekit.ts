import { Platform } from 'react-native';

import { usePremiumStore } from '@/stores/premiumStore';

import {
  mapToOfferings,
  normalizeStoreKitProduct,
  STOREKIT_PRODUCT_IDS,
} from './storekit-mapping';
import type { IapAdapter, OfferingsView, ProductId, PurchaseResult } from './types';

// expo-iap binds a native StoreKit 2 / Play Billing module, so it's loaded
// lazily — exactly like `lib/ads/index.ts` loads its SDK — so the module is
// safe to import in environments without the native binding (Expo Go, web,
// vitest). The mock adapter takes over whenever this returns null.
type ExpoIap = typeof import('expo-iap');

let cached: ExpoIap | null = null;

async function loadIap(): Promise<ExpoIap | null> {
  if (cached) return cached;
  try {
    cached = await import('expo-iap');
    return cached;
  } catch {
    return null;
  }
}

const PRODUCT_IDS = [...STOREKIT_PRODUCT_IDS];

// Whether the native StoreKit/Billing module is present. Lets index.ts pick
// the mock fallback in Expo Go / web / vitest where the binding can't load.
export async function isStoreKitAvailable(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return (await loadIap()) !== null;
}

const setHydrated = (): void => usePremiumStore.getState().setHydrating(false);

const isCancelled = (err: unknown): boolean =>
  typeof err === 'object' && err !== null && (err as { code?: string }).code === 'user-cancelled';

// Re-derive entitlement from the store's current/active subscriptions. Premium
// is active iff one of our two product IDs is in an active (non-expired,
// non-revoked) subscription. Returns the resolved flag; never throws.
async function deriveEntitlement(iap: ExpoIap): Promise<boolean> {
  try {
    const subs = await iap.getActiveSubscriptions(PRODUCT_IDS);
    const active = subs.some(
      (s) => s.isActive && (PRODUCT_IDS as string[]).includes(s.productId),
    );
    usePremiumStore.getState().setIsPremium(active);
    return active;
  } catch {
    return usePremiumStore.getState().isPremium;
  }
}

// A single in-flight purchase() call awaiting its verified transaction. The
// global purchaseUpdatedListener / purchaseErrorListener resolve it.
let pending: { sku: ProductId; resolve: (r: PurchaseResult) => void } | null = null;

const resolvePending = (predicate: (sku: ProductId) => boolean, result: PurchaseResult): void => {
  if (pending && predicate(pending.sku)) {
    const { resolve } = pending;
    pending = null;
    resolve(result);
  }
};

let configured = false;
let updatedSub: { remove: () => void } | null = null;
let errorSub: { remove: () => void } | null = null;

export const storeKitIap: IapAdapter = {
  // Boot the StoreKit connection, attach the transaction-updated listener, then
  // derive entitlement. Defensive throughout — a failure leaves the store in
  // its safe "not premium" default and lets index.ts fall back to the mock.
  async configure() {
    if (configured) return;
    configured = true;
    try {
      const iap = await loadIap();
      if (!iap || Platform.OS === 'web') {
        setHydrated();
        return;
      }
      const connected = await iap.initConnection();
      if (!connected) {
        setHydrated();
        return;
      }

      // StoreKit 2 replays unfinished transactions on launch and pushes
      // renewals here. Verify (expo-iap exposes the verified JWS transaction),
      // finish it, then re-derive — and resolve any pending purchase() call.
      updatedSub ??= iap.purchaseUpdatedListener((purchase) => {
        void (async () => {
          try {
            await iap.finishTransaction({ purchase, isConsumable: false });
          } catch {
            // Already-finished transactions throw; safe to ignore.
          }
          const active = await deriveEntitlement(iap);
          resolvePending(
            (sku) => purchase.productId === sku || !purchase.productId,
            { success: active },
          );
        })();
      });

      errorSub ??= iap.purchaseErrorListener((error) => {
        const cancelled = isCancelled(error);
        resolvePending(() => true, {
          success: false,
          cancelled,
          error: cancelled ? undefined : error.message,
        });
      });

      await deriveEntitlement(iap);
    } catch {
      // Never throw to the caller.
    } finally {
      setHydrated();
    }
  },

  async refreshCustomerInfo() {
    const iap = await loadIap();
    if (!iap) {
      setHydrated();
      return;
    }
    try {
      await deriveEntitlement(iap);
    } finally {
      setHydrated();
    }
  },

  async getOfferings(): Promise<OfferingsView> {
    const iap = await loadIap();
    if (!iap) return {};
    try {
      const products = await iap.fetchProducts({ skus: PRODUCT_IDS, type: 'subs' });
      const normalized = (products ?? [])
        .map((p) => normalizeStoreKitProduct(p as Parameters<typeof normalizeStoreKitProduct>[0]))
        .filter((p): p is NonNullable<typeof p> => p !== null);
      return mapToOfferings(normalized);
    } catch {
      return {};
    }
  },

  async purchase(packageId: ProductId): Promise<PurchaseResult> {
    const iap = await loadIap();
    if (!iap) return { success: false, error: 'IAP nicht verfügbar' };
    // Ensure the connection + listeners are live before requesting.
    await this.configure();
    return new Promise<PurchaseResult>((resolve) => {
      pending = { sku: packageId, resolve };
      iap
        .requestPurchase({
          request: { apple: { sku: packageId }, google: { skus: [packageId] } },
          type: 'subs',
        })
        .catch((err: unknown) => {
          // Synchronous store rejection (e.g. not prepared). The result-bearing
          // event won't arrive, so resolve here. user-cancelled also surfaces
          // via purchaseErrorListener — guard so we only resolve once.
          const cancelled = isCancelled(err);
          resolvePending(() => true, {
            success: false,
            cancelled,
            error: cancelled ? undefined : err instanceof Error ? err.message : String(err),
          });
        });
    });
  },

  async restore(): Promise<PurchaseResult> {
    const iap = await loadIap();
    if (!iap) return { success: false, error: 'IAP nicht verfügbar' };
    try {
      await iap.getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
      const active = await deriveEntitlement(iap);
      return { success: active };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
};
