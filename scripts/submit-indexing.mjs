/**
 * Tells search engines that the pages changed:  npm run submit:index
 * 1. IndexNow (Bing, Yandex and others) with the pages of the live sitemap.
 * 2. Google Search Console sitemap, only when GOOGLE_SERVICE_ACCOUNT_JSON is set.
 */
import crypto from 'node:crypto';
import { SITE_URL, INDEXNOW_KEY } from '../lib/catalog.js';

const sitemap = await fetch(`${SITE_URL}/sitemap.xml`).then(r => r.text());
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
if (!urls.length) throw new Error('The live sitemap has no pages.');

const key = await fetch(`${SITE_URL}/${INDEXNOW_KEY}.txt`);
if (!key.ok || (await key.text()).trim() !== INDEXNOW_KEY) throw new Error('The IndexNow key file is not live yet.');

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE_URL).hostname, key: INDEXNOW_KEY, keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`, urlList: urls })
});
console.log(`IndexNow: ${urls.length} pages => HTTP ${res.status} (200 or 202 means accepted)`);

const secret = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
if (!secret) {
  console.log('Google Search Console: skipped, GOOGLE_SERVICE_ACCOUNT_JSON is not set.');
} else {
  const sa = JSON.parse(secret);
  const b64 = v => Buffer.from(v).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/webmasters', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600
  }))}`;
  const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key, 'base64url');
  const token = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` })
  }).then(r => r.json());
  const put = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(`${SITE_URL}/`)}/sitemaps/${encodeURIComponent(`${SITE_URL}/sitemap.xml`)}`, {
    method: 'PUT', headers: { Authorization: `Bearer ${token.access_token}` }
  });
  console.log(`Google Search Console sitemap => HTTP ${put.status}`);
}
