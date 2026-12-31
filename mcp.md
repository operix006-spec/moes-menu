---
title: "Remote MCP Server (AI Assistants) | Moe's PureBite"
description: "Connect an AI assistant to the Moe's PureBite gluten-free menu through the Model Context Protocol: dish search, prices, daily meals and opening hours."
url: https://www.moespurebite.com/mcp
language: en
updated: 2026-12-31
---

# Moe's PureBite MCP server

This server lets an AI assistant read our live gluten-free menu, prices, daily subscription meals and opening hours through the Model Context Protocol. It is public, read-only and needs no login.

[Server card](https://www.moespurebite.com/.well-known/mcp/server-card.json) [API docs](https://www.moespurebite.com/docs)

## Connect

Add this to the settings of an MCP client that supports streamable HTTP:

```
{
  "mcpServers": {
    "moes-purebite": {
      "type": "streamable-http",
      "url": "https://www.moespurebite.com/api/mcp"
    }
  }
}
```

## Tools

- `search_menu`: find dishes in Arabic or English by word, category or price.
- `get_category_items`: all dishes in one category.
- `get_todays_subscription_meals`: the subscription meals for today or tomorrow, by Amman time.
- `get_subscription_plans`: plans, prices and the four-week schedule.
- `get_restaurant_info`: address, hours, phone and permit.

## Resources

- `purebite://menu`: the whole menu as JSON.
- `purebite://subscriptions`: plans and schedule as JSON.
