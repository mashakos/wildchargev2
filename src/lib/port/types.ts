// Shared types for ported sections.
import type { CollectionEntry } from 'astro:content';

export interface SectionData {
  _template: string;
  id: string;
  _wrapper?: { tag: string; id: string; class: string };
  [key: string]: unknown;
}

export interface PageContext {
  /** template key, e.g. "index", "product--sap-drink-mix", "collection--fuel", "page--why-wildcharge" */
  key: string;
  route: string;
  kind: 'home' | 'product' | 'collection' | 'page';
  product?: CollectionEntry<'products'>;
  collection?: CollectionEntry<'collections'>;
}

/** Props every section component receives (plus its own extracted fields). */
export interface SectionProps<T = Record<string, unknown>> {
  section: SectionData & T;
  page: PageContext;
  index: number;
}
