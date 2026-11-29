# Organizer: collect what is owed

The organizer's ticket proceeds become **credits** in the contract when a Held event is settled, then
they are withdrawn (pull payment). Credits add up across events.

| Outcome | Organizer receives |
|---|---|
| Held | `price × booked` − fee, × `organizerBps / 10000` (credited at settle) |
| NotHeld / Canceled | nothing (attendees get deposit + price back) |

Deposits never go to the organizer: present attendees reclaim them, no-show deposits go to the cause.

## 1. `settle(uint256 eventId)` — anyone may call, `--value 0`

Reverts `WrongStatus` unless `status == Held` and not yet settled. Also reverts `TooEarly` before
`payoutReleaseAt` (Thursday 00:00 UTC after the event's Monday–Sunday UTC week). Credits the organizer, the fee
recipient, the cause (no-show deposits + cause share + rounding), and fixes the attendance reward per
seat. It is also run automatically by the first attendee `claim` that pays a reward, by `sweepReward`
and by `sweepUnclaimed`, so check `getEvent.settled` (field 12) first; if already `true`, skip to step 2.

Reads: `status(id)`, `getEvent(id).settled`. Event: `Settled(eventId, toOrganizer, platformFee, toCause, present, absent)`
and `RevenueSplit(...)` when there were ticket proceeds. (`RevenueSplit` is the on-chain event name.)

## 2. Withdraw credits

```bash
cast call $C "credits(address)(uint256)" $ME --rpc-url $R
```

- `withdrawFor(address account)` — pays `credits[account]` to `account`. Use `account = <me>`.
- `withdrawTo(address to)` — pays the caller's own credits to `to` (`to != 0`, `to != contract`).
  Only use a `to` the user typed and confirmed; default to `withdrawFor(<me>)`.
- Both revert `NothingToClaim` when credits are 0.

Preview with `--value 0`, show the credit amount in BNB and the destination, ask `Withdraw X BNB of
organizer credits to <address>? (yes / no)` (for `settle`: `Settle event #<id> "<title>"? (yes / no)`),
execute after an explicit yes.

## Sweeps (anyone may call; optional, never needed to collect organizer credits)

- `sweepReward(id)`: after `rewardDeadline` (equals `claimDeadline` once revealed), moves unclaimed attendance reward shares to the cause
  (`TooEarly` before; `WrongStatus` if not Held, already swept, or no attendance reward).
- `sweepUnclaimed(id)`: after `claimDeadline`, moves unclaimed present deposits to the cause.

After `claimDeadline`, any unclaimed deposit and attendance reward are lost and can be swept to the cause.

Do not run sweeps unless the user explicitly asks; they send funds to the cause, not to the user. Same
preview → summary → explicit yes → execute flow, `--value 0`.

## Reputation (read)

`organizedCount(<me>)` increases at settle when the event is Held with ≥ 1 checked-in seat and the
deposit was ≥ `minReputationDeposit` at creation (`countsForReputation(id)`).
