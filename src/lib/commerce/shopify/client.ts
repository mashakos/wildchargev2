// Shopify Storefront API client — DISABLED for the offline prototype.
// Kept (commented) so it can be re-enabled when a new store is connected.
import { SHOPIFY_CONFIG } from './config.ts';

export class ShopifyDisabledError extends Error {
  constructor() {
    super('Shopify is disabled in the offline prototype (see src/lib/commerce/shopify/config.ts).');
  }
}

export async function storefrontFetch<T>(_query: string, _variables: Record<string, unknown> = {}): Promise<T> {
  if (!SHOPIFY_CONFIG.enabled) throw new ShopifyDisabledError();

  // TODO(shopify): re-enable the live call.
  // const res = await fetch(storefrontEndpoint(), {
  //   method: 'POST',
  //   headers: {
  //     'Content-Type': 'application/json',
  //     'X-Shopify-Storefront-Access-Token': SHOPIFY_CONFIG.storefrontToken,
  //   },
  //   body: JSON.stringify({ query: _query, variables: _variables }),
  // });
  // if (!res.ok) throw new Error(`Storefront API ${res.status}`);
  // const json = (await res.json()) as { data: T; errors?: { message: string }[] };
  // if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '));
  // return json.data;
  throw new ShopifyDisabledError();
}
