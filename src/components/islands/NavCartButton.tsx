import { useStore } from '@nanostores/preact';
import { $cartCount, openCart } from '../../stores/cart';

/** Mirror: `.sap-nav__cart-btn` — shows the live item count and opens the cart drawer. */
export default function NavCartButton() {
  const count = useStore($cartCount);
  return (
    <button type="button" class="sap-nav__link sap-nav__cart-btn" data-nav-link="cart" aria-label="Open cart" onClick={openCart}>
      <span class="sap-nav__text sap-nav__cart-count">{count}</span>
    </button>
  );
}
