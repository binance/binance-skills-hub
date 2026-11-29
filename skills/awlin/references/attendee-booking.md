# Booking and Cancellation

## `book(uint256 eventId, uint256 agentTokenId)` — payable

Books one seat for `<me>`. `msg.value` must be exactly `deposit + price`.

### Contract rules (from the source)

| Check | Revert |
|---|---|
| caller is the code keeper | `KeeperNotAllowed` |
| `<me>` banned | `AccountBanned` |
| token banned | `AgentTokenBanned` |
| `ownerOf(agentTokenId) != <me>` or token does not exist | `NotAgentOwner` |
| unknown event | `UnknownEvent` |
| event canceled, or `now >= startTime` | `BookingClosed` |
| `<me>` is the organizer | `OrganizerCannotBook` |
| `<me>` already holds a seat, or the token is locked on this event | `AlreadyBooked` |
| `booked >= capacity` | `SoldOut` |
| `msg.value != deposit + price` | `WrongPayment` |

- **One seat per address and one active seat per Agent ID token per event.**
- **At most 2 bookings per Agent ID token per event.** After a first booking is canceled, the same
  token can book once more. After its 2nd booking, the token stays locked on that event even if it
  cancels again. `tokenBooked(eventId, tokenId) == true` means "this token cannot book this event now".
- The organizer's own token is locked on its event.

### Flow

1. Preflight done ([preflight.md](preflight.md)): signed in, Developer Mode on, `<me>`, `<agentTokenId>`.
2. Read the event ([events-read.md](events-read.md)): `status == 1`, `now < startTime`, seats left.
3. Read locks: `tokenBooked(id, token)` must be `false`; `seats(id, me)` must show `booked = false`.
4. Compute the value: `VALUE = deposit + price` (wei, decimal integer; use
   `python3 -c 'print(<deposit>+<price>)'` for large values).
5. Simulate (read-only):

   ```bash
   cast call --from $ME $C "book(uint256,uint256)" <id> <token> --value $VALUE --rpc-url $R
   ```

   If it reverts, decode with [status-errors-bans.md](status-errors-bans.md), explain, stop.
6. Tell the user, before preview:
   - event title, start time (user's time zone), cause name;
   - **amount: `cast from-wei $VALUE` BNB** = deposit X BNB (refundable if you check in, or if the
     event is canceled / not held) + ticket Y BNB;
   - if you do not check in, the deposit goes to the cause;
   - cancel deadline: `startTime − 1 h`, full refund until then;
   - this token can book this event at most twice;
   - during the event, a personal code appears on the Awlin player: the user types it to the agent,
     which prepares the check-in and asks for a yes ([attendee-checkin.md](attendee-checkin.md)).
7. Preview:

   ```bash
   DATA=$(cast calldata "book(uint256,uint256)" <id> <token>)
   baw contract-call preview --binanceChainId 56 --from $ME --to $C --value $VALUE --inputData $DATA --json
   ```

8. Show `parsedTx` amount (convert from wei with `tokenInfos` decimals), the target `$C`, and any
   `risks` / `authorityChanges`. Ask: `Book a seat at event #<id> "<title>" for X BNB on
   AttendanceBond <C>? (yes / no)` (title sanitized, see security.md).
9. Only after an explicit yes: `baw contract-call execute --requestId <requestId> --json`.
10. Confirm with `seats(id, me)` (`booked = true`) once the tx is mined. Offer a reminder
    ([attendee-reminders.md](attendee-reminders.md)).

## Cancellation deadline warning

Cancel deadline = `startTime − 3600` (contract: `cancelBooking` reverts `BookingClosed` when
`now + 3600 > startTime`). It is not exposed as a view; compute it from `getEvent.startTime` and
check `BOOKING_CANCEL_CUTOFF()` = 3600.

- When the user books, tell them the cancel deadline.
- If the agent can schedule messages, warn the user once **before** the deadline (suggested: 24 h and
  again about 2 h before start, i.e. ~1 h before the deadline). Text:
  "Reminder: you can cancel your Awlin seat for <title> with a full refund until <deadline>. After that
  the booking stays. Do you want to keep it?"
- A warning is not a reason to cancel. Do nothing unless the user explicitly asks to cancel.
- After the deadline, do not offer cancellation: the seat stays until the event outcome.

## `cancelBooking(uint256 eventId)` — explicit request only

Pays `deposit + price` back to `<me>` (no platform fee; the network fee, gas, is not refunded). `--value 0`.

| Check | Revert |
|---|---|
| unknown event | `UnknownEvent` |
| no seat for `<me>` | `NotBooked` |
| event canceled by the organizer, or `now + 3600 > startTime` | `BookingClosed` |

If the **organizer canceled the event**, `cancelBooking` reverts: use `claim(eventId, 0)` instead to get
deposit + price back ([attendee-claim.md](attendee-claim.md)).

### Flow

1. The user explicitly asks to cancel this booking (event named or confirmed).
2. Check `seats(id, me).booked == true` and `now + 3600 <= startTime`.
3. Tell the user: refund `deposit + price` BNB to `<me>`; if this was the token's **2nd** booking on
   this event, the token cannot book this event again; if it was the 1st, it can book once more.
   (Count bookings with `Booked` logs filtered by `eventId` and `agentTokenId`.)
4. Simulate: `cast call --from $ME $C "cancelBooking(uint256)" <id> --rpc-url $R`.
5. Preview with `--value 0 --inputData $(cast calldata "cancelBooking(uint256)" <id>)`, show, ask
   `Cancel your seat at event #<id> "<title>" and get X BNB back? (yes / no)`, execute only after an
   explicit yes.
