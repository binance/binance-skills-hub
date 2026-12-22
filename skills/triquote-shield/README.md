# triquote-shield

Checks every issuer of a tokenized US stock on BNB Chain (bStocks, Ondo and xStocks) before an agent buys, keeps toxic quotes out, and lets Agent ID holders use TriQuote Shield, an on-chain contract for trading limits, route checks and toxic-route reports.

## Requirements

- `baw`, the Binance Agentic Wallet CLI (`npm install -g @binance/agentic-wallet`).
- Optional: the `triquote` CLI (Node.js 20 or later) from https://github.com/0xR-1/TriQuote for live routing. Without it the skill works through the Agentic Wallet and the published verdicts at https://triquote.xyz/verdicts.json.
- For Shield writes: an Agent ID on the Agentic Wallet and Developer Mode turned on.

## What the skill does not do

- It does not promote any token, and its grades are a check on a quote, not advice about an asset.
- It never sends value, approvals or transfers to the Shield contract, and every write is a preview the user approves.
- It never asks for seed phrases, private keys, API secrets or pairing codes.

## Scripts

None. The skill only runs `baw` commands and, when installed, the `triquote` CLI.

## Source

Code, tests and the verified Shield contract: https://github.com/0xR-1/TriQuote
