import fs from 'node:fs/promises';
import path from 'node:path';
import {
  SITE_URL,
  loadLiveCatalogCached,
  getJordanScheduleContext
} from '../lib/catalog.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id',
  'X-API-Version': '1.0',
  'RateLimit-Limit': '120',
  'RateLimit-Remaining': '119',
  'RateLimit-Reset': '60',
  'Content-Type': 'application/json; charset=utf-8'
};

async function getCatalogFast() {
  try {
    return await loadLiveCatalogCached();
  } catch (liveErr) {
    console.error('api/mcp Supabase fallback:', liveErr.message);
    const [menuRaw, subRaw] = await Promise.all([
      fs.readFile(path.join(process.cwd(), 'data', 'menu.json'), 'utf8'),
      fs.readFile(path.join(process.cwd(), 'data', 'subscriptions.json'), 'utf8')
    ]);
    const menu = JSON.parse(menuRaw);
    const subs = JSON.parse(subRaw);
    return {
      generatedAt: menu.generatedAt || subs.generatedAt,
      business: menu.business || subs.business,
      categories: menu.categories || [],
      products: menu.products || [],
      subscriptions: {
        pricing: subs.pricing || {},
        dailySchedule: subs.dailySchedule || {},
        mealLibrary: subs.mealLibrary || {}
      }
    };
  }
}

const TOOLS = [
  {
    name: 'search_menu',
    description:
      "Search Moe's PureBite 100% gluten-free menu by keyword (Arabic or English), category, max price in JOD, or 24h pre-order flag.",
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keyword to search in English or Arabic' },
        category: {
          type: 'string',
          description:
            'Optional category ID (burgers, sandwiches-quesadilla, chicken-boxes, daily-meals, salads, main-dishes, drinks-extras)'
        },
        maxPriceJod: { type: 'number', description: 'Optional max base price in JOD' },
        preOrderOnly: { type: 'boolean', description: 'Filter to 24-hour pre-order Tawasi items' }
      }
    }
  },
  {
    name: 'get_category_items',
    description: 'List all dishes and prices inside a specific menu category.',
    inputSchema: {
      type: 'object',
      required: ['categoryId'],
      properties: {
        categoryId: { type: 'string', description: 'Category ID or "all"' }
      }
    }
  },
  {
    name: 'get_todays_subscription_meals',
    description:
      "Get the active daily rotating subscription trial meals based on current Jordan (Asia/Amman) time and cutoff rules (before 11 AM = Today, after 11 AM = Tomorrow, Friday = OFF).",
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'get_subscription_plans',
    description:
      'Get 14-day and monthly gluten-free meal subscription pricing (JOD), 10 km delivery radius, and full 4-week rotation schedule.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'get_restaurant_info',
    description:
      "Get Moe's PureBite address in Marj Al-Hamam (Amman), operating hours, phone/WhatsApp, JFDA license, and 10% Celiac Care Providers Society discount.",
    inputSchema: { type: 'object', properties: {} }
  }
];

function jsonRpcResult(id, result) {
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), {
    status: 200,
    headers: CORS_HEADERS
  });
}

function jsonRpcError(id, code, message) {
  return new Response(
    JSON.stringify({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }),
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return new Response(
    JSON.stringify(
      {
        name: 'moes-purebite-kitchen-mcp',
        version: '2.0.0',
        protocol: 'Model Context Protocol (Streamable HTTP)',
        endpoint: `${SITE_URL}/api/mcp`,
        documentation: `${SITE_URL}/llms.txt`,
        tools: TOOLS.map(t => t.name)
      },
      null,
      2
    ),
    { status: 200, headers: CORS_HEADERS }
  );
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonRpcError(null, -32700, 'Parse error: invalid JSON');
  }

  const { id, method, params } = body || {};

  if (method === 'initialize') {
    return jsonRpcResult(id, {
      protocolVersion: '2025-03-26',
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false }
      },
      serverInfo: {
        name: 'moes-purebite-kitchen-mcp',
        version: '2.0.0'
      }
    });
  }

  if (method === 'notifications/initialized') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (method === 'ping') {
    return jsonRpcResult(id, {});
  }

  if (method === 'tools/list') {
    return jsonRpcResult(id, { tools: TOOLS });
  }

  if (method === 'resources/list') {
    return jsonRpcResult(id, {
      resources: [
        {
          uri: 'purebite://menu',
          name: "Moe's PureBite Menu JSON",
          mimeType: 'application/json'
        },
        {
          uri: 'purebite://subscriptions',
          name: "Moe's PureBite Subscriptions JSON",
          mimeType: 'application/json'
        }
      ]
    });
  }

  try {
    const catalog = await getCatalogFast();

    if (method === 'resources/read') {
      const uri = params?.uri;
      if (uri === 'purebite://menu') {
        return jsonRpcResult(id, {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify({
                generatedAt: catalog.generatedAt,
                categories: catalog.categories,
                products: catalog.products.map(p => ({
                  id: p.id,
                  category: p.category,
                  name: p.name,
                  name_ar: p.name_ar,
                  basePrice: p.basePrice,
                  currency: p.currency,
                  available: p.available,
                  isPreOrder24h: p.isPreOrder24h,
                  description: p.description
                }))
              })
            }
          ]
        });
      }
      if (uri === 'purebite://subscriptions') {
        return jsonRpcResult(id, {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify({
                pricing: catalog.subscriptions.pricing,
                dailySchedule: catalog.subscriptions.dailySchedule,
                mealLibrary: catalog.subscriptions.mealLibrary
              })
            }
          ]
        });
      }
      return jsonRpcError(id, -32602, `Unknown resource URI: ${uri}`);
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const args = params?.arguments || {};

      if (toolName === 'search_menu') {
        const q = (args.query || '').trim().toLowerCase();
        let items = catalog.products;
        if (args.category && args.category !== 'all') {
          items = items.filter(p => p.category === args.category);
        }
        if (typeof args.maxPriceJod === 'number') {
          items = items.filter(p => p.basePrice <= args.maxPriceJod);
        }
        if (args.preOrderOnly) {
          items = items.filter(p => p.isPreOrder24h);
        }
        if (q) {
          items = items.filter(
            p =>
              p.name.toLowerCase().includes(q) ||
              p.name_ar.toLowerCase().includes(q) ||
              p.description.toLowerCase().includes(q) ||
              p.description_ar.toLowerCase().includes(q)
          );
        }
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(items, null, 2) }],
          structuredContent: { count: items.length, items }
        });
      }

      if (toolName === 'get_category_items') {
        const catId = args.categoryId;
        const items =
          !catId || catId === 'all'
            ? catalog.products
            : catalog.products.filter(p => p.category === catId);
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(items, null, 2) }],
          structuredContent: { categoryId: catId, count: items.length, items }
        });
      }

      if (toolName === 'get_todays_subscription_meals') {
        const win = getJordanScheduleContext();
        const ids = win.isFridayOff
          ? []
          : catalog.subscriptions.dailySchedule?.[win.weekKey]?.[win.dayKey] || [];
        const meals = ids
          .map(mId => catalog.subscriptions.mealLibrary[mId])
          .filter(Boolean);
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify({ ...win, meals }, null, 2) }],
          structuredContent: { ...win, meals }
        });
      }

      if (toolName === 'get_subscription_plans') {
        const data = {
          pricing: catalog.subscriptions.pricing,
          deliveryRadiusKm: catalog.business.deliveryRadiusKm,
          deliveryAreasEn: catalog.business.deliveryAreasEn,
          deliveryAreasAr: catalog.business.deliveryAreasAr,
          dailySchedule: catalog.subscriptions.dailySchedule
        };
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          structuredContent: data
        });
      }

      if (toolName === 'get_restaurant_info') {
        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(catalog.business, null, 2) }],
          structuredContent: catalog.business
        });
      }

      return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
    }

    return jsonRpcError(id, -32601, `Method not found: ${method}`);
  } catch (err) {
    console.error('api/mcp error:', err);
    return jsonRpcError(id, -32603, 'Internal MCP server error');
  }
}
