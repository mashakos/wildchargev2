import type { CommerceProvider } from './types.ts';
import { localCommerce } from './local.ts';
// TODO(shopify): swap to the Storefront API provider once a new store is connected.
// import { shopifyCommerce } from './shopify/provider.ts';

export const commerce: CommerceProvider = localCommerce;
// export const commerce: CommerceProvider = shopifyCommerce;

export type { CommerceProvider };
