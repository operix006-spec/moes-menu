/** HTML around every static page: head, header, breadcrumbs, FAQ, sources and footer. */
import { SITE, esc, waLink } from './shared.mjs';
import * as ld from './schema.mjs';

const CART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';

export const NAV = {
  ar: [['/', 'الرئيسية'], ['/menu', 'المنيو'], ['/menu/burgers', 'البرجر'], ['/menu/sandwiches', 'الشاورما والساندويشات'], ['/menu/broasted', 'البروستد'], ['/menu/daily-meals', 'الوجبات اليومية'], ['/menu/tawasi', 'التواصي'], ['/subscriptions', 'اشتراك الوجبات'], ['/celiac', 'دليل السيلياك'], ['/gluten-free', 'ما هو الجلوتين'], ['/for-you', 'لمن طعامنا'], ['/faq', 'الأسئلة الشائعة'], ['/about', 'من نحن'], ['/contact', 'التواصل والموقع']],
  en: [['/en', 'Home'], ['/en/menu', 'Menu'], ['/en/shawarma', 'Shawarma and wraps'], ['/en/subscriptions', 'Meal plans'], ['/en/arabic-food-gluten-free', 'Arabic food guide'], ['/contact', 'Contact']]
};
// What people buy comes first, in the words they search for. The pages for developers are linked in English only.
const FOOD = {
  ar: [['/menu/burgers', 'برجر خالي من الجلوتين'], ['/menu/sandwiches', 'شاورما خالية من الجلوتين'], ['/menu/broasted', 'بروستد خالي من الجلوتين'], ['/menu/daily-meals', 'وجبات غداء يومية'], ['/menu/tawasi', 'تواصي وعزائم'], ['/subscriptions', 'اشتراك وجبات']],
  en: [['/en/menu', 'Gluten-free menu'], ['/en/shawarma', 'Gluten-free shawarma'], ['/en/subscriptions', 'Gluten-free meal plans'], ['/en/arabic-food-gluten-free', 'What Arabic food is GF?']]
};
const FOOT = {
  ar: [...NAV.ar.filter(([h]) => !FOOD.ar.some(([f]) => f === h)), ['/privacy', 'الخصوصية']],
  en: [['/en', 'Home'], ['/contact', 'Contact'], ['/privacy', 'Privacy'], ['/docs', 'API docs'], ['/mcp', 'MCP server']]
};

export function head(page, ctx, { css = '', preload = '', nodes = [] } = {}) {
  const url = SITE + page.path;
  const image = SITE + (ctx.share[page.image] || ctx.share.home);
  const alt = page.alternate;
  const jsonLinks = ['/', '/en', '/menu', '/en/menu', '/en/shawarma', '/subscriptions', '/en/subscriptions'].includes(page.path)
    ? `  <link rel="alternate" type="application/json" href="${SITE}/api/v1/menu" title="Menu JSON API v1">\n  <link rel="alternate" type="application/json" href="${SITE}/api/v1/subscriptions" title="Subscriptions JSON API v1">\n`
    : '';
  return `  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(page.title)}</title>
  <meta name="description" content="${esc(page.description)}">
  <link rel="canonical" href="${url}">
${alt ? `  <link rel="alternate" hreflang="ar" href="${SITE + alt.ar}">\n  <link rel="alternate" hreflang="en" href="${SITE + alt.en}">\n  <link rel="alternate" hreflang="x-default" href="${SITE + alt.ar}">\n` : ''}  <link rel="alternate" type="text/markdown" href="${SITE}${page.path === '/' ? '/index' : page.path}.md">
${jsonLinks}  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
  <meta name="theme-color" content="#063B29">
  <meta property="og:type" content="${page.type === 'Article' ? 'article' : 'website'}">
  <meta property="og:site_name" content="Moe's PureBite">
  <meta property="og:locale" content="${page.lang === 'en' ? 'en_US' : 'ar_JO'}">
  <meta property="og:title" content="${esc(page.social || page.title)}">
  <meta property="og:description" content="${esc(page.description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(page.h1.replace(/<[^>]+>/g, ''))}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(page.social || page.title)}">
  <meta name="twitter:description" content="${esc(page.description)}">
  <meta name="twitter:image" content="${image}">
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/assets/icons/icon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
${preload}${css}
${ld.ldScripts(nodes)}`;
}

export function nodesFor(page, ctx) {
  const isHome = page.path === '/' || page.path === '/en';
  const nodes = [
    ld.website(),
    ld.organization(ctx),
    ld.restaurant(ctx, { hasOffers: isHome }),
    ld.webPage(page, ctx)
  ];
  if (isHome) nodes.push(ld.homeOfferCatalog(ctx, page.path === '/en'));
  if (page.crumbs?.length) nodes.push(ld.breadcrumbs(page));
  if (page.type === 'Article') nodes.push(ld.article(page, ctx));
  if (page.menu) nodes.push(ld.menu(page, ctx, page.menu));
  if (page.service) nodes.push(ld.subscriptionService(ctx.content.plans, page.lang === 'en'));
  if (page.faq?.length) nodes.push(ld.faqPage(page));
  return nodes;
}

export function staticPage(page, ctx) {
  const en = page.lang === 'en';
  const b = ctx.business;
  const here = href => (href === page.path ? ' aria-current="page"' : '');
  const other = page.alternate || { ar: '/', en: '/en' };
  const faq = page.faq?.length ? `<section class="faq"><h2>${page.faqTitle || (en ? 'Common questions' : 'أسئلة شائعة')}</h2>
${page.faq.map(([q, a]) => `<details${page.path === '/faq' ? ' open' : ''}><summary><h3>${q}</h3></summary><p>${a}</p></details>`).join('\n')}</section>` : '';
  const sources = page.sources ? `<section class="src"><h2>${en ? 'Sources' : 'المصادر'}</h2><ul>${page.sources.map(([t, u]) => `<li><a href="${u}" rel="noopener"${en ? '' : ' lang="en" dir="ltr"'}>${t}</a></li>`).join('')}</ul></section>` : '';
  const crumbs = page.crumbs?.length ? `<nav class="crumbs" aria-label="${en ? 'Breadcrumb' : 'مسار الصفحة'}"><ol>${page.crumbs.map(([n, p]) => `<li><a href="${p}">${n}</a></li>`).join('')}<li aria-current="page">${page.short}</li></ol></nav>` : '<div class="crumbs"></div>';
  const ext = href => (/^https?:/.test(href) ? ' rel="noopener"' : '');
  return `<!DOCTYPE html>
<html lang="${page.lang}" dir="${en ? 'ltr' : 'rtl'}">
<head>
${head(page, ctx, { css: ctx.pagesCss[page.lang], preload: ctx.fontPreload[page.lang], nodes: page.noindex ? [] : nodesFor(page, ctx) })}
</head>
<body>
<a class="skip" href="#main">${en ? 'Skip to content' : 'انتقل إلى المحتوى'}</a>
<header class="top"><div class="top-in">
<div class="side"><details class="nav"><summary aria-label="${en ? 'Menu of pages' : 'قائمة الصفحات'}">☰</summary><nav aria-label="${en ? 'Main' : 'التنقل الرئيسي'}">${NAV[page.lang].map(([h, t]) => `<a href="${h}"${here(h)}>${t}</a>`).join('')}</nav></details></div>
<a class="brand" href="${en ? '/en' : '/'}" dir="ltr">Moe's PureBite</a>
<div class="side"><a class="round" href="${en ? other.ar : other.en}" hreflang="${en ? 'ar' : 'en'}" lang="${en ? 'ar' : 'en'}">${en ? 'عربي' : 'EN'}</a><a class="round" href="/#cart" aria-label="${en ? 'Cart' : 'السلة'}">${CART}<span class="count" hidden></span></a></div>
</div></header>
<main id="main">
${crumbs}
<div class="hero"><h1>${page.h1}</h1>
<p>${page.answer}</p>${page.actions?.length ? `
<div class="actions">${page.actions.map(([t, h, c]) => `<a class="btn${c ? ` ${c}` : ''}" href="${esc(h)}"${ext(h)}>${t}</a>`).join('')}</div>` : ''}</div>
${page.cards ? `<div class="cards">${page.body}</div>` : page.body}
${faq}
${sources}
</main>
<footer>
<nav class="flinks food" aria-label="${en ? 'Our food' : 'أقسام الأكل'}">${FOOD[page.lang].map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</nav>
<nav class="flinks" aria-label="${en ? 'Site links' : 'روابط الموقع'}">${FOOT[page.lang].map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</nav>
<p>${en ? 'Marj Al-Hamam, Amman, opposite Grape Village Hotel' : 'مرج الحمام، عمّان، مقابل فندق قرية العنب'}</p>
<p><a href="tel:${b.phoneE164}" dir="ltr">${b.phoneDisplay}</a> · <a href="${esc(waLink(b.whatsappNumber, en ? "Hello Moe's PureBite!" : "مرحباً Moe's PureBite!"))}" rel="noopener">${en ? 'WhatsApp' : 'واتساب'}</a> · <a href="${esc(b.instagramUrl)}" rel="noopener">${en ? 'Instagram' : 'إنستغرام'}</a> · <a href="${esc(b.facebookUrl)}" rel="noopener">${en ? 'Facebook' : 'فيسبوك'}</a></p>
<p>© ${ctx.year} Moe's PureBite. ${en ? 'Powered by' : 'بدعم من'} <a href="https://www.operixsys.online/" rel="noopener">Operix</a></p>
</footer>
<script>${ctx.pagesJs}</script>
<script defer src="/_vercel/insights/script.js"></script>
</body>
</html>
`;
}
