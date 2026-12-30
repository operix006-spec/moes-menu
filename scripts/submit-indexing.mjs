/**
 * Moe's PureBite — Search Engine & AI Discovery Submission Script
 *
 * 1. Submits all public URLs to IndexNow (Bing, ChatGPT Search index, Yandex, Naver, Seznam).
 * 2. If GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS is set:
 *    - Submits sitemap.xml to Google Search Console API (webmasters v3).
 *    - Submits URL_UPDATED notifications to Google Indexing API (v3).
 * 3. Verifies live deployment readiness (robots.txt, sitemap.xml, llms.txt, /api/mcp).
 */

import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { SITE_URL, INDEXNOW_KEY } from '../lib/catalog.js';

const URLS = [
  `${SITE_URL}/`,
  `${SITE_URL}/menu`,
  `${SITE_URL}/subscriptions`,
  `${SITE_URL}/about`,
  `${SITE_URL}/contact`,
  `${SITE_URL}/privacy`,
  `${SITE_URL}/docs`,
  `${SITE_URL}/mcp`,
  `${SITE_URL}/llms.txt`,
  `${SITE_URL}/llms-full.txt`
];

async function submitIndexNow() {
  const payload = {
    host: new URL(SITE_URL).hostname,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: URLS
  };

  for (const endpoint of [
    'https://api.indexnow.org/indexnow',
    'https://www.bing.com/indexnow',
    'https://yandex.com/indexnow'
  ]) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const txt = await res.text();
      console.log(`IndexNow [${endpoint}] => HTTP ${res.status} ${txt.slice(0, 160)}`);
    } catch (err) {
      console.warn(`IndexNow [${endpoint}] error:`, err.message);
    }
  }
}

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(sa, scopes) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: scopes.join(' '),
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600
    })
  );
  const unsigned = `${header}.${claim}`;
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(unsigned);
  const signature = sign
    .sign(sa.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`
    })
  });
  if (!res.ok) {
    throw new Error(`Google OAuth failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return data.access_token;
}

async function submitGoogleSearchConsoleAndIndexing() {
  let saJsonStr = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!saJsonStr && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    saJsonStr = await fs.readFile(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8');
  }

  if (!saJsonStr) {
    console.log(
      'Google Search Console / Indexing API skipped: set GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS to automate Google API submission.'
    );
    return;
  }

  const sa = JSON.parse(saJsonStr);
  const token = await getGoogleAccessToken(sa, [
    'https://www.googleapis.com/auth/webmasters',
    'https://www.googleapis.com/auth/indexing'
  ]);

  // 1. Submit sitemap to Search Console (requires siteUrl added & service account added as Owner)
  const siteUrlEncoded = encodeURIComponent(`${SITE_URL}/`);
  const feedUrlEncoded = encodeURIComponent(`${SITE_URL}/sitemap.xml`);
  const gscRes = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${siteUrlEncoded}/sitemaps/${feedUrlEncoded}`,
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` }
    }
  );
  console.log(
    `Google Search Console Sitemap PUT => HTTP ${gscRes.status} ${await gscRes.text()}`
  );

  // 2. Push URL notifications via Indexing API
  for (const url of URLS.slice(0, 6)) {
    const idxRes = await fetch(
      'https://indexing.googleapis.com/v3/urlNotifications:publish',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ url, type: 'URL_UPDATED' })
      }
    );
    console.log(`Google Indexing API [${url}] => HTTP ${idxRes.status}`);
  }
}

async function checkLiveEndpoints() {
  for (const pathCheck of [
    '/',
    '/menu',
    '/subscriptions',
    '/about',
    '/contact',
    '/privacy',
    '/robots.txt',
    '/sitemap.xml',
    '/llms.txt',
    '/openapi.json',
    '/api/menu',
    '/api/mcp',
    `/${INDEXNOW_KEY}.txt`
  ]) {
    try {
      const r = await fetch(`${SITE_URL}${pathCheck}`);
      console.log(`Live Check ${pathCheck} => HTTP ${r.status} (${r.headers.get('content-type')})`);
    } catch (err) {
      console.warn(`Live Check ${pathCheck} failed:`, err.message);
    }
  }
}

async function run() {
  console.log('=== Checking Live Site Endpoints ===');
  await checkLiveEndpoints();

  console.log('\n=== Submitting to IndexNow (Bing / ChatGPT Search / Yandex) ===');
  await submitIndexNow();

  console.log('\n=== Google Search Console & Indexing API ===');
  await submitGoogleSearchConsoleAndIndexing();
}

run().catch(err => {
  console.error('submit-indexing error:', err);
  process.exit(1);
});
