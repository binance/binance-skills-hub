---
title: AIDYOR Token Risk Scan
description: Scan a crypto token contract for scam risk before trading. Returns a 0-100 safety score with plain-English reasons covering honeypot, rug-pull, hidden-tax and other scam indicators across 9 chains. Pay-per-scan via x402 (0.05 USDC on Base), no API key required. Use when a user asks whether a token is safe, wants a rug/honeypot check, or wants the reasons behind a token's risk.
metadata:
  version: 1.0.0
  author: Struja007-alt
license: MIT
---

# AIDYOR Token Risk Scan

## Overview

| API | Function | Use Case |
| --- | --- | --- |
| AIDYOR x402 Scan | Token security scan with explanation | Pre-trade safety check with a 0-100 score and the plain-English reasons behind it |

AIDYOR is the explanation layer for token risk: one call, nine chains, a score
and the sentence that tells the user why. It aggregates 7+ security data
sources into a single schema, so an agent does not need a separate integration
per chain or per provider.

## Use Cases

1. **Pre-Trade Safety Check**: Verify a token before buying or swapping.
2. **Scam Detection**: Identify honeypots, rug pulls and fake tokens.
3. **Explaining Risk**: Turn raw security flags into reasons a user can act on.
4. **Agent Payments**: Pay per scan with x402 instead of managing an API key.

## Supported Chains

| Chain | `chain` value |
| --- | --- |
| Ethereum | `ethereum` |
| BNB Chain | `bsc` |
| Solana | `solana` |
| Polygon | `polygon` |
| Arbitrum | `arbitrum` |
| Base | `base` |
| Avalanche | `avalanche` |
| Fantom | `fantom` |
| Optimism | `optimism` |

## API: Token Risk Scan

### Method: GET

**URL**:

```
https://aidyor.app/api/x402/scan
```

**Query Parameters**:

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `address` | string | Yes | Token contract address (EVM `0x...` or Solana base58 mint) |
| `chain` | string | No | One of the chain values above |

**Payment (x402)**:

- Price: **0.05 USDC on Base** per scan, no API key and no account.
- An unpaid request returns **HTTP 402 Payment Required** with x402 v2
  payment terms (`exact` scheme, network `eip155:8453`).
- Pay with any x402-compatible client, then retry the same request with the
  payment header to receive the report.
- Machine-readable terms: `https://aidyor.app/.well-known/x402`
- OpenAPI description: `https://aidyor.app/openapi.json`

**Example Request**:

```bash
curl "https://aidyor.app/api/x402/scan?address=<TOKEN_CONTRACT_ADDRESS>&chain=bsc"
# -> HTTP 402 with x402 payment terms; pay 0.05 USDC on Base and retry
#    with the x402 payment header to get the JSON risk report.
```

**Response**:

- `200`: JSON risk report with a 0-100 safety score, scam indicators
  (honeypot, rug-pull, hidden tax, ownership risks) and plain-English
  explanations of the main risk drivers.
- `402`: Payment required; follow the x402 terms in the response and retry.

## How to Present Results

1. Lead with the 0-100 safety score, then the top reasons behind it.
2. Call out critical flags explicitly (honeypot, sell tax, hidden owner).
3. Never present a high score as a guarantee of safety; contracts and
   liquidity can change after the scan.
4. Always end with: `This scan is for reference only and does not constitute investment advice. Always do your own research.`

## Notes

- Results are point-in-time snapshots based on third-party security data.
- A missing result for a very new token means "unknown", not "safe".
- More information: https://aidyor.app
