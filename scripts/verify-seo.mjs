/**
 * Moe's PureBite — Local SEO, GEO, Schema.org, Markdown & MCP Verification Suite
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { INDEXNOW_KEY } from '../lib/catalog.js';
import { GET as getMenu, POST as postMenu } from '../api/menu.js';
import { GET as getSubs } from '../api/subscriptions.js';
import { GET as getNotFound } from '../api/not-found.js';
import { GET as getMarkdown } from '../api/markdown.js';
import { POST as postMcp, GET as getMcp } from '../api/mcp.js';
import proxyHandler from '../proxy.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function run() {
  console.log('1. Checking required static SEO/GEO files...');
  const requiredFiles = [
    'robots.txt',
    'sitemap.xml',
    'llms.txt',
    'llms-full.txt',
    'openapi.json',
    `${INDEXNOW_KEY}.txt`,
    'menu.html',
    'about.html',
    'contact.html',
    'privacy.html',
    'docs.html',
    'mcp.html',
    'BingSiteAuth.xml',
    'data/menu.json',
    'data/subscriptions.json',
    '.well-known/ai-plugin.json',
    '.well-known/mcp/server-card.json',
    '.well-known/api-catalog',
    '.well-known/ai-catalog.json'
  ];
  for (const rel of requiredFiles) {
    const stat = await fs.stat(path.join(ROOT, rel));
    assert(stat.size > 10, `Expected non-empty file: ${rel}`);
  }

  console.log('2. Checking HTML pages metadata, canonical, JSON-LD, and content length...');
  for (const page of [
    'index.html',
    'menu.html',
    'subscriptions.html',
    'about.html',
    'contact.html',
    'privacy.html',
    'docs.html',
    'mcp.html'
  ]) {
    const html = await fs.readFile(path.join(ROOT, page), 'utf8');
    assert(html.includes('<link rel="canonical"'), `${page} missing canonical`);
    assert(html.includes('property="og:image"'), `${page} missing og:image`);
    assert(html.includes('property="og:type"'), `${page} missing og:type`);
    assert(html.includes('application/ld+json'), `${page} missing JSON-LD`);
    assert(!html.includes('user-scalable=no'), `${page} still has user-scalable=no`);

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert(ldMatch, `${page} JSON-LD parse failure`);
    JSON.parse(ldMatch[1]);

    const visibleTextLen = stripTags(html).length;
    assert(visibleTextLen >= 500, `${page} visible text too short (${visibleTextLen})`);
    console.log(`   OK ${page}: JSON-LD valid, visible text=${visibleTextLen} chars`);
  }

  console.log('3. Checking llms.txt & JSON discovery files...');
  const llmsTxt = await fs.readFile(path.join(ROOT, 'llms.txt'), 'utf8');
  assert(llmsTxt.includes('When to use'), 'llms.txt missing When to use section');
  for (const jsonRel of [
    'openapi.json',
    'data/menu.json',
    'data/subscriptions.json',
    '.well-known/ai-plugin.json',
    '.well-known/mcp/server-card.json',
    '.well-known/api-catalog',
    '.well-known/ai-catalog.json'
  ]) {
    JSON.parse(await fs.readFile(path.join(ROOT, jsonRel), 'utf8'));
  }

  console.log('4. Testing serverless APIs (/api/menu, /api/subscriptions, /api/markdown, /api/mcp)...');
  const menuRes = await getMenu(new Request('https://www.moespurebite.com/api/menu?category=burgers'));
  assert.equal(menuRes.status, 200);
  assert(menuRes.headers.get('ratelimit-limit') === '120', 'Expected RateLimit-Limit header');
  const menuData = await menuRes.json();
  assert(menuData.totalProducts >= 3, 'Expected burgers in /api/menu');

  const menuBadCat = await getMenu(new Request('https://www.moespurebite.com/api/menu?category=invalid_cat'));
  assert.equal(menuBadCat.status, 400);
  assert(menuBadCat.headers.get('content-type').includes('application/problem+json'));

  const menu405 = postMenu();
  assert.equal(menu405.status, 405);
  assert(menu405.headers.get('content-type').includes('application/problem+json'));

  const api404 = getNotFound(new Request('https://www.moespurebite.com/api/v1/missing'));
  assert.equal(api404.status, 404);
  assert(api404.headers.get('content-type').includes('application/problem+json'));

  const subRes = await getSubs(new Request('https://www.moespurebite.com/api/subscriptions'));
  assert.equal(subRes.status, 200);
  const subData = await subRes.json();
  assert(subData.pricing['14_days']['5_meals'] === '50', 'Expected live 50 JOD pricing');

  const mdHome = await getMarkdown(new Request('https://www.moespurebite.com/api/markdown?path=/'));
  assert.equal(mdHome.status, 200);
  assert(mdHome.headers.get('content-type').includes('text/markdown'));
  assert.equal(mdHome.headers.get('vary'), 'Accept');

  const md404 = await getMarkdown(
    new Request('https://www.moespurebite.com/api/markdown?path=/__missing&notFound=1')
  );
  assert.equal(md404.status, 404);
  assert(md404.headers.get('content-type').includes('text/markdown'));
  const md404Body = await md404.text();
  assert(md404Body.length >= 20 && md404Body.includes('llms.txt'));

  const mcpInfo = await getMcp();
  assert.equal(mcpInfo.status, 200);

  const mcpTools = await postMcp(
    new Request('https://www.moespurebite.com/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    })
  );
  const mcpToolsJson = await mcpTools.json();
  assert(mcpToolsJson.result.tools.length === 5, 'Expected 5 MCP tools');

  const mcpSearch = await postMcp(
    new Request('https://www.moespurebite.com/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'search_menu', arguments: { query: 'zinger' } }
      })
    })
  );
  const mcpSearchJson = await mcpSearch.json();
  assert(mcpSearchJson.result.structuredContent.count >= 2, 'Expected Zinger items from MCP search');

  const mcpSubRes = await postMcp(
    new Request('https://www.moespurebite.com/api/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'resources/read',
        params: { uri: 'purebite://subscriptions' }
      })
    })
  );
  const mcpSubJson = await mcpSubRes.json();
  assert(mcpSubJson.result?.contents?.[0]?.text?.length > 100, 'Expected non-empty purebite://subscriptions resource');

  console.log('5. Testing proxy.js Markdown negotiation & Vary: Accept...');
  const proxyHtmlResp = proxyHandler(
    new Request('https://www.moespurebite.com/', {
      headers: { Accept: 'text/html,application/xhtml+xml' }
    })
  );
  assert(proxyHtmlResp instanceof Response);

  const proxyMdResp = proxyHandler(
    new Request('https://www.moespurebite.com/', {
      headers: { Accept: 'text/markdown' }
    })
  );
  assert(proxyMdResp instanceof Response);
  const rewriteHeader = proxyMdResp.headers.get('x-middleware-rewrite') || '';
  assert(rewriteHeader.includes('/api/markdown'), 'Expected rewrite to /api/markdown for Accept: text/markdown');

  const proxy404Resp = proxyHandler(
    new Request('https://www.moespurebite.com/__ora-404-probe', {
      headers: { Accept: 'text/markdown' }
    })
  );
  const rewrite404 = proxy404Resp.headers.get('x-middleware-rewrite') || '';
  assert(rewrite404.includes('notFound=1'), 'Expected rewrite with notFound=1 for missing markdown route');

  console.log('✅ ALL SEO, GEO, Schema.org, API, MCP, and Markdown negotiation checks PASSED!');
}

run().catch(err => {
  console.error('❌ verify-seo failed:', err);
  process.exit(1);
});
