import { useEffect, useMemo, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { registerCatalog, openCart } from '../../stores/cart';
import { $region } from '../../stores/region';
import { $buybox, buyboxActions } from '../../stores/buybox';
import { commerce } from '../../lib/commerce';
import { clampQuantity, applyPlanDiscount } from '../../lib/cart/engine';
import { formatMoney } from '../../lib/money';
import type { CatalogVariant } from '../../lib/cart/types';

export type ProductFormVariant = CatalogVariant & { options: Record<string, string> };

export interface CaseButton {
  label: string;
  badge: string | null;
  qty: number;
  servings: number;
  unitLabel: string;
  /** volume discount for this tier (dummy:fastbundle — the cart engine does not apply it yet) */
  discountPercent: number;
}

export interface FormProps {
  mode: 'case' | 'variants' | 'simple';
  productHandle: string;
  productTitle: string;
  options: { name: string; values: string[] }[];
  variants: ProductFormVariant[];
  caseButtons: CaseButton[];
  optionLabels: string[];
  benefits: string[];
  intervals: string[];
  addText: string | null;
  restockText: string | null;
  footerHighlight: string | null;
  footerText: string;
  qtyRowSingle: boolean;
  formId: string;
}

const Icon = ({ d, w = 12, h = 12 }: { d: string; w?: number; h?: number }) => (
  <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none" aria-hidden="true">
    <path d={d} stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
  </svg>
);

/**
 * Mirror: `form.shop-product__form` of sections/shop_product (case selector + one-time/subscribe, variant picker,
 * or plain add button). Same DOM and class names as the theme; state in nanostores; local-only commerce.
 * TODO(shopify): addLines() resolves against the local cart; checkout is disabled (see src/lib/commerce).
 */
export default function ProductForm(p: FormProps) {
  const region = useStore($region);
  const money = (n: number) => formatMoney(n, region);
  const { variants, options, mode } = p;

  const [selected, setSelected] = useState<Record<string, string>>(() => ({ ...(variants.find((v) => v.available) ?? variants[0]).options }));
  const variant = useMemo(
    () => variants.find((v) => options.every((o) => v.options[o.name] === selected[o.name])) ?? variants[0],
    [selected],
  );

  const defaultCase = Math.max(0, p.caseButtons.findIndex((b) => b.badge));
  const [caseIdx, setCaseIdx] = useState(defaultCase);
  const [subscribe, setSubscribe] = useState(true);
  const [intervalIdx, setIntervalIdx] = useState(Math.min(1, Math.max(0, p.intervals.length - 1)));
  const [qty, setQty] = useState(variant.limit.min);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    registerCatalog(variants);
    const id = new URLSearchParams(window.location.search).get('variant');
    const fromUrl = id ? variants.find((v) => v.id === id) : undefined;
    if (fromUrl) setSelected({ ...fromUrl.options });
  }, []);
  useEffect(() => setQty((q) => clampQuantity(q, variant.limit)), [variant.id]);

  const tier = p.caseButtons[caseIdx];
  const bags = mode === 'case' ? (tier?.qty ?? 1) : qty;
  const plans = variant.plans;
  const plan = mode === 'case' && subscribe && plans.length ? (plans[Math.min(intervalIdx, plans.length - 1)] ?? plans[0]) : null;
  const tierFactor = mode === 'case' && tier ? 1 - tier.discountPercent / 100 : 1;
  const compareTotal = variant.price * bags;
  const oneTimeTotal = Math.round(compareTotal * tierFactor);
  const subTotal = plan ? Math.round(applyPlanDiscount(oneTimeTotal, plan.discountPercent)) : oneTimeTotal;
  const total = mode === 'case' ? (subscribe && plan ? subTotal : oneTimeTotal) : variant.price * qty;
  const limitOk = bags >= variant.limit.min && bags <= variant.limit.max;

  const subtitle =
    mode === 'case'
      ? `${subscribe && plan ? 'SUBSCRIBE' : 'ONE TIME'} · ${tier?.label ?? ''}`
      : options.map((o) => selected[o.name]).filter(Boolean).join(' / ');

  const add = async () => {
    if (!variant.available || !limitOk) return;
    // TODO(fastbundle): volume-tier pricing is display-only; the local cart prices lines at the variant price.
    await commerce.addLines([{ variantId: variant.id, quantity: bags, sellingPlanId: plan?.id ?? null }]);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1500);
    openCart();
  };

  // Publish state for the sticky bar / header price.
  useEffect(() => {
    $buybox.set({ title: p.productTitle, subtitle, price: total, available: variant.available && limitOk, addLabel: p.addText ?? 'ADD TO CART' });
    buyboxActions.add = add;
  });

  const label = added ? 'ADDED' : (p.addText ?? 'ADD TO CART');

  return (
    <form class="shop-product__form" id={p.formId} onSubmit={(e) => { e.preventDefault(); void add(); }} data-product={p.productHandle}>
      {mode === 'case' && (
        <div class="shop-product__options">
          <div class={`shop-product__case-buttons${p.caseButtons.some((b) => b.badge) ? ' shop-product__case-buttons--has-badge' : ''}`}>
            {p.caseButtons.map((b, i) => {
              const perUnit = Math.round((variant.price * b.qty * (1 - b.discountPercent / 100)) / Math.max(1, b.servings));
              return (
                <button
                  key={b.label}
                  type="button"
                  class={`shop-product__case-btn${i === caseIdx ? ' active' : ''}`}
                  data-qty={b.qty}
                  data-sap={b.servings}
                  data-unit-label={b.unitLabel}
                  disabled={b.qty > variant.limit.max}
                  onClick={() => setCaseIdx(i)}
                >
                  {b.badge && <span class="shop-product__case-popular-badge">{b.badge}</span>}
                  <div class="case-label">{b.label}</div>
                  <div class="case-price price-display">
                    {money(perUnit)} / {b.unitLabel}
                  </div>
                </button>
              );
            })}
          </div>

          <div class="shop-product__option">
            <div class={`shop-product__option-btn${!subscribe ? ' active' : ''}`} role="button" tabIndex={0} onClick={() => setSubscribe(false)}>
              <div class="shop-product__option-header">
                <div class="shop-product__option-label"><span class="option-text">{p.optionLabels[0] ?? 'ONE TIME'}</span></div>
                <div class="shop-product__option-price price-display">
                  {oneTimeTotal < compareTotal && <span class="compare-price">{money(compareTotal)}</span>}
                  <span class="current-price">{money(oneTimeTotal)}</span>
                </div>
              </div>
            </div>
          </div>

          {plans.length > 0 && (
            <div class="shop-product__option">
              <div class={`shop-product__option-btn${subscribe ? ' active' : ''}`} role="button" tabIndex={0} onClick={() => setSubscribe(true)}>
                <div class="shop-product__option-header">
                  <div class="shop-product__option-label"><span class="option-text">{p.optionLabels[1] ?? 'SUBSCRIBE'}</span></div>
                  <div class="shop-product__option-price price-display">
                    <span class="compare-price" style={`text-decoration: line-through; color: #9A9A9A; margin-right: 2px;`}>{money(compareTotal)}</span>
                    <span class="current-price">{money(subscribe ? subTotal : Math.round(applyPlanDiscount(oneTimeTotal, plans[0].discountPercent)))}</span>
                  </div>
                </div>
                {subscribe && (
                  <div class="shop-product__option-details">
                    <ul class="shop-product__sub-card-benefits shop-product__sub-simple-benefits">
                      {p.benefits.map((t) => (
                        <li key={t} class="shop-product__sub-card-benefit">
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                            <circle cx="6" cy="6" r="5.5" stroke="#FF4C00" />
                            <path d="M3 6L5 8L9 4" stroke="#FF4C00" />
                          </svg>
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                    <div class="shop-product__interval-buttons">
                      {p.intervals.map((t, i) => (
                        <button
                          key={t}
                          type="button"
                          class={`shop-product__interval-btn${i === intervalIdx ? ' active' : ''}`}
                          onClick={(e) => { e.stopPropagation(); setIntervalIdx(i); }}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'variants' && (
        <div class="shop-product__variant-picker">
          <div class="shop-product__options shop-product__variant-picker-form">
            {options.map((o, gi) => (
              <div key={o.name} class="shop-product__variant-option-group shop-product__variant-option-group--buttons">
                <div class="shop-product__option-divider" />
                <fieldset class="shop-product__variant-option" data-fieldset-index={gi}>
                  <legend class="shop-product__option-label shop-product__option-label--selector">Select {o.name}</legend>
                  <div class="shop-product__option-values">
                    {o.values.map((value, vi) => {
                      const checked = selected[o.name] === value;
                      const available = variants.some(
                        (v) => v.available && v.options[o.name] === value && options.every((x) => x.name === o.name || v.options[x.name] === selected[x.name]),
                      );
                      return (
                        <label key={value} class="shop-product__option-value shop-product__option-value--button">
                          <input
                            type="radio"
                            name={`${o.name}-${p.productHandle}`}
                            value={value}
                            aria-label={value}
                            data-fieldset-index={gi}
                            data-input-index={vi}
                            data-option-available={String(available)}
                            data-current-checked={String(checked)}
                            checked={checked}
                            onChange={() => setSelected({ ...selected, [o.name]: value })}
                          />
                          <span class="shop-product__option-button-text">{value}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            ))}
          </div>
        </div>
      )}

      <div class="shop-product__actions">
        {!variant.available ? (
          // Sold out: the mirror swaps the button for a link to the restock page (local-only form lives there).
          <a class="sap-restock-btn" href="/pages/restock">{p.restockText ?? 'JOIN THE RESTOCK LIST'}</a>
        ) : mode === 'case' ? (
          <button type="submit" name="add" class="shop-product__add-btn" disabled={!limitOk}>{label}</button>
        ) : (
          <div class={`shop-product__qty-cart-row${p.qtyRowSingle ? ' shop-product__qty-cart-row--single' : ''}`}>
            {!p.qtyRowSingle && (
              <div class="shop-product__quantity">
                <button type="button" class="qty-btn" aria-label="Decrease quantity" disabled={qty <= variant.limit.min} onClick={() => setQty(clampQuantity(qty - variant.limit.step, variant.limit))}>
                  <Icon d="M0 1H12" w={12} h={2} />
                </button>
                <input type="number" name="quantity" value={qty} min={variant.limit.min} max={variant.limit.max} step={variant.limit.step} readOnly />
                <button type="button" class="qty-btn" aria-label="Increase quantity" disabled={qty >= variant.limit.max} onClick={() => setQty(clampQuantity(qty + variant.limit.step, variant.limit))}>
                  <Icon d="M6 0V12M0 6H12" w={12} h={12} />
                </button>
              </div>
            )}
            <button type="submit" name="add" class="shop-product__add-btn" data-add-to-cart-button="">{label}</button>
          </div>
        )}
      </div>

      <div class="shop-product__footer-text">
        {p.footerHighlight && <div class="campaign-highlight">{p.footerHighlight}</div>}
        {p.footerText}
      </div>
    </form>
  );
}
