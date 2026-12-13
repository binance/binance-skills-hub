---
title: Query Gas Price
name: query-gas-price
description: |
  Current network fee (gas) snapshot across EVM chains and Solana: gas price in
  gwei, estimated native-token cost of a plain transfer and of a typical DEX
  swap, and Solana prioritization-fee percentiles. Read-only, no API key and
  no wallet required. Use for: "gas price now", "how much is gas on BSC /
  Ethereum / Base", "is gas cheap right now", "estimated swap fee",
  "Solana priority fee".
version: 0.1.0
license: MIT
metadata:
  version: 0.1.0
  author: sungkono12
---

# Query Gas Price Skill

## Overview

One read-only CLI that queries public JSON-RPC endpoints and reports the
current network fee per chain, so an agent can decide whether to transact now
or wait, and can quote an estimated fee before asking the user to confirm a
transaction. It never signs or sends anything.

## Supported Chains

| Chain | `chainId` | Native token |
|-------|-----------|--------------|
| Ethereum | `1` | ETH |
| BSC | `56` | BNB |
| Polygon | `137` | POL |
| Base | `8453` | ETH |
| Arbitrum One | `42161` | ETH |
| Solana | `CT_501` | SOL |

## How to Call

```bash
node <skill-dir>/scripts/cli.mjs gas '<json_params>'
```

Examples:

```bash
# All supported chains
node <skill-dir>/scripts/cli.mjs gas '{}'

# Specific chains only
node <skill-dir>/scripts/cli.mjs gas '{"chainIds":"56,8453"}'
```

## Output

JSON with one entry per requested chain:

- EVM: `gasPriceGwei`, `transferCostNative` (21,000 gas),
  `swapCostNativeEstimate` (150,000 gas, typical DEX swap), `blockNumber`.
- Solana: `prioritizationFeeMicroLamports` percentiles (`p50`, `p75`, `p95`)
  from recent slots.
- A chain whose RPC endpoints are unreachable returns `{"error": "..."}`
  instead of failing the whole call.

## Rules

- **Estimates, not quotes.** Actual fees depend on the transaction and on
  network conditions at inclusion time. Always present swap cost as an
  estimate.
- **No advice.** Report fee levels factually; do not present any chain or
  asset as safe, guaranteed, or recommended.
- **RPC endpoints are public and rate-limited.** For heavy use, point the
  `RPC_<chainId>` environment variables at your own provider endpoints.
