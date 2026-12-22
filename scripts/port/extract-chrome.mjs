#!/usr/bin/env node
// Extracts the global chrome (restock bar, SAP nav, footer) into content/chrome/chrome.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'node-html-parser';
import { crawlSiteRoot } from './lib/source.mjs';
import { createContext } from './lib/context.mjs';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const site = crawlSiteRoot(process.argv);
const ctx = createContext({ root, site });
const doc = parse(readFileSync(join(site, 'index.html'), 'utf8'));
const clean = (s) => s.replace(/\s+/g, ' ').trim();

const bar = doc.querySelector('.sap-restock-bar');
const nav = [...doc.querySelectorAll('.sap-nav__link[data-nav-link]')]
  .filter((a) => a.getAttribute('data-nav-link') !== 'cart')
  .map((a) => ({
    id: a.getAttribute('data-nav-link'),
    label: clean(a.text).replace(/[()]/g, '').trim(),
    href: ctx.mapLink(a.getAttribute('href')),
  }));

const footerEl = doc.querySelector('.sap-footer');
const cols = footerEl.querySelectorAll('.sap-footer__columns > .sap-footer__column');
const link = (a) => ({ label: clean(a.text), href: ctx.mapLink(a.getAttribute('href')), external: a.getAttribute('target') === '_blank' });
const chrome = {
  announcement: bar ? { text: clean(bar.text), href: ctx.mapLink(bar.getAttribute('href')), enabled: true } : { enabled: false },
  nav,
  footer: {
    columns: [
      { links: cols[0].querySelectorAll(':scope > a.sap-footer__link').map(link) },
      { links: cols[1].querySelectorAll(':scope > a.sap-footer__link').map(link) },
    ],
    account: link(cols[2].querySelector(':scope > a.sap-footer__link')),
    regionSelector: true,
    credits: footerEl.querySelectorAll('.sap-footer__combined-link a').map(link),
    privacy: link(footerEl.querySelector('.sap-footer__privacy-wrapper a')),
    cookiesLabel: clean(footerEl.querySelector('.sap-footer__cookies-btn')?.text ?? 'COOKIES'),
    copyright: clean(footerEl.querySelector('.sap-footer__copyright').text),
  },
};
writeFileSync(join(root, 'content/chrome/chrome.json'), JSON.stringify(chrome, null, 2) + '\n');
console.log('content/chrome/chrome.json written', JSON.stringify(chrome).length, 'bytes');
