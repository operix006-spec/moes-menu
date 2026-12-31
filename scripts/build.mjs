/**
 * Builds the whole site from the restaurant's live data:  npm run build:site
 * Reads the public tables only. Writes the pages, light images, icons, Markdown copies and AI files.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';
import { SITE_URL, INDEXNOW_KEY, SUPABASE_URL, SUPABASE_ANON_KEY } from '../lib/catalog.js';
import { loadData } from './site/data.mjs';
import { buildImages } from './site/images.mjs';
import { buildContent } from './site/content.mjs';
import { buildApps } from './site/app-pages.mjs';
import { staticPage } from './site/layout.mjs';
import { toMarkdown } from './site/markdown.mjs';
import * as agents from './site/agents.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(root, ...p);
const out = async (rel, text) => { await fs.mkdir(path.dirname(at(rel)), { recursive: true }); await fs.writeFile(at(rel), text); };
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Amman' }).format(new Date());

const { raw, catalog } = await loadData();
const { images, dishes, slides, slidesSmall, subHeroSmall, share } = await buildImages(root, raw);

// Map used in the browser: original photo -> light version
const imageMap = { ...images };
for (const p of raw.products) if (String(p.image || '').startsWith('data:') && dishes[p.id]) imageMap[`api/product-image?id=${p.id}`] = dishes[p.id].card;

// ---------------------------------------------------------------- styles of the static pages
const min = async (text, loader) => (await transform(text, { loader, minify: true, charset: 'utf8' })).code.trim();
const faces = (await fs.readFile(at('assets/css/fonts.css'), 'utf8')).match(/@font-face\s*\{[^}]+\}/g);
// Reading pages: a font that comes late waits for the next page, so the text never jumps while reading
const pick = (...names) => faces.filter(f => names.some(n => f.includes(n))).map(f => f.replace(/font-display:\s*swap/, 'font-display: optional')).join('\n');
const pages = await fs.readFile(at('assets/css/pages.css'), 'utf8');
const font = f => `  <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/${f}.woff2" crossorigin>\n`;
const jakarta = 'plus-jakarta-sans-latin';
const pagesCss = {
  ar: `  <style>${await min(`${pick('tajawal-arabic-400', 'tajawal-latin-400', 'tajawal-arabic-700', 'tajawal-latin-700', jakarta)}\n${pages}`, 'css')}</style>`,
  en: `  <style>${await min(`${pick(jakarta, 'tajawal-arabic-700')}\n${pages}`, 'css')}</style>`
};
const pagesJs = await min((await fs.readFile(at('assets/js/pages.js'), 'utf8')).replace('__DB__', SUPABASE_URL).replace('__KEY__', SUPABASE_ANON_KEY), 'js');

const ctx = {
  ...catalog, root, raw, images, imageMap, dishes, slides, slidesSmall, subHeroSmall, share, pagesCss, pagesJs,
  built: new Set(),
  year: today.slice(0, 4),
  fontPreload: {
    ar: font('tajawal-arabic-400-normal') + font('tajawal-arabic-700-normal'),
    home: font('tajawal-arabic-400-normal') + font('tajawal-arabic-800-normal'),
    en: font(jakarta),
    sub: font('tajawal-arabic-400-normal') + font('cairo-arabic-800-normal')
  }
};
ctx.content = buildContent(ctx);

// ---------------------------------------------------------------- dates: a page is "modified" only when its words change
const datesFile = 'data/lastmod.json';
const dates = await fs.readFile(at(datesFile), 'utf8').then(JSON.parse, () => ({}));
const stamp = (page, words) => {
  const h = crypto.createHash('sha1').update(words.replace(/(src|href)="\/assets\/[^"]*"/g, '')).digest('hex').slice(0, 12);
  if (dates[page.path]?.hash !== h) dates[page.path] = { hash: h, date: today };
  page.modified = dates[page.path].date;
};
for (const p of ctx.content.pages) stamp(p, [p.title, p.description, p.h1, p.answer, p.body, JSON.stringify(p.faq)].join('\n'));

let apps;
for (let pass = 0; pass < 2; pass++) { // the second pass prints the final dates
  apps = await buildApps(ctx);
  if (pass) break;
  for (const a of [apps.home, apps.sub]) stamp(a.page, a.html.replace(/^[\s\S]*<body/, '').replace(/<script[\s\S]*?<\/script>/g, ''));
  ctx.content.subscription.modified = apps.sub.page.modified;
  ctx.homeModified = apps.home.page.modified;
}

// ---------------------------------------------------------------- write pages and their Markdown copies
const all = [
  { page: apps.home.page, file: 'index', html: apps.home.html, main: '[data-prerendered]' },
  { page: apps.sub.page, file: 'subscriptions', html: apps.sub.html },
  ...ctx.content.pages.map(page => ({ page, file: page.path.slice(1), html: staticPage(page, ctx) }))
];
const md = {};
await Promise.all(all.map(async ({ page, file, html, main }) => {
  md[page.path] = toMarkdown(html, page, main);
  await out(`${file}.html`, html);
  await out(`${file}.md`, md[page.path]);
}));

const missing = staticPage({
  lang: 'ar', path: '/404', image: 'home', short: '404', noindex: true, crumbs: [],
  title: "الصفحة غير موجودة | Moe's PureBite", description: 'هذه الصفحة غير موجودة. ارجع إلى المنيو أو الصفحة الرئيسية.',
  h1: 'هذه الصفحة غير موجودة',
  answer: 'ربما تغيّر الرابط أو كُتب خطأ. جرّب واحداً من هذه الروابط.',
  actions: [['المنيو', '/menu', 'main'], ['الصفحة الرئيسية', '/', ''], ['الاشتراكات', '/subscriptions', '']], body: ''
}, ctx).replace(/\s*<link rel="(canonical|alternate)"[^>]*>/g, '').replace('content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"', 'content="noindex"');

const list = all.map(a => a.page);
const byPath = ['/', '/menu', '/subscriptions'];
list.sort((a, b) => (byPath.indexOf(a.path) + 1 || 99) - (byPath.indexOf(b.path) + 1 || 99));
const { generatedAt, ...stable } = catalog; // the date of the last real change, so nothing is republished for no reason
await Promise.all([
  out('404.html', missing),
  out('lib/pages.js', `// Written by scripts/build.mjs: pages that have a Markdown copy\nexport const PAGES = ${JSON.stringify(list.map(p => p.path))};\n`),
  out('robots.txt', agents.robots()),
  out('sitemap.xml', agents.sitemap(list, ctx)),
  out('llms.txt', agents.llms(list, ctx)),
  out('llms-full.txt', [
    list.filter(p => !['/docs', '/mcp'].includes(p.path)).map(p => md[p.path].replace(/^---[\s\S]*?---\n\n/, '')).join('\n\n---\n\n'),
    '# Developer API & MCP Appendix\n\n' + list.filter(p => ['/docs', '/mcp'].includes(p.path)).map(p => md[p.path].replace(/^---[\s\S]*?---\n\n/, '')).join('\n\n---\n\n')
  ].join('\n\n---\n\n')),
  out('openapi.json', agents.openApi()),
  out('site.webmanifest', agents.manifest()),
  out('.well-known/ai-plugin.json', agents.aiPlugin()),
  out('.well-known/mcp/server-card.json', agents.serverCard()),
  out('.well-known/api-catalog', agents.apiCatalog()),
  out('.well-known/ai-catalog.json', agents.ardCatalog()),
  out('.well-known/ard.json', agents.ardCatalog()),
  out(`${INDEXNOW_KEY}.txt`, INDEXNOW_KEY),
  out(datesFile, `${JSON.stringify(dates, null, 2)}\n`),
  out('data/menu.json', `${JSON.stringify({ generatedAt: dates['/menu'].date, business: stable.business, categories: stable.categories, products: stable.products }, null, 1)}\n`),
  out('data/subscriptions.json', `${JSON.stringify({ generatedAt: dates['/subscriptions'].date, business: stable.business, pricing: stable.subscriptions.pricing, dailySchedule: stable.subscriptions.dailySchedule, mealLibrary: stable.subscriptions.mealLibrary }, null, 1)}\n`)
]);

const proxyFile = await fs.readFile(at('proxy.js'), 'utf8');
await out('proxy.js', proxyFile.replace(/const KNOWN = new Set\(\[.*?\]\);/, () => `const KNOWN = new Set(${JSON.stringify(list.map(p => p.path))});`));

// Old bundles are not needed any more
for (const f of await fs.readdir(at('assets/build'))) if (!ctx.built.has(f)) await fs.rm(at('assets/build', f));

console.log(`Built ${all.length} pages for ${SITE_URL}: ${catalog.products.length} dishes, ${Object.keys(images).length} light photos.`, apps.sizes);
