import { useEffect, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { registerCatalog, openCart } from '../../stores/cart';
import { $region } from '../../stores/region';
import { $buybox, buyboxActions } from '../../stores/buybox';
import { commerce } from '../../lib/commerce';
import { formatMoney } from '../../lib/money';
import type { CatalogVariant } from '../../lib/cart/types';

export interface BuilderCard {
  label: string;
  sublabel: string;
  /** optimised image URL (or placeholder) */
  image: string;
  variant: CatalogVariant;
}
interface Props {
  title: string;
  cards: BuilderCard[];
  slots: number;
  pickLabel: string;
  priceLabel: string;
  addText: string;
  bundleId?: string;
}

/**
 * Mirror: `.shop-b3g1__builder` (Buy 3 Get 1 mix-and-match). Pick four products; the cheapest is free.
 * dummy:fastbundle — the offer is modelled client-side only.
 * TODO(fastbundle): the free item is not discounted by the local cart yet (add a bundle rule to content/bundles).
 */
export default function BundleBuilder({ title, cards, slots, pickLabel, priceLabel, addText, bundleId }: Props) {
  const region = useStore($region);
  const money = (n: number) => formatMoney(n, region);
  const [picked, setPicked] = useState<number[]>([]);
  const [error, setError] = useState('');

  useEffect(() => registerCatalog(cards.map((c) => c.variant)), []);

  const items = picked.map((i) => cards[i]);
  const full = items.length === slots;
  const compare = items.reduce((n, c) => n + c.variant.price, 0);
  const free = full ? Math.min(...items.map((c) => c.variant.price)) : 0;
  const price = compare - free;

  const add = async () => {
    if (!full) {
      setError(`Pick ${slots - items.length} more`);
      return;
    }
    setError('');
    await commerce.addLines(items.map((c) => ({ variantId: c.variant.id, quantity: 1, bundleId })));
    setPicked([]);
    openCart();
  };

  useEffect(() => {
    $buybox.set({ title, subtitle: `${items.length} / ${slots} PICKED`, price, available: full, addLabel: addText });
    buyboxActions.add = add;
  });

  console.log(cards);

  return (
    <div class="shop-b3g1__builder">
      <div class="shop-b3g1__slots" aria-label="Bundle slots">
        {Array.from({ length: slots }, (_, i) => {
          const c = items[i];
          const isFree = i === slots - 1;
          return (
            <div
              key={i}
              class={`shop-b3g1__slot${c ? ' shop-b3g1__slot--filled' : ' shop-b3g1__slot--empty'}${isFree ? ' shop-b3g1__slot--free' : ''}`}
              role="group"
              aria-label={`Bundle slot ${i + 1}${isFree ? ' free' : ''}`}
            >
              <span class="shop-b3g1__slot-number">{i + 1}</span>
              <span class="shop-b3g1__slot-free-tag" hidden={!isFree}>FREE</span>
              <button type="button" class="shop-b3g1__slot-remove" hidden={!c} aria-label={`Remove item from slot ${i + 1}`} onClick={() => setPicked(picked.filter((_, k) => k !== i))}>
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M1 1l8 8M9 1L1 9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" /></svg>
              </button>
              <span class="shop-b3g1__slot-thumb" hidden={!c}>{c && <img class="shop-b3g1__slot-image" src={c.image} alt="" />}</span>
              <span class="shop-b3g1__slot-label" hidden={!c}>{c?.label}</span>
            </div>
          );
        })}
      </div>

      <p class="shop-b3g1__pick-label">{pickLabel}</p>

      <div class="shop-b3g1__catalog">
        {cards.map((c, i) => (
          <button
            key={c.label}
            type="button"
            class="shop-b3g1__card"
            disabled={!c.variant.available || full}
            aria-label={c.label}
            onClick={() => { setError(''); setPicked([...picked, i]); }}
          >
            <span class="shop-b3g1__card-media">
              {!c.variant.available && <span class="shop-b3g1__card-tag">Sold out</span>}
              <img class="shop-b3g1__card-image" src={c.image} alt={c.label} width={300} height={408} loading="lazy" />
            </span>
            <span class="shop-b3g1__card-label">
              {c.sublabel && <span class="shop-b3g1__card-sublabel">{c.sublabel}</span>}
              {c.label}
            </span>
          </button>
        ))}
      </div>

      <div class="shop-b3g1__price-row">
        <span class="shop-b3g1__price-label">{priceLabel}</span>
        <span class="shop-b3g1__price-values">
          <span class="shop-b3g1__price-compare" hidden={!full || free === 0}>{money(compare)}</span>
          <span class="shop-b3g1__price-value">{money(price)}</span>
        </span>
      </div>

      <div class="shop-b3g1__actions">
        <button type="button" class="shop-product__add-btn shop-b3g1__add-btn" disabled={!full} onClick={add}>{addText}</button>
        <p class={`shop-b3g1__error${error ? '' : ' visually-hidden'}`} role="alert">{error}</p>
      </div>
      <div class="shop-product__footer-text">Duties and taxes included</div>
    </div>
  );
}
