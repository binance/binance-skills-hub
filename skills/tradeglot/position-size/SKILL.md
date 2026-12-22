---
name: position-size
description: |
  Work out an order size on Binance from the account equity, the risk per order and the stop,
  then fit it to the symbol's LOT_SIZE and NOTIONAL filters.
  Use for: "how much BTC should I buy with 1% risk", "size this order for my stop",
  "is this order too small to place", before any order that has a stop.
version: 0.1.0
license: MIT
metadata:
  author: tradeglot
  version: "0.1.0"
---

# Position size from risk

Size comes from how much the user accepts to lose if the stop is hit, not from a fixed number of lots or coins. This skill computes that size and fits it to the venue's rules. It never places an order.

## Inputs

Ask for, or read, these. Never guess equity or the stop.

| Input | Example |
| --- | --- |
| Equity of the account (or sub-account) the order uses | 2,000.00 USDT |
| Risk per order, % of equity | 1% (ceiling 5%) |
| Entry price | 64,250.00 |
| Stop price | 63,610.00 |
| Fee rate per side, and expected slippage per unit | 0.10%, 5.00 |
| Venue rules for the symbol | step size 0.00001, minimum quantity 0.00001, minimum notional 5.00 |
| Leverage, if any (futures and margin) | 3x |

## Steps

1. Risk amount = equity × risk %. Example: 2,000.00 × 1% = 20.00.
2. Loss per unit at the stop = |entry − stop| + slippage + fees on both sides (entry × fee + stop × fee). Example: 640.00 + 5.00 + 64.25 + 63.61 = 772.86.
3. Raw size = risk amount ÷ loss per unit. Example: 20.00 ÷ 772.86 = 0.025878.
4. Round **down** to the step size. Example: 0.02587. Never round up: that would break the risk limit.
5. Check the minimums. If the rounded size is below the minimum quantity, or size × entry is below the minimum notional, the order cannot be placed within the limit. Say so; do not raise the size.
6. With leverage, margin = size × entry ÷ leverage. Leverage changes the margin used, **not** the loss at the stop. Check the margin fits the free balance.
7. Show the result as one line: size, notional, margin, loss at stop, and that loss as % of equity.

## Binance symbol rules (public, no API key)

- Spot: `GET https://api.binance.com/api/v3/exchangeInfo?symbol=BTCUSDT`. Read `filters`: `LOT_SIZE` (`stepSize`, `minQty`) and `NOTIONAL` or `MIN_NOTIONAL` (`minNotional`).
- USDⓈ-M futures: `GET https://fapi.binance.com/fapi/v1/exchangeInfo`, the entry for the symbol: `LOT_SIZE` and `MIN_NOTIONAL` (`notional`).
- Fees: use the user's own rate if known; otherwise say which default rate you assumed.

In a Glot strategy, prefer `risk_pct(...)` with a stop on the order, so the engine does these steps on every trade and the size scales with the account.

## Say it right

- Show money in the international format (4,116.40) with its currency.
- The loss at the stop is an estimate: gaps and fast markets can fill a stop worse than its price.
- Correct sizing limits the damage of one trade; it does not make a strategy profitable. Trading involves risk of loss.
