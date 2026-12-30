# 42.space Blitz / Token Race

> Read this file only when the user names **Blitz** or **Token Race** on 42.space. It extends
> [trading.md](trading.md) — read that file's rules, setup and fees first. Commands run from the skill root as
> `node scripts/42space/dist/baw-42.mjs <command>`, without `--json`.
>
> **Automatic execution.** `blitz … --yes` and `blitz auto … --live` send transactions without asking again, under
> rules 2 and 3 of [trading.md](trading.md) only.
>
> **TokenIds come only from the helper.** Take Blitz tokenIds only from `blitz rounds` or `--quote` output for that
> round. They are bit flags (1, 2, 4, …), not positions, so never list an asset-to-ID mapping in advance or infer one
> from asset order.
>
> **Never suggest Blitz or automatic play yourself.** Mention `blitz auto` only when the user asks for automatic or
> repeated play. If a request could mean either one round or repeated rounds (e.g. "run Blitz, 1 USDT per round"), ask
> which they mean; do not present auto as an option, and never give example stakes, budgets or limits.

## How a round works

Blitz (called Token Race in the 42 app) is a short race between crypto assets, currently BTC, ETH and SOL.
Each round is its own 42 market with one outcome per asset (`BTC Win`, `ETH Win`, `SOL Win`). The asset with
the highest % price gain over the race wins, and holders of its outcome token split the round's whole USDT
pool pro rata: **payout per winning token = round pool ÷ winning tokens**. Losing tokens pay nothing. A new
round starts every few dozen seconds.

A round moves through these phases. Their exact times differ between rounds and can change, so the helper
never assumes them: it reads each round's timestamps from 42's API and its **price clock from the chain**
(a read-only simulation of the price at every second of the round), and `blitz rounds`, `--quote` and auto
mode print them.

| Phase | Buying | What happens |
|---|---|---|
| **Pre-trade** | Open | Every asset costs the same base price. **The helper only sends here.** |
| **Race** | See the quote | The assets race to the finish. |
| **Settlement** | Closed | The price feed decides the winner; winners claim. |

Fees: 42's protocol fee is taken out of the stake and shown in every quote. There is no integrator fee. Price is not
probability.

## Risks to tell the user

- **The whole stake can be lost.** A losing pick pays 0. Positions are buy-only: no selling, no early exit;
  the stake is locked until settlement.
- **A winning pick can still lose money.** The payout depends on the final pool and on how many winning
  tokens exist. Money that later buyers put on the winner can dilute the payout; money on the losers adds to it.
- **Pre-trade buys are blind.** The base price is the cheapest entry, but you commit before the race moves.
- **Fees on every round.** The protocol fee is paid on every mint, whether the pick wins or loses.
- **Timing.** Pre-trade lasts seconds and the wallet sends one transaction at a time, so a round can be missed.
  A late mint reverts if buying has closed or the price has moved past its 10% slippage floor. You then pay
  only gas.
- **Settlement is final**, decided by the round's price feed and 42's rules. This is not investment advice.

## Automatic sending and the Developer Mode daily limit

When the user has asked for Blitz with `--yes` or `blitz auto --live`, tell them, in these words or equivalent, before
asking for their yes:

> Automatic Blitz sends transactions without asking you for each one. The Developer Mode daily limit is enforced by
> the wallet and is the only cap on automatic trading that cannot be bypassed; you set its amount yourself in the
> Binance App. Only put in money you can afford to lose entirely.

Use this notice only for a Blitz request the user already made. It is not a reason to bring up Blitz or Developer Mode,
and it never comes with an amount: don't suggest a limit, a stake or a budget.

- `blitz --quote`, `--dry-run` and `blitz auto` (its `start` event: `devModeDailyLimit`, `devModeQuotaUsed`) show the
  Developer Mode daily limit and today's use, or `unknown` if they can't be read. Relay them as facts; don't compare them
  with anything or suggest changing them.
- In a live `blitz auto`, if the daily limit is above the confirmed loss budget, a `notice` event states the difference:
  the helper enforces the loss budget, the wallet enforces only the daily limit. Relay it as printed.
- When the limit is reached, nothing more is sent (rule 3b of [trading.md](trading.md)): a single round stops with
  "Developer Mode daily limit reached; nothing was sent."; `blitz auto` stops with `reason: "devmode_daily_limit"`
  and keeps settling and claiming the rounds it already entered. Relay the error and say that send did not go out; do
  not suggest raising the limit or where to change it unless the user asks.

## Entering in pre-trade: 1 to 3 outcomes, and seeding

- Pick one, two or all three outcomes. Several picks go out as **one atomic Router multicall**, each swap with
  its own quote, 10% slippage floor and fees; if any swap fails, the whole mint reverts.
- The helper sends only while the on-chain clock shows the base price, and starts nothing from a second before
  it ends. If it can't read the clock (the RPC must support `eth_call` block overrides), it sends nothing.
- **Buying all three outcomes seeds the round**: you add liquidity to every asset, so one of your tokens
  wins, but you get only that token's share of the pool back. Whether that beats your total cost depends on
  the fees and on where later buyers put their money. Seeding is not risk-free. The quote says when your
  picks seed the round.
- **Points.** 42 awards points for trading. For rules and details, see **https://docs.42.space**. Never
  estimate points.

## How a Blitz mint is sent

**Why the timing matters.** The base price may last only 5 s, and 42's market contract rejects a mint in any
block before trading opens. Every `baw` transaction is a preview (Binance simulates it and runs its risk checks)
followed by an execute.

- From 0.5 s before trading opens, the helper reads the latest BSC block every 0.1 s, and sends the preview as soon
  as a block at or after the trading start exists (at +1.5 s if none is seen, for example when the RPC is down).
- It previews the **exact** mint **once**, through the normal `baw` CLI. Binance caches a failed simulation per
  identical request, so a failed preview is never repeated: the round is skipped and nothing is sent.
- A clean preview that passes the gate is executed at once. If Binance rejects that execute before broadcasting
  it, the same mint is previewed and executed again (at most 3 times), never after the cutoff. It is not retried
  when the Developer Mode daily limit is reached or Binance's risk check changed after the preview.
- In upstream live tests on 24 Dec 2026 this broadcast mints 1.8 to 2.3 s after trading opened, all at the base
  price. On a slow connection to Binance a mint can land later and miss the base price; then it reverts, costing only
  gas.

## Blitz commands

| Command | What it does |
|---|---|
| `blitz rounds` | Upcoming Blitz rounds |
| `blitz <picks> <usdt> [--round <roundId>] --quote` | Quote a round at least 60 s away (or the given round, if more than 8 s away) and print the exact `--yes` command; sends nothing, doesn't wait |
| `blitz <picks> <usdt> --dry-run` | Rehearse the next round: previews, never sends |
| `blitz <picks> <usdt> --round <roundId> --market <address> --yes` | Enter that round and claim if it wins. **Sends without asking** (rule 2). Run it exactly as `--quote` printed it; `--yes` refuses without `--market` |
| `blitz auto --pick <picks> [--stake <usdt>] --budget <usdt> --max-rounds <n> --max-losses <n> [--take-profit <usdt>] [--max-minutes <n>] [--min-bnb <bnb>]` | Rehearse automatic trading: previews each round inside its window, never sends, counts every round as lost |
| `… same … --live --confirm-budget <usdt>` | Trade round after round until a limit stops it. **Sends without asking** (rule 3) |

Both commands take `<picks>`. Use a tokenId (`2`), list (`1,4`), `all`, `random` or `random:N` for N
distinct random outcomes. Only explicit IDs accept stakes, written after `:` in USDT: with a default stake `<s>`,
`1:<a>,4` and `1:<a>,4:<s>` cost the same. Example, default stake 0.1: `blitz 1:0.5,4 0.1 --quote` stakes 0.5 USDT on
ID 1 and 0.1 USDT on ID 4 (round cost 0.6). In `1:2`, `2` is the stake in USDT for ID 1, not a count of outcomes.
The single-round positional default is always required. Duplicates
are invalid. Missing IDs or too few outcomes for a sample abort single-round entry and skip the
entire round in auto. Run the explicit `--yes` command printed by `--quote` to pin a random draw.

One pick uses a Router swap; multiple picks use one atomic Router multicall (see above).

- There is no time to confirm inside pre-trade, so `blitz … --round <roundId> --market <address> --yes` previews and
  executes on its own, **only if the preview passes a strict gate** (expected target, at most the round cost in USDT
  spent, no risks, no allowance or authority changes, no App confirmation). Then it waits for settlement and
  claims only the winning pick's newly minted tokens (the claim must pay at least the payout a read-only simulation
  expects; otherwise it prints the manual `claim` command). See rule 2 before running it.
- **Use `--quote` for the round the user will enter.** It quotes a round at least 60 s away (a round given
  with `--round <id>` only needs to be more than 8 s away), prints the exact `--round <id> --market <address> --yes`
  command to pin the round and its market, and returns at once, so there is time to show the quote and get the yes.
  `--dry-run` instead waits for its round's window and previews inside it (an end-to-end check of the
  gate, sending nothing), so that round has started by the time it finishes; never reuse its round for `--yes`.
- **The USDT allowance must be exactly the total round cost** before `--yes`: run `approve <round cost>` (preview,
  confirm, execute) beforehand. `--yes` refuses an allowance below the cost, and also one above it (beyond a few wei of
  rounding left by an earlier mint), so the allowance is also the on-chain cap on that round; `--quote` and `--dry-run`
  only warn. `approve` replaces the allowance; it does
  not add to it.
- The wallet sends one transaction at a time, so a round can be missed; then nothing is sent.
- Each losing pick loses its stake. Round net is claimed USDT minus total cost, excluding gas.

## Automatic Blitz

`blitz auto` enters one round after another, with the same preview gate as single-round Blitz on every
mint and claim. Rounds are identified by market because Blitz round IDs restart daily at 00:00 UTC.
Every limit that involves money is required; there are no defaults, and the amounts are the user's own: don't suggest
picks, stakes, a budget or limits.

| Flag | Meaning |
|---|---|
| `--pick <picks>` | Picks as above. Random samples are drawn afresh each round. |
| `--min-bnb <bnb>` | Positive gas reserve (default 0.001 BNB). The floor is the higher of this and twice the cost of 1,500,000 gas at the current gas price; if the balance or gas price can't be read, live stops (`gas_unknown`) |
| `--stake <usdt>` | Default per outcome. Required for `all`, `random` and `random:N`, and for any listed ID without its own stake |
| `--budget <usdt>` | Most the session may lose. A round is entered only if realised loss (settled costs − credited claims, never below 0) + pending costs (including unsettled or unclaimed rounds carried over from an earlier session) + next round cost ≤ budget. Unclaimed winnings count as lost until claimed. |
| `--max-rounds <n>` | Stop after entering n rounds |
| `--max-losses <n>` | Stop after n consecutive rounds with expected payout below total cost or unreadable payout. Break-even counts as a win. Rounds overlap: the next round can open before the previous one settles, so a losing streak is counted only at settlement and auto may enter one more round after the n-th loss. The loss budget is not affected (unsettled rounds already count at full cost). A dry run counts every round as a loss at once, so it stops earlier than a live run. |
| `--take-profit <usdt>` | Optional. Stop entering once settled winnings minus settled stakes reach this (`reason: "take profit"`); pending rounds still settle and are claimed |
| `--max-minutes <n>` | Optional. Stop entering new rounds n minutes after the session starts (`reason: "time limit"`) |
| `--live --confirm-budget <usdt>` | Send for real. `--confirm-budget` must equal `--budget`. Without `--live` it is a dry run. |

A winning token can still leave a round at a loss. Claim it even then, subject to the same gate.
For `all`, check the total against the budget each round. Fixed totals above budget are rejected at startup.

It also stops on session expiry (`session_expired`), in live mode on low or unreadable BNB (`low_gas` or `gas_unknown`,
warnings in dry runs), when the Developer Mode daily limit is reached (`devmode_daily_limit`), when Binance's risk check
changes between a preview and its execute (`risk_changed`), when the USDT allowance or balance is below the round cost
(it never approves on its own; it prints `approve <max rounds × maximum round cost>`, using the largest observed cost for
`all`), when the allowance is **above** what the rest of the session can stake (`allowance_above_cap`: rounds left ×
round cost, beyond a few wei of rounding per round already entered; it prints the `approve` command for exactly that,
so the allowance is also the on-chain cap on the session),
3 rounds in a row are skipped, the wallet lock is lost, a send's outcome is unknown, no round is listed, or on an error
outside a round. A problem with one round (bad data, failed quote, unreadable price clock, no clean preview before the
cutoff, 3 executes rejected before broadcast) skips that round. In a dry run, a short allowance or balance only
emits a `warning` and the rehearsal continues. Ctrl-C (SIGINT/SIGTERM) stops new entries, finishes any send in progress,
then claims winners; a second Ctrl-C exits as soon as any send in progress resolves and lists what is still pending.

Winners are claimed between rounds only when the next round starts more than 15 s later (the wallet
sends one transaction at a time), otherwise in a final sweep that ends 5 minutes after the later of the session start
and the last race. Read errors before a claim is sent allow up to 3 tries in total; a claim that was sent and failed is
never retried. The summary lists a `claim <market>` command for unclaimed winners, and a `market <market>` command
for rounds still unsettled (claim those only if they won).

If a send's outcome is unknown, it stops sending anything and emits `reconcile_required`. The next start is
refused (`start_refused`) until the user checks `baw wallet tx-history --json`; then re-run with `--reconciled`.
Never add `--reconciled` without the user confirming they checked. Rounds already entered are never re-entered.
A send stopped by the Developer Mode daily limit or a changed risk check was not broadcast and needs no reconciliation.

The budget is per session: a new run starts with the full `--budget` it confirms (minus stakes of earlier
rounds still unsettled or unclaimed), so tell the user how much earlier sessions already lost before they
confirm a new one. Unfinished rounds from an earlier session are
watched and claimed by the next one and reported under `carriedOver` (relay those too).

Each `quote` gives `cost` and `legs` with token IDs, names, stakes, outputs, minimums and fees.
A mint's `sent` gives `previewMs`, `executeMs`, `broadcastAt` (seconds after trading opened) and `previews`;
each `quote` also gives `baseEnd`, the price `schedules` and `seeds: true` when the picks cover every outcome.
Each `settled` gives `winningToken`, `picked`, `cost`, `expectedPayout`, `pickWon` (one of the picks won) and the
cost-based `win` result (payout ≥ cost; a seeding round usually has `pickWon: true` and may still have `win: false`).
Output is one JSON object per line: `start`, `notice`, `round_selected`, `quote`, `preview`, `sent`, `skipped`,
`settled`, `claim`, `reconcile_required`, `send_error`, `exit_after_send`, `start_refused`, `warning`, `stop`,
`summary` (entered, won, lost, skipped, staked, claimed, net PnL, unclaimed).
Relay the `stop` reason, any `notice` or `warning`, and the summary to the user, including every unclaimed `claim`
command and every unsettled round. If a start is refused over the lock, tell the user which file it names;
never delete it yourself.

**Warning to give the user before `--live`:** picks have no edge; every round pays the protocol fee
(shown in every quote), so expect to lose over many rounds. The loss budget is enforced by this helper; the
Developer Mode daily limit is enforced by the wallet. Because rounds overlap, a losing streak is only counted when
rounds settle, so auto can enter one more round after the `--max-losses` limit is reached (the loss budget still
holds). It runs only while the process (and the wallet session) stay alive. This is not investment advice.

### Long runs

- **Sessions end silently.** Before `--live`, read `sessionExpireTime` from `baw wallet settings --json`
  and tell the user when the session ends. Sessions also end after inactivity. When the session ends
  mid-run, auto stops sending anything (`session_expired`). Winners it could not claim are listed as
  `claim <market>` commands in the summary: once signed in again, claim them the normal way. A new auto
  session needs its own yes (rule 3).
- **Keep BNB for gas.** Auto stops entering rounds when BNB is below the gas floor (`low_gas`) or cannot
  be read (`gas_unknown`). Rounds already entered are still watched and claimed.
- **Do not put `--live` under a supervisor that restarts it** (launchd `KeepAlive`, systemd `Restart=`, a
  container restart policy or a shell loop). The budget is per session, so every restart would start a
  new loss budget the user never confirmed. If the process dies, tell the user, show the last `summary`
  or `stop`, and wait for a new yes. A process that ends after a send with an unknown result is refused
  on restart until the user reconciles it (see above).
- It runs in the foreground. If you start it in the background, keep its output and relay every `stop`,
  `notice`, `warning` and the `summary`. To stop it, send SIGINT or SIGTERM to that process only (same as Ctrl-C).
