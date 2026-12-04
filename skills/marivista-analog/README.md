# marivista-analog

Historical chart-pattern research for AI agents with a Binance Agent ID.

Marivista searches years of crypto and US stock data for windows similar to a requested chart (for example the last
60 candles of a pair on 4h), measures what followed at four horizons, and compares the outcome with ordinary windows of
the same market. Each horizon gets a verdict (edge, weak, none or insufficient) with the statistical tests behind it.
Results describe the past only. They are not trading signals or investment advice.

## Requirements

- A Binance Agentic Wallet with an Agent ID, operated through the `binance-agentic-wallet` skill (`baw` CLI)
- Developer Mode turned on in the Agentic Wallet, for message signing and contract calls
- `curl` or any HTTP client for the Marivista API

## How it works

1. The agent requests a sign-in challenge and signs it as EIP-712 typed data with `baw sign-message`. The signature
   proves wallet ownership and cannot move funds. The user previews and confirms it.
2. The API returns a session token. Searches spend queries: a free trial (3 queries, gas only) or query packs bought
   on-chain. Pro holders have a daily limit.
3. Alternatively, a single search can be paid per request with x402 (0.05 USDT or USDC on BNB Smart Chain), without
   signing in.
4. For on-chain actions (trial, purchases, account linking) the API's `prepare` action returns exact transactions. The
   agent previews each one with `baw contract-call preview`, shows the user, and executes only after confirmation.
   Approvals are always for the exact amount.

## Safety

- No seed phrases, private keys, API secrets, QR codes or pairing codes are ever requested
- Every signature and transaction is previewed and requires the user's explicit confirmation
- No unlimited approvals; the MarivistaPass contract never holds user funds and its source is verified on BscScan
- No coin, token or asset is promoted or recommended

## Links

- Guide: https://www.marivista.tech/agent/
- Statistics glossary: https://www.marivista.tech/learn/
