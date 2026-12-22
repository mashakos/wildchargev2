import { useStore } from '@nanostores/preact';
import { $cartCount, openCart } from '../../stores/cart';

/** Header cart icon + count. Hydrated with client:idle; count comes from localStorage. */
export default function CartButton() {
  const count = useStore($cartCount);
  return (
    <button
      type="button"
      onClick={openCart}
      class="relative inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-bold uppercase hover:bg-cloud"
      aria-label={`Open cart, ${count} item${count === 1 ? '' : 's'}`}
      aria-haspopup="dialog"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M6 7h12l-1 13H7L6 7Z" />
        <path d="M9 7a3 3 0 0 1 6 0" />
      </svg>
      <span class="hidden sm:inline">Cart</span>
      <span
        class="inline-flex min-w-5 items-center justify-center rounded-full bg-maple px-1.5 text-xs leading-5 text-white"
        aria-hidden="true"
      >
        {count}
      </span>
    </button>
  );
}
