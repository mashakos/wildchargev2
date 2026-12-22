// Shopify Storefront API configuration — DUMMY PLACEHOLDERS ONLY.
// The live token from the crawled store was deliberately NOT carried over.
// TODO(shopify): set PUBLIC_SHOPIFY_* in .env when a new store is connected.

export const SHOPIFY_CONFIG = {
  storeDomain: import.meta.env.PUBLIC_SHOPIFY_STORE_DOMAIN ?? '__REPLACE_ME__.myshopify.com',
  storefrontToken: import.meta.env.PUBLIC_SHOPIFY_STOREFRONT_TOKEN ?? '__REPLACE_ME__',
  // The crawled store used 2025-01. Use a currently supported version when reconnecting.
  apiVersion: import.meta.env.PUBLIC_SHOPIFY_API_VERSION ?? '__REPLACE_ME__',
  enabled: false,
} as const;

export const storefrontEndpoint = () =>
  `https://${SHOPIFY_CONFIG.storeDomain}/api/${SHOPIFY_CONFIG.apiVersion}/graphql.json`;
