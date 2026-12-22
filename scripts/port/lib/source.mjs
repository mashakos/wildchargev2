// Resolves the crawled mirror's site root (…/sapgoodenergy-site/sapgoodenergy.com).
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export function crawlSiteRoot(argv = process.argv) {
  const i = argv.indexOf('--source');
  const base = resolve(i > -1 ? argv[i + 1] : process.env.SAP_CRAWL_DIR ?? '../crawlee/my-crawler/sapgoodenergy-site');
  const site = existsSync(join(base, 'index.html')) ? base : join(base, 'sapgoodenergy.com');
  if (!existsSync(join(site, 'index.html'))) throw new Error(`Mirror not found at ${site} (pass --source or SAP_CRAWL_DIR)`);
  return site;
}
export function crawlRoot(argv = process.argv) {
  return resolve(crawlSiteRoot(argv), '..');
}
