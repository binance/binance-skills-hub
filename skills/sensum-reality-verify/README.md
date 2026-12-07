# sensum-reality-verify

Pre-trade reality verification, breaking catalyst provenance, narrative-vs-tape shock verification, and zero-lookahead Point-in-Time SEC EDGAR XBRL research for AI agents via [Sensum (Xiaogan)](https://sensumai.org).

## What this skill does

Before an autonomous agent acts on breaking news, social rumors, earnings claims, or multi-leg crypto/equity trade setups, `sensum-reality-verify` cross-checks narrative claims against primary sources and live market microstructure:

1. **Shock Verification (`sensum_shock_verify`)**: Measures narrative conflict entropy against live market GDI dynamics (`NOISE_OR_PRICED_IN`, `REGIME_SHIFT_CONFIRMED`, `STEALTH_FLOW_ALERT`).
2. **Breaking Catalyst Provenance (`verify_catalyst`)**: Traces a rumor or breaking claim across L0 official filings/releases, L1 wire reports, and L2 social reposts, flags debunked narratives, and checks 2-hop supply-chain spillover.
3. **Point-in-Time SEC EDGAR XBRL (`query_sec_xbrl_history`)**: Retrieves multi-year SEC EDGAR L0 CompanyFacts with strict `filed <= tau_max` Point-in-Time filtering and deterministic Python-computed ratios.
4. **Pre-Trade Risk & Crowding Gate (`evaluate_trade_risk`)**: Evaluates proposed multi-leg positions for tape divergence and hidden multi-hop supply-chain crowding, returning `ALLOW`, `SCALE_DOWN`, or `BLOCK` plus a `position_scale_factor`.

## Integration modes

- **Streamable HTTP MCP (No API key required for public tier):** `https://sensumai.org/mcp` (registered in the Official MCP Registry as `org.sensumai/sensum`)
- **x402 v2 Pay-Per-Call HTTP API (Optional):** OpenAPI discovery at `https://sensumai.org/openapi.json` and manifest at `https://sensumai.org/.well-known/x402`

## Safety & neutrality

- Read-only intelligence and risk verification; this skill never executes trades, moves funds, or requests seed phrases, private keys, or exchange API secrets.
- Outputs are factual provenance, statistical risk indicators, and historical filing data — never investment advice, price guarantees, or token endorsements.
- No coin, token, or asset is promoted or recommended.

## Links

- Homepage: https://sensumai.org
- Public MCP Endpoint: https://sensumai.org/mcp
- x402 OpenAPI Discovery: https://sensumai.org/openapi.json
