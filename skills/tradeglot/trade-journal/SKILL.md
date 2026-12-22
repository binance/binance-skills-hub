---
name: trade-journal
description: |
  Keep and review a journal of an agent's or user's Binance orders: why each order was placed,
  who approved it and how it ended, then review results by reason and check discipline.
  Use for: "show my agent's trade journal", "why did my bot take this trade", "review my last 20 trades",
  "which of my rules is losing money".
version: 0.1.0
license: MIT
metadata:
  author: tradeglot
  version: "0.1.0"
---

# Trade journal

A journal answers two questions a balance cannot: why was each trade taken, and did the reason hold up. Keep one line per order event, then review the lines in batches. This skill never places orders.

## Record

Write one line for each order event (sent, filled, changed, closed, cancelled, blocked). Use UTC and the venue's symbol.

| Field | Example |
| --- | --- |
| time_utc | 2026-12-22T01:30:00Z |
| event | filled |
| symbol, market | BTCUSDT, spot |
| side, size | buy, 0.02587 |
| price | 64,250.00 |
| stop, take profit | 63,610.00, 65,530.00 |
| loss at stop, % of equity | 20.00 USDT, 1.0% |
| reason | One sentence: the signal, rule or request behind the order |
| source | user, strategy name and version, or assistant |
| approved_by | user, or written limits (name the limit set) |
| result (on close) | +12.40 USDT, +0.62 R, fees 1.28 |

A blocked order gets a line too, with the rule that blocked it. Never edit a past line; add a correction line that points to it.

Store the journal where the user can read it: a CSV or JSON Lines file, a sheet, or the platform's own journal.

## Review

When asked, or every 20 closed trades:

1. Count trades, wins, losses, and the average win and loss in R (multiples of the loss at stop).
2. Group by `reason` and `source`. A reason with many trades and a negative total is a rule to question, not to trade harder.
3. Check discipline: orders without a stop, orders above the risk limit, trades outside the allowed symbols, changes to a stop that widened the risk. List each one.
4. Compare fees and slippage with the plan; large gaps mean the costs used in testing were too low.
5. Write three plain findings and one change to test next, on paper first.

Fewer than about 30 closed trades are too few to judge a strategy; say so.

## Say it right

- Show money in the international format (4,116.40) with its currency, and losses plainly.
- A good review explains past trades; it does not predict the next ones. Trading involves risk of loss.
