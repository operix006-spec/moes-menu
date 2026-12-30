import {
  SITE_URL,
  loadLiveCatalogCached,
  getJordanScheduleContext
} from '../lib/catalog.js';

function mdHeaders(status = 200) {
  return {
    'Content-Type': 'text/markdown; charset=utf-8',
    Vary: 'Accept',
    'Cache-Control': status === 404 ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=3600'
  };
}

function renderHomeMarkdown(catalog) {
  const { business, categories, products, subscriptions } = catalog;
  return `# Moe's PureBite — 100% Dedicated Gluten-Free Cloud Kitchen (Amman, Jordan)

> **Pure Food. Pure Life.** | Jordan's first 100% dedicated gluten-free cloud kitchen in Marj Al-Hamam, Amman — officially licensed by the Jordan Food & Drug Administration (JFDA) and safe for celiac disease.

- **Website**: ${SITE_URL}/
- **Order via WhatsApp**: ${business.whatsappUrl}
- **Phone**: ${business.phoneDisplay} (${business.phoneE164})
- **Address**: ${business.address.streetAddress}, Amman, Jordan (${business.address.streetAddress_ar})
- **Hours**: Saturday – Thursday, ${business.workingHours.openTime} – ${business.workingHours.closeTime} (Asia/Amman); Friday: 24h Advance Tawasi Pre-Orders Only
- **Celiac Society Offer**: ${business.celiacDiscount.en}

## Navigation & Machine-Readable Endpoints

- [Full Gluten-Free Menu (${products.length} items)](${SITE_URL}/menu)
- [Meal Plans & 4-Week Subscriptions](${SITE_URL}/subscriptions)
- [About Us & JFDA Certification](${SITE_URL}/about)
- [Contact, Location & Hours](${SITE_URL}/contact)
- [Privacy, Ordering & Food Safety Policy](${SITE_URL}/privacy)
- [LLMs Guide](${SITE_URL}/llms.txt) | [Full Knowledge Base](${SITE_URL}/llms-full.txt)
- [Menu JSON API](${SITE_URL}/api/menu) | [Subscriptions JSON API](${SITE_URL}/api/subscriptions) | [MCP Server](${SITE_URL}/api/mcp)

## Menu Categories

${categories
  .map(c => {
    const count = products.filter(p => p.category === c.id).length;
    return `- **${c.name}** (${c.name_ar}) — ${count} items`;
  })
  .join('\n')}

## Subscription Plans (100% Gluten-Free)

- **14 Days — 5 Meals/Week (10 meals, Sun–Thu)**: ${subscriptions.pricing['14_days']?.['5_meals'] || '50'} JOD
- **14 Days — 6 Meals/Week (12 meals, Sat–Thu)**: ${subscriptions.pricing['14_days']?.['6_meals'] || '60'} JOD
- **Monthly — 5 Meals/Week (20 meals, Sun–Thu)**: ${subscriptions.pricing.monthly?.['5_meals'] || '95'} JOD
- **Monthly — 6 Meals/Week (24 meals, Sat–Thu)**: ${subscriptions.pricing.monthly?.['6_meals'] || '110'} JOD
`;
}

function renderMenuMarkdown(catalog) {
  const { categories, products, business } = catalog;
  const lines = [
    `# Moe's PureBite — Complete 100% Gluten-Free Menu`,
    '',
    `> ${products.length} dishes across ${categories.length} categories. ${business.celiacDiscount.en}`,
    ''
  ];

  for (const c of categories) {
    const items = products.filter(p => p.category === c.id);
    lines.push(`## ${c.name} (${c.name_ar})`);
    lines.push('');
    for (const p of items) {
      const delivery = p.isPreOrder24h
        ? '24h Pre-Order'
        : p.isImmediateDelivery
          ? 'Immediate Delivery'
          : 'Standard';
      lines.push(`### ${p.name} | ${p.name_ar} — ${p.basePrice.toFixed(2)} JOD (${delivery})`);
      if (p.description) lines.push(p.description);
      if (p.description_ar) lines.push(p.description_ar);
      if (p.optionGroups?.length) {
        for (const g of p.optionGroups) {
          lines.push(
            `- **${g.name}**: ${g.options.map(o => `${o.name} (${o.totalPrice.toFixed(2)} JOD)`).join(', ')}`
          );
        }
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}

function renderSubscriptionsMarkdown(catalog) {
  const { subscriptions, business } = catalog;
  const win = getJordanScheduleContext();
  const activeIds = win.isFridayOff
    ? []
    : subscriptions.dailySchedule?.[win.weekKey]?.[win.dayKey] || [];

  const lines = [
    `# Moe's PureBite — Gluten-Free Meal Subscriptions`,
    '',
    `## Plans & Pricing (JOD)`,
    `- 14 Days / 5 Meals per Week (10 meals, Sun–Thu): ${subscriptions.pricing['14_days']?.['5_meals'] || '50'} JOD`,
    `- 14 Days / 6 Meals per Week (12 meals, Sat–Thu): ${subscriptions.pricing['14_days']?.['6_meals'] || '60'} JOD`,
    `- Monthly / 5 Meals per Week (20 meals, Sun–Thu): ${subscriptions.pricing.monthly?.['5_meals'] || '95'} JOD`,
    `- Monthly / 6 Meals per Week (24 meals, Sat–Thu): ${subscriptions.pricing.monthly?.['6_meals'] || '110'} JOD`,
    '',
    `## Delivery Coverage`,
    `- Delivery within ${business.deliveryRadiusKm} km radius of Marj Al-Hamam (${business.deliveryAreasEn.join(', ')}).`,
    `- WhatsApp Confirmation: ${business.whatsappUrl}`,
    '',
    `## Current Daily Pre-Order Window (${win.windowType})`,
    win.isFridayOff
      ? `- Friday is OFF for subscriptions; regular menu & 24h Tawasi remain available.`
      : activeIds
          .map(id => {
            const m = subscriptions.mealLibrary[id];
            return m ? `- **${m.name?.en || id}** (${m.name?.ar || ''}) — ${Number(m.price ?? m.basePrice ?? 5).toFixed(2)} JOD` : `- ${id}`;
          })
          .join('\n'),
    '',
    `## 4-Week Schedule`,
    ''
  ];

  for (const [weekKey, daysObj] of Object.entries(subscriptions.dailySchedule)) {
    lines.push(`### ${weekKey.toUpperCase()}`);
    for (const dayKey of ['sat', 'sun', 'mon', 'tue', 'wed', 'thu']) {
      const names = (daysObj[dayKey] || [])
        .map(id => subscriptions.mealLibrary[id]?.name?.en || id)
        .join(' / ');
      lines.push(`- **${dayKey.toUpperCase()}**: ${names}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function renderAboutMarkdown(catalog) {
  const { aboutContent, business } = catalog;
  return `# About Moe's PureBite

## ${aboutContent.heroTitle || "Jordan's First Dedicated Gluten-Free Kitchen"}

${aboutContent.storyText || ''}

## Mission
${aboutContent.missionDesc || ''}

## Vision
${aboutContent.visionDesc || ''}

## Official Accreditation
- ${business.certification.en}
- ${business.celiacDiscount.en}
`;
}

function renderContactMarkdown(catalog) {
  const { business } = catalog;
  return `# Contact & Location — Moe's PureBite

- **Address**: ${business.address.streetAddress}, Amman, Jordan (${business.address.streetAddress_ar})
- **Coordinates**: ${business.geo.latitude}, ${business.geo.longitude}
- **Google Maps**: ${business.mapsUrl}
- **Phone**: ${business.phoneDisplay} (${business.phoneE164})
- **WhatsApp**: ${business.whatsappUrl}
- **Instagram**: ${business.instagramUrl}
- **Facebook**: ${business.facebookUrl}
- **Operating Hours**: Saturday – Thursday, ${business.workingHours.openTime} – ${business.workingHours.closeTime} (Asia/Amman); Friday: Advance Tawasi pre-orders only.
- **Subscription Delivery Areas**: ${business.deliveryAreasEn.join(', ')} (within ${business.deliveryRadiusKm} km).
`;
}

function renderDocsMarkdown() {
  return `# Moe's PureBite — Public API Documentation (v1)

> Zero-authentication read-only REST & MCP APIs for Moe's PureBite 100% gluten-free menu, prices (JOD), and 4-week meal subscriptions in Amman, Jordan.

## Base URL & Versioning Policy
- **Production Base URL**: \`${SITE_URL}\`
- **Versioned Prefix**: \`/api/v1/\` (canonical, e.g. \`GET /api/v1/menu\`, \`GET /api/v1/subscriptions\`, \`POST /api/v1/mcp\`)
- **Unversioned Aliases**: \`/api/menu\`, \`/api/subscriptions\`, \`/api/mcp\` mirror \`v1\`.
- **Versioning & Deprecation**: Responses include \`X-API-Version: 1.0\` and \`Deprecation: false\`. Any future breaking deprecation will return RFC 8594 \`Deprecation\` and \`Sunset\` headers at least 90 days before removal.

## Rate Limiting Headers
Every API response includes RFC RateLimit headers (public read limit: 120 requests per 60s):
- \`RateLimit-Limit: 120\`
- \`RateLimit-Remaining: <count>\`
- \`RateLimit-Reset: 60\`

## Endpoints
- \`GET /api/v1/menu\` (optional query params: \`category\`, \`q\`) — Full gluten-free menu JSON
- \`GET /api/v1/subscriptions\` — Subscription plans, 4-week schedule, and live Jordan-time window
- \`POST /api/v1/mcp\` — Streamable HTTP JSON-RPC 2.0 MCP Server
- \`GET /openapi.json\` — OpenAPI 3.1.0 specification

## Error Model (RFC 9457 Problem Details)
Errors (\`400\`, \`404\`, \`405\`, \`500\`) return \`Content-Type: application/problem+json\` with \`type\`, \`title\`, \`status\`, \`code\`, \`detail\`, and \`resolution\`.
`;
}

function renderMcpMarkdown() {
  return `# Moe's PureBite MCP Server (Model Context Protocol)

> Official remote Streamable HTTP MCP server for Moe's PureBite — 100% dedicated gluten-free cloud kitchen in Amman, Jordan.

- **MCP Endpoint**: \`${SITE_URL}/api/mcp\` (or \`${SITE_URL}/api/v1/mcp\`)
- **Server Card**: \`${SITE_URL}/.well-known/mcp/server-card.json\`
- **Authentication**: None (public read-only server)

## Tools
1. \`search_menu\` — Search dishes in English or Arabic by keyword, category, max price (JOD), or 24h pre-order Tawasi filter.
2. \`get_category_items\` — List all dishes inside a category.
3. \`get_todays_subscription_meals\` — Get today's or tomorrow's rotating meals based on current Asia/Amman time and 11:00 AM cutoff.
4. \`get_subscription_plans\` — Get 14-day (50/60 JOD) and Monthly (95/110 JOD) plans + 4-week schedule.
5. \`get_restaurant_info\` — Get Marj Al-Hamam address, WhatsApp/phone, JFDA license, hours, and 10% Celiac Society discount.

## Resources
- \`purebite://menu\` — Live JSON menu catalog
- \`purebite://subscriptions\` — Live JSON subscription pricing & 4-week schedule
`;
}

function renderPrivacyMarkdown(catalog) {
  const { business } = catalog;
  return `# Privacy, Ordering & Food Safety Policy — Moe's PureBite

## 1. Privacy & Browser Storage
Moe's PureBite does not require user accounts or collect credit card details online. Language preference and shopping cart items are stored locally in browser localStorage.

## 2. Order Confirmation
Orders are confirmed directly via WhatsApp (${business.whatsappUrl}) or phone (${business.phoneDisplay}), or placed via the My Things delivery app.

## 3. Gluten-Free & Allergen Safety
Our kitchen is 100% dedicated gluten-free and officially licensed by the Jordan Food & Drug Administration (JFDA) with strict cross-contamination prevention. Please mention any non-gluten food allergies (dairy, nuts, sesame, seafood) in your order notes.
`;
}

export async function GET(request) {
  const url = new URL(request.url);
  const reqPath = url.searchParams.get('path') || '/';
  const isNotFound = url.searchParams.get('notFound') === '1';

  if (isNotFound) {
    const md404 = `# 404 — Page Not Found

The requested path \`${reqPath}\` does not exist on Moe's PureBite.

## Helpful Links
- [Home](${SITE_URL}/)
- [Full Gluten-Free Menu](${SITE_URL}/menu)
- [Meal Subscriptions](${SITE_URL}/subscriptions)
- [About Us](${SITE_URL}/about)
- [Contact & Location](${SITE_URL}/contact)
- [LLMs Guide](${SITE_URL}/llms.txt)
- [XML Sitemap](${SITE_URL}/sitemap.xml)
`;
    return new Response(md404, { status: 404, headers: mdHeaders(404) });
  }

  try {
    const catalog = await loadLiveCatalogCached();
    const clean = reqPath.replace(/\.html$/, '') || '/';
    let body;
    if (clean === '/' || clean === '/index') {
      body = renderHomeMarkdown(catalog);
    } else if (clean === '/menu') {
      body = renderMenuMarkdown(catalog);
    } else if (clean === '/subscriptions') {
      body = renderSubscriptionsMarkdown(catalog);
    } else if (clean === '/about') {
      body = renderAboutMarkdown(catalog);
    } else if (clean === '/contact') {
      body = renderContactMarkdown(catalog);
    } else if (clean === '/privacy') {
      body = renderPrivacyMarkdown(catalog);
    } else if (clean === '/docs') {
      body = renderDocsMarkdown();
    } else if (clean === '/mcp') {
      body = renderMcpMarkdown();
    } else {
      return new Response(
        `# 404 — Page Not Found\n\nNo Markdown page found for \`${reqPath}\`. See ${SITE_URL}/llms.txt or ${SITE_URL}/sitemap.xml.\n`,
        { status: 404, headers: mdHeaders(404) }
      );
    }
    return new Response(body, { status: 200, headers: mdHeaders(200) });
  } catch (err) {
    console.error('api/markdown error:', err);
    return new Response(
      `# Moe's PureBite\n\nSee [LLMs.txt](${SITE_URL}/llms.txt) or [Full Menu](${SITE_URL}/menu).\n`,
      { status: 200, headers: mdHeaders(200) }
    );
  }
}
