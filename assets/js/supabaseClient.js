/**
 * Data client
 * Moe's PureBite - 100% Gluten-Free Restaurant
 *
 * Customers only read public tables, so they get a tiny read-only client.
 * The full Supabase SDK (login + saving) is loaded on demand by loadFullSupabase()
 * when the admin panel is opened.
 */

const SUPABASE_URL = 'https://rycyfvhxlglnrkbvmwcb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ5Y3lmdmh4bGdsbnJrYnZtd2NiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc3NjQ2NjQsImV4cCI6MjEwMzM0MDY2NH0.nmVHTRcHa1JGy_PClyHvzthHhHVUBDjgn3vV86WmRJU';

class PublicQuery {
  constructor(table) {
    this.table = table;
    this.params = new URLSearchParams();
    this.one = false;
  }
  select(columns = '*') { this.params.set('select', columns); return this; }
  eq(column, value) { this.params.append(column, `eq.${value}`); return this; }
  filter(column, op, value) { this.params.append(column, `${op}.${value}`); return this; }
  or(conditions) { this.params.append('or', `(${conditions})`); return this; }
  order(column, opts = {}) { this.params.append('order', `${column}.${opts.ascending === false ? 'desc' : 'asc'}`); return this; }
  single() { this.one = true; return this; }
  then(resolve, reject) { return this.run().then(resolve, reject); }
  async run() {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/${this.table}?${this.params}`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
      });
      const body = await res.json();
      if (!res.ok) return { data: null, error: body };
      return { data: this.one ? (body[0] || null) : body, error: null };
    } catch (error) {
      return { data: null, error };
    }
  }
}

window.supabaseClient = { from: table => new PublicQuery(table), readOnly: true };

window.loadScript = function (src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(s);
  });
};

window.loadFullSupabase = async function () {
  if (!window.supabaseClient.readOnly) return window.supabaseClient;
  if (!window.supabase) {
    await window.loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js');
  }
  window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return window.supabaseClient;
};
