import { useEffect } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { $cartOpen, $cartView, closeCart, registerCatalog, registerRules } from '../../stores/cart';
import { $region } from '../../stores/region';
import { commerce } from '../../lib/commerce';
import { formatMoney } from '../../lib/money';
import type { CartRules, CatalogVariant } from '../../lib/cart/types';

interface Props {
  catalog: CatalogVariant[];
  rules: CartRules;
}

/**
 * Mirror: sections/sap-cart-drawer (React island `cart-drawer`). Same DOM + Tailwind classes; the state comes
 * from the local cart engine (nanostores) instead of Shopify's /cart.js.
 * TODO(shopify): checkout redirect and the discount-code / Rebuy upsell calls are disabled.
 */
export default function CartDrawer({ catalog, rules }: Props) {
  const open = useStore($cartOpen);
  const view = useStore($cartView);
  const region = useStore($region);
  const money = (p: number) => formatMoney(p, region);

  useEffect(() => {
    registerCatalog(catalog);
    registerRules(rules);
  }, []);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && closeCart();
    document.addEventListener('keydown', esc);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', esc);
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  // "Explore products" shown when the cart is empty: one card per distinct product (first available variant).
  const explore = catalog
    .filter((v, i, a) => a.findIndex((x) => x.productHandle === v.productHandle) === i)
    .filter((v) => v.available)
    .slice(0, 3);

  return (
    <div id="SapCartDrawer" data-island="cart-drawer">
      <div class={`fixed inset-0 z-[2147483000] font-brand ${open ? '' : 'pointer-events-none'}`}>
        <div class={`absolute inset-0 bg-black/30 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} onClick={closeCart} />
        <div
          class={`absolute inset-y-0 right-0 flex w-full max-w-[560px] flex-col overflow-hidden bg-white text-black transition-transform duration-300 ease-out md:inset-y-[10px] md:right-[10px] md:rounded-[13px] md:shadow-[0_8px_40px_rgba(0,0,0,0.12)] ${open ? 'translate-x-0' : 'translate-x-[calc(100%+20px)]'}`}
          role="dialog"
          aria-label="Cart"
          aria-hidden={!open}
        >
          <header class="flex h-[42px] shrink-0 items-center justify-between pl-[22px] pr-[13px] pt-[env(safe-area-inset-top)] md:pt-0">
            <h2 class="font-brand font-medium text-[14px] uppercase leading-none">Cart ({view.itemCount})</h2>
            <button type="button" class="flex h-[30px] w-[30px] items-center justify-center text-black" aria-label="Close cart" onClick={closeCart}>
              <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
              </svg>
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div class="px-[22px] pb-10 pt-[15px]">
              {view.giftProgress.map((g) => (
                <div key={g.promotionId} class="mb-[8px]" role="status">
                  <div class="flex items-baseline justify-between gap-4">
                    <p class="font-brand font-medium text-[14px] uppercase leading-[17px]">{g.message}</p>
                  </div>
                  {!g.unlocked && (
                    <div class="relative mt-[10px] h-[10px]" aria-hidden="true">
                      <div class="absolute inset-x-0 top-[4px] h-[1.4px] rounded-full bg-[#e7e7e7]" />
                      <div
                        class="absolute left-0 top-[4px] h-[1.4px] rounded-full bg-sap-orange transition-[width] duration-500"
                        style={{ width: `${Math.round((1 - g.remaining / Math.max(1, g.threshold)) * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              ))}

              {view.warnings.map((w) => (
                <p key={w.key + w.kind} class="mt-4 rounded-[8px] bg-[rgba(255,76,0,0.1)] px-3 py-2 text-[12px] uppercase leading-[14px] text-sap-orange" role="alert">
                  {w.message}
                </p>
              ))}

              {view.lines.length > 0 && (
                <ul class="mt-[17px] border-b border-[#f1f1f1]">
                  {view.lines.map((line) => (
                    <li key={line.key} class="border-t border-[#f1f1f1] py-[16px]">
                      <div class="flex gap-[16px] md:gap-[21px]">
                        <a href={`/products/${line.variant.productHandle}`} class="block w-[96px] shrink-0 md:w-[112px]" onClick={closeCart}>
                          <div class="relative aspect-[112/150] w-full overflow-hidden rounded-[8px] bg-[#f4f4f4]">
                            {line.variant.image && <img src={line.variant.image} alt={line.variant.productTitle} loading="lazy" class="absolute inset-0 h-full w-full object-cover mix-blend-multiply" />}
                          </div>
                        </a>
                        <div class="flex min-w-0 flex-1 flex-col">
                          <div class="flex items-start justify-between gap-3 text-[14px] uppercase leading-[16px]">
                            <a href={`/products/${line.variant.productHandle}`} onClick={closeCart}>{line.variant.productTitle}</a>
                            <span class="whitespace-nowrap">{money(line.lineTotal)}</span>
                          </div>
                          {line.variant.title && <p class="mt-[10px] text-[12px] uppercase leading-[14px] text-[#b7b7b7]">{line.variant.title}</p>}
                          {line.plan && (
                            <p class="mt-[10px] text-[12px] uppercase leading-[14px] text-sap-orange">
                              Subscribe · {line.plan.name} (−{line.plan.discountPercent}%)
                            </p>
                          )}
                          <div class="mt-auto flex items-center gap-[13px] pt-[14px]">
                            <div class="flex h-[29px] w-[67px] shrink-0 items-center justify-between rounded-[8px] border border-black px-[4px] text-[14px] leading-[16px] text-black">
                              <button
                                type="button"
                                class="flex h-[22px] w-[18px] items-center justify-center disabled:opacity-40"
                                aria-label="Decrease quantity"
                                disabled={line.quantity <= line.variant.limit.min}
                                onClick={() => commerce.updateLine(line.key, line.quantity - line.variant.limit.step)}
                              >
                                −
                              </button>
                              <span class="min-w-[1ch] text-center tabular-nums" aria-live="polite">{line.quantity}</span>
                              <button
                                type="button"
                                class="flex h-[22px] w-[18px] items-center justify-center disabled:opacity-40"
                                aria-label="Increase quantity"
                                disabled={line.quantity >= line.variant.limit.max}
                                onClick={() => commerce.updateLine(line.key, line.quantity + line.variant.limit.step)}
                              >
                                +
                              </button>
                            </div>
                            <button type="button" class="text-[12px] uppercase leading-[14px] text-[#b7b7b7]" onClick={() => commerce.removeLine(line.key)}>
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                  {view.gifts.map((g) => (
                    <li key={`gift-${g.promotionId}`} class="border-t border-[#f1f1f1] py-[16px]">
                      <div class="flex gap-[16px] md:gap-[21px]">
                        <div class="relative aspect-[112/150] w-[96px] shrink-0 overflow-hidden rounded-[8px] bg-[#f4f4f4] md:w-[112px]">
                          {g.variant.image && <img src={g.variant.image} alt="" class="absolute inset-0 h-full w-full object-cover mix-blend-multiply" />}
                        </div>
                        <div class="flex min-w-0 flex-1 flex-col">
                          <div class="flex items-start justify-between gap-3 text-[14px] uppercase leading-[16px]">
                            <span>{g.variant.productTitle}</span>
                            <span class="whitespace-nowrap">{money(0)}</span>
                          </div>
                          <p class="mt-[10px] text-[12px] uppercase leading-[14px] text-sap-orange">Free gift</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {view.lines.length === 0 && (
                <section class="mt-[40px]">
                  <h2 class="font-brand font-medium text-[14px] uppercase leading-[17px]">Your cart is empty</h2>
                  <div class="mt-[14px]">
                    <ul class="mt-[14px]">
                      {explore.map((v) => (
                        <li key={v.productHandle} class="border-t border-[#f1f1f1] py-[16px]">
                          <div class="flex gap-[16px] md:gap-[21px]">
                            <a href={`/products/${v.productHandle}`} class="block w-[96px] shrink-0 md:w-[112px]" onClick={closeCart}>
                              <div class="relative aspect-[112/150] w-full overflow-hidden rounded-[8px] bg-[#f4f4f4]">
                                {v.image && <img src={v.image} alt={v.productTitle} loading="lazy" class="absolute inset-0 h-full w-full object-cover" />}
                              </div>
                            </a>
                            <div class="flex min-w-0 flex-1 flex-col">
                              <div class="flex items-start justify-between gap-3 text-[14px] uppercase leading-[16px]">
                                <a href={`/products/${v.productHandle}`} onClick={closeCart}>{v.productTitle}</a>
                                <span class="whitespace-nowrap">{money(v.price)}</span>
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              )}
            </div>
          </div>

          {view.lines.length > 0 && (
            <footer class="shrink-0 border-t border-[#f1f1f1] px-[22px] pb-[22px] pt-[14px]">
              {view.discounts.map((d) => (
                <div key={d.id} class="flex items-center justify-between gap-4 text-[12px] uppercase leading-[14px] text-sap-orange">
                  <span>{d.title}</span>
                  <span>−{money(d.amount)}</span>
                </div>
              ))}
              <div class="flex items-baseline justify-between gap-4 font-brand font-medium text-[14px] uppercase leading-[17px]">
                <span>Subtotal</span>
                <span>{money(view.total)}</span>
              </div>
              {region.currency !== 'GBP' && <p class="mt-[8px] text-[12px] uppercase leading-[14px] text-[#848484]">Prices converted from GBP for display only.</p>}
              {/* TODO(shopify): enable once a store is connected (commerce.checkoutUrl()). */}
              <button
                type="button"
                disabled
                title="Checkout is disabled in the offline prototype"
                class="mt-[14px] h-[44px] w-full rounded-[6px] bg-black px-[12px] text-[12px] uppercase text-white transition-colors hover:bg-[#333] disabled:opacity-40 disabled:hover:bg-black"
              >
                Checkout
              </button>
            </footer>
          )}
        </div>
      </div>
    </div>
  );
}
