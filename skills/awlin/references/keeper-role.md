# The Code Keeper (read this before talking about codes)

Attendance codes are created, committed and revealed only by the platform **code keeper**, never by
the organizer or by any agent. The attendee sees a personal code on the Awlin player and types it to
their agent for check-in ([attendee-checkin.md](attendee-checkin.md)). No agent ever fetches, watches
or guesses a code.

## On-chain role (AttendanceBond)

| Item | Who | Conditions (from the code) |
|---|---|---|
| `codeKeeper()` | one platform address | set in the constructor; rotated by `proposeCodeKeeper` (owner) then `acceptCodeKeeper` (the new keeper); `pendingCodeKeeper()` shows a pending proposal |
| `revokeCodeKeeper()` | owner only | sets `codeKeeper = address(0)`: `openCode`, `revealCode` and voucher check-ins then revert `NotCodeKeeper`; unrevealed events end `NotHeld` at `revealDeadline` |
| `openCode(uint256 eventId, uint8 index, bytes32 hash)` | keeper only (`NotCodeKeeper` otherwise) | not canceled, `startTime <= now <= endTime`, `index == codesOpened`, `index <= 1`, `hash != 0`; emits `CodeOpened(eventId, index, closesAt)` |
| `checkInWithVoucher(CheckInVoucher v, bytes signature)` | sent by the **attendee** (prepared by the attendee's agent after the human's yes); `signature` is an EIP-712 `CheckInVoucher` signed by `codeKeeper` | until `min(v.deadline, graceDeadline)`; single use (`usedVouchers`) |
| `revealCode(uint256 eventId, uint8 index, string code)` | keeper only | `status == AwaitingReveal` (strictly after `graceDeadline`, until `revealDeadline`), `index < codesOpened`, not already revealed (`AlreadyRevealed`), `len(code) >= 26` (`CodeTooShort`), `codeHashFor(...) == codeHash[index]` (`WrongCode`); sets `revealedAt` when every opened code is revealed |
| `createEvent`, `book` | **not** the keeper (`KeeperNotAllowed`) | |

The organizer calling `revealCode` or `openCode` reverts `NotCodeKeeper`. The organizer has no code to
display: the platform shows it.

## Timeline (per event)

```
startTime ── keeper opens code(s) at a random moment not disclosed in advance ── endTime
closesAt        = endTime + checkInWindow (Live)   |   endTime (Premiere)
graceDeadline   = closesAt + 2 h       (voucher check-in still accepted; status stays Scheduled)
revealDeadline  = graceDeadline + 24 h (keeper must reveal every opened code by then)
claimDeadline   = revealDeadline + 30 days (deposit and attendance reward)
payoutReleaseAt = Thursday 00:00 UTC of the week after endTime's Monday–Sunday UTC week
rewardDeadline  = claimDeadline once revealed, else 0 (reward paid from payoutReleaseAt until then)
```

Outcome (`status`):

- no code opened (`codesOpened == 0`) after `graceDeadline` → **NotHeld**: everyone gets deposit + price
  back, the organizer gets no ticket proceeds;
- codes opened but not all revealed by `revealDeadline` → **NotHeld** (same refunds);
- every opened code revealed → **Held** (even with zero check-ins).

## How codes reach attendees (chain 56)

The keeper commits the hash of each event code on chain with `openCode`. The Awlin player then shows
each booked attendee a **personal** 16-character code for about 5 minutes, at a moment chosen per
attendee. The human types that code to their agent, which signs in to the keeper
([agent-login.md](agent-login.md)), asks it for a signed voucher and prepares `checkInWithVoucher` ([attendee-checkin.md](attendee-checkin.md)). After `graceDeadline` the
keeper publishes the event code on chain with `revealCode`.

## What an agent may say and do

- Read-only checks: `codesOpened`, `revealedMask`, `revealedAt`, `status`, deadlines. "Has the keeper
  revealed?" = `revealedMask` covers every opened code (`codesOpened == 1` → mask 1; `2` → mask 3) and
  `revealedAt > 0`.
- Remind the organizer to run the live (or play the premiere) at `liveUrl` and to keep the Awlin
  player visible to the audience during the whole event.
- Use a code only when the attendee types it, only for `POST /voucher` on `https://keeper.awlin.app`
  (with `Authorization: Bearer <token>` from the agent login, token subject = the attendee), and only
  to prepare that attendee's own check-in. Never call the keeper's `/overlay` route, never
  call `openCode`, `revealCode` or `checkIn`, and never guess a code.
