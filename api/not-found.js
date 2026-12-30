import { SITE_URL } from '../lib/catalog.js';

export const PROBLEM_HEADERS = {
  'Content-Type': 'application/problem+json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'X-API-Version': '1.0',
  'RateLimit-Limit': '120',
  'RateLimit-Remaining': '119',
  'RateLimit-Reset': '60',
  'Cache-Control': 'no-store'
};

export function problemResponse(status, code, title, detail, resolution) {
  return new Response(
    JSON.stringify(
      {
        type: `${SITE_URL}/docs#errors`,
        title,
        status,
        code,
        detail,
        resolution,
        docs: `${SITE_URL}/docs`,
        openapi: `${SITE_URL}/openapi.json`
      },
      null,
      2
    ),
    { status, headers: PROBLEM_HEADERS }
  );
}

function handleNotFound(request) {
  const url = new URL(request.url);
  return problemResponse(
    404,
    'endpoint_not_found',
    'API Endpoint Not Found',
    `No API endpoint exists at ${url.pathname}.`,
    `Use GET /api/v1/menu, GET /api/v1/subscriptions, or POST /api/v1/mcp. See ${SITE_URL}/docs and ${SITE_URL}/openapi.json.`
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: PROBLEM_HEADERS });
}

export function GET(request) {
  return handleNotFound(request);
}

export function POST(request) {
  return handleNotFound(request);
}

export function PUT(request) {
  return handleNotFound(request);
}

export function DELETE(request) {
  return handleNotFound(request);
}

export function PATCH(request) {
  return handleNotFound(request);
}
