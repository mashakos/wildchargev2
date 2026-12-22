import { useStore } from '@nanostores/preact';
import { $buybox } from '../../stores/buybox';
import { $region } from '../../stores/region';
import { formatMoney } from '../../lib/money';

/** Mirror: `.shop-product__price` (merch / bundles). Follows the selected variant and the region currency. */
export default function BuyBoxPrice({ initial }: { initial: number }) {
  const box = useStore($buybox);
  const region = useStore($region);
  return <div class="shop-product__price">{formatMoney(box?.price ?? initial, region)}</div>;
}
