/**
 * Checks the built site before it is published:  npm run verify:seo
 * Fails when a page, a photo, a link, a price or an AI file is missing or broken.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { SITE_URL, INDEXNOW_KEY } from '../lib/catalog.js';
import { PAGES } from '../lib/pages.js';
import { GET as getMenu, POST as postMenu } from '../api/menu.js';
import { GET as getSubs } from '../api/subscriptions.js';
import { GET as getNotFound } from '../api/not-found.js';
import { POST as postMcp } from '../api/mcp.js';
import proxy from '../proxy.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFile(path.join(root, rel), 'utf8');
const exists = rel => fs.stat(path.join(root, rel)).then(s => s.isFile(), () => false);
const problems = [];
let checks = 0;
const check = (ok, text) => { checks++; if (!ok) problems.push(text); };
const fileOf = p => (p === '/' ? 'index' : p.slice(1));

// ------------------------------------------------------------------ 1. pages
const titles = new Map();
const descriptions = new Map();
const sitemap = await read('sitemap.xml');
const llms = await read('llms.txt');
const htmlOf = {};
for (const p of PAGES) htmlOf[p] = await read(`${fileOf(p)}.html`).catch(() => '');

for (const p of PAGES) {
  const html = htmlOf[p];
  if (!html) { check(false, `${p}: page file is missing`); continue; }
  const { document: d } = new JSDOM(html).window;
  const meta = n => d.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.content || '';
  const title = d.title;
  const description = meta('description');
  check(title.length >= 20 && title.length <= 70, `${p}: title has ${title.length} characters (20 to 70)`);
  check(description.length >= 80 && description.length <= 170, `${p}: description has ${description.length} characters (80 to 170)`);
  check(!titles.has(title), `${p}: same title as ${titles.get(title)}`);
  check(!descriptions.has(description), `${p}: same description as ${descriptions.get(description)}`);
  titles.set(title, p);
  descriptions.set(description, p);
  check(d.querySelectorAll('h1').length === 1, `${p}: ${d.querySelectorAll('h1').length} h1 headings`);
  check(d.documentElement.lang === (p.startsWith('/en') || ['/docs', '/mcp'].includes(p) ? 'en' : 'ar'), `${p}: wrong page language ${d.documentElement.lang}`);
  check(d.querySelector('link[rel="canonical"]')?.href === `${SITE_URL}${p === '/' ? '/' : p}`, `${p}: wrong canonical link`);
  for (const n of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) check(meta(n), `${p}: ${n} is missing`);
  check(d.querySelectorAll('link[rel="alternate"][hreflang]').length >= 1, `${p}: hreflang is missing`);
  if (p === '/') {
    check(meta('msvalidate.01') === 'A5B49598E9CA2256E07FFDBEF01A56ED', '/: msvalidate.01 is missing');
    check(!!d.querySelector('a[href="/docs"]'), '/: missing homepage link to /docs');
    check(![...d.querySelectorAll('h2')].some(h => /Admin Login/i.test(h.textContent)), '/: hidden Admin Login h2 in public DOM');
  }
  check(await exists(meta('og:image').replace(SITE_URL, '').slice(1)), `${p}: share picture is missing`);
  check(!/noindex/.test(meta('robots')), `${p}: hidden from search engines`);
  check(!/user-scalable=no|maximum-scale=1/.test(meta('viewport')), `${p}: zoom is blocked`);
  check(!/\{\{\w+\}\}|undefined|\[object Object\]|NaN/.test(d.body.textContent.replace(/\s+/g, ' ')), `${p}: leftover placeholder text`);

  const blocks = [...d.querySelectorAll('script[type="application/ld+json"]')];
  check(blocks.length === 1, `${p}: expected 1 unified JSON-LD @graph block, got ${blocks.length}`);
  for (const b of blocks) {
    try {
      const ld = JSON.parse(b.textContent);
      const types = new Set((ld['@graph'] || []).flatMap(n => (Array.isArray(n['@type']) ? n['@type'] : [n['@type']])));
      check(ld['@context'] === 'https://schema.org' && Array.isArray(ld['@graph']) && types.has('Organization') && types.has('Restaurant'), `${p}: structured data missing @graph Organization/Restaurant`);
      if (p === '/' || p === '/en') check(types.has('OfferCatalog'), `${p}: missing OfferCatalog in @graph`);
      if (p === '/subscriptions' || p === '/en/subscriptions') check(types.has('Service'), `${p}: missing Service in @graph`);
    } catch { check(false, `${p}: structured data is not valid JSON`); }
  }

  // Every photo has a description, a size and a real file behind it
  for (const img of d.querySelectorAll('img')) {
    const src = img.getAttribute('src') || img.dataset.src || '';
    check(img.hasAttribute('alt'), `${p}: photo without alt text: ${src}`);
    if (!src || src.startsWith('data:')) continue;
    check(img.hasAttribute('width') && img.hasAttribute('height'), `${p}: photo without a size: ${src}`);
    if (src.startsWith('/api/') || /^https?:/.test(src)) continue;
    check(await exists(src.replace(/^\//, '').replace(/\?.*$/, '')), `${p}: PHOTO FILE MISSING: ${src}`);
    for (const part of (img.getAttribute('srcset') || img.dataset.srcset || '').split(',').filter(Boolean)) {
      check(await exists(part.trim().split(' ')[0].slice(1)), `${p}: PHOTO FILE MISSING: ${part.trim()}`);
    }
  }
  // Every internal link leads somewhere
  for (const a of d.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href');
    if (/^(https?:|tel:|mailto:|#)/.test(href)) continue;
    const target = href.split(/[#?]/)[0].replace(/(.)\/$/, '$1') || p;
    check(PAGES.includes(target) || target.startsWith('/api/') || await exists(target.slice(1)), `${p}: broken link ${href}`);
    const anchor = href.split('#')[1];
    if (anchor && target === p && !/^(home|menu|about|cart|admin|order)/.test(anchor)) check(d.getElementById(anchor), `${p}: link to a missing section #${anchor}`);
  }
  for (const s of d.querySelectorAll('script[src],link[rel="stylesheet"],link[rel="preload"],link[rel~="icon"]')) {
    const u = (s.getAttribute('src') || s.getAttribute('href') || '').replace(/\?.*$/, '');
    if (u.startsWith('/') && !u.startsWith('/_vercel/')) check(await exists(u.slice(1)), `${p}: file missing: ${u}`);
  }
  check(sitemap.includes(`<loc>${SITE_URL}${p}</loc>`), `${p}: not in sitemap.xml`);
  check(llms.includes(`${SITE_URL}${p === '/' ? '/' : p}`), `${p}: not in llms.txt`);
  check((await read(`${fileOf(p)}.md`).catch(() => '')).length > 200, `${p}: Markdown copy is missing`);
}

// ------------------------------------------------------------------ 2. every dish keeps its photo
const menu = JSON.parse(await read('data/menu.json'));
const bundle = await read((htmlOf['/'].match(/\/assets\/build\/home\.\w+\.js/) || ['/none'])[0].slice(1)).catch(() => '');
check(menu.business?.legalName === 'شركة كرمنا الأردني لتوريد الأطعمة', 'menu.json: legalName mismatch');
check(menu.business?.address?.streetAddress?.includes('12 Princess Taghrid Mohammad St.') && menu.business?.address?.postalCode === '11732', 'menu.json: unified NAP streetAddress/postalCode missing');
check(menu.products.length >= 30, `Only ${menu.products.length} dishes in the menu`);
for (const dish of menu.products) {
  const image = String(dish.image || dish.imageUrl || '');
  if (image.includes('/api/product-image')) check(bundle.includes(`api/product-image?id=${dish.id}`), `${dish.id}: no saved copy of its photo`);
  else check(image && await exists(image.replace(SITE_URL, '').replace(/^\//, '').replace(/\?.*$/, '')), `${dish.id}: PHOTO FILE MISSING: ${image}`);
}

// ------------------------------------------------------------------ 3. files for search engines and AI assistants
for (const f of ['404.html', 'robots.txt', 'llms-full.txt', 'favicon.ico', 'BingSiteAuth.xml', `${INDEXNOW_KEY}.txt`]) check(await exists(f), `${f} is missing`);
for (const f of ['openapi.json', 'site.webmanifest', 'data/subscriptions.json', '.well-known/ai-plugin.json', '.well-known/mcp/server-card.json', '.well-known/api-catalog', '.well-known/ai-catalog.json', '.well-known/ard.json']) {
  try { JSON.parse(await read(f)); check(true); } catch { check(false, `${f} is missing or broken`); }
}
const aiCat = JSON.parse(await read('.well-known/ai-catalog.json'));
check(aiCat.specVersion && aiCat.entries?.every(e => e.identifier && e.type && !!e.url !== !!e.data && e.representativeQueries?.length >= 2), 'ai-catalog.json does not follow the ARD format');
const ard = JSON.parse(await read('.well-known/ard.json'));
check(ard.specVersion === '0.91' && ard.entries?.length >= 2 && ard.entries.every(e => e.identifier && e.type && e.url && e.representativeQueries?.length >= 2), 'ard.json does not follow ARD 0.91');
check(llms.includes('/.well-known/ard.json'), 'llms.txt missing link to /.well-known/ard.json');
check((await read('llms-full.txt')).includes('Developer API & MCP Appendix'), 'llms-full.txt missing Developer API & MCP Appendix');
check(/noindex/.test(await read('404.html')), '404.html can be indexed');

// ------------------------------------------------------------------ 4. data service, MCP server and Markdown delivery
const url = p => `${SITE_URL}${p}`;
const burgers = await getMenu(new Request(url('/api/menu?category=burgers')));
check(burgers.status === 200 && (await burgers.json()).totalProducts >= 3, '/api/menu does not return the burgers');
check((await getMenu(new Request(url('/api/menu?category=nope')))).status === 400, '/api/menu accepts a wrong category');
check(postMenu().status === 405, '/api/menu accepts POST');
check(getNotFound(new Request(url('/api/v1/missing'))).status === 404, 'missing API address is not 404');
check(Object.keys((await (await getSubs(new Request(url('/api/subscriptions')))).json()).pricing || {}).length > 0, '/api/subscriptions has no prices');
const rpc = async (method, params) => (await (await postMcp(new Request(url('/api/mcp'), {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
}))).json()).result;
check((await rpc('tools/list')).tools.length === 5, 'MCP server does not list 5 tools');
check((await rpc('tools/call', { name: 'search_menu', arguments: { query: 'zinger' } })).structuredContent.count >= 2, 'MCP search does not find the zinger dishes');
const ask = (p, accept) => proxy(new Request(url(p), { headers: { Accept: accept } }));
for (const p of PAGES) check((ask(p, 'text/markdown').headers.get('x-middleware-rewrite') || '').endsWith(`/${fileOf(p)}.md`), `${p}: Markdown request is not answered`);
check(!ask('/', 'text/html,*/*').headers.get('x-middleware-rewrite'), 'browsers receive Markdown');
check(ask('/no-such-page', 'text/markdown').status === 404, 'unknown page in Markdown is not 404');

if (problems.length) {
  console.error(`${problems.length} problem(s) in ${checks} checks:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`All ${checks} checks passed: ${PAGES.length} pages, ${menu.products.length} dishes with photos.`);
process.exit(0);
