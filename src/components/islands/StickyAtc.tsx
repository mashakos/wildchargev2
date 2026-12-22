import { useEffect, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { $buybox, buyboxActions } from '../../stores/buybox';
import { $region } from '../../stores/region';
import { formatMoney } from '../../lib/money';

interface Props {
  mode: 'always' | 'mobile';
  title: string;
  subtitle: string;
  price: number;
  addLabel: string;
  /** selector of the buy-box add button; the bar shows once it has scrolled out of view */
  watch?: string;
}

/**
 * Mirror: `.mobile-sticky-atc` (the original is a Shopify app block). Slides up when the main add-to-cart
 * button leaves the viewport and mirrors the current selection + price.
 */
export default function StickyAtc({ mode, title, subtitle, price, addLabel, watch = '.shop-product__add-btn, .sap-restock-btn' }: Props) {
  const box = useStore($buybox);
  const region = useStore($region);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = document.querySelector(watch);
    if (!target) return;
    const io = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(target);
    return () => io.disconnect();
  }, [box?.available]);

  return (
    <div class={`mobile-sticky-atc mobile-sticky-atc--mode-${mode}${visible ? ' is-visible' : ''}`} aria-hidden={!visible}>
      <div class="mobile-sticky-atc__summary">
        <span class="mobile-sticky-atc__title">{box?.title ?? title}</span>
        <span class="mobile-sticky-atc__subtitle">{box?.subtitle ?? subtitle}</span>
        <span class="mobile-sticky-atc__price">{formatMoney(box?.price ?? price, region)}</span>
      </div>
      <button
        type="button"
        class="mobile-sticky-atc__button"
        tabIndex={visible ? 0 : -1}
        disabled={box ? !box.available : false}
        onClick={() => buyboxActions.add()}
      >
        {box?.available === false ? 'SOLD OUT' : (box?.addLabel ?? addLabel)}
      </button>
    </div>
  );
}
