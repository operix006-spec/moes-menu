/**
 * Dish photos uploaded from the admin panel are stored as text inside the database.
 * This endpoint turns them into normal, light, cacheable images: /api/product-image?id=zinger-wrap&w=480
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../lib/catalog.js';
import { problemResponse } from './not-found.js';

const WIDTHS = [480, 960];

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const id = params.get('id') || '';
  const width = WIDTHS.includes(Number(params.get('w'))) ? Number(params.get('w')) : 480;
  if (!/^[\w-]{1,80}$/.test(id)) {
    return problemResponse(400, 'invalid_id', 'Invalid dish id', 'The id parameter is missing or malformed.', 'Use a dish id returned by GET /api/menu.');
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/products?select=image&id=eq.${encodeURIComponent(id)}`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error(`database HTTP ${res.status}`);
    const image = (await res.json())[0]?.image || '';

    if (image && !image.startsWith('data:')) {
      return Response.redirect(new URL(`/${image.replace(/^\//, '')}`, request.url), 302);
    }
    const match = /^data:(image\/(?:png|jpe?g|webp|avif|gif));base64,/.exec(image);
    if (!match) {
      return problemResponse(404, 'image_not_found', 'Photo not found', `No photo is stored for "${id}".`, 'Use a dish id returned by GET /api/menu.');
    }

    let body = Buffer.from(image.slice(match[0].length), 'base64');
    let type = match[1];
    try {
      const { default: sharp } = await import('sharp');
      // Wide banners show a small dish in the middle, so they need twice the width to look sharp
      const { width: w, height: h } = await sharp(body).metadata();
      body = await sharp(body).resize({ width: w > h * 2 ? width * 2 : width, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
      type = 'image/webp';
    } catch (err) {
      console.error('api/product-image: sending the original photo:', err.message);
    }

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=300, s-maxage=60, stale-while-revalidate=86400',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch (err) {
    console.error('api/product-image error:', err);
    return problemResponse(502, 'image_unavailable', 'Photo unavailable', 'The photo could not be read right now.', 'Try again in a moment.');
  }
}
