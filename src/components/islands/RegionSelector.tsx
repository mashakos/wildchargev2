import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { $region, registerRegions } from '../../stores/region';
import { commerce } from '../../lib/commerce';
import type { Region } from '../../lib/schemas/content';

interface Props {
  regions: Region[];
}

/**
 * Mirror: the footer region dropdown (`.sap-footer__region*`). Defaults to GBP; state lives in nanostores.
 * TODO(shopify): the original posts a localization form to Shopify — see src/stores/region.ts.
 */
export default function RegionSelector({ regions }: Props) {
  const region = useStore($region);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => registerRegions(regions), []);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => root.current && !root.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('click', off);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('click', off);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div class="sap-footer__region" ref={root}>
      <button
        type="button"
        class="sap-footer__link sap-footer__region-btn"
        id="sap-region-btn"
        aria-expanded={open}
        aria-controls="sap-region-dropdown"
        onClick={() => setOpen(!open)}
      >
        {region.name.toUpperCase()}
        <span class="sap-footer__caret">
          <svg viewBox="0 0 14 14" width="14" height="14" fill="none" aria-hidden="true">
            <path d="M3 5l4 4 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
      </button>
      <div class="sap-footer__region-dropdown" id="sap-region-dropdown" hidden={!open}>
        <ul class="sap-footer__region-list" role="listbox">
          {regions.map((r) => (
            <li
              key={r.code}
              class={`sap-footer__region-item${r.code === region.code ? ' sap-footer__region-item--active' : ''}`}
              role="option"
              aria-selected={r.code === region.code}
              data-value={r.code}
            >
              <button
                type="button"
                class="sap-footer__region-option"
                data-country-code={r.code}
                onClick={() => {
                  commerce.setCountry(r.code);
                  setOpen(false);
                }}
              >
                {r.name.toUpperCase()}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
