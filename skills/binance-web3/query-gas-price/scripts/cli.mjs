#!/usr/bin/env node
// query-gas-price: read-only network fee snapshot via public JSON-RPC.
// No API key, no wallet, never signs or sends transactions.

const EVM_CHAINS = {
  "1": { name: "Ethereum", native: "ETH", rpcs: ["https://ethereum-rpc.publicnode.com", "https://eth.llamarpc.com"] },
  "56": { name: "BSC", native: "BNB", rpcs: ["https://bsc-dataseed.binance.org", "https://bsc-rpc.publicnode.com"] },
  "137": { name: "Polygon", native: "POL", rpcs: ["https://polygon-bor-rpc.publicnode.com", "https://polygon.llamarpc.com"] },
  "8453": { name: "Base", native: "ETH", rpcs: ["https://mainnet.base.org", "https://base-rpc.publicnode.com"] },
  "42161": { name: "Arbitrum One", native: "ETH", rpcs: ["https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com"] },
};
const SOLANA_RPCS = ["https://api.mainnet-beta.solana.com"];

async function rpc(url, method, params = []) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  if (body.error) throw new Error(body.error.message || "RPC error");
  return body.result;
}

async function rpcWithFallback(urls, method, params) {
  let lastErr;
  for (const url of urls) {
    try {
      return await rpc(url, method, params);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

async function evmGas(chainId) {
  const chain = EVM_CHAINS[chainId];
  const override = process.env[`RPC_${chainId}`];
  const urls = override ? [override, ...chain.rpcs] : chain.rpcs;
  const [gasPriceHex, blockHex] = await Promise.all([
    rpcWithFallback(urls, "eth_gasPrice"),
    rpcWithFallback(urls, "eth_blockNumber"),
  ]);
  const gasPriceWei = BigInt(gasPriceHex);
  const gwei = Number(gasPriceWei) / 1e9;
  const costNative = (gas) => Number(gasPriceWei * BigInt(gas)) / 1e18;
  return {
    chainId,
    chain: chain.name,
    nativeToken: chain.native,
    gasPriceGwei: Number(gwei.toFixed(4)),
    transferCostNative: Number(costNative(21000).toFixed(8)),
    swapCostNativeEstimate: Number(costNative(150000).toFixed(8)),
    blockNumber: Number(BigInt(blockHex)),
  };
}

async function solanaFees() {
  const fees = await rpcWithFallback(SOLANA_RPCS, "getRecentPrioritizationFees", [[]]);
  const values = fees.map((f) => f.prioritizationFee).sort((a, b) => a - b);
  const pct = (p) => values[Math.min(values.length - 1, Math.floor((p / 100) * values.length))] ?? 0;
  return {
    chainId: "CT_501",
    chain: "Solana",
    nativeToken: "SOL",
    prioritizationFeeMicroLamports: { p50: pct(50), p75: pct(75), p95: pct(95) },
    slotsSampled: values.length,
  };
}

async function main() {
  const [command, jsonArg] = process.argv.slice(2);
  if (command !== "gas") {
    console.error("Usage: node cli.mjs gas '{\"chainIds\":\"56,8453\"}'");
    process.exit(1);
  }
  const params = jsonArg ? JSON.parse(jsonArg) : {};
  const wanted = params.chainIds
    ? String(params.chainIds).split(",").map((s) => s.trim()).filter(Boolean)
    : [...Object.keys(EVM_CHAINS), "CT_501"];
  const results = await Promise.all(
    wanted.map(async (id) => {
      try {
        if (id === "CT_501") return await solanaFees();
        if (!EVM_CHAINS[id]) return { chainId: id, error: "unsupported chainId" };
        return await evmGas(id);
      } catch (e) {
        return { chainId: id, error: String(e.message || e) };
      }
    })
  );
  console.log(JSON.stringify({ code: "000000", data: results }, null, 2));
}

main();
