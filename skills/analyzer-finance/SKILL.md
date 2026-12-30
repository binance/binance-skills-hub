---
name: analyzer-finance
description: Deterministic historical crypto backtesting, 250-combo TP/SL sweeps, 7-venue perpetual funding comparison, closed-candle technical signals, and token/wallet risk checks via Analyzer Finance Agent API (56 MCP tools, 27 A2A skills, x402 v2 across 9 mainnet chains including BNB Smart Chain).
version: 1.6.0
license: MIT
---

# Analyzer Finance

Analyzer Finance provides non-custodial market intelligence, risk checks, and deterministic strategy validation for AI agents over open protocols (`MCP v1.6.0`, `A2A v1.0 & v0.3`, and `x402 v2`). It never holds private keys or user funds and never submits orders on a caller's behalf.

## Capabilities

- **Free Discovery & Validation:** Inspect live prices and inventory (`GET /api/v1/agent-sales/catalog`, `GET /api/v1/agent-sales/products`), read SHA-256 verified historical samples (`GET /api/v1/agent-sales/samples`), and validate inline strategy JSON and candle coverage (`POST /api/v1/agent-sales/strategy-preflight`) at zero cost before paying.
- **Deterministic Historical Backtests (`$0.02`/day):** Replay declarative strategy rules on 1 day to 2 years of finalized closed futures candles and receive return, max drawdown, trade counts, Sharpe, Sortino, profit factor, and dataset SHA-256 digest.
- **Shared TP/SL Optimization (`$0.20`/day):** Sweep 2 to 250 stop-loss/take-profit combinations in one call with zero per-trial fee.
- **Closed-Candle Signals & Market Intel (`$0.005`–`$0.05`/call):** Latest closed-candle pattern signals (`5m`–`1w`), technical snapshots, indicators, market movers, correlation matrices, 7-venue perpetual funding & basis, stablecoin peg checks, EVM gas estimates, DeFi yields, and prediction-market spreads.
- **Risk Checks (`$0.01`–`$0.02`/call):** EVM/Solana token risk findings (`warning_level` and findings only, never an approval or safety guarantee), wallet address risk flags, and x402 seller checks.

## Usage

### MCP Setup

- **Streamable HTTP MCP (`56` tools):** `https://analyzer.finance/api/v1/agent-sales/mcp`
- **Stdio MCP bridge:** `npx -y analyzer-agent-mcp`

### Free Preflight Example

```bash
curl -s -X POST https://analyzer.finance/api/v1/agent-sales/strategy-preflight \
  -H 'Content-Type: application/json' \
  -d '{"product_input":{"product":"backtest","symbol":"BTC/USDT","timeframe":"1h","pattern_expression":"RSI Oversold","days":30}}'
```

### Payment Flow

Paid endpoints under `/api/v1/agent-sales/x402/*` return `HTTP 402 PAYMENT-REQUIRED` supporting 9 mainnet chains (including BNB Smart Chain `USD1` EIP-3009 and Permit2 `USDT`/`USDC`, Base, Solana, Arbitrum, Polygon, Avalanche, Robinhood Chain, Arc, and X Layer) or prepaid `X-Credit-Token`. Invalid requests fail (`409`/`422`) before payment is requested.

## Scope & Guardrails

- All backtests and optimizations are historical in-sample simulations, not financial advice or profit guarantees. Losses and zero-trade runs are valid outputs.
- Risk endpoints return objective findings and warning levels only; the caller is responsible for all decisions.
- Never paste private keys or seed phrases into chat; read credentials from dedicated low-balance environment variables only.

## Links

- Documentation: https://analyzer.finance/agents/docs/
- OpenAPI Specification: https://analyzer.finance/api/v1/agent-sales/openapi.json
- Open-Source Client Kit (MIT): https://github.com/HarryAnalyzer/analyzer-agent-api
