---
title: GeoMacro Risk Gate
description: Pre-trade geopolitical, macro-FX, sanctions, bilateral corridor, and critical minerals risk guardrail for AI trading and treasury agents. Supports x402 v2 pay-per-call in USDC and USDT on BNB Smart Chain (eip155:56) or API key authentication.
metadata:
  version: 1.1.0
  author: blocknine0
  license: MIT
---

# GeoMacro Risk Gate

Run deterministic, Ed25519-signed pre-trade risk checks before executing Spot, Futures, or DeFi treasury transactions. Returns one of four structured verdicts (`CONTINUE`, `REDUCE_LIMIT`, `REQUIRE_APPROVAL`, `PAUSE`) with verifiable evidence across 100+ countries.

## When to Use This Skill

- Before placing Spot or Futures orders on Binance when sudden geopolitical escalations, OFAC sanctions, or FX/stablecoin peg shocks could impact execution.
- When screening bilateral payment or trade corridors (`origin_iso3` -> `destination_iso3`) for chokepoint war-risk and sanctions exposure.
- When screening counterparties, entities, or HS commodity codes against OFAC, FATF, and critical-minerals/FEOC restrictions.

## Setup (MCP Server)

Add `geomacro-risk-gate-mcp` (`v1.1.0` on npm) to your MCP client alongside Binance MCP:

    {
      "mcpServers": {
        "geomacro-risk-gate": {
          "command": "npx",
          "args": ["-y", "geomacro-risk-gate-mcp"]
        }
      }
    }

Or connect directly via Streamable HTTP MCP: `https://geomacro.live/api/mcp`

## Payment & Authentication (x402 v2 or API Key)

- **Accountless x402 v2 (Recommended for Autonomous Agents):**
  - Endpoint: `POST https://geomacro.live/api/v1/payments/usdc-risk-gate`
  - BNB Smart Chain (`eip155:56`): **USDC** (`0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d`) and **USDT** (`0x55d398326f99059fF775485246999027B3197955`) via Permit2
  - Also live on Base (`eip155:8453`), Arbitrum (`eip155:42161`), Optimism (`eip155:10`), Polygon (`eip155:137`), Arc (`eip155:5042`), and X Layer (`eip155:196`)
  - Tiers: `FOCUSED` ($0.05), `STANDARD` ($0.15), `COMPLEX` ($0.25)
- **Bearer API Key (Optional):** Set `GEOMACRO_API_KEY=gmk_live_...` (`https://geomacro.live/pricing`).
- **Free Public Endpoints:** `GET https://geomacro.live/api/public/risk-indices`

## Included Tools

1. `check_risk_gate`: Country pre-flight check (`country_iso3`, `category`: `GEOPOLITICS` | `MACRO_FX` | `CRITICAL_MINERALS`, `tier`, `network`, `currency`).
2. `check_corridor_gate`: Bilateral corridor gate (`origin_iso3`, `destination_iso3`, `tier`, `network`, `currency`).
3. `screen_sanctions`: Entity, country, and HS-code screening against OFAC, FATF, and export controls.

## Links

- Website: https://geomacro.live
- Binance Agent OS Guardrail Template: https://github.com/blocknine0/binance-mcp-geomacro-guardrail
- MCP Repo: https://github.com/blocknine0/geomacro-risk-gate-mcp
