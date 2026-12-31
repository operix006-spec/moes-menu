/** Structured data. Every page emits one connected Schema.org @graph block with zero dangling @ids. */
import { SITE, plain, gluten, num } from './shared.mjs';

const ID = `${SITE}/#restaurant`;
const ORG_ID = `${SITE}/#organization`;
const OFFERS_ID = `${SITE}/#offers`;
const GF = 'https://schema.org/GlutenFreeDiet';

export function organization(ctx) {
  const { business: b } = ctx;
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: b.name,
    legalName: 'شركة كرمنا الأردني لتوريد الأطعمة',
    url: `${SITE}/`,
    logo: { '@type': 'ImageObject', url: `${SITE}/assets/icons/icon-512.png`, width: 512, height: 512 },
    telephone: b.phoneE164,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'مرج الحمام، مقابل فندق قرية العنب',
      addressLocality: 'عمّان',
      addressRegion: 'محافظة العاصمة',
      addressCountry: 'JO'
    },
    contactPoint: { '@type': 'ContactPoint', telephone: b.phoneE164, contactType: 'customer service', availableLanguage: ['ar', 'en'], areaServed: 'JO' },
    sameAs: [b.instagramUrl, b.facebookUrl],
    publishingPrinciples: `${SITE}/privacy`
  };
}

export function restaurant(ctx, { hasOffers = false } = {}) {
  const { business: b, products, share } = ctx;
  const dishes = products.filter(p => p.category !== 'drinks-extras').map(p => p.basePrice);
  return {
    '@type': ['Restaurant', 'LocalBusiness'],
    '@id': ID,
    name: b.name,
    legalName: 'شركة كرمنا الأردني لتوريد الأطعمة',
    parentOrganization: { '@id': ORG_ID },
    ...(hasOffers ? { hasOfferCatalog: { '@id': OFFERS_ID } } : {}),
    publishingPrinciples: `${SITE}/privacy`,
    keywords: 'gluten-free restaurant amman, gluten-free shawarma amman, مطعم خالي من الجلوتين عمان, مطاعم جلوتين فري الاردن, أكل سيلياك عمّان',
    knowsAbout: ['100% Gluten-Free Cooking', 'Celiac Disease Cross-Contact Prevention', 'Gluten-Free Burgers', 'Gluten-Free Shawarma', 'Gluten-Free Tawasi', 'Gluten-Free Meal Subscriptions'],
    alternateName: ['مويز بيور بايت', 'مطبخ Moe’s PureBite', "Moe's PureBite Gluten-Free Kitchen"],
    description: 'مطبخ خالٍ من الجلوتين في مرج الحمام، عمّان: برجر، شاورما، بروستد، وجبات يومية، تواصي واشتراكات وجبات. توصيل واستلام فقط.',
    url: `${SITE}/`,
    logo: { '@type': 'ImageObject', url: `${SITE}/assets/icons/icon-512.png`, width: 512, height: 512 },
    image: [share.menu, share.burgers, share.tawasi].map(p => SITE + p),
    telephone: b.phoneE164,
    priceRange: `${num(Math.min(...dishes))}–${num(Math.max(...dishes))} JOD`,
    currenciesAccepted: 'JOD',
    servesCuisine: ['Gluten-Free', 'Jordanian', 'Middle Eastern', 'Burgers', 'Fried Chicken'],
    acceptsReservations: false,
    hasMenu: `${SITE}/menu`,
    hasMap: b.mapsUrl,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'مرج الحمام، مقابل فندق قرية العنب',
      addressLocality: 'عمّان',
      addressRegion: 'محافظة العاصمة',
      addressCountry: 'JO'
    },
    geo: { '@type': 'GeoCoordinates', latitude: b.geo.latitude, longitude: b.geo.longitude },
    openingHoursSpecification: [{
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      opens: b.workingHours.openTime,
      closes: b.workingHours.closeTime
    }],
    areaServed: b.deliveryAreasAr.map(name => ({ '@type': 'Place', name: `${name}، عمّان` })),
    contactPoint: { '@type': 'ContactPoint', telephone: b.phoneE164, contactType: 'customer service', availableLanguage: ['ar', 'en'], areaServed: 'JO' },
    hasCertification: {
      '@type': 'Certification',
      name: 'تصريح إعداد وبيع أطعمة خالية من الجلوتين (18/2/1/4)',
      url: `${SITE}/about#jfda`,
      issuedBy: { '@type': 'Organization', name: 'المؤسسة العامة للغذاء والدواء، الأردن' }
    },
    sameAs: [b.instagramUrl, b.facebookUrl],
    potentialAction: { '@type': 'OrderAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE}/#menu`, inLanguage: 'ar' } }
  };
}

export function homeOfferCatalog(ctx, en = false) {
  const cats = (ctx.categories || []).map(c => {
    const items = ctx.products.filter(p => p.category === c.id);
    if (!items.length) return null;
    return {
      '@type': 'Offer',
      name: en ? c.name : c.name_ar,
      price: num(Math.min(...items.map(p => p.basePrice))),
      priceCurrency: 'JOD',
      availability: 'https://schema.org/InStock',
      url: `${SITE}${en ? `/en/menu#cat-${c.id}` : `/menu#cat-${c.id}`}`
    };
  }).filter(Boolean);
  const subs = (ctx.content?.plans || []).map(p => ({
    '@type': 'Offer',
    name: en ? p.en.join(' · ') : p.name,
    price: String(p.price),
    priceCurrency: 'JOD',
    availability: 'https://schema.org/InStock',
    url: `${SITE}${en ? '/en/subscriptions' : '/subscriptions'}`
  }));
  return {
    '@type': 'OfferCatalog',
    '@id': OFFERS_ID,
    name: en ? "Moe's PureBite 100% Gluten-Free Menu & Subscription Catalog" : "قائمة أسعار وعروض Moe's PureBite الخالية من الجلوتين",
    itemListElement: [...cats, ...subs]
  };
}

export const website = () => ({
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  url: `${SITE}/`,
  name: "Moe's PureBite",
  inLanguage: ['ar', 'en'],
  publisher: { '@id': ID }
});

export function webPage(page, ctx) {
  const url = SITE + page.path;
  return {
    '@type': page.type && page.type !== 'Article' ? page.type : 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: page.title,
    description: page.description,
    inLanguage: page.lang,
    isPartOf: { '@id': `${SITE}/#website` },
    about: { '@id': ID },
    primaryImageOfPage: { '@type': 'ImageObject', url: SITE + (ctx.share[page.image] || ctx.share.home), width: 1200, height: 630 },
    datePublished: '2026-12-30',
    dateModified: page.modified,
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.hero > p', '.home-facts', '.faq p', '.home-faq p'] },
    ...(page.crumbs?.length ? { breadcrumb: { '@id': `${url}#breadcrumb` } } : {})
  };
}

export function breadcrumbs(page) {
  const url = SITE + page.path;
  const list = [...page.crumbs, [page.short || page.h1, page.path]];
  return {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: list.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name: plain(name), item: SITE + path }))
  };
}

export function faqPage(page) {
  return {
    '@type': 'FAQPage',
    '@id': `${SITE}${page.path}#faq`,
    inLanguage: page.lang,
    mainEntity: page.faq.map(([q, a]) => ({ '@type': 'Question', name: plain(q), acceptedAnswer: { '@type': 'Answer', text: plain(a) } }))
  };
}

export function menu(page, ctx, categories) {
  const en = page.lang === 'en';
  return {
    '@type': 'Menu',
    '@id': `${SITE}${page.path}#menu`,
    name: plain(page.h1),
    url: SITE + page.path,
    inLanguage: page.lang,
    mainEntityOfPage: { '@id': `${SITE}${page.path}#webpage` },
    hasMenuSection: categories.map(c => ({
      '@type': 'MenuSection',
      name: en ? c.name : c.name_ar,
      hasMenuItem: ctx.products.filter(p => p.category === c.id).map(p => ({
        '@type': 'MenuItem',
        name: en ? p.name : gluten(p.name_ar),
        description: en ? p.description : gluten(p.description_ar),
        ...(ctx.dishes[p.id] ? { image: SITE + ctx.dishes[p.id].large[0] } : {}),
        suitableForDiet: GF,
        offers: {
          '@type': 'Offer',
          price: num(p.basePrice),
          priceCurrency: 'JOD',
          availability: `https://schema.org/${p.available ? (p.isPreOrder24h ? 'PreOrder' : 'InStock') : 'OutOfStock'}`,
          url: `${SITE}${page.path}#${p.id}`
        }
      }))
    }))
  };
}

export function subscriptionService(plans, en = false) {
  const url = `${SITE}${en ? '/en' : ''}/subscriptions`;
  return {
    '@type': 'Service',
    '@id': `${url}#service`,
    name: en ? 'Gluten-free meal subscription in Amman' : 'اشتراك وجبات خالية من الجلوتين',
    serviceType: 'Gluten-free meal subscription',
    description: en ? 'A 14-day or monthly subscription with 5 or 6 meals a week, from a menu that changes over four weeks.' : 'اشتراك 14 يوماً أو شهري، بخمس أو ست وجبات في الأسبوع، من جدول يتغير على أربعة أسابيع.',
    url,
    provider: { '@id': ID },
    areaServed: { '@type': 'City', name: en ? 'Amman' : 'عمّان' },
    offers: plans.map(p => ({ '@type': 'Offer', name: en ? `${p.en[0]}, ${p.en[1]}` : p.name, price: String(p.price), priceCurrency: 'JOD', availability: 'https://schema.org/InStock', url }))
  };
}

export function article(page, ctx) {
  const url = SITE + page.path;
  return {
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: plain(page.h1),
    description: page.description,
    inLanguage: page.lang,
    image: SITE + (ctx.share[page.image] || ctx.share.home),
    datePublished: '2026-12-30',
    dateModified: page.modified,
    author: { '@type': 'Organization', name: "Moe's PureBite", url: `${SITE}/about` },
    publisher: { '@id': ID },
    mainEntityOfPage: { '@id': `${url}#webpage` },
    citation: (page.sources || []).map(s => s[1])
  };
}

export const ldScripts = nodes => (nodes?.length
  ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c')}</script>`
  : '');
