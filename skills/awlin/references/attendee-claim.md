# Claim: deposit, refund, attendance reward

## `claim(uint256 eventId, uint16 donateBps)` — `--value 0`

It pays `<me>` directly (pull payment). What it pays depends on `status(eventId)`:

| Status | Paid by `claim` | Deadline |
|---|---|---|
| 2 Canceled | deposit + price (the price only if the deposit was already claimed while Held, after a platform cancel) | none |
| 3 NotHeld | deposit + price | none |
| 4 Held, `isPresent(id, me) == true` | deposit at once; the attendance reward share (minus donation) is added only if `now` is in `[payoutReleaseAt, claimDeadline]`. A claim before Thursday pays the deposit only; a later claim (or a first claim after Thursday) pays the reward | deposit and reward: `claimDeadline` (`revealDeadline + 30 days`), reward not before `payoutReleaseAt`. After `claimDeadline`, any unclaimed deposit and attendance reward are lost and can be swept to the cause. |
| 4 Held, not present | nothing — reverts `NothingToClaim`; the deposit goes to the cause | — |
| 1 Scheduled / 5 AwaitingReveal | nothing yet — reverts `WrongStatus` | wait |

Other reverts: `NotBooked` (no seat), `AlreadyClaimed`, `ClaimPeriodOver` (Held, after
`claimDeadline`), `DonationNotAllowed` (`donateBps > 10000`, or `donateBps != 0` while
`inviteDonations == false`).

A ban never blocks `claim`.

### Reads before claiming

```bash
cast call $C "status(uint256)(uint8)" <id> --rpc-url $R
cast call $C "seats(uint256,address)(bool,uint8,bool,bool,uint16,uint256,bool)" <id> $ME --rpc-url $R
#   booked, checkedMask, claimed, rewardClaimed, donateBps, agentTokenId, priceRefunded
#   (the public getter skips the commitment array)
cast call $C "payoutReleaseAt(uint256)(uint64)" <id> --rpc-url $R   # Thursday 00:00 UTC: reward window and settle open
cast call $C "isPresent(uint256,address)(bool)" <id> $ME --rpc-url $R
cast call $C "pendingReward(uint256,address)(uint256)" <id> $ME --rpc-url $R   # attendance reward payable now
cast call $C "rewardDeadline(uint256)(uint64)" <id> --rpc-url $R   # equals claimDeadline once revealed
cast call $C "claimDeadline(uint256)(uint64)" <id> --rpc-url $R
```

`commitmentsOf(uint256,address)` exists but is only for diagnostics; never show a commitment as
something to act on.

### Flow

1. Outcome final (`status` is 2, 3 or 4). If 4, `isPresent` must be `true`; otherwise explain that the
   deposit went to the cause and stop.
2. Amount to show: Canceled / NotHeld → `deposit + price` (or the price only, see the table). Held →
   the unclaimed deposit (if `claimed` is still false) plus `pendingReward` (0 until `payoutReleaseAt`,
   then the share until `claimDeadline`).
3. Donation: only if `inviteDonations == true` **and** `pendingReward > 0`, ask "Do you want to donate a
   share of your attendance reward to <cause>? Give a percentage, or 0." Convert to bps
   (10% → 1000). Never suggest a value. Default `0`. The deposit is never donated.
4. Simulate: `cast call --from $ME $C "claim(uint256,uint16)" <id> <donateBps> --rpc-url $R`.
5. Preview with `--value 0 --inputData $(cast calldata "claim(uint256,uint16)" <id> <donateBps>)`. Show:
   target contract, function `claim`, expected BNB back, donation if any. Ask `Claim X BNB for event
   #<id> "<title>" (donation: N%)? (yes / no)`, then execute only after an explicit yes.

### Timing reminders worth sending

- When the event becomes Held and the user is present: "Your deposit is claimable now. The attendance
  reward is added to `claim` from <payoutReleaseAt> (Thursday 00:00 UTC) until <claimDeadline>. A claim
  before Thursday pays back the deposit only; you can claim again for the reward after Thursday."
- Before `claimDeadline` if the user has not claimed a Held deposit or reward.
- After `claimDeadline`, any unclaimed deposit and attendance reward are lost and can be swept to the cause.

## Credits: `withdrawFor(address)` / `withdrawTo(address)`

Attendees normally have **no credits**: their money comes back through `claim`. Credits accrue only to
the organizer (ticket proceeds), the fee recipient and the cause. `credits(address)` reads them.

- `withdrawFor(account)` (anyone may call) sends `credits[account]` to `account`.
- `withdrawTo(to)` sends the caller's own credits to `to`.
- Both revert `NothingToClaim` when credits are 0.

Only use them for the user's own organizer credits ([organizer-collect.md](organizer-collect.md)).
