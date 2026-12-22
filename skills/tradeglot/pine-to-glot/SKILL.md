---
name: pine-to-glot
description: |
  Convert a TradingView Pine Script (v4 to v6) indicator or strategy to Glot, an open trading language,
  and check the result, so the rules can be read, tested and reused outside TradingView.
  Use for: "convert this Pine script", "move my TradingView strategy", "is this Pine code correct",
  "what does this Pine strategy actually do".
version: 0.1.0
license: MIT
metadata:
  author: tradeglot
  version: "0.1.0"
---

# Pine to Glot

## Overview

Glot is a deterministic trading language with an open specification (github.com/tradeglot/glot-spec). The TradeGlot MCP server converts Pine Script to Glot and reports, line by line, what converted exactly, what changed behavior and what needs a fix. Use it before running a TradingView idea anywhere else, including an agent on a Binance sub-account.

Status: Glot and the TradeGlot MCP server are in development (beta). Results can change between versions.

## Connect

Add the TradeGlot MCP server (Streamable HTTP, sign in with a TradeGlot ID when the client asks):

```bash
claude mcp add --transport http tradeglot https://mcp.tradeglot.com/mcp
```

## When to Use This Skill

| User intent | Tool |
|-------------|------|
| Convert Pine to Glot | `glot_convert_code` with `from = "pine"` |
| Check Glot code | `glot_compile_check` |
| Run the `test` blocks in Glot code | `glot_run_tests` |

## Steps

1. Call `glot_convert_code` with the whole script. Do not translate by hand: the converter keeps the exact meaning where it can and reports the rest.
2. Read `summary` and `items`. Explain each `warning` and `behaviorChanges` item to the user with its line number.
3. Fix items that need it, then call `glot_compile_check` until there are no errors.
4. Common fix: Pine sizes in contracts become `lots(...)` (warning `GLT-W0301`). Suggest `risk_pct(...)` with a stop so the size scales with the account.
5. `lookahead_on` in a strategy reads future bars; the converter turns it off. Tell the user results may differ from TradingView for that reason.

## Rules

- Send only code the user is allowed to share; the server processes it to answer the call.
- Converting a strategy does not make it profitable. Before any live use, backtest with costs and an out-of-sample period, then run on paper.
- These tools do not place orders and cannot move funds.
- Not investment advice. Trading involves risk of loss.
