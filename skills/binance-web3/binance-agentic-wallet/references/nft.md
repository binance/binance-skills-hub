# Agent Wallet NFTs (`wallet nft`)

List the NFTs held by the connected Agent wallet, grouped by chain.

## When to use

- The user asks "what NFTs do I have?", "show my NFTs", or "which NFTs are in my agent wallet?".
- The user asks about NFTs on one specific network — pass `--binanceChainId`.

## Command

```bash
baw wallet nft [--binanceChainId <id>] [--json]
```

| Parameter | Meaning |
|-----------|---------|
| `--binanceChainId <id>` | Only query this chain. Omit to query every chain that supports NFT queries. |

Requires `auth signin`. The wallet is taken from the session, never from the client.

## Scope

- Only the **Agent wallet's own addresses** are queried. Regular (non-agent) wallet NFTs are not included.
- Only chains that support NFT queries are returned. A chain outside that set is an error, not an empty list (see below).

## Output

Text mode:

```
Chain: BSC (2)
  Example NFT #42 [ERC721]
  Uniswap V3 Position #123456 [ERC721] [LP: uniswap_v3]
Chain: ETH (1)
  Multi Edition #7 x3 [ERC1155]
```

Text mode, no NFTs:

```
No NFTs found in your Agent wallet.
```

JSON mode:

```json
{
  "success": true,
  "data": {
    "nftScanInfoMap": {
      "BSC": [
        {
          "id": "0xAbCd...1234-42",
          "name": "Example NFT",
          "tokenId": "42",
          "description": "An example NFT.",
          "ercType": "ERC721",
          "contractName": "ExampleCollection",
          "contractAddress": "0xAbCd...1234",
          "amount": "1",
          "attributes": "[{\"trait_type\":\"Background\",\"value\":\"Blue\"}]",
          "minter": "0x9876...DcBa",
          "ownTimestamp": 1763510400000,
          "mintTimestamp": 1730000000000,
          "nftMediaInfo": {
            "imageUri": "https://img.example.com/example-collection/42.png",
            "contentUri": "https://cdn.example.com/example-collection/42.png",
            "contentType": "image/png",
            "nftscanUri": "https://nftscan.example.com/bsc/0xAbCd...1234/42"
          },
          "walletAddress": "0x1234...5678",
          "isLpToken": false,
          "protocol": null
        }
      ]
    }
  }
}
```

The key of `nftScanInfoMap` is the **network name** (for example `BSC`, `ETH`, `MATIC`), not the numeric `binanceChainId`. Each value is the NFTs on that network.

| Field | Meaning |
|-------|---------|
| `id` | NFT unique ID (NFTScan ID) |
| `name` | NFT name (falls back to the collection name when missing) |
| `tokenId` | Token ID |
| `description` | NFT description |
| `ercType` | `ERC721` or `ERC1155` |
| `contractName` / `contractAddress` | Collection |
| `amount` | Quantity held. `1` for ERC721; can be more for ERC1155 |
| `attributes` | Metadata traits, as a JSON string |
| `minter` | Address that minted the NFT |
| `ownTimestamp` / `mintTimestamp` | Ownership / mint time (Unix milliseconds) |
| `nftMediaInfo` | Media links: `imageUri`, `contentUri`, `contentType`, `nftscanUri` |
| `walletAddress` | The Agent wallet address holding the NFT |
| `isLpToken` | `true` if the NFT is a liquidity position (LP) NFT; `false` when not recognized |
| `protocol` | LP protocol family (for example `uniswap_v3`); `null` when not an LP or not recognized |

In text mode, an LP NFT is marked with `[LP]`, or `[LP: <protocol>]` when the protocol is known.

## Reading the result

- **Empty result**: no NFTs on the queried network(s). This is a normal answer, not an error.
- **LP NFTs**: `isLpToken: true` means the NFT is a DeFi liquidity position, not a collectible. Mention this when reporting it, and use `protocol` if it is set. LP positions are managed with the `defi` commands (see [defi.md](defi.md)).
- **Unsupported chain (CLI code `20003009`)**: the requested `--binanceChainId` does not support NFT queries for the Agent wallet. Do not report "no NFTs" in that case — tell the user this network is not supported and suggest querying without `--binanceChainId` or switching to a supported chain.

## Errors

| Scenario | Terminal output | JSON output | Code |
|----------|-----------------|-------------|------|
| Not logged in | `[10003000] Not logged in` | `{"success": false, "error": {...}}` | `10003000` |
| Chain does not support NFT queries | `[20003009] NFT query is not supported on the selected network` | `{"success": false, "error": {...}}` | `20003009` |
