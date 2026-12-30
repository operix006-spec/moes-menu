/**
 * AI assistants that ask for Markdown (Accept: text/markdown) get the Markdown copy of the page.
 * Everyone else gets the normal page.
 */
import { next, rewrite } from '@vercel/functions';
import { PAGES } from './lib/pages.js';

const KNOWN = new Set(PAGES);

function wantsMarkdown(accept) {
  let md = 0;
  let html = 0;
  for (const part of accept.toLowerCase().split(',')) {
    const [type, ...params] = part.trim().split(';').map(s => s.trim());
    const q = Number(params.find(p => p.startsWith('q='))?.slice(2) ?? 1);
    if (type === 'text/markdown') md = Math.max(md, q);
    if (type === 'text/html') html = Math.max(html, q);
  }
  return md > 0 && md >= html;
}

export default function proxy(request) {
  const { pathname } = new URL(request.url);
  const vary = { Vary: 'Accept' };
  if (!wantsMarkdown(request.headers.get('accept') || '')) return next({ headers: vary });

  const page = pathname.replace(/\.html$/, '').replace(/\/index$/, '/').replace(/(.)\/+$/, '$1');
  if (KNOWN.has(page)) {
    return rewrite(new URL(page === '/' ? '/index.md' : `${page}.md`, request.url), { headers: vary });
  }
  if (/\.\w{2,12}$/.test(pathname)) return next({ headers: vary });

  const site = 'https://www.moespurebite.com';
  return new Response(
    `# 404: page not found\n\nThere is no page at this address.\n\n- [Home](${site}/)\n- [Menu](${site}/menu)\n- [Subscriptions](${site}/subscriptions)\n- [All pages](${site}/llms.txt)\n`,
    { status: 404, headers: { ...vary, 'Content-Type': 'text/markdown; charset=utf-8', 'Cache-Control': 'no-store' } }
  );
}
