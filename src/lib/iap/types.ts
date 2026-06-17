export type ProductId =
  | 'trazia_premium_monthly'
  | 'trazia_premium_yearly'
  | 'trazia_premium_lifetime';

export interface IapPackage {
  id: ProductId;
  // Display copy. The IAP backends provide localised strings; the mock
  // implementation hard-codes German/Euro for dev parity.
  title: string;
  priceLabel: string;
  pricePerMonthLabel?: string;
  introTrialDays?: number;
  bullets: string[];
}

export interface OfferingsView {
  monthly?: IapPackage;
  yearly?: IapPackage;
  // One-time lifetime unlock (non-consumable). Absent when App Store Connect
  // hasn't made the product available yet — the paywall just hides the option.
  lifetime?: IapPackage;
}

export interface PurchaseResult {
  success: boolean;
  cancelled?: boolean;
  error?: string;
}

export interface IapAdapter {
  configure(): Promise<void>;
  refreshCustomerInfo(): Promise<void>;
  getOfferings(): Promise<OfferingsView>;
  purchase(packageId: ProductId): Promise<PurchaseResult>;
  restore(): Promise<PurchaseResult>;
  // Mock-only. Absent (no-op) on the real and unavailable adapters, so it can
  // never grant entitlement outside the dev mock.
  setMockPremium?(value: boolean): void;
}
