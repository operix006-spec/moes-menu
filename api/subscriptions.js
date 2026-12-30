import fs from 'node:fs/promises';
import path from 'node:path';
import { SITE_URL, loadLiveCatalogCached, getJordanScheduleContext } from '../lib/catalog.js';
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

export async function GET() {
  try {
    let payload;
    try {
      const catalog = await loadLiveCatalogCached();
      payload = {
        generatedAt: catalog.generatedAt,
        business: catalog.business,
        pricing: catalog.subscriptions.pricing,
        dailySchedule: catalog.subscriptions.dailySchedule,
        mealLibrary: catalog.subscriptions.mealLibrary
      };
    } catch (liveErr) {
      console.error('api/subscriptions live Supabase fallback:', liveErr.message);
      const raw = await fs.readFile(
        path.join(process.cwd(), 'data', 'subscriptions.json'),
        'utf8'
      );
      payload = JSON.parse(raw);
    }

    const scheduleWindow = getJordanScheduleContext();
    const activeMealIds = scheduleWindow.isFridayOff
      ? []
      : payload.dailySchedule?.[scheduleWindow.weekKey]?.[scheduleWindow.dayKey] || [];
    const activeMeals = activeMealIds
      .map(id => payload.mealLibrary?.[id])
      .filter(Boolean);

    return new Response(
      JSON.stringify(
        {
          ...payload,
          activeDailyWindow: {
            ...scheduleWindow,
            meals: activeMeals
          }
        },
        null,
        2
      ),
      { status: 200, headers: HEADERS }
    );
  } catch (err) {
    console.error('api/subscriptions error:', err);
    return problemResponse(
      500,
      'subscriptions_load_failed',
      'Subscriptions Service Error',
      'Failed to load subscription plans and schedule.',
      `Retry shortly or inspect ${SITE_URL}/data/subscriptions.json.`
    );
  }
}

export function POST() {
  return problemResponse(
    405,
    'method_not_allowed',
    'Method Not Allowed',
    'GET is the only supported method for /api/v1/subscriptions.',
    `Send a GET request to ${SITE_URL}/api/v1/subscriptions or POST JSON-RPC to ${SITE_URL}/api/mcp.`
  );
}
