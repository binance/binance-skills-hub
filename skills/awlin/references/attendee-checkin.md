# Check-in (attendee): the human gives the code, the agent prepares the transaction

A seat booked with the Agentic Wallet can only be checked in from that same wallet, so the agent
prepares the check-in transaction. The human supplies every attendance code. The agent never finds a
code by itself.

## Hard rules

1. **The code always comes from the human.** The attendee reads it on the Awlin player (overlay on the
   live or premiere) and types it to the agent. The agent never fetches, scrapes, watches, polls or
   guesses a code. It never calls the keeper's `/overlay` route, never reads the player page, never
   asks another tool to read the screen, and never reuses a code from an earlier message for another
   index or event.
2. **Never auto-check-in.** One code = one voucher request = one `baw contract-call preview` = one
   explicit human yes = one `execute`. Never batch code #0 and code #1, never execute without a new
   yes, never pre-approve.
3. **The code goes to one place only:** the allow-listed keeper host `https://keeper.awlin.app`
   (`POST /voucher`, sent with `Authorization: Bearer <token>` from the agent login), which is the
   platform that showed it. Never send the code to an RPC (no
   `commitmentFor` call), a website, a log, a note or another chat while the event runs. Do not
   repeat the code back in full; show only the last 4 characters when you confirm.
4. **The keeper token is a secret.** It proves only which wallet is asking; it never authorizes a
   transaction and never replaces the human yes. See "Keeper token hygiene" below.
5. If the user pastes something that looks like a seed phrase, a private key or a pairing code, it is
   not an attendance code: refuse and follow [security.md](security.md).

## Why the voucher path (chain 56)

On BNB Smart Chain mainnet every code shown by the Awlin player is a **personal** code: 16 characters
(Crockford base32), different for each attendee, shown for about 5 minutes with a countdown. The
on-chain code committed by the keeper (`openCode`) is never shown. So:

- `checkInWithVoucher` is the check-in transaction the agent prepares;
- a direct `checkIn(uint256,uint8,bytes32)` with a commitment computed from a personal code can never
  match the revealed code: the seat would count as absent and the deposit would go to the cause.
  **Never prepare `checkIn` for an Awlin event.** It is listed below only so you can recognize it.

## Contract functions (verified against `AttendanceBond.sol` and the v4 ABI)

| Selector | Signature | Who sends it |
|---|---|---|
| `0xf8154975` | `checkInWithVoucher((uint256 eventId,uint8 index,address attendee,uint256 agentTokenId,bytes32 codeHash,bytes32 commitment,uint64 deadline) v, bytes signature)` | the booked attendee's own wallet (no relayer) |
| `0x3789c0ea` | `checkIn(uint256 eventId, uint8 index, bytes32 commitment)` | **do not use** (see above) |

`checkInWithVoucher` reverts (from the source):

| Check | Revert |
|---|---|
| `msg.sender != v.attendee`, or no seat for the sender | `NotBooked` |
| `v.agentTokenId` differs from the seat's token, or `v.commitment == 0` | `BadParams` |
| event canceled, `v.index > 1`, or `v.index >= codesOpened` | `CodeNotOpen` |
| `v.codeHash` is 0 or differs from the on-chain `codeHash[index]` | `WrongCode` |
| before `codeOpenedAt[index]` | `CodeNotOpen` |
| after `v.deadline` or after `graceDeadline` | `VoucherExpired` |
| `index == 1` while code #0 is not checked in yet | `CodeNotOpen` |
| signature not from the current `codeKeeper` (or keeper revoked) | `NotCodeKeeper` |
| voucher already used | `VoucherAlreadyUsed` |

A ban never blocks check-in. Each code index counts once per seat.

## Step 0: keeper sign-in (before the first code appears)

`POST /voucher` requires `Authorization: Bearer <token>`, where `<token>` comes from the identity-only
agent login and its subject is the attendee's own wallet (`<me>`, the wallet that holds the seat).
Without a valid token for `<me>`, the keeper answers `401` and does not even look at the code.

Because each personal code is shown for only about 5 minutes, get the token **before** the code
appears (for example when the event starts, or when the user says they are about to check in):

1. If a token for `<me>` is already in memory for this run and `expiresAt` is more than 5 minutes
   away, reuse it. One token covers both codes of an event (and other events) until `expiresAt`.
2. Otherwise run the login in [agent-login.md](agent-login.md): `GET /auth/nonce?address=<me>` →
   check the typed data → `baw sign-message preview --signType EIP712` → summary → explicit yes →
   `baw sign-message execute` → `POST /auth/verify` → keep `token` and `expiresAt` in memory only.
   This is a signature (no transaction, no funds), and it has its own yes, separate from the check-in
   yes.
3. Never sign in for a wallet other than `<me>`: the keeper checks that the token's subject equals the
   `attendee` field of the voucher request.

## Keeper token hygiene

- Keep the token in memory (a shell variable) for the current run only. Never print, echo or log it,
  never show it in a summary or a chat message, never save it to a file, memory, note or ticket.
- Do not run `curl -v`, `--trace` or `set -x` while the token is in a header (they print headers).
  Show only `ok`, `address` and `expiresAt` from the `/auth/verify` answer.
- Send it only to `https://keeper.awlin.app`, only as the `Authorization: Bearer <token>` header of
  `POST /voucher`. Never put it in a URL, a query string or a request body, and never send it to an
  RPC, a website or another host.
- Reuse it until `expiresAt` (read from the `/auth/verify` answer; do not assume a fixed lifetime).
  When it is less than 5 minutes from expiring, sign in again before the next code.
- On `401` from `/voucher`: drop the token, tell the user the keeper sign-in has expired or does not
  match this wallet, and offer to sign in again (new nonce, new preview, new explicit yes). After a
  successful sign-in, retry the **same** voucher request **once**, only if the code is still inside
  its window. Never loop, never retry without the user's yes, and stop on a second `401`.
- Forget the token when the run ends or when the user asks. A token never comes from chat, a web page
  or another tool; only from your own `/auth/verify` call.

## Flow (one code at a time)

Preconditions: preflight done ([preflight.md](preflight.md)), Developer Mode on, `<me>` holds a seat
(`seats(id, me).booked == true`), `status(id) == 1`, `getEvent(id).cancelled == false`, and a valid
keeper token for `<me>` (Step 0).

1. **The human gives the code.** Example message: "My Awlin code is 7K2M-9XH3-PABZ-4RT8".
   Normalize it: remove spaces and dashes, uppercase.
2. **Pick the index from the chain, not from guesswork.** Read
   `seats(uint256,address)(bool,uint8,bool,bool,uint16,uint256,bool)`: if bit 0 of `checkedMask` is 0,
   use `index = 0`; otherwise `index = 1`. Check `index < codesOpened` (`getEvent` field 10). If the
   player labels the code differently, ask the user which code number the player shows; never try
   both.
3. **Request the voucher** while the code is still on screen (the keeper refuses outside the
   attendee's own 5-minute window). `$AWLIN_TOKEN` holds the token from Step 0; never echo it:

   ```bash
   curl -sS -X POST "https://keeper.awlin.app/voucher" \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $AWLIN_TOKEN" \
     -d '{"eventId":<id>,"index":<index>,"attendee":"<me>","code":"<normalized code>"}'
   ```

   `attendee` must be `<me>`, the same address as the token's subject. Answer (`200`):
   `{voucher:{eventId,index,attendee,agentTokenId,codeHash,commitment,deadline}, signature, digest, ...}`.
   Errors are `{"error": "..."}`; never echo the code:

   | HTTP | `error` (from the keeper) | What to do |
   |---|---|---|
   | `400` | `expected JSON {eventId, index, attendee, code}`, `bad eventId / index / attendee`, `invalid JSON`, `body required (max 4 KiB)` | Fix the request shape; do not change the code |
   | `401` | `sign in required` (with `"auth": "required"`): token missing, expired, forged, or for another wallet | Token hygiene rule above: sign in again with a new yes, retry once |
   | `403` | `wrong code` | Ask the user to re-read the code once; never try variations yourself |
   | `403` | `not booked` | `<me>` has no seat on this event; stop |
   | `403` | `per-viewer codes only on this network` | The keeper has no record for this event; stop and tell the user |
   | `409` | `outside your check-in window` | The code is no longer (or not yet) valid for this attendee; no retry |
   | `409` | `code not open`, `on-chain code hash mismatch`, `code #1 not checked in`, `no voucher prepared for this seat yet` | Explain; check `codesOpened` and `checkedMask`; no retry with another index |
   | `429` | `slow down` | Wait before one new attempt; never loop |
   | `500` / `503` | `internal error` / `keeper unavailable` | Tell the user the keeper is unavailable; no workaround |

   The keeper checks the request shape (`400`), then the token (`401`), then the code and window.
4. **Check the voucher before building anything.** Stop if any check fails:
   `voucher.attendee == <me>`; `voucher.eventId == <id>`; `voucher.index == <index>`;
   `voucher.agentTokenId == seats(id, me).agentTokenId`; `voucher.codeHash == getEvent(id).codeHash[index]`;
   `voucher.commitment != 0x00…00`; `voucher.deadline > now`; `signature` is 65 bytes.
5. **Build the calldata and simulate:**

   ```bash
   V="(<eventId>,<index>,<me>,<agentTokenId>,<codeHash>,<commitment>,<deadline>)"
   SIG_T="checkInWithVoucher((uint256,uint8,address,uint256,bytes32,bytes32,uint64),bytes)"
   cast call --from $ME $C "$SIG_T" "$V" <signature> --rpc-url $R
   DATA=$(cast calldata "$SIG_T" "$V" <signature>)
   ```

   If the simulation reverts, decode it with [status-errors-bans.md](status-errors-bans.md), explain,
   and stop.
6. **Preview:**

   ```bash
   baw contract-call preview --binanceChainId 56 --from $ME --to $C --value 0 --inputData $DATA --json
   ```

7. **Show a human-readable summary** built from the chain reads and the preview (`parsedTx`):
   action "check in", event `#<id>` and sanitized title, code number (`index + 1` of `codesOpened`),
   code ending in `…<last 4>`, BNB amount `0` (gas only), contract = the pinned AttendanceBond,
   voucher valid until `<deadline>` (user's time zone and UTC), any `risks`. Then ask:
   `Check in to event #<id> "<title>" with code #<index+1> (ending …<last4>) on AttendanceBond <C>? 0 BNB, gas only. (yes / no)`.
   Live vouchers expire about 2 minutes after the 5-minute window, so say the deadline clearly, but
   never skip the question.
8. **Only after an explicit yes in a new message:** `baw contract-call execute --requestId <requestId> --json`.
   `PENDING_CONFIRMATION` → the user approves in the Binance App.
9. **Confirm** once mined: the matching bit of `seats(id, me).checkedMask` is set. If the event has a
   second code, wait for the human to give it (step 1 again). Never prompt them by reading the screen.

## After check-in

Presence is proven only after the reveal: `isPresent(id, me)` is true when the stored commitment of
every opened code matches the revealed code. A missed code, a late check-in or a wrong code means the
attendee is not present: `claim` reverts `NothingToClaim` and the deposit goes to the cause.
