import { next, rewrite } from '@vercel/functions';

const KNOWN_HTML_PATHS = new Set([
  '/',
  '/index',
  '/index.html',
  '/menu',
  '/menu.html',
  '/subscriptions',
  '/subscriptions.html',
  '/about',
  '/about.html',
  '/contact',
  '/contact.html',
  '/privacy',
  '/privacy.html'
]);

const STATIC_EXT_RE =
  /\.(css|js|mjs|jpg|jpeg|png|webp|svg|avif|gif|ico|woff|woff2|ttf|eot|json|xml|txt|map|sql|ps1|exe|log)$/i;

function wantsMarkdown(acceptHeader) {
  if (!acceptHeader) return false;
  const lower = acceptHeader.toLowerCase();
  if (!lower.includes('text/markdown')) return false;

  const parts = lower.split(',').map(p => p.trim());
  let mdQ = 0;
  let htmlQ = 0;

  for (const part of parts) {
    const [media, ...params] = part.split(';').map(s => s.trim());
    let q = 1;
    for (const prm of params) {
      if (prm.startsWith('q=')) {
        const parsed = parseFloat(prm.slice(2));
        if (!Number.isNaN(parsed)) q = parsed;
      }
    }
    if (media === 'text/markdown') mdQ = Math.max(mdQ, q);
    if (media === 'text/html') htmlQ = Math.max(htmlQ, q);
  }

  return mdQ > 0 && mdQ >= htmlQ;
}

export const config = {
  matcher: [
    '/((?!assets/|api/|\\.well-known/|favicon\\.ico|robots\\.txt|sitemap\\.xml|llms\\.txt|llms-full\\.txt|openapi\\.json|7c9e4b2a1f8d4e609a3c5b7d2e8f1a4c\\.txt).*)'
  ]
};

export default function proxy(request) {
  const url = new URL(request.url);
  const accept = request.headers.get('accept') || '';
  const pathname = url.pathname;

  if (wantsMarkdown(accept)) {
    const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
    if (KNOWN_HTML_PATHS.has(normalized)) {
      const target = new URL('/api/markdown', request.url);
      target.searchParams.set('path', normalized);
      return rewrite(target);
    }
    if (!STATIC_EXT_RE.test(normalized)) {
      const target = new URL('/api/markdown', request.url);
      target.searchParams.set('path', normalized);
      target.searchParams.set('notFound', '1');
      return rewrite(target);
    }
  }

  return next({
    headers: {
      Vary: 'Accept'
    }
  });
}
