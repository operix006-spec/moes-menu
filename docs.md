---
title: "Public REST API v1 Documentation | Moe's PureBite"
description: "Read-only JSON REST API for the Moe's PureBite gluten-free menu, prices in JOD and meal subscriptions in Amman, Jordan. No key needed, with OpenAPI 3.1."
url: https://www.moespurebite.com/docs
language: en
updated: 2026-12-31
---

# Moe's PureBite public API

The API returns our live gluten-free menu, prices in JOD and subscription plans as JSON. It is read-only, needs no key, and is described in an OpenAPI 3.1 file. An MCP server with the same data is available for AI assistants.

[OpenAPI file](https://www.moespurebite.com/openapi.json) [MCP server](https://www.moespurebite.com/mcp)

## Base address and versions

The base address is `https://www.moespurebite.com/api/v1`. The same endpoints also work without the version, for example `/api/menu`. Every reply has an `X-API-Version` header. If an endpoint is going to be removed, the `Deprecation` and `Sunset` headers announce it at least 90 days earlier.

## Endpoints

### GET /api/v1/menu

The full menu. Optional filters: `category` and `q`.

```
curl "https://www.moespurebite.com/api/v1/menu?category=burgers"
```

### GET /api/v1/subscriptions

Plans, prices and the four-week schedule.

```
curl "https://www.moespurebite.com/api/v1/subscriptions"
```

### GET /api/product-image

The photo of a dish. Parameters: `id`, and `w` (480 or 960).

### POST /api/v1/mcp

Model Context Protocol over streamable HTTP.

```
curl -X POST "https://www.moespurebite.com/api/v1/mcp" -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Errors

Errors use `application/problem+json` (RFC 9457) with a code and a suggested fix.

```
{
  "type": "https://www.moespurebite.com/docs#errors",
  "title": "API Endpoint Not Found",
  "status": 404,
  "code": "endpoint_not_found",
  "detail": "No API endpoint exists at /api/v1/unknown."
}
```

## Fair use

Please keep it under 120 requests a minute and cache the replies. The menu does not change often.
