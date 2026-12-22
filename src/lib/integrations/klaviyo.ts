// Klaviyo back-in-stock — DISABLED. The original site used Klaviyo form RQEQRP for restock alerts.
// The prototype stores sign-ups locally (src/stores/waitlist.ts).
// TODO(klaviyo): re-enable with the public company id (never a private key in the browser).

export const KLAVIYO_COMPANY_ID = import.meta.env.PUBLIC_KLAVIYO_COMPANY_ID ?? '__REPLACE_ME__';

export async function subscribeBackInStock(_input: { email: string; variantId: string }): Promise<void> {
  // await fetch(`https://a.klaviyo.com/client/back-in-stock-subscriptions/?company_id=${KLAVIYO_COMPANY_ID}`, {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/vnd.api+json', revision: '__REPLACE_ME__' },
  //   body: JSON.stringify({
  //     data: {
  //       type: 'back-in-stock-subscription',
  //       attributes: {
  //         channels: ['EMAIL'],
  //         profile: { data: { type: 'profile', attributes: { email: _input.email } } },
  //       },
  //       relationships: { variant: { data: { type: 'catalog-variant', id: `$shopify:::$default:::${_input.variantId}` } } },
  //     },
  //   }),
  // });
  throw new Error('Klaviyo is disabled in the offline prototype.');
}
