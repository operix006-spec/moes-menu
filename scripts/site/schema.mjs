/** Structured data. Every node is printed in its own <script> and only states what the page shows. */
import { SITE, plain, gluten, num } from './shared.mjs';

const ID = `${SITE}/#restaurant`;
const GF = 'https://schema.org/GlutenFreeDiet';

export function restaurant(ctx) {
  const { business: b, products, share } = ctx;
  const dishes = products.filter(p => p.category !== 'drinks-extras').map(p => p.basePrice);
  return {
    '@type': ['Restaurant', 'LocalBusiness'],
    '@id': ID,
    name: b.name,
    legalName: 'شركة كرمنا الأردني لتوريد الأطعمة',
    publishingPrinciples: `${SITE}/privacy`,
    keywords: 'gluten-free restaurant amman, gluten-free burgers amman, gluten-free shawarma jordan, مطعم خالي من الجلوتين عمان, أكل سيلياك الأردن',
    knowsAbout: ['100% Gluten-Free Cooking', 'Celiac Disease Cross-Contact Prevention', 'Gluten-Free Burgers', 'Gluten-Free Shawarma', 'Gluten-Free Tawasi', 'Gluten-Free Meal Subscriptions'],
    alternateName: ['مويز بيور بايت', 'مطبخ Moe’s PureBite', "Moe's Pure Bite", "Moe's PureBite Gluten-Free Kitchen"],
    description: 'مطبخ خالٍ 100% من الجلوتين في مرج الحمام، عمّان: برجر، شاورما، بروستد، وجبات يومية، تواصي واشتراكات وجبات. توصيل واستلام فقط.',
    url: `${SITE}/`,
    logo: { '@type': 'ImageObject', url: `${SITE}/assets/icons/icon-512.png`, width: 512, height: 512 },
    image: [share.menu, share.burgers, share.tawasi].map(p => SITE + p),
    telephone: b.phoneE164,
    priceRange: `${num(Math.min(...dishes))}–${num(Math.max(...dishes))} JOD`,
    currenciesAccepted: 'JOD',
    paymentAccepted: 'Cash, CliQ',
    servesCuisine: ['Gluten-Free', 'Jordanian', 'Middle Eastern', 'Burgers', 'Fried Chicken'],
    acceptsReservations: false,
    hasMenu: `${SITE}/menu`,
    hasMap: b.mapsUrl,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'شارع الأميرة تغريد بن محمد 12، مرج الحمام، مقابل فندق قرية العنب',
      addressLocality: 'عمّان',
      addressRegion: 'محافظة العاصمة',
      postalCode: '11732',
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
      name: 'تصريح إعداد وبيع أطعمة خالية من الجلوتين',
      issuedBy: { '@type': 'Organization', name: 'المؤسسة العامة للغذاء والدواء، الأردن' }
    },
    sameAs: [b.instagramUrl, b.facebookUrl],
    potentialAction: { '@type': 'OrderAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE}/#menu`, inLanguage: 'ar' } }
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

export function subscriptionService(plans) {
  const url = `${SITE}/subscriptions`;
  return {
    '@type': 'Service',
    '@id': `${url}#service`,
    name: 'اشتراك وجبات خالية من الجلوتين',
    serviceType: 'Gluten-free meal subscription',
    description: 'اشتراك 14 يوماً أو شهري، بخمس أو ست وجبات في الأسبوع، من جدول يتغير على أربعة أسابيع.',
    url,
    provider: { '@id': ID },
    areaServed: { '@type': 'City', name: 'عمّان' },
    offers: plans.map(p => ({ '@type': 'Offer', name: p.name, price: String(p.price), priceCurrency: 'JOD', availability: 'https://schema.org/InStock', url }))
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
    reviewedBy: { '@type': 'Organization', name: "Moe's PureBite Food Safety & Celiac Nutrition Reference Team", url: `${SITE}/about#jfda` },
    publisher: { '@id': ID },
    mainEntityOfPage: { '@id': `${url}#webpage` },
    citation: (page.sources || []).map(s => s[1])
  };
}

export const ldScripts = nodes => nodes.map(n => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...n }).replace(/</g, '\\u003c')}</script>`).join('\n');
