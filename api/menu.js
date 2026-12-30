import fs from 'node:fs/promises';
import path from 'node:path';
import { SITE_URL, loadLiveCatalogCached } from '../lib/catalog.js';
import { problemResponse } from './not-found.js';

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'X-API-Version': '1.0',
  'Deprecation': 'false',
  'RateLimit-Limit': '120',
  'RateLimit-Remaining': '119',
  'RateLimit-Reset': '60',
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600'
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADERS });
}

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const categoryFilter = url.searchParams.get('category')?.trim();
    const query = url.searchParams.get('q')?.trim().toLowerCase();

    let catalog;
    try {
      catalog = await loadLiveCatalogCached();
    } catch (liveErr) {
      console.error('api/menu live Supabase fallback:', liveErr.message);
      const raw = await fs.readFile(path.join(process.cwd(), 'data', 'menu.json'), 'utf8');
      catalog = JSON.parse(raw);
    }

    const categories = catalog.categories || [];
    let products = catalog.products || [];
    if (categoryFilter && categoryFilter !== 'all') {
      const validIds = new Set(categories.map(c => c.id));
      if (!validIds.has(categoryFilter)) {
        return problemResponse(
          400,
          'invalid_category',
          'Invalid Menu Category',
          `Category "${categoryFilter}" was not found.`,
          `Pass "all" or one of: ${[...validIds].join(', ')}. See ${SITE_URL}/docs.`
        );
      }
      products = products.filter(p => p.category === categoryFilter);
    }
    if (query) {
      products = products.filter(
        p =>
          p.name?.toLowerCase().includes(query) ||
          p.name_ar?.toLowerCase().includes(query) ||
          p.description?.toLowerCase().includes(query) ||
          p.description_ar?.toLowerCase().includes(query)
      );
    }

    return new Response(
      JSON.stringify(
        {
          generatedAt: catalog.generatedAt || new Date().toISOString(),
          business: catalog.business,
          categories: catalog.categories,
          totalProducts: products.length,
          products
        },
        null,
        2
      ),
      { status: 200, headers: HEADERS }
    );
  } catch (err) {
    console.error('api/menu error:', err);
    return problemResponse(
      500,
      'menu_load_failed',
      'Menu Service Error',
      'Failed to load menu data.',
      `Retry shortly or inspect ${SITE_URL}/data/menu.json.`
    );
  }
}

export function POST() {
  return problemResponse(
    405,
    'method_not_allowed',
    'Method Not Allowed',
    'GET is the only supported method for /api/v1/menu.',
    `Send a GET request to ${SITE_URL}/api/v1/menu or POST JSON-RPC to ${SITE_URL}/api/mcp.`
  );
}
