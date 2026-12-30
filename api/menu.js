import fs from 'node:fs/promises';
import path from 'node:path';
import { loadLiveCatalog } from '../lib/catalog.js';

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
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
      catalog = await loadLiveCatalog();
    } catch (liveErr) {
      console.error('api/menu live Supabase fallback:', liveErr.message);
      const raw = await fs.readFile(path.join(process.cwd(), 'data', 'menu.json'), 'utf8');
      catalog = JSON.parse(raw);
    }

    let products = catalog.products || [];
    if (categoryFilter && categoryFilter !== 'all') {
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
    return new Response(JSON.stringify({ error: 'Failed to load menu' }), {
      status: 500,
      headers: HEADERS
    });
  }
}
