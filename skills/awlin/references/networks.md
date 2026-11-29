# Networks and Constants

This skill covers **BNB Smart Chain mainnet only** (`--binanceChainId 56`). Never guess an address.
Use only the pinned values below.

## Deployments (chain 56)

**This is the only place in the skill that holds contract addresses, deploy blocks and codehashes.**
Every other file says "the AttendanceBond" and points here.

This skill targets **AttendanceBond v4** on BNB Smart Chain mainnet. The Agent ID registry is the
official SPACE ID contract and is not an Awlin deployment.

| Item | Value |
|---|---|
| AttendanceBond (v4) | `0x2729feF182B8FD029D0c12496758e928CcFC1179` |
| AttendanceBond deploy block (log scan floor) | `136245417` |
| AttendanceBond runtime codehash (`cast codehash $C`) | `0x4ca9650e639469704e0141cc390138d697300cdd848a4d37cc99e863507a638c` |
| CreatorShowcase (v4, `attendanceBond()` must equal AttendanceBond) | `0x3e08489FC79B73630b5b59277a53Cb9a96656838` |
| CreatorShowcase deploy block | `136245427` |
| CreatorShowcase runtime codehash | `0x43a24a31e2545a8f07cb34d12406cde72fbb86249c9c1a3b18754566793bc2ff` |
| Agent ID registry (ERC-721, SPACE ID Agent ID) | `0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F` |
| Agent ID registry deploy block | `127950748` |
| Agent ID registry runtime codehash | `0xc4006e6e6ffaaf6996116617392beabe4f5f0a0795841322f91c2ceac34d6ace` |
| Your Agent ID token id | `uint256(keccak256(bytes(handleOf(<me>))))`, then `ownerOf` must equal `<me>` |
| Keeper host (agent login `/auth/nonce` + `/auth/verify`; check-in vouchers `POST /voucher` with `Authorization: Bearer <token>`) | `https://keeper.awlin.app` (allow-listed; see [agent-login.md](agent-login.md) and [attendee-checkin.md](attendee-checkin.md)) |
| Read RPC (plain `eth_call`) | `https://bsc-dataseed.bnbchain.org` |
| Read RPC for `eth_getLogs` | `https://bsc-rpc.publicnode.com` (address filter; chunks of at most 50,000 blocks). The official dataseed may reject `eth_getLogs`. |
| Writes through `baw contract-call` | Yes (`--binanceChainId 56`) |

If `cast codehash` of AttendanceBond differs from the pinned value, stop: no reads that lead to a
preview, and no writes.

Mainnet registry sources: Binance announcement "Agent ID Hackathon" (Developer Resources) and
https://docs.space.id/agent-id (registry address, deploy block, `handleOf(address)`,
`tokenId = uint256(keccak256(bytes(handle)))`, `ownerOf` reverts if not minted). Sourcify: exact match,
contract `HandleRegistry`, not a proxy.
Never resolve someone else's handle to a wallet: `handleOf` is called with `<me>` only.

## Contract constants (read them, do not decide from memory)

| Constant / view | Value | Meaning |
|---|---|---|
| `BOOKING_CANCEL_CUTOFF()` | 3600 s | `cancelBooking` works while `now + 3600 <= startTime` (`cancelEvent` has its own rules) |
| `GRACE_PERIOD()` | 7200 s | voucher check-in still accepted after `closesAt`, until `graceDeadline`; status stays `Scheduled` |
| `REVEAL_PERIOD()` | 86400 s | keeper must reveal codes before `revealDeadline` (`graceDeadline + 24 h`) |
| `CLAIM_PERIOD()` | 30 days | `claimDeadline = revealDeadline + 30 days`: last second to claim the deposit **and** the attendance reward |
| `PAYOUT_OFFSET()` | 10 days | `payoutReleaseAt` = Monday 00:00 UTC of the `endTime` week + 10 days = **Thursday 00:00 UTC of the following week** |
| `REWARD_CLAIM_PERIOD()` | 7 days | legacy constant kept in the ABI, **not used** by the reward window. `rewardDeadline(id)` equals `claimDeadline(id)` once revealed (0 before) |
| `FEE_BPS_CAP()` | 500 | hard cap of the platform fee (5% of gross ticket proceeds, never on deposits). `feeBps()` is the current rate (500), frozen into each event at creation |
| `MIN_ATTENDEE_BPS()` / `MAX_ATTENDEE_BPS()` | 1000 / 5000 | the attendees' share is 10%–50% of the **net** ticket proceeds (after the event's fee) |
| `minTicketPriceWei()` | read on-chain (0.01 BNB now) | `createEvent` reverts if `price < minTicketPriceWei`; owner-settable within `MIN_TICKET_PRICE_FLOOR()` 0.001 BNB .. `MIN_TICKET_PRICE_CEIL()` 1 BNB; events already created keep their price |
| `MAX_CAPACITY()` | 10000 | seats per event |
| `MIN_WINDOW()` / `MAX_WINDOW()` | 300 / 1800 s | `checkInWindow` bounds |
| `MAX_DURATION()` | 2 days | event duration bound |
| `MAX_START_DELAY()` | 365 days | latest `startTime` |
| `MAX_EVENTS_PAGE()` | 50 | max page size of `eventsPage` |

Check `agentId()` on the AttendanceBond equals the registry above before any booking.

## Caps

- **At most 2 attendance codes per event:** `openCode` (keeper only) accepts index 0, then 1.
- **At most 2 bookings per Agent ID token per event** (`MAX_BOOKINGS_PER_TOKEN = 2`, internal): after a
  first booking is canceled, the same token may book once more; after its 2nd booking it stays locked
  on that event even if canceled again.

## Public function selectors (v4 ABI)

| Selector | Signature | Agent use |
|---|---|---|
| `0xfc4fce45` | `createEvent((string,string,uint128,uint128,uint32,uint64,uint64,uint32,address,uint8,uint16,uint16,uint16,bool),uint256)` | organizer write, preview + explicit yes |
| `0x3f69babd` | `cancelEvent(uint256)` | organizer write, explicit request only |
| `0x8df82800` | `settle(uint256)` | anyone; organizer write, preview + explicit yes |
| `0x9eca672c` | `withdrawFor(address)` | organizer credits to `<me>`, preview + explicit yes |
| `0x72b0d90c` | `withdrawTo(address)` | organizer credits to a typed address, preview + explicit yes |
| `0xf550787e` | `sweepReward(uint256)` | anyone, explicit request only (funds go to the cause) |
| `0xe50e64d5` | `sweepUnclaimed(uint256)` | anyone, explicit request only (funds go to the cause) |
| `0x004ef6c6` | `book(uint256,uint256)` | attendee write (payable), preview + explicit yes |
| `0x0dca825e` | `cancelBooking(uint256)` | attendee write, explicit request only |
| `0xf8154975` | `checkInWithVoucher((uint256,uint8,address,uint256,bytes32,bytes32,uint64),bytes)` | attendee write, code typed by the human, preview + explicit yes |
| `0x8b1a3696` | `claim(uint256,uint16)` | attendee write, preview + explicit yes |
| `0x3789c0ea` | `checkIn(uint256,uint8,bytes32)` | **never prepare** on Awlin mainnet (personal codes cannot match); recognize only |
| `0x88264bff` | `openCode(uint256,uint8,bytes32)` | keeper only (`NotCodeKeeper` for anyone else); never prepare |
| `0x35043a6a` | `revealCode(uint256,uint8,string)` | keeper only; never prepare |

Owner-only functions (`setFeeBps`, `setMinTicketPrice`, `setBanned`, `addCause`, `proposeCodeKeeper`,
`revokeCodeKeeper`, `adminCancelEvent`, …) and `acceptCodeKeeper` (pending keeper only) are not
organizer or attendee actions. There is no `setCodeKeeper` function. Never prepare any of them.

## Status enum (`status(uint256) → uint8`)

| Value | Name | Meaning for an attendee |
|---|---|---|
| 0 | None | Unknown event id |
| 1 | Scheduled | Bookable until `startTime` (if seats left); also stays Scheduled until `graceDeadline` |
| 2 | Canceled (`Cancelled` in the source) | Organizer or platform canceled: `claim` pays back deposit + price |
| 3 | NotHeld | No code opened, or codes not revealed in time: `claim` pays back deposit + price |
| 4 | Held | Codes revealed: a present attendee's `claim` pays the deposit at once; the attendance reward is added only from `payoutReleaseAt` to `claimDeadline` |
| 5 | AwaitingReveal | After `graceDeadline`, waiting for the keeper to reveal (up to 24 h). Nothing to claim yet |

## Mode enum

`0` = Live (each code's check-in closes `checkInWindow` seconds after it opens),
`1` = Premiere (check-in for opened codes runs until `endTime`).
On chain 56 both modes show personal codes for about 5 minutes per attendee; see
[attendee-checkin.md](attendee-checkin.md).
