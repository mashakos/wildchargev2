// Storefront API GraphQL documents — DISABLED (not imported anywhere in the prototype).
// TODO(shopify): uncomment and import from ./provider.ts when reconnecting.

export {};

// const CART_FIELDS = `#graphql
//   fragment CartFields on Cart {
//     id
//     checkoutUrl
//     totalQuantity
//     cost { subtotalAmount { amount currencyCode } totalAmount { amount currencyCode } }
//     lines(first: 100) {
//       nodes {
//         id
//         quantity
//         merchandise { ... on ProductVariant { id title product { handle title } } }
//         sellingPlanAllocation { sellingPlan { id name } }
//         cost { totalAmount { amount currencyCode } }
//       }
//     }
//   }`;
//
// export const CART_CREATE = `#graphql
//   mutation CartCreate($input: CartInput!, $country: CountryCode) @inContext(country: $country) {
//     cartCreate(input: $input) { cart { ...CartFields } userErrors { field message } }
//   } ${CART_FIELDS}`;
//
// export const CART_LINES_ADD = `#graphql
//   mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
//     cartLinesAdd(cartId: $cartId, lines: $lines) { cart { ...CartFields } userErrors { field message } }
//   } ${CART_FIELDS}`;
//
// export const CART_LINES_UPDATE = `#graphql
//   mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
//     cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { ...CartFields } userErrors { field message } }
//   } ${CART_FIELDS}`;
//
// export const CART_LINES_REMOVE = `#graphql
//   mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
//     cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { ...CartFields } userErrors { field message } }
//   } ${CART_FIELDS}`;
//
// export const CART_BUYER_IDENTITY_UPDATE = `#graphql
//   mutation CartBuyerIdentityUpdate($cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!) {
//     cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) { cart { ...CartFields } }
//   } ${CART_FIELDS}`;
//
// export const LOCALIZATION = `#graphql
//   query Localization {
//     localization {
//       country { isoCode currency { isoCode symbol } }
//       availableCountries { isoCode name currency { isoCode symbol } }
//     }
//   }`;
//
// /** Used by the /api/pricing Worker route for live price + stock per market. */
// export const VARIANT_PRICING = `#graphql
//   query VariantPricing($ids: [ID!]!, $country: CountryCode) @inContext(country: $country) {
//     nodes(ids: $ids) {
//       ... on ProductVariant {
//         id
//         availableForSale
//         quantityAvailable
//         price { amount currencyCode }
//         compareAtPrice { amount currencyCode }
//       }
//     }
//   }`;
