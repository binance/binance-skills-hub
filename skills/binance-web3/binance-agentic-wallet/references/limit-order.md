# Limit Order

Place, list, and cancel limit orders. A limit order executes automatically once the token hits the specified trigger price.

## Security Pre-Check

Before executing `limit-order buy` or `limit-order sell`, complete the swap security pre-check in [security.md §1](security.md#1-swap-security-pre-check). This includes auditing non-trusted target tokens and presenting the security summary to the user.

## Fees

Limit orders are subject to Binance Web3 Wallet trading fees (charged when the order executes). For the current fee schedule, see: https://www.binance.com/en/support/faq/detail/87cbb1ca0df34a348eaecb73c26167d7

## `limit-order buy`

Place a limit buy order — purchase a token using USDT, USDC, or BNB when it drops to the target price.

### Syntax

```bash
baw limit-order buy --triggerPrice <triggerPrice> --fromTokenQty <fromTokenQty> --fromToken <fromToken> --toToken <toToken> --binanceChainId <binanceChainId> [--slippage <slippage>] [--mev <mev>] [--gasLevel <gasLevel>] --json
```

### Parameters

| Parameter          | Required | Default | Description                                                                           |
|--------------------|----------|---------|---------------------------------------------------------------------------------------|
| `--triggerPrice`   | Yes      | —       | USD price that activates the order (e.g. `100`)                                       |
| `--fromTokenQty`   | Yes      | —       | Amount to spend, in human-readable units                                              |
| `--fromToken`      | Yes      | —       | Source token contract address — only USDT, USDC, and Native Token are supported       |
| `--toToken`        | Yes      | —       | Contract address of the token to buy                                                  |
| `--binanceChainId` | Yes      | —       | Binance chain ID: `56` (BSC), `CT_501` (Solana). For a full list, see `wallet chains` |
| `--slippage`       | No       | `auto`  | Slippage tolerance: "auto" or 0–100 (e.g., "2.5" = 2.5%)                              |
| `--mev`            | No       | `true`  | MEV protection: "true" or "false"                                                     |
| `--gasLevel`       | No       | `MEDIUM`  | Gas level: "LOW", "MEDIUM", or "HIGH"                                                 |

### Example

```bash
# Spend 100 USDT to buy a token when its price drops to $10
baw limit-order buy --triggerPrice 10 --fromTokenQty 100 --fromToken 0x55d398326f99059fF775485246999027B3197955 --toToken 0xcaca...1231 --binanceChainId 56 --json

# Spend 0.4 BNB to buy a token when its price drops to $5
baw limit-order buy --triggerPrice 5 --fromTokenQty 0.4 --fromToken 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE --toToken 0xcaca...1231 --binanceChainId 56 --json
```

### Response

```json
{ "success": true, "data": { "strategyId": "9876543210" } }
```

---

## `limit-order sell`

Place a limit sell order — sell a token for USDT, USDC, or BNB when it reaches the target price.

### Syntax

```bash
baw limit-order sell --triggerPrice <triggerPrice> --fromTokenQty <fromTokenQty> --fromToken <fromToken> --toToken <toToken> --binanceChainId <binanceChainId> [--slippage <slippage>] [--mev <mev>] [--gasLevel <gasLevel>] --json
```

### Parameters

| Parameter          | Required | Default | Description                                                                           |
|--------------------|----------|---------|---------------------------------------------------------------------------------------|
| `--triggerPrice`   | Yes      | —       | USD price that activates the order (e.g. `200`)                                       |
| `--fromTokenQty`   | Yes      | —       | Amount of tokens to sell, in human-readable units                                     |
| `--fromToken`      | Yes      | —       | Contract address of the token to sell                                                 |
| `--toToken`        | Yes      | —       | Destination token contract address — only USDT, USDC, and Native Token are supported  |
| `--binanceChainId` | Yes      | —       | Binance chain ID: `56` (BSC), `CT_501` (Solana). For a full list, see `wallet chains` |
| `--slippage`       | No       | `auto`  | Slippage tolerance: "auto" or 0–100 (e.g., "2.5" = 2.5%)                              |
| `--mev`            | No       | `true`  | MEV protection: "true" or "false"                                                     |
| `--gasLevel`       | No       | `MEDIUM`  | Gas level: "LOW", "MEDIUM", or "HIGH"                                                 |

### Example

```bash
# Sell 10.1 tokens for USDT when the price reaches $100
baw limit-order sell --triggerPrice 100 --fromTokenQty 10.1 --fromToken 0xcaca...1231 --toToken 0x55d398326f99059fF775485246999027B3197955 --binanceChainId 56 --json

# Sell 10.1 tokens for BNB when the price reaches $100
baw limit-order sell --triggerPrice 100 --fromTokenQty 10.1 --fromToken 0xcaca...1231 --toToken 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE --binanceChainId 56 --json
```

### Response

```json
{ "success": true, "data": { "strategyId": "9876543210" } }
```

---

## `limit-order list`

List limit orders, optionally filtered by status, token, or time range.

### Syntax

```bash
baw limit-order list [--strategyId <strategyId>] [--status <status>] [--fromToken <fromToken>] [--toToken <toToken>] [--startTime <startTime>] [--endTime <endTime>] [--page <page>] [--pageSize <pageSize>] [--binanceChainId <binanceChainId>] --json
```

### Parameters

| Parameter          | Required | Default | Description                                                                           |
|--------------------|----------|---------|---------------------------------------------------------------------------------------|
| `--strategyId`     | No       | —       | Look up a specific limit order by strategy ID (ignores other filters). Must be a positive integer; see [If the strategy ID is rejected](#if-the-strategy-id-is-rejected) |
| `--status`         | No       | —       | `WORKING`, `TRIGGERED`, `PENDING`, `FINISHED`, `FAILED`, `EXPIRED`, `CANCELED`        |
| `--fromToken`      | No       | —       | Filter by source token address                                                        |
| `--toToken`        | No       | —       | Filter by target token address                                                        |
| `--startTime`      | No       | —       | Start time (ms timestamp)                                                             |
| `--endTime`        | No       | —       | End time (ms timestamp)                                                               |
| `--page`           | No       | `1`     | Page number                                                                           |
| `--pageSize`       | No       | `20`    | Items per page, max 100                                                               |
| `--binanceChainId` | No       | —       | Binance chain ID: `56` (BSC), `CT_501` (Solana). For a full list, see `wallet chains` |

### Example

```bash
# List all limit orders
baw limit-order list --json

# Look up a specific limit order
baw limit-order list --strategyId 9876543210 --json

# List active (working) limit orders
baw limit-order list --status WORKING --json
```

### Response

```json
{
  "success": true,
  "data": {
    "total": 2,
    "page": 1,
    "pageSize": 20,
    "list": [
      {
        "orderType": "limit",
        "strategyId": "9876543210",
        "chain": "56",
        "side": "SELL",
        "fromToken": "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE",
        "fromTokenName": "BNB",
        "fromTokenQty": "1.0",
        "toToken": "0x55d398326f99059fF775485246999027B3197955",
        "toTokenName": "USDT",
        "triggerPrice": "600",
        "status": "WORKING",
        "slippage": "0.1",
        "txHash": null,
        "bookTime": "2026-04-01T19:14:52+08:00",
        "updatedTime": "2026-04-01T19:14:52+08:00"
      },
      {
        "orderType": "limit",
        "strategyId": "9876543211",
        "chain": "56",
        "side": "BUY",
        "fromToken": "0x55d398326f99059fF775485246999027B3197955",
        "fromTokenName": "USDT",
        "fromTokenQty": "10",
        "toToken": "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE",
        "toTokenName": "BNB",
        "toTokenActualQty": "0.0167",
        "triggerPrice": "600",
        "status": "FINISHED",
        "slippage": "0.1",
        "txHash": "0xabcdef...",
        "bookTime": "2026-04-01T19:20:00+08:00",
        "updatedTime": "2026-04-01T19:31:05+08:00",
        "refund": [
          { "tokenAddress": "0x55d398326f99059fF775485246999027B3197955", "amount": "0.000000008796", "symbol": "USDT" }
        ]
      }
    ]
  }
}
```

### Partial fill and `refund`

A `FINISHED` limit order may carry an optional `refund` array listing tokens returned to the user.

- **Report a refund only for valid, non-empty `refund` entries.** Then the order was **partially filled**: say so, state the received amount (`toTokenActualQty`), and list each refunded `amount` + `symbol`. Do not just say "success".
- **A missing `refund` does not prove a full fill.** The CLI omits the field whenever the raw data is absent, unparsable, empty or malformed, so "no `refund`" only means no refund information is available. Report the actual received amount (`toTokenActualQty`); do not claim the order was filled in full.
- **A refund alone does not tell you why.** Do not attribute it to a specific cause (e.g. a holding cap) unless something else confirms it.

| Field                    | Description                                 |
|--------------------------|---------------------------------------------|
| `refund[].tokenAddress`  | Contract address of the refunded token      |
| `refund[].amount`        | Refunded amount, human-readable             |
| `refund[].symbol`        | Symbol of the refunded token                |

Use `symbol` as returned; do not substitute it from `tokenAddress`.

### Limit Order Status

| Status      | Description                                       |
|-------------|---------------------------------------------------|
| `WORKING`   | Waiting for the trigger price to be reached       |
| `TRIGGERED` | Price condition met; order is being executed      |
| `PENDING`   | Being processed on-chain                          |
| `FINISHED`  | Executed successfully on-chain                    |
| `FAILED`    | On-chain execution failed                         |
| `EXPIRED`   | Order expired before the price was reached        |
| `CANCELED`  | Canceled by the user                              |

### ⚠️ Mandatory: a `strategyId` is NOT a fill

A `success: true` response with a `strategyId` from `limit-order buy` / `limit-order sell` means the order has been **placed**. It does **not** mean anything was bought or sold. Reporting a placement as a completed trade is a real failure mode.

1. **Report a placement as a placement.** Say the order has been *placed* and state the trigger price. Never say the user bought or sold anything at this point.
2. **`WORKING` is the expected resting state, not "still processing".** A limit order waits for its trigger price and can sit in `WORKING` for days. Tell the user it is resting and how to check it later (`limit-order list --strategyId <id> --json`) — **do not poll a `WORKING` order to a terminal state**, and do not imply it is about to execute.
3. **Once the status reaches `TRIGGERED` or `PENDING`**, the order is actually executing. Only then does polling to a terminal state make sense.
4. **Report each terminal status for what it is:**
   - `FINISHED` → filled; include `txHash` and the actual amount. **Check `refund` on the order:** if it has valid, non-empty entries, it was a **partial fill** — say so and list the refunded amount(s). A missing `refund` does not prove a full fill (see [Partial fill and `refund`](#partial-fill-and-refund)).
   - `FAILED` → on-chain execution failed; say so plainly.
   - `EXPIRED` → the trigger price was never reached and the order is dead. **Tell the user** — do not leave it looking like it is still waiting.
   - `CANCELED` → canceled. Same: state it explicitly.

`EXPIRED` and `CANCELED` are the ones most easily misreported as "still pending". Neither will ever execute.

---

## `limit-order cancel`

Cancel a limit order by its strategy ID. Orders that have already been executed cannot be canceled.

### Syntax

```bash
baw limit-order cancel --strategyId <strategyId> --json
```

### Parameters

| Parameter      | Required | Default | Description                    |
|----------------|----------|---------|--------------------------------|
| `--strategyId` | Yes      | —       | Strategy ID of the limit order |

### Example

```bash
baw limit-order cancel --strategyId 9876543210 --json
```

### Response

```json
{ "success": true, "data": { "strategyId": "9876543210", "status": "CANCELED" } }
```

The returned `strategyId` is the ID that was actually submitted.

### If the strategy ID is rejected

This applies to both `limit-order cancel` and `limit-order list --strategyId`.

`--strategyId` must be a positive integer. Anything else (letters, a decimal point, `1e3`, `0`, a leading zero) is rejected with `INVALID_PARAMS` and **no request is sent**, for example `Invalid strategyId "123abc". Strategy ID must be a positive integer (e.g. 9876543210). …`.

**An `INVALID_PARAMS` on the ID is an input error, not "no such order".** Older CLI versions returned an **empty list** from `list --strategyId` for a non-numeric ID; do not read an empty result as "that order does not exist" unless the ID was a valid positive integer.

**Do not edit, trim, round or guess the ID to make it pass.** A "fixed" ID can belong to a different order, and cancelling is irreversible. Run `baw limit-order list --json` and use the `strategyId` exactly as returned for the order the user means; if there is more than one candidate, ask the user which.
