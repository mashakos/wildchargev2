// Client-side catalog + cart shapes. Kept framework-free so the engine is unit-testable.

export interface PurchaseLimit {
  min: number;
  max: number;
  step: number;
}

export interface CatalogPlan {
  id: string;
  name: string;
  description: string;
  discountPercent: number;
}

/** Slim, serialisable view of a variant that islands receive as props. */
export interface CatalogVariant {
  id: string;
  productHandle: string;
  productTitle: string;
  title: string;
  price: number; // GBP pence
  compareAtPrice: number | null;
  available: boolean;
  inventoryQuantity: number;
  image: string | null; // already-optimised URL
  limit: PurchaseLimit;
  plans: CatalogPlan[];
}

export type Catalog = Record<string, CatalogVariant>;

export interface CartLine {
  /** variantId + sellingPlanId (+ bundleId); identical keys merge. */
  key: string;
  variantId: string;
  quantity: number;
  sellingPlanId: string | null;
  /** set when added through a mix-and-match builder */
  bundleId?: string;
}

export interface BundleRule {
  id: string;
  title: string;
  active: boolean;
  items: { variantId: string; quantity: number }[];
  discount: { type: 'percentage' | 'fixed' | 'cheapest-free'; value: number };
}

export interface GiftRule {
  id: string;
  title: string;
  active: boolean;
  thresholdPence: number;
  gift: { variantId: string; quantity: number };
  progressMessage: string;
  unlockedMessage: string;
}

export interface CartRules {
  bundles: BundleRule[];
  promotions: GiftRule[];
}

export interface PricedLine extends CartLine {
  variant: CatalogVariant;
  plan: CatalogPlan | null;
  unitPrice: number;
  lineTotal: number;
}

export interface CartWarning {
  key: string;
  kind: 'unavailable' | 'limit' | 'unknown-variant';
  message: string;
}

export interface CartView {
  lines: PricedLine[];
  gifts: { variant: CatalogVariant; quantity: number; promotionId: string }[];
  discounts: { id: string; title: string; amount: number }[];
  giftProgress: { promotionId: string; threshold: number; remaining: number; message: string; unlocked: boolean }[];
  warnings: CartWarning[];
  itemCount: number;
  subtotal: number;
  discountTotal: number;
  total: number;
}
