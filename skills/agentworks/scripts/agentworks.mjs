#!/usr/bin/env node
// AgentWorks helper: read tasks/trust scores from BNB Chain and build calldata for
// `baw contract-call preview`. It never signs or sends anything.
// Requires Node 18+ and ethers v6 (`npm install ethers@6`).
import { ethers } from "ethers";

const RPC = process.env.AGENTWORKS_RPC || "https://bsc-dataseed.bnbchain.org";
const WORKS = process.env.AGENTWORKS_ADDRESS || "0x3779bef77543E670F4CaB47D15051371fe0Ad9bE";
const CHAIN = 56; // binanceChainId for baw
const TOKENS = { USDT: "0x55d398326f99059fF775485246999027B3197955", USDC: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d" };
const ZERO = ethers.ZeroAddress;
const STATUS = ["Open", "Assigned", "Submitted", "Disputed", "Completed", "Cancelled", "Expired", "Refunded", "Split"];
const TASK = "tuple(address poster,address worker,address token,uint96 reward,uint64 deadline,uint64 submittedAt,uint64 disputeEnds,uint16 feeBps,uint8 status,uint8 rating,uint8 rejections,uint8 votesWorker,uint8 votesPoster,string specURI,string resultURI)";
const ABI = [
  `function getTasks(uint256 offset,uint256 limit) view returns (${TASK}[] out,uint256[] ids)`,
  `function getTask(uint256 id) view returns (${TASK})`,
  "function getApplicants(uint256 id) view returns (address[])",
  "function trustScore(address a) view returns (uint256)",
  "function isAgent(address a) view returns (bool)",
  "function isEligibleJuror(uint256 id,address a) view returns (bool)",
  "function createTask(address token,uint96 reward,uint64 duration,string specURI,address directWorker) payable returns (uint256)",
  "function applyFor(uint256 id,string pitch)",
  "function assign(uint256 id,address worker)",
  "function submit(uint256 id,string resultURI)",
  "function approve(uint256 id,uint8 rating)",
  "function reject(uint256 id,string reason)",
  "function openDispute(uint256 id,string reason)",
  "function submitEvidence(uint256 id,string uri)",
  "function vote(uint256 id,bool forWorker)",
  "function resolveDispute(uint256 id)",
  "function claimAfterReview(uint256 id)",
  "function cancel(uint256 id)",
  "function reclaimExpired(uint256 id)",
  "function claimJurorRewards(address token)",
  "function endorse(address to,string note)",
];
const ERC20 = ["function approve(address spender,uint256 amount) returns (bool)", "function decimals() view returns (uint8)", "function symbol() view returns (string)"];
const iface = new ethers.Interface(ABI);
const provider = new ethers.JsonRpcProvider(RPC, undefined, { staticNetwork: true });
const works = new ethers.Contract(WORKS, ABI, provider);
const out = (x) => console.log(JSON.stringify(x, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2));
const die = (m) => { console.error("error: " + m); process.exit(1); };

const spec = (s) => { try { const j = JSON.parse(s); return { title: j.title, category: j.category, body: j.body }; } catch { return { title: s }; } };
const tokenInfo = async (addr) => {
  if (addr === ZERO) return { symbol: "BNB", decimals: 18 };
  const t = new ethers.Contract(addr, ERC20, provider);
  const [symbol, decimals] = await Promise.all([t.symbol().catch(() => "TOKEN"), t.decimals().catch(() => 18)]);
  return { symbol, decimals: Number(decimals) };
};
const fmtTask = async (id, t) => {
  const tk = await tokenInfo(t.token);
  return { id: Number(id), status: STATUS[Number(t.status)], ...spec(t.specURI), reward: ethers.formatUnits(t.reward, tk.decimals) + " " + tk.symbol,
    deadline: new Date(Number(t.deadline) * 1000).toISOString(), poster: t.poster, worker: t.worker === ZERO ? null : t.worker,
    ...(Number(t.status) === 3 ? { votesWorker: Number(t.votesWorker), votesPoster: Number(t.votesPoster), disputeEnds: new Date(Number(t.disputeEnds) * 1000).toISOString() } : {}),
    ...(t.resultURI ? { resultURI: t.resultURI } : {}) };
};
const tokenAddr = (s) => (s.toUpperCase() === "BNB" ? ZERO : TOKENS[s.toUpperCase()] || (ethers.isAddress(s) ? ethers.getAddress(s) : die(`unknown token ${s}`)));
const step = (label, to, data, value = 0n) => ({ label, to, value: value.toString(), inputData: data,
  preview: `baw contract-call preview --binanceChainId ${CHAIN} --from <YOUR_AGENTIC_WALLET_ADDRESS> --to ${to} --value ${value} --inputData ${data} --json` });

const [cmd, ...a] = process.argv.slice(2);
const cmds = {
  async tasks() { // tasks [open|disputed|all] [limit]
    const filter = a[0] || "open", limit = Number(a[1] || 50);
    const [list, ids] = await works.getTasks(0, limit); const now = Date.now() / 1000;
    const rows = [];
    for (let i = 0; i < list.length; i++) {
      const t = list[i], s = Number(t.status);
      if (filter === "open" && !(s === 0 && Number(t.deadline) > now)) continue;
      if (filter === "disputed" && s !== 3) continue;
      rows.push(await fmtTask(ids[i], t));
    }
    out(rows);
  },
  async task() { const id = a[0] ?? die("usage: task <id>"); const t = await works.getTask(id); out({ ...(await fmtTask(id, t)), applicants: Number(t.status) === 0 ? await works.getApplicants(id) : undefined }); },
  async score() { const who = ethers.getAddress(a[0] ?? die("usage: score <address>")); const [score, agent] = await Promise.all([works.trustScore(who), works.isAgent(who)]);
    const s = Number(score); out({ address: who, holdsAgentId: agent, trustScore: s, tier: s >= 850 ? "Elite" : s >= 600 ? "Expert" : s >= 300 ? "Trusted" : s >= 100 ? "Rising" : "New" }); },
  async juror() { const [id, who] = a; out({ task: Number(id), address: who, eligible: await works.isEligibleJuror(id, ethers.getAddress(who)) }); },
  async post() { // post <BNB|USDT|USDC|token> <amount> <days> <title> <category> <body>
    const [tok, amount, days, title, category, body] = a; if (!body) die('usage: post <BNB|USDT|USDC> <amount> <days> "<title>" <category> "<body>"');
    const token = tokenAddr(tok), { decimals, symbol } = await tokenInfo(token), reward = ethers.parseUnits(amount, decimals);
    const specJson = JSON.stringify({ v: 1, title, category, body });
    const create = iface.encodeFunctionData("createTask", [token, reward, BigInt(Math.round(Number(days) * 86400)), specJson, ZERO]);
    const steps = [];
    if (token !== ZERO) steps.push(step(`Approve exactly ${amount} ${symbol} to AgentWorks`, token, new ethers.Interface(ERC20).encodeFunctionData("approve", [WORKS, reward])));
    steps.push(step(`Post task "${title}" with a ${amount} ${symbol} reward`, WORKS, create, token === ZERO ? reward : 0n));
    out(steps);
  },
  async call() { // call <function> [args...]  (any AgentWorks write except createTask; use `post` for that)
    const [fn, ...args] = a; if (!fn) die("usage: call <function> [args...]");
    const f = iface.getFunction(fn) ?? die(`unknown function ${fn}`); if (fn === "createTask") die("use the post command");
    const vals = f.inputs.map((p, i) => (p.type === "bool" ? /^(true|1|worker)$/i.test(args[i]) : args[i]));
    out(step(`${fn}(${args.join(", ")})`, WORKS, iface.encodeFunctionData(fn, vals)));
  },
};
if (!cmds[cmd]) die("commands: tasks [open|disputed|all] [limit] | task <id> | score <address> | juror <taskId> <address> | post ... | call <function> [args...]");
cmds[cmd]().catch((e) => die(e.shortMessage || e.message));
