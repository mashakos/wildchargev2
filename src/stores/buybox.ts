// Shared state between the product buy box (ProductForm / BundleBuilder), the live price in the header
// (BuyBoxPrice) and the sticky add-to-cart bar (StickyAtc). All client-side; nothing is sent anywhere.
import { atom } from 'nanostores';

export interface BuyBoxState {
  title: string;
  /** e.g. "SUBSCRIBE · 2 BAGS" or the selected option label */
  subtitle: string;
  /** current total in GBP pence (display currency conversion happens in the islands) */
  price: number;
  available: boolean;
  addLabel: string;
}

export const $buybox = atom<BuyBoxState | null>(null);

/** Set by the buy box island so the sticky bar can trigger the same add-to-cart. */
export const buyboxActions: { add: () => void } = { add: () => {} };
