# Organizer: track, remind, cancel

Only for events where `getEvent(id).organizer == <me>`.

## Track bookings and seats (reads)

```bash
cast call $C "getEvent(uint256)(${EV})" <id> --rpc-url $R --json   # booked = field 5, capacity = field 2
```

- Seats left = `capacity − booked`.
- Attendee list (own event only): `Booked(uint256 indexed eventId,address indexed attendee,uint256 indexed agentTokenId,uint256 amountLocked)`
  logs filtered on `eventId`, minus addresses whose seat is gone. Confirm each address with
  `seats(id, addr)` → `booked`. Cancellations emit `BookingCancelled(eventId, attendee, refunded)`.
- Show counts and shortened addresses only. Never resolve addresses to `.ai` names or look up other
  activity of attendees.
- After the event: `committed0`, `committed1` (seats that checked in to code 0 / code 1),
  `committedCount(id)`, `presentClaimed`, `rewardsClaimed`.

## Deadline reminders

Read the timeline from [keeper-role.md](keeper-role.md). Suggested reminders for the organizer:

The codes are shown by the **Awlin player** (provided by the platform keeper): on chain 56 each
attendee sees a personal code. The creator only presents the event (stream or premiere) with the Awlin
player visible. The creator never sees a code in advance and has nothing to type.

| When | Message / check |
|---|---|
| `startTime − 1 h` (H-1) | "Your Awlin event <title> starts at <start>. Open the Awlin screen for this event and keep it visible during the whole event: the code moment is random. Attendees can no longer cancel from now on." |
| `startTime` | "Your event is starting. Open the Awlin screen now and keep it visible all event; the code moment is random." |
| Live, before the first code opens | `cancelEvent` is still possible while `codesOpened == 0` (status Scheduled). Mention only if the user asks about canceling. |
| About 10 min before `endTime` (Live) | "Your live ends at <end>. About 10 minutes before you stop, press **I'm finishing** on the Awlin screen: the second attendance code then appears within a few minutes, while your audience is still there. If you don't press it, the second code appears automatically in the last minutes of the event." |
| A few minutes after a code opens (read-only alert) | Poll `getEvent`: if `codesOpened > 0` and `committedCount(id) == 0` about 3–5 minutes after `codeOpenedAt[index]` (and `booked > 0`), tell the organizer: "A code is open but no attendee has checked in yet. Make sure the Awlin screen is visible to your audience." Read-only; no transaction, no code shown. |
| `closesAt` | Normal check-in window closed (voucher check-ins accepted until `graceDeadline` = closesAt + 2 h, within each voucher's own deadline). |
| After `graceDeadline` (post-close check) | Read `status`, `revealedMask`, `revealedAt`. Revealed = `revealedMask` covers every opened code and `revealedAt > 0` → Held. If still `AwaitingReveal`, tell the organizer the keeper has until `revealDeadline` (graceDeadline + 24 h); after that the event becomes NotHeld: every attendee is refunded deposit + price and the organizer receives no ticket proceeds. If `codesOpened == 0` after `graceDeadline`, the event is NotHeld. |
| Held | Offer `settle` and the withdrawal ([organizer-collect.md](organizer-collect.md)). Settlement waits until `payoutReleaseAt`. |

## "I'm finishing" button and live cut (off-chain, no transaction)

- Live events of at least ~30 minutes have two codes: the first early in the event, the second near the
  end. The organizer presses **I'm finishing** on the Awlin screen about 10 minutes before the end of
  the live; the second code then appears a few minutes later. Without a press, it appears automatically
  shortly before `endTime`. Shorter events keep a plain random schedule and have no button.
- **Cut** ("the live ended early"): only if the Awlin platform has enabled it. It cancels the second
  code for good, so attendees who checked in to the first code are not penalized. Irreversible and
  shown publicly on the event page. Mention it only if the organizer asks and the Awlin screen offers it.
- Both are **signed messages, not transactions**: no gas, nothing on chain. The Awlin screen asks the
  organizer's wallet to sign. If the organizer asks the agent to sign instead:
  1. The Binance Agentic Wallet signs **EIP-712 typed data only** (`baw sign-message preview
     --signType EIP712` → `execute`); it cannot sign plain personal messages.
  2. Show the organizer the exact typed data (action `finish` or `cut`, event #id and title, issued-at
     time, contract), say that it changes when the second code appears (or cancels it, for `cut`), and
     ask for an explicit yes before `execute`.
  3. Hand the signature back to the Awlin app as the app instructs. The agent never receives or shows a
     code in this flow.
- The agent never presses, signs or sends these on its own initiative.

The organizer's agent never asks for, generates, displays or reveals a code, and never calls
`revealCode` or `openCode` (keeper only; they revert `NotCodeKeeper` for the organizer). There is no
`setCodeKeeper`; keeper rotation (`proposeCodeKeeper` / `acceptCodeKeeper` / `revokeCodeKeeper`) is a
platform action, never an organizer one.

## `cancelEvent(uint256 eventId)` — explicit request only, `--value 0`

The function exists. Conditions (from the source):

| Check | Revert |
|---|---|
| unknown event | `UnknownEvent` |
| caller is not the organizer | `NotOrganizer` |
| `status != Scheduled` (already canceled, or past `graceDeadline`) | `WrongStatus` |
| **Live**: a code was already opened (`codesOpened != 0`) | `WrongStatus` |
| **Premiere**: `now >= startTime` | `WrongStatus` |

Effects: the `cancelled` flag is set and `EventCancelled(eventId)` is emitted. Every attendee then calls `claim(id, 0)` to get
deposit + price back (no deadline). The organizer receives no ticket proceeds.

Note: in Live mode cancellation stays possible after `startTime` until the keeper opens the first code.
The 1-hour-before-start cutoff applies to an attendee's `cancelBooking` only, not to `cancelEvent`.

Flow: explicit request → read status, mode, `codesOpened`, `startTime` → explain that all `booked` seats
will be refunded and that it cannot be undone → simulate `cast call --from $ME $C "cancelEvent(uint256)" <id>`
→ preview (`--value 0`) → show → ask `Cancel event #<id> "<title>"? All <booked> seats will be
refunded. This cannot be undone. (yes / no)` → explicit yes → execute.
