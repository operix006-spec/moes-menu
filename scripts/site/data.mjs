import { SUPABASE_URL, SUPABASE_ANON_KEY, loadLiveCatalog } from '../../lib/catalog.js';

async function table(query) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        signal: AbortSignal.timeout(20000)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === 3) throw new Error(`Could not read ${query.split('?')[0]}: ${err.message}`);
    }
  }
}

/** Reads the public data of the restaurant (nothing is ever written). */
export async function loadData() {
  const [products, categories, settings, home, about, subscription] = await Promise.all([
    table('products?select=*'),
    table('categories?select=*&order=order.asc'),
    table('settings?select=*&id=eq.global'),
    table('home_content?select=*&id=eq.global'),
    table('about_content?select=*&id=eq.global'),
    table('subscription_config?select=*&id=eq.global')
  ]);
  if (!products.length || !settings.length || !subscription.length) throw new Error('The database returned empty tables, nothing was built.');
  const raw = { products, categories, settings: settings[0], home: home[0] || {}, about: about[0] || {}, subscription: subscription[0] };
  return { raw, catalog: await loadLiveCatalog() };
}
