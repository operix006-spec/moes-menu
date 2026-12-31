/**
 * The home page and the subscriptions page are interactive apps.
 * Here the same code that runs in the browser runs once at build time (jsdom), so visitors, Google
 * and AI assistants receive a complete page, and the app takes over without redrawing it.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { JSDOM } from 'jsdom';
import { PurgeCSS } from 'purgecss';
import { transform } from 'esbuild';
import { esc, hour, waLink, jod } from './shared.mjs';
import { head, nodesFor } from './layout.mjs';
import { website, subscriptionService } from './schema.mjs';

const JS = ['i18n', 'supabaseClient', 'store', 'customer', 'subscriptions', 'app'];
const JS_SUB = ['supabaseClient', 'store', 'subscriptions'];
const hash = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 8);

async function bundle(ctx, name, ext, text) {
  const { code } = await transform(text, { loader: ext, minify: true, legalComments: 'none', charset: 'utf8', target: ext === 'js' ? 'es2020' : undefined });
  const file = `assets/build/${name}.${hash(code)}.${ext}`;
  await fs.writeFile(path.join(ctx.root, file), code);
  ctx.built.add(path.basename(file));
  return { url: `/${file}`, code };
}

// Same result on Windows and Linux: one kind of line ending, pictures in a fixed order
const read = async (ctx, rel) => (await fs.readFile(path.join(ctx.root, rel), 'utf8')).replace(/\r\n/g, '\n');
const imageList = ctx => `var MOE_IMAGES=${JSON.stringify(Object.fromEntries(Object.entries(ctx.imageMap).sort(([a], [b]) => (a < b ? -1 : 1))))};`;

async function critical(html, css, safelist = []) {
  const [r] = await new PurgeCSS().purge({
    content: [{ raw: html.replace(/<style[\s\S]*?<\/style>/g, ''), extension: 'html' }],
    css: [{ raw: css }],
    keyframes: true,
    variables: false,
    fontFace: false,
    safelist: { standard: ['html', 'body', ...safelist] },
    defaultExtractor: c => c.match(/[\w-/:%.]+(?<!:)/g) || []
  });
  return (await transform(r.css, { loader: 'css', minify: true, charset: 'utf8' })).code;
}

const asyncCss = url => `  <!-- everything on this page is styled above; the full file covers menus, pop-ups and other views -->
  <link rel="stylesheet" href="${url}" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="${url}"></noscript>`;

async function browser(ctx, html, files, url) {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.fetch = (u, o) => fetch(u, o && { headers: o.headers });
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.console.warn = () => {};
  w.document.addEventListener = new Proxy(w.document.addEventListener, { apply: (f, t, a) => (a[0] === 'DOMContentLoaded' ? undefined : Reflect.apply(f, t, a)) });
  const code = [imageList(ctx), ...await Promise.all(files.map(f => read(ctx, `assets/js/${f}.js`)))].join('\n;\n');
  w.eval(code);
  await w.MoeStore.dataReady;
  if (!w.MoeStore.isLoaded) throw new Error('The live data did not load, the pages were not built.');
  return { dom, w };
}

export async function buildApps(ctx) {
  const { business: b, content } = ctx;
  await fs.mkdir(path.join(ctx.root, 'assets/build'), { recursive: true });
  const js = async names => [imageList(ctx), ...await Promise.all(names.map(f => read(ctx, `assets/js/${f}.js`)))].join('\n;\n');
  const [fonts, cairo, main, customer, sub] = await Promise.all(['fonts', 'fonts-cairo', 'main', 'customer', 'subscriptions'].map(f => read(ctx, `assets/css/${f}.css`)));
  const logo = ctx.images['assets/images/logo_new.jpg'];
  // The subscriptions page mixes two fonts: neighbouring weights share one file, so phones download half as much
  const weights = { 'cairo-arabic-400': '400 500', 'cairo-arabic-700': '600 700', 'cairo-arabic-800': '800 900', 'tajawal-arabic-400': '400 500', 'tajawal-arabic-700': '600 700', 'tajawal-arabic-800': '800 900', 'tajawal-latin-400': '400 500', 'tajawal-latin-700': '600 900', 'plus-jakarta': '200 800' };
  const subFonts = `${cairo}\n${fonts}`.match(/@font-face\s*\{[^}]+\}/g).map(face => {
    const known = Object.keys(weights).find(k => face.includes(k));
    return known ? face.replace(/font-weight:[^;]+;/, `font-weight: ${weights[known]};`) : '';
  }).join('\n');

  const [homeJs, subJs, homeCss, subCss] = await Promise.all([
    js(JS).then(t => bundle(ctx, 'home', 'js', t)),
    js(JS_SUB).then(t => bundle(ctx, 'subscriptions', 'js', t)),
    bundle(ctx, 'home', 'css', [main, customer].join('\n')),
    bundle(ctx, 'subscriptions', 'css', [main, sub].join('\n'))
  ]);
  // The page is complete without JavaScript, so the app loads right after the first paint.
  // A tap that comes before the app is ready is kept and carried out once it is.
  const scripts = file => `  <script>(function (w, d) {
    var tapped, started;
    function start() {
      if (started) return;
      started = 1;
      ['${file.url}', '/_vercel/insights/script.js'].forEach(function (url, i) {
        var s = d.createElement('script');
        s.src = url;
        s.async = false;
        if (!i) s.onload = s.onerror = function () {
          d.removeEventListener('click', hold, true);
          if (tapped) { var el = tapped; tapped = 0; el.click(); }
        };
        d.body.appendChild(s);
      });
    }
    function hold(e) {
      var el = e.target.closest && e.target.closest('[onclick],a[href^="#"]');
      if (el) { e.preventDefault(); e.stopImmediatePropagation(); tapped = el; }
      start();
    }
    w.MOE_START_NOW = 1;
    d.addEventListener('click', hold, true);
    if (/route-other|lang-pending/.test(d.documentElement.className)) return start();
    try {
      new PerformanceObserver(function (list) {
        if (list.getEntriesByName('first-contentful-paint').length) setTimeout(start, 50);
      }).observe({ type: 'paint', buffered: true });
    } catch (e) {}
    w.addEventListener('load', function () { setTimeout(start, 1000); });
    ['scroll', 'pointerdown', 'keydown'].forEach(function (n) { w.addEventListener(n, start, { passive: true, once: true }); });
  })(window, document)</script>`;
  const fill = (tpl, values) => tpl.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in values ? values[k] : m));

  // ------------------------------------------------------------ home
  const { dom, w } = await browser(ctx, '<!DOCTYPE html><html lang="ar" dir="rtl"><body><main id="main-view-container"></main></body></html>', JS.filter(f => f !== 'app'), 'https://www.moespurebite.com/');
  const homeHtml = w.eval('CustomerApp.homeHtml()').trim();
  const probe = w.document.createElement('template');
  probe.innerHTML = homeHtml;
  const homePage = {
    lang: 'ar', path: '/', image: 'home', type: 'WebPage', short: 'الرئيسية', crumbs: [], modified: ctx.homeModified, alternate: { ar: '/', en: '/en' },
    title: "مطعم خالي من الجلوتين في عمّان — برجر وتواصي | Moe's PureBite",
    description: 'مطبخ Moe\'s PureBite في مرج الحمام، عمّان: أكل خالٍ 100% من الجلوتين وآمن للسيلياك. برجر، شاورما، بروستد، تواصي واشتراك وجبات. اطلب واتساب أو استلام.',
    h1: probe.content.querySelector('h1').textContent.replace(/\s+/g, ' ').trim(),
    faq: content.homeFaq.map(n => [w.i18n(`faq_q${n}`), w.i18n(`faq_a${n}`)])
  };
  const footerLinks = w.eval('CustomerApp.getFooterLinksHtml(true)');
  dom.window.close();

  const heroImg = /class="hero-image-col">\s*<img src="([^"]+)"/.exec(homeHtml)?.[1];
  const homeBody = fill(await read(ctx, 'src/index.html'), {
    HOME: probe.innerHTML,
    LOGO: logo[0],
    HOURS_BAR: `السبت إلى الخميس (${hour(b.workingHours.openTime)} – ${hour(b.workingHours.closeTime)})`,
    SCRIPTS: scripts(homeJs)
  });
  const guard = `  <script>(function(d,h){var l;try{l=localStorage.getItem('moe_lang')}catch(e){}if((h&&!/^#\\/?(home)?$/.test(h))||l==='en')d.classList.add('route-other')})(document.documentElement,location.hash)</script>\n`;
  const homeCritical = await critical(homeBody, [fonts, main, customer].join('\n'), ['route-other', 'data-prerendered']);
  const homeHead = head(homePage, ctx, {
    preload: `${heroImg ? `  <link rel="preload" as="image" href="${heroImg}" type="image/webp" fetchpriority="high">\n` : ''}${ctx.fontPreload.home}${guard}`,
    css: `  <style>${homeCritical}</style>\n${asyncCss(homeCss.url)}`,
    nodes: [website(), ...nodesFor(homePage, ctx)]
  });
  const homeOut = homeBody.replace('{{HEAD}}', () => homeHead);

  // ------------------------------------------------------------ subscriptions
  const page = content.subscription;
  const heroSub = ctx.images['assets/images/subscription_hero.jpg'];
  const slides = ctx.slides;
  const tpl = fill(await read(ctx, 'src/subscriptions.html'), {
    LOGO: logo[0],
    SUB_HERO: heroSub[0],
    SUB_ANSWER: '',
    WA_SUB: esc(waLink(b.whatsappNumber, 'مرحباً، أريد الاشتراك في وجبات Moe\'s PureBite الخالية من الجلوتين.')),
    SUB_MORE: page.more,
    FOOTER_LINKS: footerLinks,
    YEAR: String(ctx.year),
    SCRIPTS: scripts(subJs)
  });
  const live = await browser(ctx, tpl.replace('{{HEAD}}', '<title>x</title>'), JS_SUB, 'https://www.moespurebite.com/subscriptions');
  const lw = live.w;
  lw.__light = slides.map(s => ({ url: s[0] }));
  lw.__slider = ctx.raw.subscription.slider;
  lw.eval(`
    SubscriptionApp.state.lang = 'ar';
    SubscriptionApp.mergeRemoteConfig(MoeStore.getSubscriptionConfig());
    SubscriptionApp.mergeRemoteConfig({ slider: window.__light });
    document.getElementById('slider-track').dataset.slides = SubscriptionApp.slidesSignature(window.__slider);
    SubscriptionApp.applyLanguage();
    SubscriptionApp.render();
    document.getElementById('sub-all-weeks-grid').dataset.ready = SubscriptionApp._weeksHtml;
  `);
  lw.document.querySelectorAll('#slider-track img').forEach((img, i) => { img.width = slides[i][1]; img.height = slides[i][2];
    img.setAttribute('srcset', `${ctx.slidesSmall[i][0]} ${ctx.slidesSmall[i][1]}w, ${slides[i][0]} ${slides[i][1]}w`);
    img.setAttribute('sizes', '(max-width: 620px) 92vw, 560px');
    if (i === 0) { img.setAttribute('loading', 'eager'); img.setAttribute('fetchpriority', 'high'); }
    else for (const name of ['src', 'srcset']) { img.setAttribute(`data-${name}`, img.getAttribute(name)); img.removeAttribute(name); } // loaded right after the page opens
  });
  const hero = lw.document.querySelector('.sub-hero-food-img');
  const heroIsDefault = hero.getAttribute('src') === heroSub[0];
  const heroSet = `${ctx.subHeroSmall[0]} ${ctx.subHeroSmall[1]}w, ${heroSub[0]} ${heroSub[1]}w`;
  if (heroIsDefault) { hero.setAttribute('srcset', heroSet); hero.setAttribute('sizes', '(max-width: 900px) 92vw, 520px'); }
  page.h1 = lw.document.querySelector('h1').textContent.replace(/\s+/g, ' ').trim();
  page.answer = lw.document.querySelector('.sub-answer').textContent.trim();
  const heroNow = lw.document.querySelector('.sub-hero-food-img').getAttribute('src');
  const subBody = lw.document.body.outerHTML;
  live.dom.window.close();
  const subCritical = await critical(subBody, [subFonts, main, sub].join('\n'), ['lang-pending', 'ar-only', 'collapsed', 'data-role']);
  const subGuard = `  <script>try{if(localStorage.getItem('moe_lang')==='en')document.documentElement.classList.add('lang-pending')}catch(e){}</script>\n`;
  const subHead = head(page, ctx, {
    preload: `  <link rel="preload" as="image" href="${heroNow}"${heroIsDefault ? ` imagesrcset="${heroSet}" imagesizes="(max-width: 900px) 92vw, 520px"` : ''} fetchpriority="high">\n${ctx.fontPreload.sub}${subGuard}`,
    css: `  <style>${subCritical}</style>\n${asyncCss(subCss.url)}`,
    nodes: [...nodesFor(page, ctx), subscriptionService(content.plans)]
  });
  const subOut = `<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n${subHead}\n</head>\n${subBody}\n</html>\n`;

  return { home: { page: homePage, html: homeOut }, sub: { page, html: subOut }, sizes: { homeJs: homeJs.code.length, homeCritical: homeCritical.length, subCritical: subCritical.length } };
}
