# Status, Errors, Bans

## Reading the user's own seat

```bash
cast call $C "seats(uint256,address)(bool,uint8,bool,bool,uint16,uint256,bool)" <id> $ME --rpc-url $R
#   booked, checkedMask (bit0 code 0, bit1 code 1), claimed, rewardClaimed, donateBps, agentTokenId, priceRefunded
cast call $C "tokenBooked(uint256,uint256)(bool)" <id> <token> --rpc-url $R   # true = this token cannot book this event now
cast call $C "isPresent(uint256,address)(bool)" <id> $ME --rpc-url $R          # meaningful once Held
cast call $C "pendingReward(uint256,address)(uint256)" <id> $ME --rpc-url $R
cast call $C "attendedCount(uint256)(uint32)" <token> --rpc-url $R             # valid presence claims of a token
```

Plain-language seat states:

| Data | Say |
|---|---|
| `booked = false` | No seat for this wallet on this event |
| `booked`, status Scheduled, before start | Seat booked; cancel possible until `startTime − 1 h` |
| `booked`, `checkedMask` 0 after the window | No check-in recorded for this wallet |
| `booked`, `claimed = true` | Already claimed |
| `booked`, `checkedMask` bit 0 set (bit 1 too if two codes) | Check-in recorded; presence is proven only after the reveal |
| Held, `isPresent = true`, `claimed = false` | Deposit claimable until `claimDeadline`; attendance reward added only in `[payoutReleaseAt, claimDeadline]` |
| Held, `isPresent = false` | Presence not proven (missed, late or wrong code): the deposit goes to the cause |

Event status enum: see [networks.md](networks.md).

## Custom errors (decode a revert)

A simulation (`cast call`) or a failed preview shows revert data. The first 4 bytes are the selector.

| Selector | Error | Typical cause | What to tell the user |
|---|---|---|---|
| `0x390772fc` | `NotAgentOwner` | token id not owned by this wallet, or token does not exist | Use an Agent ID token held by this wallet |
| `0x7acba5e9` | `AccountBanned` | wallet banned by the platform | This wallet can't book or create events; existing seats, claims and refunds still work |
| `0xe555959e` | `AgentTokenBanned` | Agent ID token banned | Same scope as above, for the token |
| `0x019af637` | `BadParams` | invalid createEvent parameters (including price below `minTicketPriceWei` or attendeesBps outside 1000..5000), voucher token mismatch or zero commitment, bad withdrawTo target | Fix the parameters (see organizer-create.md / attendee-checkin.md) |
| `0x37b0f438` | `UnknownEvent` | event id does not exist | Check the id against `eventCount()` |
| `0x8e78f0cb` | `WrongStatus` | action not allowed in this status (claim too early, settle twice, cancelEvent too late) | Explain the status and the next deadline |
| `0x8f40e9c4` | `NotOrganizer` | cancelEvent by someone else | Only the organizer can cancel the event |
| `0x34efa4a5` | `OrganizerCannotBook` | organizer tries to book its own event | Organizers can't book their own event |
| `0xbe77fe3a` | `AlreadyBooked` | wallet already has a seat, or token locked (active seat or 2 bookings used) | One seat per wallet; max 2 bookings per Agent ID per event |
| `0x0fda6d97` | `NotBooked` | no seat for this wallet | — |
| `0x52df9fe5` | `SoldOut` | capacity reached | — |
| `0x76944ced` | `BookingClosed` | book after start or on a canceled event; cancelBooking after `startTime − 1 h` or on a canceled event | After an organizer cancel, use `claim` for the refund |
| `0x788a686f` | `WrongPayment` | `--value` ≠ deposit + price (or a plain BNB transfer) | Recompute the value from `getEvent` |
| `0xaba58c12` | `CodeIndex` | keeper-only | Not an agent action |
| `0x45a7ad47` | `CodeNotOpen` | check-in for a code not opened, outside its window, on a canceled event, or code #2 before code #1 | Explain; give code #1 first; no retry with a guessed code |
| `0x9e3ba915` | `WrongCode` | voucher `codeHash` does not match the on-chain code hash (or keeper reveal mismatch) | Do not submit; request a fresh voucher only if the human re-reads the code in time |
| `0xa89ac151` | `AlreadyRevealed` | keeper-only | — |
| `0x67ab76a4` | `ClaimPeriodOver` | Held claim after `claimDeadline` | After `claimDeadline`, any unclaimed deposit and attendance reward are lost and can be swept to the cause. |
| `0x87740a03` | `CodeTooShort` | keeper-only | — |
| `0x969bf728` | `NothingToClaim` | Held but presence not proven; or zero credits on withdraw | Explain; no retry |
| `0x646cf558` | `AlreadyClaimed` | seat already claimed | — |
| `0x90b8ec18` | `TransferFailed` | receiving address rejected BNB | Use a wallet that accepts BNB |
| `0xcd4e6167` | `FeeTooHigh` | owner-only | — |
| `0x085de625` | `TooEarly` | `settle` before `payoutReleaseAt`; `sweepReward` before `rewardDeadline` (= `claimDeadline` once revealed) | Wait |
| `0xbf8afee0` | `DonationNotAllowed` | `donateBps` > 10000, or > 0 when the event does not invite donations | Use 0, or a valid percentage |
| `0x96ba17ce` | `CauseNotAllowed` | createEvent with an inactive / unlisted cause, or cause = creator | Pick an active cause from `causesPage` |
| `0x31e884b8` | `CauseExists` | owner-only | — |
| `0x4641d271` | `UnknownCause` | `getCause` with a bad id | — |
| `0x89051165` | `RenounceDisabled` | owner-only | — |
| `0xd37b0291` | `NotCodeKeeper` | openCode / revealCode not from the keeper; voucher not signed by the current keeper | Codes are handled by the platform keeper; for a voucher, ask for a fresh one only if still in time |
| `0x9a5debdc` | `KeeperNotAllowed` | keeper address tries to book or create | — |
| `0xe58f39a7` | `VoucherAlreadyUsed` | this voucher was already submitted | Check `checkedMask`: the check-in is probably already recorded |
| `0x157fd87e` | `VoucherExpired` | voucher submitted after `v.deadline` or `graceDeadline` | Too late for this code; no retry |
| `0x3ee5aeb5` | `ReentrancyGuardReentrantCall` | OpenZeppelin guard | Should not happen from a wallet |

A simulation that fails with `OutOfFunds` / "insufficient funds" (no selector) means the wallet holds
less BNB than `--value` + gas: tell the user the amount needed; do not preview.

Ownership errors from OpenZeppelin (`OwnableUnauthorizedAccount(address)` etc.) only concern owner functions.

Wallet-side errors (from `baw`): `351803` risk interception (stop, no retry), `351802` Developer Mode
expired, `351805` simulation failure (read the message). See the binance-agentic-wallet skill.

## Bans

```bash
cast call $C "isBanned(address)(bool)" $ME --rpc-url $R
cast call $C "isAgentBanned(uint256)(bool)" <token> --rpc-url $R
```

Set by the platform owner (`setBanned`, `setAgentBanned`; events `Banned`, `AgentBanned`). A ban blocks
only `book` and `createEvent`. It never blocks `cancelBooking`, `claim`, `withdrawFor`, `withdrawTo`,
`cancelEvent`, check-in, existing seats or existing events. Explain it neutrally; the agent cannot lift it.

## Keeper HTTP answers (`https://keeper.awlin.app`)

| Call | HTTP | Meaning | What to do |
|---|---|---|---|
| `POST /voucher` | `401` | `sign in required`: no `Authorization: Bearer <token>`, or the token is expired, forged or for another wallet | Sign in again ([agent-login.md](agent-login.md)) with a new explicit yes, then retry the same request once if the code is still in its window |
| `POST /voucher` | `403` | `wrong code`, `not booked`, or no keeper record for the event | Wrong code: ask the user to re-read it once. Otherwise stop |
| `POST /voucher` | `409` | outside the attendee's window, code not open, or code #1 before code #0 | Explain; no retry with another index |
| `/auth/verify` | `401` | expired message, unknown nonce or wrong signer | New nonce, new preview, new yes (once) |
| `/auth/*` | `403` | `origin not allowed` | Send no `Origin` header |
| `/auth/verify` | `409` | nonce already used | New nonce, new preview, new yes |
| any | `429` / `503` | slow down / keeper or login unavailable | Wait; never loop |

Full lists: [attendee-checkin.md](attendee-checkin.md) (voucher) and [agent-login.md](agent-login.md) (login).
