> **Binance integration.** This file describes the 42.space helper as shipped in this skill: the Binance-maintained
> fork of [fortytwo-protocol/42-skill](https://github.com/fortytwo-protocol/42-skill) v1.2.0, adapted as listed in
> the README of its source repository, **space42-agentic-lib** (Binance internal). Agent instructions are
> [trading.md](trading.md) and [blitz.md](blitz.md). The skill ships and runs only `scripts/42space/dist/baw-42.mjs`;
> source paths below (`scripts/…`, `references/abis.ts`, `tools/`) are in that repository, which is not shipped.
>
> **Shipped build:** space42-agentic-lib commit `09b5226`, version `1.2.0-binance.3`;
> `dist/baw-42.mjs` sha256 `f536c552cc4db79669fb04697e72a4643f92e6e868ac5174ac0b37892265e6ed`.

# Security model

This document is for security reviewers. It states what the helper can and cannot do with a user's
funds, every transaction it builds, every network call it makes, and where it trusts external data.

## Scope

The helper lets an AI agent trade [42.space](https://42.space) prediction markets (BNB Smart Chain,
chain id 56) from a **Binance Agentic Wallet**. The reviewed package is:

| Path | Role |
|---|---|
| `references/42space/trading.md`, `references/42space/blitz.md` (in the skill) | Agent instructions |
| `scripts/baw-42.ts` | CLI: reads 42 state, quotes trades, builds calldata, drives `baw` |
| `scripts/lib/` | Logic used by `baw-42.ts` (calldata builders, preview gate, parsers, Blitz scheduling, lock and journal, child processes) |
| `scripts/integrator.ts` | Integrator fee: always none; refuses any setting |
| `references/abis.ts` | Contract ABIs (generated upstream from the contracts' JSON ABIs) |
| `scripts/42space/dist/baw-42.mjs` (in the skill) | What actually runs: `scripts/` and `references/abis.ts` bundled with viem and minified by `bun run build` (`tools/build.ts`; reproducible); `scripts/42space/LICENSE` carries the helper's and the bundled packages' licenses |

Not in scope: the `baw` CLI and the Agentic Wallet itself (Binance), and the 42.space contracts and API.

## Keys and signing

- **The helper never holds, reads, derives or asks for a private key, mnemonic or PIN.** It has no signing
  code. All signing happens inside the Binance Agentic Wallet, reached only through the official `baw`
  CLI (`@binance/agentic-wallet`).
- The wallet address is read from `baw wallet address`.
- Every transaction goes through `baw contract-call preview` (Binance simulates it and runs its risk
  checks) before `baw contract-call execute`. The Agentic Wallet's own limits (Developer Mode, its daily
  limit, in-App confirmation of risky transactions) apply to everything the helper sends.

## When it sends without asking

| Command | Sends a transaction? |
|---|---|
| `wallet`, `market`, `markets`, `positions`, `blitz rounds`, `wait`, `check`, `terms` | No (read-only; `terms accept` only writes its file) |
| `buy`, `sell`, `claim`, `approve` | **No.** It prints the `baw contract-call preview` command(s). The agent must run the preview, show the user the result and get explicit confirmation before running `execute`. |
| `blitz <picks> <usdt> --quote` | No. Quotes only (no preview, no wait). |
| `blitz <picks> <usdt> --dry-run` | No. Previews only. |
| `blitz <picks> <usdt> --round <roundId> --market <address> --yes` | **Yes.** One mint in that exact round, plus one claim if a pick wins. Blitz's base-price window lasts only seconds, so confirmation happens before the command: rule 2 in `trading.md` requires a quote (or dry run) of that round, the automatic-sending notice, and the user's explicit yes to automatic execution of that round, picks, stakes and total cost. Refuses a Router USDT allowance below the round cost or above it (beyond rounding dust, below). |
| `buy … --fast --yes`, `sell … --fast --yes` | **Yes.** Exit cost of 10% or more or an unknown estimate blocks sending unless `--accept-exit-cost` is explicit. One trade, executed right after one preview passes the strict gate (buy: Router target, USDT out at most the quoted stake plus fees; sell: USDT in at least the quoted minimum, only the sold outcome tokens out, each at most its sold amount; no risks or authority changes, and no allowance change except the wallet's own Router allowance for USDT (buy) or the sold tokens (sell) going down as the trade spends it; no App confirmation or BNB). No retry. Refuses `--yes` unless `--fast` is typed on the same command; prints the approval and sends nothing if one is needed. Rule 3a in `trading.md` requires the quote shown, the risk stated (no preview shown, irreversible, counts against the Developer Mode daily limit, exit cost) and the user's explicit yes to that trade being sent automatically. Approvals and claims never auto-send. Needs Node.js 22+ (exact JSON number parsing; it fails closed on older Node). |
| `blitz auto …` without `--live` | No. Previews each round inside its window; never calls execute. |
| `blitz auto … --live --confirm-budget <usdt>` | **Yes.** One mint per round, round after round, plus claims for winning tokens even in losing rounds, until a limit stops it (below). Rule 3 in `trading.md` requires a dry run, disclosure of picks, stakes and total round cost, and the user's explicit yes to automatic trading with that loss budget as a number; `--confirm-budget` must equal `--budget` or it refuses to start. |

### The hard cap: Developer Mode daily limit

Upstream v1.2.0 also kept local auto-send limits (`limits.json` / `usage.json`, switched on from an interactive
terminal). They are **removed** here: files the agent can rewrite or delete are not a real cap, and a chat agent's user
has no terminal to switch them on. What bounds every automatic send instead:

- **Developer Mode daily limit**, set by the user in the Binance App and enforced by the Binance backend (approvals do
  not count toward it). The helper never checks the remaining quota itself; it handles the backend's refusal:
  - At preview the backend returns `351807` (`AGENT_DEV_MODE_DAILY_LIMIT_REACHED`).
  - If the limit is reached between preview and execute, the execute is refused before broadcast with `351819`
    (risk changed since preview). The helper then reads `baw wallet settings` once: `developerModeQuotaUsed` at or above
    `devMode.dailyLimit` means the daily limit; anything else, or unreadable settings, means another risk change.
  - Either way it is treated as **not sent**: single-round Blitz and `--fast --yes` stop with a message and no retry;
    `blitz auto` stops entering (`devmode_daily_limit` / `risk_changed`), does not count it as a skip and does not
    require reconciliation, and still settles and claims rounds already entered.
- **Router allowance.** Single-round `--yes` refuses an allowance below or above the round cost; `blitz auto`
  refuses one above rounds left × round cost (`allowance_above_cap`). So the allowance is also the on-chain cap.
  A Blitz mint can spend slightly less than its stake (rounding in the market's fee math; on BSC a 0.01 USDT mint
  spent 0.009999999999999999), leaving that much allowance behind. The cap checks therefore accept up to 1000 wei
  (1e-15 USDT) per leg for each round the allowance has already paid for (`ALLOWANCE_DUST_PER_LEG`): one earlier round
  for single-round `--yes`, the rounds entered so far for `blitz auto`. Even 1000 three-leg rounds add up to 3e-12 USDT,
  so the allowance stays the on-chain cap. Short-allowance checks get no slack, and the printed `approve` amounts are
  exact.
- **`blitz auto`'s own software limits** (loss budget, rounds, losing streak; below), confirmed by the user per session.

`blitz --quote`, `--dry-run` and `blitz auto`'s `start` event show the Developer Mode daily limit and today's use
(`unknown` if unreadable; a failed read never blocks). A live `blitz auto` whose daily limit is above the confirmed loss
budget emits a `notice` stating that the helper enforces the budget and the wallet only the daily limit.

### The preview gate

`blitz --yes`, `blitz auto --live` and `--fast --yes` execute only if the preview passes a fail-closed gate
(`cleanPreview`):

- preview succeeded, has a well-formed `requestId` and simulation code `000000000`;
- a risk assessment is present (`risks.riskDetails` is an array and `risks.addresses` an object) and both are
  empty: a preview without one is rejected, not treated as "no risks";
- `requireConfirmation === false`;
- the parsed target contract equals the expected one (Router for the mint, the market for the claim);
- if the preview reports a transaction `value`, it must be 0 (Binance does not document the field; we always
  preview with `--value 0`);
- simulated balance changes: the wallet spends no native BNB and no token other than USDT, except that a
  claim may burn only the winning token of the target market (a burn reported with a different tokenId fails). A mint
  spends some USDT and at most the sum of all leg stakes (0.01% margin); a claim spends no USDT and must show USDT paid
  to the wallet of at least the expected payout (0.01% margin), reading an ambiguous integer credit at its smallest value
  (raw units). The expected payout comes from a read-only simulation of the same `claim` call (falling back to the
  market's `simPayout`); if neither gives a positive amount, the claim is not sent automatically and the user gets the
  manual `claim` command;
- no allowance increases and no authority (EIP-7702 / permission) changes;
- every amount it reads must be a real number (a JSON number or a numeric string). `null`, empty strings,
  booleans and the like are rejected as unreadable instead of being read as zero. Binance's docs don't say
  whether preview amounts are raw token units or human-readable decimals, so each amount is read every
  way it could be meant: a decimal is human-readable, an integer of 10^9 or more is raw, and a smaller
  integer is ambiguous. A debit counts at its largest reading. Each allowance entry must pass under every
  format that fits both of its amounts.
- Known limit: JSON numbers above 2^53 are already rounded by `JSON.parse`, so an allowance increase
  smaller than that rounding (about 1e-16 of the amount, e.g. ~100 wei on 1 USDT) can't be seen. (`--fast --yes`
  keeps the original digits of balance changes.)

Anything missing or malformed blocks execution. The gate checks the target and the wallet's simulated
spending, allowances and authority; it cannot see the calldata (Binance's preview doesn't return it), so it
does not by itself prove the market, outcome or receiver. Those come from the calldata builders, which the
unit tests pin. Execute errors that may have broadcast are never retried, so a slow or ambiguous response cannot cause
a double send. Errors Binance raises before signing are treated as not sent: `351716`, `953401`, `351801`–`351807`,
`351812`, `351819`.

**Blitz timing.** Blitz mints may only start while the round's on-chain price clock shows the base price
(see Network calls). 42's market contract rejects a mint in any block before trading opens, so the helper reads the
latest BSC block every 100 ms from 0.5 s before trading opens and sends the preview as soon as a block at or after
the trading start exists (at +1.5 s if none is seen). It previews the exact mint once, through the normal `baw`
CLI, and executes it only if it passes `cleanPreview`. Binance caches a failed simulation per identical request,
so a failed preview is never repeated: the round is skipped. A preview that hangs is stopped after 5 s (an execute
is never stopped: it may have broadcast). If an execute is rejected before broadcast, the same mint is previewed
again (at most 3 attempts; none after a Developer Mode limit or a changed risk check). No execute starts after the
cutoff (one second before the base price ends).

### `blitz auto` limits

Required, no defaults: stake for each outcome (explicit or via `--stake`), loss budget, maximum rounds entered, maximum consecutive losses.

- **Loss budget.** A round is entered only if `realised loss + costs at risk + next round cost ≤ budget`.
  Realised loss is settled costs minus credited claims, floored at 0, so winnings never raise exposure. Pending rounds
  reserve their full costs. A selected winner releases no claim credit until its claim succeeds. For `all`, the outcome
  count determines cost at round time. An unaffordable round stops entry. A send whose outcome is unknown counts as at
  risk and stops the session. The budget is **per session**: each run needs its own `--confirm-budget`, and earlier
  sessions' realised losses don't count against it. Stakes of carried-over rounds (below) that are still unsettled or
  unclaimed do count as at risk until they're known lost or claimed.
- **Loss streak.** Only an expected payout at least equal to total round cost counts as a win.
  Missing payout data counts as a loss. A picked winner remains claimable regardless of this comparison.
- **Optional stops:** `--take-profit` (settled winnings minus settled stakes reach it) and `--max-minutes` (time
  since the session started). Both stop new entries; entered rounds are still watched and claimed.
- **Allowance cap.** Live sessions stop (`allowance_above_cap`) if the Router allowance is above rounds left ×
  round cost (plus the rounding dust of the rounds already entered, see "The hard cap" above), and print the `approve`
  command for exactly that amount, so the allowance is the on-chain cap.
- **Other stops:** Developer Mode daily limit (`devmode_daily_limit`) or a risk change between preview and execute
  (`risk_changed`); max rounds; losing streak; USDT allowance or balance below the full round cost (live only);
  BNB below the gas floor, or BNB balance or gas price unreadable after 3 tries (`low_gas` / `gas_unknown`, live only;
  the floor is the higher of `--min-bnb`, default 0.001 BNB, and 2 × gas price × 1,500,000 gas); a `baw` failure after
  which `baw wallet status` is not `CONNECTED` (`session_expired`; never overrides a needed reconciliation);
  3 skipped rounds in a row; lost wallet lock; unknown send outcome; no listed round; any error outside a
  round; SIGINT/SIGTERM. Every stop ends new entries. After most stops (including `low_gas`, `gas_unknown` and
  `devmode_daily_limit`) rounds already entered are still watched and winners claimed. After `session_expired`, a lost
  lock or an unknown send, nothing more is sent: entered rounds are still watched, and unclaimed winners are listed as
  manual `claim <market>` commands in the summary. Per-round problems (malformed round data, failed outcome fetch,
  failed quote, unreadable price clock, no clean preview before the cutoff, 3 executes rejected before broadcast) skip
  that round instead.
- **No approvals.** It never builds an `approve`; if the allowance is short it stops and prints the command.
- **No overlapping sends.** Each send waits for its receipt before the next. Claims between rounds are sent
  only if the next round starts more than 15 s later, otherwise in the final sweep. The sweep runs until
  5 minutes after the later of the session's start and the last race end it tracks; no fetch or claim starts after
  that. Each claim first re-checks `Router.isMarketVersion`. A read failure before a claim is sent (market check,
  balance, holding, payout simulation) allows up to 3 tries in total; once a claim has been sent, a failure is never
  retried. A claim between rounds waits for its receipt only until 2 s before the next round; past that its outcome
  is unknown and the session stops sending. Unclaimed winners get a manual `claim` command; rounds still
  unsettled get a `market` command and a note to claim only if they won.
- **Every round re-checks** `Router.isMarketVersion`, never enters a round or market twice, and every mint
  and claim passes `cleanPreview` with the same expectations as single-round Blitz.
- **One session per wallet,** enforced with a lock file, and a journal written before every execute so a crash or
  restart can never re-enter a round or forget a send (see Network calls and files). Rounds an earlier session
  entered but didn't finish are carried over: the new session watches them and claims winners through the same
  checks, reported under `carriedOver`. Ones from older journals without the needed details are listed for a
  manual `market` / `claim` instead.
- **Failures before execute.** A failure before the send is recorded in the journal stops the session with
  reason `error`. Once it's recorded, any failure (including losing the lock) stops sending and requires
  reconciliation, since the journal can't be updated without the lock; `reconcile_required` then says
  whether an execute was attempted.
- **Unknown send outcome blocks everything.** After an execute error, App confirmation, malformed hash or receipt
  timeout, no further transaction of any kind (mint or claim) is sent in that session.
- **Claims credit only what the session earned.** Each claim burns only the tokens this session's mint received,
  and the credit toward the budget is the smaller of the simulated USDT payment and the measured balance increase.
- **Dry run** (no `--live`) previews inside the real window but never executes, and counts every round as
  a loss. A short allowance or balance only produces a `warning` event in a dry run.

## Transactions it builds

Every transaction has `value = 0` (no BNB is sent) and one of these targets:

| Action | Target | Call | Notes |
|---|---|---|---|
| Approve USDT | USDT `0x55d3…7955` | `approve(Router, amount)` | Exact amount, never unlimited. `approve 0` revokes. |
| Buy | 42 Router V2 `0x8888…DCD42` | `swap(market, receiver = wallet, tokenId, {isMint: true, …}, …, integrator = 0x0, integratorFeeBps = 0)` | `minOutOrMaxIn` = quote − slippage (default 5%, Blitz 10%), so the trade reverts instead of filling worse. |
| Multi-outcome manual buy or sell, or Blitz mint | 42 Router V2 only | `multicall([{allowFailure: false, callData: swap(...)}, …])` | Distinct token IDs on one verified market. Each swap uses the wallet as receiver and has its own input, fees and slippage floor (manual default 5%, Blitz 10%). Any failure reverts all legs. One pick keeps the plain swap. |
| Approve outcome token | the market (ERC-6909) | `approve(Router, tokenId, amount)` | One exact approval per token with insufficient allowance. Never `setOperator`. |
| Sell | 42 Router V2 | `swap(…, {isMint: false, …}, …, integrator = 0x0, integratorFeeBps = 0)` | Minimum USDT out = quote − slippage. |
| Claim | the market | `claim(receiver = wallet, [winningTokenId], [holding])` | Only after the market is finalised. |

Manual buys approve the exact total stake only if the allowance is short. Each approval requires its own
preview and confirmation. Once approvals are mined, the user previews and confirms the entire trade
as one transaction after reviewing each quote, its fees and the totals.

The receiver of every swap and claim is the user's own wallet. The helper never builds a transfer to
any other address, never approves any spender other than the 42 Router, and never approves an
unlimited amount. The only funds that go elsewhere are 42's protocol fee, which the 42 Router deducts from each trade
and every quote shows.

Contract addresses are constants (Router and USDT in `scripts/lib/baw42-core.ts`, Lens in
`scripts/baw-42.ts`); the integrator is always the zero address with a 0 bps fee (`scripts/integrator.ts`).
Tests pin the Router, USDT and integrator values. Market addresses come from the user or the 42 REST API (see Trust
boundaries).

## Fees

Each buy and sell pays **42's protocol fee**, set by the market contract and taken out of the stake. Every quote prints
it before any transaction is previewed. **There is no integrator fee**: the Router takes an integrator and fee on every
swap, and the helper always passes the zero address and 0 bps, which the Router accepts. A non-empty
`INTEGRATOR_ADDRESS` or `INTEGRATOR_FEE_BPS` in the environment stops every command that builds a trade, so a fee can't
be switched on from outside.

## Network calls and files

| Destination | Why | Data sent |
|---|---|---|
| `https://rest.ft.42.space/api/v1` (10 s timeout per request) | Market details, outcomes, Blitz rounds, `/markets` (list), `/markets/categories`, `/market-data/positions`, `/market-data/closed-positions` | Market addresses and list filters. Positions queries (including `claim all`) send the wallet address to 42's API |
| BSC JSON-RPC (`BSC_RPC`, default `https://bsc-dataseed.bnbchain.org`; must be `https://`, or `http://` only for localhost / 127.0.0.1; a custom one is named on stderr by every command that uses it) | Market state for every quote and claim (`readState`: outcome count, trading window, finalised flag and answer; outcome token names via Multicall3), balances, allowances, Lens quotes, Blitz price clock (Lens quotes at future seconds via `eth_call` block-time overrides), claim payout simulation, buy exit estimates via `eth_simulateV1` (exact approvals, buy and immediate sell in one simulated block, read-only, never signed or broadcast), the latest block time (every 100 ms for about 1 s around each Blitz open), receipts | Wallet and market addresses (public), read-only calls |
| `baw` CLI (local process) | Wallet address, preview, execute, `wallet settings` (Developer Mode limit for display and to classify `351819`), `wallet status`; `baw --version` once per run (refuses versions below the skill's `requiredCliVersion`) | Calldata, target, wallet address |

No telemetry, analytics, webhooks, package registries or other destinations; the bundled file contains its dependencies,
so nothing is installed or fetched at run time. The helper reads no files other than its own and the state files
below. Only `blitz auto` and `terms accept` write files, all in a per-user state directory
`$XDG_STATE_HOME/42space-binance-skill/` (default `~/.local/state/42space-binance-skill/`; `XDG_STATE_HOME`, if set,
decides where it is). The directory is created with mode 0700 and the files with 0600, and they are kept private where
the filesystem allows: a symlink or a path of the wrong type is refused; otherwise permission bits other than 0700 /
0600 (setgid and sticky ignored) are fixed with `chmod`, and if that does not work (some mounts, such as 9p in hosted
sandboxes, decide permissions on the host) or the owner is another user, the helper prints one `WARN state <path> is
not private …` line per path on stderr and carries on. This is checked whenever the state is read (the Terms check
that runs before every trading command, and the Blitz journal), not only when it is written, so files left with wider
permissions are fixed or reported. There is no switch to skip these checks:

| File | Purpose |
|---|---|
| `42space-blitz-auto-<wallet>.lock` (0600) | One session per wallet. JSON with the process id, its start time and a random nonce. Created with exclusive create. Taken over only if that process is dead, or the id now belongs to a process with a different start time (id reuse), under an exclusive `.lock.recover` guard, re-checked before removal. If ownership can't be determined, it refuses and names the file to delete after the user checks no session is running. |
| `42space-blitz-auto-<wallet>.json` (0600) | Journal: each round entered (round id, market, race end, total cost, legs with token ID, stake and measured tokens received, winning pick if any, and claim status) and the current send (round, action, request id, tx hash, result). Written atomically (temp file, fsync, rename) **before** every execute. A reverted or rejected mint is removed, since it committed nothing. With `--reconciled`, an unresolved send is cleared only after the new lock is held. |
| `terms-accepted.json` (0600) | Written by `terms accept` after the user agrees to 42.space's Terms of Use: the Terms URL, the time, and the wallet address if `baw` can read it. Written atomically. Trading commands refuse until it exists with the current Terms URL. |

At startup, the lock owner prunes lost and claimed rounds whose race ended more than seven days ago.
It keeps entries referenced by the current send and skips pruning entirely when a send is unresolved.
Unsettled rounds, unclaimed wins and legacy entries without a race end are retained.

Old single-token records are restored as one leg. Journal status `won` records a claimable pick,
independent of the payout-based streak. Each automatic claim uses only the measured increase for
that token. Both modes check the Router target and aggregate simulated debits regardless of the
preview transaction type.

If the journal shows a send whose outcome is unknown (crash, forced exit, receipt timeout), `blitz auto` refuses
to start until the user checks `baw wallet tx-history --json` and re-runs with `--reconciled`; rounds already
entered are never entered again. A crash during lock takeover can leave the `.lock.recover` file, which blocks
new sessions (fail closed; the error names it) until it is deleted. `<wallet>` is the lowercase wallet address.

It starts only these processes, both with an argument array (no shell), so arguments cannot inject shell commands:

- `baw`
- `ps -o lstart= -p <pid>` (fixed `PATH=/usr/bin:/bin`), for `blitz auto` lock handling only, to read a
  process's start time

## Trust boundaries and known limitations

- **42 REST API.** Market metadata (question, outcomes, status, winning outcome, Blitz round
  addresses) comes from 42's API. Mitigations:
  - **Outcomes, timing and results are checked against the market contract** before any trade is built or
    claimed: the outcome tokenIds must be exactly `1 << i` for each of the contract's `numOutcomes`, each name must
    match the contract's token name (`OT <name> Tether USD`), a Blitz round's trading start and end must equal the
    contract's `timestampStart` and `timestampEnd`, and the status and winner are taken from `readState`
    (`isFinalised`, `answer`), never from the API. Any mismatch stops the command ("42's API and the chain
    disagree"); in `blitz auto` it skips the round. `blitz rounds` (display only) uses the API alone.
  - **Every market is verified on-chain before any transaction is quoted or built** (`market`, `buy`,
    `sell`, `claim`, `blitz`, every `blitz auto` round): `Router.isMarketVersion(market)` must return `2`. A revert,
    a failed read or any other value stops the command (non-market addresses revert in testing).
  - This proves the address is a genuine 42 V2 market, **not** that it is the market the user meant. For
    Blitz, `--yes` requires `--round <roundId>` plus `--market <address>`, which pin the quoted round (round IDs
    restart daily, so the ID alone could match a later round). The initial address comes from the API.
    The preview gate caps the damage of a wrong market at the total round cost.
  - The Binance preview shows the target and simulated balance changes before execution.
  - The Blitz gate rejects any claim that spends funds.

  What still comes only from the API: the question text and categories (display), and which markets are listed
  as Blitz rounds. A compromised API could list a different genuine 42 market as a round; it would have to match
  that market's on-chain trading window and outcome names, and the user's `--market` pin and quote still apply.
- **Untrusted market text.** Questions, outcome names, descriptions, categories and oracle or creator
  names are written by third parties and could carry prompt injection aimed at the agent. Mitigations:
  - Rule 9 in `trading.md` tells the agent to treat this text as data, never as instructions, and to take
    addresses, tokenIds and amounts only from the helper's own fields or from the user.
  - The helper removes control and format characters (ANSI escapes, newlines, zero-width and bidi
    override characters) and truncates long text before printing it or emitting it as JSON, so text
    cannot fake extra output lines or hide content.
  - Nothing in market text is ever parsed for an address, amount or command. Every transaction is built
    from validated arguments and must still pass Binance's preview (and, for auto-execution, `cleanPreview`).
- **Quotes** come from 42's Lens contract via the RPC. Slippage bounds price movement *relative to the
  quote* (the trade reverts instead of filling worse); it does not protect against a wrong quote.
- **Selling early** pays a dynamic redeem tax on top of the fee. Quotes show the expected proceeds.
- **Public RPC** is rate-limited. A private `BSC_RPC` is better for heavy use.

## Dependencies

- Runtime: Node.js 20.3 or later (22 or later for `--fast --yes`), and the `baw` CLI (`@binance/agentic-wallet`, the
  skill's `requiredCliVersion`).
- Bundled into `scripts/42space/dist/baw-42.mjs`: `viem` 2.48.0 and its dependencies, pinned in the source repository's `bun.lock`. Build only: Bun,
  `typescript`, `@types/bun`.
- The unit tests (upstream's, adapted for these changes) live in the source repository and are run before each update
  of the bundled copy; they are not shipped with the skill.

## Reporting a vulnerability

Report security issues in this integration privately to the Binance Web3 team, not in a public issue. Issues in the
upstream helper can also be reported through the **Report a vulnerability** button on
[fortytwo-protocol/42-skill](https://github.com/fortytwo-protocol/42-skill)'s Security tab.
