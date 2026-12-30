---
name: strategy-check
description: |
  Review a trading strategy, a Binance AI Pro or agent workflow, or a plain-language trading idea
  for common flaws (look-ahead, missing stop, unsized risk, overfitting, ignored costs) before it runs.
  Use for: "is my bot ready to run", "check this strategy", "review my AI Pro workflow",
  "what could go wrong with these rules".
version: 0.1.0
license: MIT
metadata:
  author: tradeglot
  version: "0.1.0"
---

# Strategy check

Many bot builders confirm that a workflow runs, not that it is sound. This skill reads the rules and lists the flaws that most often turn a good-looking test into a losing live run. It does not judge whether the strategy will make money, and it never places orders.

## Steps

1. **Restate the rules** as a numbered list: market and timeframe, entry condition, exit conditions, stop, size, and when the bot stops. Ask about anything missing instead of guessing.
2. **Check each item below.** For each one say pass, fail or unclear, with the rule number and one sentence why.
3. **Give a verdict:** "not ready" if any item marked must fails, otherwise "ready for paper", never "ready for real money" on the strength of a check alone.
4. **Suggest the next test**: a backtest with costs and an out-of-sample period (for Glot strategies see `glot-backtest-honestly`), then paper trading with written limits (`agent-risk-limits`).

## Checklist

| # | Item | Must | What fails it |
| --- | --- | --- | --- |
| 1 | Stop on every entry | yes | No stop, or a stop that is only "close if it looks bad" |
| 2 | Size from risk | yes | Fixed coin or lot amounts, "all in", size not tied to the stop (see `position-size`) |
| 3 | No look-ahead | yes | Uses the current bar's close or high before the bar closes, a higher timeframe that is not yet closed, or future data in any form |
| 4 | Costs counted | yes | Fees, spread, slippage or funding left out of any test |
| 5 | Out-of-sample result | yes | Only one tested period, or parameters tuned on the same data that judges them |
| 6 | Enough trades | no | Fewer than about 30 trades in the test |
| 7 | Few tuned parameters | no | Many parameters, or exact values such as 13.7, with no reason |
| 8 | Stop conditions for the bot | yes | No daily loss limit, no drawdown pause, no maximum orders per hour |
| 9 | Leverage named | yes | Leverage not stated, or chosen from a backtest's best result |
| 10 | Market conditions | no | Only tested in one trend; no rule for news, gaps or very low liquidity |

## Say it right

- Name the flaw and its fix; do not rewrite the whole strategy unless asked.
- A clean check means fewer known flaws, not a profitable strategy. Past results do not predict future results, and trading involves risk of loss.
- Never present a check, a backtest or paper results as a promise.
