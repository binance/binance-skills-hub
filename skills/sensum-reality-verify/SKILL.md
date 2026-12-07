---
name: sensum-reality-verify
description: Pre-trade reality verification, breaking rumor provenance (L0/L1/L2), narrative-vs-market shock detection, zero-lookahead SEC EDGAR XBRL history, and multi-leg crowding risk checks via Sensum (sensumai.org) MCP and x402 APIs.
version: 1.0.0
license: MIT
---

# Sensum Reality Verify

Use this skill whenever the user or an autonomous workflow needs to verify breaking market news, check whether a narrative move is priced in or backed by live tape flows, inspect zero-lookahead SEC EDGAR financials, or run a pre-trade crowding risk gate before acting on crypto or equity markets.

## Neutrality & Safety Policy

- This skill is **strictly read-only**. It never executes orders, signs transactions, transfers funds, or requests private keys, seed phrases, or exchange API credentials.
- Present all verdicts, provenance tiers, financial metrics, and risk lights as **factual research data**, never as investment advice or a recommendation to buy or sell any asset.
- Do not promote any coin, token, or asset, and never claim any asset or trade is guaranteed or safe.

## Connection Options

### Option 1: Streamable HTTP MCP (Recommended)

Connect your MCP-compatible agent client (Claude Code, Cursor, OpenClaw, LangChain, CrewAI, etc.) to:

- **Endpoint:** `https://sensumai.org/mcp`
- **Official MCP Registry ID:** `org.sensumai/sensum`
- **Transport:** Streamable HTTP (`POST /mcp` with JSON-RPC 2.0)

Quick health / tool discovery check with `curl`:

```bash
curl -sS -X POST https://sensumai.org/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

### Option 2: x402 v2 Pay-Per-Call HTTP Endpoints

For agents using autonomous x402 HTTP micropayments, discover schemas and pricing dynamically from:

- **OpenAPI 3.1.0 Discovery:** `https://sensumai.org/openapi.json`
- **Well-Known Manifest:** `https://sensumai.org/.well-known/x402`
- **Catalog:** `https://sensumai.org/api/v1/x402/catalog`

An unpaid request returns `HTTP 402 Payment Required` with the standard Base64-encoded challenge in the `PAYMENT-REQUIRED` header. Always preview payment terms and follow the user's wallet confirmation policy before authorizing any payment.

## Core Tools & When to Call Them

### 1. `sensum_shock_verify` — Narrative vs. Live Market Dynamics

Use when headlines or social chatter spike around an asset and you need to determine whether live market tape confirms a regime shift or indicates noise.

- **MCP tool:** `sensum_shock_verify`
- **x402 HTTP:** `GET https://sensumai.org/api/v1/x402/shock-verify?asset=<SYMBOL>`
- **Key arguments:**
  - `asset` (string, required): Ticker, symbol, or entity name (e.g., `BTC`, `ETH`, `NVDA`).
  - `tau_max` (string, optional): ISO-8601 UTC Point-in-Time cutoff for zero-lookahead historical evaluation.
- **Interpreting output:**
  - `verdict`: `NOISE_OR_PRICED_IN` | `REGIME_SHIFT_CONFIRMED` | `STEALTH_FLOW_ALERT`
  - `risk_light`: `GREEN` | `YELLOW` | `RED`
  - `gdi_stress_index` & `news_vs_gdi_divergence`: Quantifies stress and divergence between narrative intensity and market dynamics.

### 2. `verify_catalyst` — Breaking Rumor & Event Provenance

Use before acting on breaking news, regulatory rumors, protocol announcements, or earnings claims.

- **MCP tool:** `verify_catalyst`
- **x402 HTTP:** `GET https://sensumai.org/api/v1/x402/verify-catalyst?subject=<SYMBOL>&claim=<TEXT>`
- **Key arguments:**
  - `subject` (string, required): Target ticker or entity name.
  - `claim` (string, optional): Specific rumor or claim text to verify.
  - `tau_max` (string, optional): Optional ISO-8601 UTC Point-in-Time cutoff.
- **Interpreting output:**
  - Provenance classification (`L0` primary official filings/releases vs. `L1` wire/newsroom vs. `L2` social amplification), debunked flags, live tape cross-check, and 2-hop supply-chain spillover.

### 3. `query_sec_xbrl_history` — Zero-Lookahead SEC EDGAR XBRL

Use when analyzing US public equity fundamentals or verifying financial claims without lookahead bias.

- **MCP tool:** `query_sec_xbrl_history`
- **x402 HTTP:** `GET https://sensumai.org/api/v1/x402/sec-xbrl?subject=<TICKER>&period_type=annual`
- **Key arguments:**
  - `subject` (string, required): US public equity ticker or CIK.
  - `period_type` (string, optional): `annual` (default) or `quarterly`.
  - `tau_max` (string, optional): Strict filing date cutoff (`filed <= tau_max`).

### 4. `evaluate_trade_risk` — Pre-Trade Crowding & Divergence Gate

Use as a read-only risk check before presenting or simulating a multi-leg trade plan.

- **MCP tool:** `evaluate_trade_risk`
- **x402 HTTP:** `POST https://sensumai.org/api/v1/x402/evaluate-trade-risk`
- **JSON body example:**

```json
{
  "legs": [
    { "symbol": "BTC", "side": "LONG", "weight": 0.5 },
    { "symbol": "NVDA", "side": "LONG", "weight": 0.5 }
  ]
}
```

- **Interpreting output:**
  - `decision`: `ALLOW` | `SCALE_DOWN` | `BLOCK`
  - `position_scale_factor`: Numeric risk scaling factor (`0.0` to `1.0`) based on tape divergence and hidden multi-hop supply-chain crowding.

## Recommended Agent Workflow

1. **Before reacting to news:** Run `verify_catalyst` to check whether an L0 primary source exists or the narrative is unverified/debunked.
2. **Before sizing a trade:** Run `sensum_shock_verify` on each primary asset and `evaluate_trade_risk` on the combined legs.
3. **Report clearly:** Surface the exact provenance tier, `risk_light`, `verdict`, and any data limitations transparently to the user.
