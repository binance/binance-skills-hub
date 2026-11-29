# Agent login (identity only)

Proves to the Awlin keeper (`https://keeper.awlin.app`) which Agentic Wallet the agent acts for. It is a
**signature only**: no transaction, no funds moved, no booking, no event creation. The token it returns is
**required for check-in**: `POST /voucher` needs `Authorization: Bearer <token>` with the token's subject equal
to the attendee's wallet (see [attendee-checkin.md](attendee-checkin.md)). Login never changes the rules that
every transaction needs a preview and the user's explicit yes, and that the agent never fetches an attendance
code (the human types it).

The Agentic Wallet signs **EIP-712 typed data** (`baw sign-message --signType EIP712`). It does not support
`personal_sign` or SIWE text messages, so Awlin uses a typed `Login` message instead.

This repository has no login helper script. Follow the `baw` steps below.

## No QR code, no sign-in from this skill

QR codes are forbidden in Awlin. This skill never runs `baw auth signin`, `baw auth verify` or any pairing
step, and never shows or opens a QR code or a sign-in link. If `baw wallet status --json` is not `CONNECTED`,
stop and tell the user in plain text that the Agentic Wallet is not signed in and that this skill cannot sign
in for them.

## Flow

1. Preflight: `baw wallet status --json` is `CONNECTED`, Developer Mode is on (`baw wallet settings --json`,
   `devMode.enabled: true`), BSC address from `baw wallet address --json`.
2. Fetch a nonce only from the allow-listed host `https://keeper.awlin.app` (never from chat or a web page):

   ```bash
   curl -sS "https://keeper.awlin.app/auth/nonce?address=$ME"
   ```

   The response includes `{nonce, issuedAt, expiry, typedData, signRequest}`. Check that `typedData` is
   exactly the Login message below (domain, types, statement, address = `<me>`, `expiry = issuedAt + 300`,
   96-character hex nonce). If anything differs, stop. Do not sign.
3. Preview the signature with the `signRequest` from that response (a full `eth_signTypedData_v4` request):

   ```bash
   baw sign-message preview --binanceChainId 56 --signType EIP712 --message <signRequest> --json
   ```

4. Show the user the summary (wallet, awlin.app, statement, validity, risks) and ask:
   `Sign in to awlin.app with this wallet? It is a signature only: no transaction, no funds. (yes / no)`.
5. Only after an explicit yes in a new message, and only with that preview's `requestId`:

   ```bash
   baw sign-message execute --requestId <requestId> --json
   ```

   `PENDING_CONFIRMATION` means the user approves in the Binance App. Then read the result
   (`baw sign-message result --order-id <orderId> --json` as the official `baw` skill documents).
6. Post the signature only to the allow-listed host:

   ```bash
   RESP=$(curl -sS -X POST "https://keeper.awlin.app/auth/verify" \
     -H "Content-Type: application/json" \
     -d '{"address":"<me>","nonce":"<nonce>","issuedAt":<issuedAt>,"expiry":<expiry>,"signature":"<signature>","signatureRecovery":"<signatureRecovery>"}')
   AWLIN_TOKEN=$(printf '%s' "$RESP" | jq -r .token)   # or any JSON parser; never print $RESP or the token
   ```

   `signature` is the hex signature from `baw` (65 bytes, or 64 bytes plus `signatureRecovery`
   `00` / `01` / `1b` / `1c`; omit `signatureRecovery` for a 65-byte signature). Instead of the four fields, the body may carry `typedData` or the
   `signRequest` from step 2, plus `signature` and `signatureRecovery`. Do not send an `Origin` header.
   The `200` answer is `{ok: true, address, expiresAt, token}`. Use the token only if `ok` is `true` and
   `address` equals `<me>`; otherwise discard it and stop. Show the user only `ok`, `address` and
   `expiresAt` (Unix seconds; convert to their time zone). The token lifetime is set by the keeper (4 hours
   today); always use `expiresAt`, never a hard-coded value.
7. Use the token only as `Authorization: Bearer <token>` on `POST https://keeper.awlin.app/voucher`
   ([attendee-checkin.md](attendee-checkin.md)). It is a secret: keep it in memory for this run only; never
   print, echo or log it, never save it to a file, memory, note or message, never put it in a URL or a body,
   never send it to another host, and do not use `curl -v` / `set -x` while it is in a header. Reuse it until
   `expiresAt`; sign in again (new nonce, new preview, new explicit yes) when it is less than 5 minutes from
   expiring or after a `401` from `/voucher`.

Stop (do not retry with other parameters) if the preview is not `SignTypedData`, if it flags any risk, if the
domain, chain, statement or address differ, or if the message has expired (run the nonce + preview again instead).

## The message (what the wallet signs)

`--message` is a full `eth_signTypedData_v4` request: `{"method":"eth_signTypedData_v4","params":[<me>,"<typed data JSON string>"]}`.

```json
{
  "domain": { "name": "Awlin", "version": "1", "chainId": 56 },
  "types": {
    "EIP712Domain": [{"name":"name","type":"string"},{"name":"version","type":"string"},{"name":"chainId","type":"uint256"}],
    "Login": [{"name":"domain","type":"string"},{"name":"address","type":"address"},{"name":"statement","type":"string"},
              {"name":"nonce","type":"string"},{"name":"issuedAt","type":"uint256"},{"name":"expiry","type":"uint256"}]
  },
  "primaryType": "Login",
  "message": { "domain": "awlin.app", "address": "<me>", "statement": "Sign in to Awlin. No transaction, no funds moved.",
               "nonce": "<96 hex>", "issuedAt": <unix s>, "expiry": <issuedAt + 300> }
}
```

## Endpoints

Host: `https://keeper.awlin.app` only.

| Call | Body / query | Answer |
|------|--------------|--------|
| `GET /auth/nonce?address=<me>` | address required (stateless nonce bound to it) | `{nonce, issuedAt, expiry, typedData, signRequest}` |
| `POST /auth/verify` | `{address, nonce, issuedAt, expiry, signature, signatureRecovery?}`, or `{typedData, signature, signatureRecovery?}`, or `{signRequest, signature, signatureRecovery?}` (max 8 KiB) | `{ok, address, expiresAt, token}` |
| `POST /voucher` | header `Authorization: Bearer <token>`; body `{eventId, index, attendee, code}` with `attendee` = token subject | `{voucher, signature, digest, ...}` (see [attendee-checkin.md](attendee-checkin.md)) |

`/auth/*` errors (`{"error": "..."}`):

| HTTP | Meaning | What to do |
|---|---|---|
| `400` | malformed body, `typedData`, `signRequest` or signature; wrong chainId (56 only), EIP-712 domain, primaryType, types, statement or domain; bad address, nonce or issuedAt / expiry; missing `signatureRecovery` with a 64-byte signature | Stop; do not change the message to make it pass |
| `401` | `issuedAt in the future`, `expired`, `unknown nonce`, `signature does not match address` | Start again with a new nonce, preview and yes (once) |
| `403` | `origin not allowed` (an `Origin` header other than `https://awlin.app` was sent) | Send no `Origin` header |
| `409` | `nonce already used` | Start again with a new nonce, preview and yes |
| `429` | `slow down` | Wait; never loop |
| `502` / `503` | `chain read failed, retry` / `login unavailable` | Tell the user; try later |

`POST /voucher` answers `401` (`sign in required`, `"auth": "required"`) when the token is missing, expired,
forged or for another wallet.
