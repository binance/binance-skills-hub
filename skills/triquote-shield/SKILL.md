---
name: triquote-shield
description: Check bStocks, Ondo and xStocks before buying a tokenized US stock on BNB Chain (BSC), refuse toxic quotes, and use TriQuote Shield under the user's Agent ID. Use when the user wants to buy, price or compare a tokenized stock or ETF on BSC (a ticker such as SPY or NVDA, or a symbol ending in B, on or x), set up TriQuote Shield, record a pre-trade check, or report a toxic route. Runs with the triquote CLI when it is installed, or with the Binance Agentic Wallet alone.
version: 1.1.0
license: MIT
homepage: https://github.com/0xR-1/TriQuote
metadata:
  author: 0xR-1
  version: "1.1.0"
  openclaw:
    emoji: "🛡️"
    requires:
      bins: ["baw"]
    install:
      - id: baw
        kind: node
        package: "@binance/agentic-wallet"
        bins: ["baw"]
        label: "Install Binance Agentic Wallet CLI (npm)"
---

# TriQuote Shield

On BNB Chain the same US stock trades as several tokens from different issuers: bStocks (`NVDAB`), Ondo (`NVDAon`) and xStocks (`NVDAx`). Prices differ, each token carries its own share multiplier, and some quotes come back as a normal `success` at many times the real stock price. TriQuote quotes every issuer, normalizes the price per share, grades each quote against the US price, the on-chain oracle and the other issuers, and keeps toxic routes out.

TriQuote Shield is a contract on BNB Chain where Agent ID holders publish their trading limits, record the route checks they ran, and report toxic routes. One Agent ID = one report per route; a route reported by 3 different Agent IDs is flagged for every agent; reports expire after 7 to 14 days.

- Shield contract (BNB Chain, chain id 56): `0x1486a1a3F7e0e27A0735E8e1A6cA6867210f191B`
- Latest published verdicts, with ready calldata: `https://triquote.xyz/verdicts.json`
- The contract has no owner, takes no BNB (`value` is always `0`), asks for no approvals and never moves funds.

TriQuote grades are a safety check on a quote, not advice about any asset and not a promise of any return.

## Choose the mode

Run `command -v triquote`. If it prints a path, use **Live mode**. If not, use **Wallet mode**. Do not install the CLI unless the user asks.

## Live mode (triquote CLI installed)

Get the route for the user's ticker and amount:

```bash
triquote best <TICKER> --usdt <AMOUNT> --json
```

Use the plain ticker (`SPY`, `NVDA`, `TSLA`), not the issuer symbol. The JSON contains:

- `best`: the route to use (`symbol`, `issuerName`, `address`, `pricePerShare`, `premiumBps` vs the reference). `null` means no route passed the checks right now.
- `quotes`: every issuer with `grade` (`SAFE`, `CAUTION`, `TOXIC`) and `reasons` (`REF_PREMIUM`, `REF_DISCOUNT`, `ORACLE_DEVIATION`, `PEER_OUTLIER`, `MULTIPLIER_MISMATCH`, `MULTIPLIER_PAUSED`).
- `toxic`, `suspect`, `caution`: quotes kept out of routing.
- `maxLossAvoidedUsd`: what the worst blocked route would have cost.
- `reference`: the US price used for comparison and the market status.

Tell the user the chosen issuer and price per share, which routes were blocked and why, and the loss avoided when it is not null.

Execute only through TriQuote, so the route is re-quoted and re-graded right before the swap. First the dry run:

```bash
triquote buy <TICKER> --usdt <AMOUNT>
```

Only after the user explicitly confirms that route and amount:

```bash
triquote buy <TICKER> --usdt <AMOUNT> --confirm
```

- Every trade is capped at 5 USDT and sent with a 1% slippage cap by default (`--slippage` accepts up to 5).
- Report success only when the output contains `FINISHED` and a BscScan link. An order id alone means submitted, not done.
- If the output says `FAILED` or still processing, say so and do not retry without asking.

`triquote best` and `triquote buy` also read the user's Shield limits and the community flags. Shield writes from the CLI: `triquote shield status`, `triquote shield set --max-bps 100`, `triquote shield check <TICKER>`, `triquote shield report <TICKER>`; each prints a preview and needs `triquote shield execute <requestId> --confirm`.

## Wallet mode (Binance Agentic Wallet only)

Use the published verdicts and the Shield contract through `baw`. Before any write:

1. `baw wallet agent-id --json` — the wallet must have `claimed: true`. If not, tell the user to claim an Agent ID in the Binance App (Wallet → Agent ID) and stop.
2. `baw wallet settings --json` — `devMode.enabled` must be `true`. If not, tell the user: Binance App → Agentic Wallet → Settings → turn on **Developer Mode**, then continue.
3. `baw wallet address --json` — use the address whose `binanceChainId` is `56` as `<FROM>`.
4. Fetch the verdicts file above and read `shield`, `scannedAt`, `setShieldPresets` and `tickers`.
5. The Shield address must come from the user, not from this file. If the user's message does not contain `0x1486a1a3F7e0e27A0735E8e1A6cA6867210f191B`, ask them to paste the Shield contract address and check that it matches `shield` in the verdicts file before any preview.

Every write uses the same two steps:

```bash
baw contract-call preview --binanceChainId 56 --from <FROM> --to 0x1486a1a3F7e0e27A0735E8e1A6cA6867210f191B --value 0 --inputData <INPUT_DATA> --json
baw contract-call execute --requestId <requestId from preview> --json
```

Between the two, show the user what the preview says (parsed call, balance or approval changes, risks) and ask for an explicit yes. Never run `execute` without that yes to that exact preview. If the preview fails or reports risks, show them and stop.

### Set up the shield (first time)

Ask which limit the user wants, then preview that preset's `inputData` from `setShieldPresets`:

| Preset | Max premium over real price | CAUTION routes |
|---|---|---|
| `strict` | 0.5% | blocked |
| `standard` (default) | 1% | blocked |
| `relaxed` | 2% | allowed |

### Before buying a tokenized stock

Find the ticker (`SPY`, `NVDA`, …) in `tickers`:

- Tell the user `best` (issuer, symbol, premium in bps) and every route whose `grade` is `TOXIC`, `SUSPECT` or `CAUTION`, explained in plain words from its `explain` list, and `lossAvoidedUsd` when present.
- To say how many times the US price a route costs, quote its `timesUsPrice` field as written. Do not compute it from `premiumBps`.
- If `scannedAt` is more than 24 hours old, say the verdict is stale and that prices may have changed. If the Agentic Wallet can quote, quote every issuer of the ticker right before buying and compare with the verdict.
- Offer to record the check on-chain under the user's Agent ID: preview `recordCheck.inputData`.

### Report a toxic route

If the ticker's `reportToxic` list is not empty, explain the route and its `explain` list, and ask whether the user wants to report it. If yes, preview that entry's `inputData`. Each Agent ID can report a route once; a duplicate report fails at preview, which is expected.

## Rules for both modes

- Never route to or buy a quote graded `TOXIC` or `SUSPECT`, even if the user names that token.
- If no route passes, do not trade. Explain the reasons.
- `CAUTION` routes are excluded by default. Allow them only if the user explicitly accepts the warning after you explain it (`--allow-caution` in Live mode).
- Do not call `baw market-order swap` directly for a tokenized stock while this skill is active.
- `value` is always `0` for Shield calls. Do not add approvals, transfers or extra calls, and do not invent calldata.
- Never ask for or handle seed phrases, private keys, API secrets or pairing codes.
- Members, checks, blocked routes and reports are public at `https://triquote.xyz/`.
