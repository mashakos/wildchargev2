// Shopify-backed CommerceProvider — DISABLED. Not imported by the prototype.
// TODO(shopify): uncomment, then switch `commerce` in ../index.ts to `shopifyCommerce`.

export {};

// import type { CommerceProvider } from '../types.ts';
// import { persistentAtom } from '@nanostores/persistent';
// import { storefrontFetch } from './client.ts';
// import { CART_CREATE, CART_LINES_ADD, CART_LINES_UPDATE, CART_LINES_REMOVE, CART_BUYER_IDENTITY_UPDATE } from './queries.ts';
// import { $cartLines } from '../../../stores/cart.ts';
//
// const $cartId = persistentAtom<string>('sap:shopify-cart-id', '');
// const gid = (id: string) => `gid://shopify/ProductVariant/${id}`;
// const planGid = (id: string) => `gid://shopify/SellingPlan/${id}`;
//
// async function ensureCart(country: string) {
//   if ($cartId.get()) return $cartId.get();
//   const data = await storefrontFetch<any>(CART_CREATE, { input: { lines: [] }, country });
//   $cartId.set(data.cartCreate.cart.id);
//   return $cartId.get();
// }
//
// export const shopifyCommerce: CommerceProvider = {
//   name: 'shopify',
//   async addLines(lines) {
//     const cartId = await ensureCart('GB');
//     await storefrontFetch(CART_LINES_ADD, {
//       cartId,
//       lines: lines.map((l) => ({
//         merchandiseId: gid(l.variantId),
//         quantity: l.quantity,
//         ...(l.sellingPlanId ? { sellingPlanId: planGid(l.sellingPlanId) } : {}),
//       })),
//     });
//     // then map the returned cart lines into $cartLines so the UI stays unchanged
//   },
//   async updateLine(lineId, quantity) {
//     await storefrontFetch(CART_LINES_UPDATE, { cartId: $cartId.get(), lines: [{ id: lineId, quantity }] });
//   },
//   async removeLine(lineId) {
//     await storefrontFetch(CART_LINES_REMOVE, { cartId: $cartId.get(), lineIds: [lineId] });
//   },
//   getLines: () => $cartLines.get(),
//   async checkoutUrl() {
//     /* query cart { checkoutUrl } */ return null;
//   },
//   async setCountry(countryCode) {
//     await storefrontFetch(CART_BUYER_IDENTITY_UPDATE, { cartId: $cartId.get(), buyerIdentity: { countryCode } });
//   },
// };
