// JSON-LD builders. Product data comes from the content file (title + description body) and the
// build-time fallback pricing JSON (price, currency, availability) — no live data.
import type { Product } from '../schemas/content.ts';
import { priceFor } from '../pricing.ts';

export const markdownToPlainText = (md: string) =>
  md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/[*_`>]+/g, '')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

interface ProductLdInput {
  product: Product;
  body: string;
  url: URL;
  images: URL[];
  brand: string;
  rating?: { ratingValue: number; ratingCount: number; bestRating: number; worstRating: number } | null;
}

export function productJsonLd({ product, body, url, images, brand, rating }: ProductLdInput) {
  const description = markdownToPlainText(body).slice(0, 5000) || product.seo.description;
  const offers = product.variants.map((v) => {
    const p = priceFor(v.id);
    const price = p?.price ?? v.price;
    const available = p?.available ?? v.available;
    const offerUrl = new URL(url);
    if (product.variants.length > 1) offerUrl.searchParams.set('variant', v.id);
    return {
      '@type': 'Offer',
      sku: v.sku ?? undefined,
      name: product.variants.length > 1 ? `${product.title} – ${v.title}` : product.title,
      price: (price / 100).toFixed(2),
      priceCurrency: 'GBP',
      availability: available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      url: offerUrl.toString(),
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url.toString()}#product`,
    name: product.title,
    description,
    url: url.toString(),
    image: images.map((i) => i.toString()),
    brand: { '@type': 'Brand', name: brand },
    category: product.productType,
    sku: product.variants.length === 1 ? product.variants[0].sku ?? undefined : undefined,
    offers:
      offers.length === 1
        ? offers[0]
        : {
            '@type': 'AggregateOffer',
            priceCurrency: 'GBP',
            lowPrice: Math.min(...offers.map((o) => Number(o.price))).toFixed(2),
            highPrice: Math.max(...offers.map((o) => Number(o.price))).toFixed(2),
            offerCount: offers.length,
            offers,
          },
    ...(rating && rating.ratingCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: rating.ratingValue,
            reviewCount: rating.ratingCount,
            bestRating: rating.bestRating,
            worstRating: rating.worstRating,
          },
        }
      : {}),
  };
}

export function breadcrumbJsonLd(items: { name: string; url: URL }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url.toString() })),
  };
}

export function organizationJsonLd(input: { name: string; url: URL; logo?: URL; sameAs: string[] }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: input.name,
    url: input.url.toString(),
    ...(input.logo ? { logo: input.logo.toString() } : {}),
    sameAs: input.sameAs,
  };
}

export function websiteJsonLd(input: { name: string; url: URL }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: input.name,
    url: input.url.toString(),
  };
}
