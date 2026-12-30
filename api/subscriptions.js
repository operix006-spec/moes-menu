import fs from 'node:fs/promises';
import path from 'node:path';
import { loadLiveCatalog, getJordanScheduleContext } from '../lib/catalog.js';

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600'
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADERS });
}

export async function GET() {
  try {
    let payload;
    try {
      const catalog = await loadLiveCatalog();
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
    return new Response(JSON.stringify({ error: 'Failed to load subscriptions' }), {
      status: 500,
      headers: HEADERS
    });
  }
}
