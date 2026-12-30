# Authentication

## Authentication Flow

Authentication flow (two phases; the pairing code is shown in the Binance App, never by the CLI):

1. **Initiate sign-in** — run `auth signin --json`. It returns `urlForWeb`, `qrCodeId` and `expireAt`. The CLI does **not** return a pairing code.
2. **Open the link for the user** — open the returned `urlForWeb` in the browser directly (e.g., `open "<urlForWeb>"` on macOS). The `urlForWeb` must be used verbatim from the JSON response — never modify, truncate, or reconstruct it. Also display the `urlForWeb` as a clickable link so the user can open it manually if the browser fails to launch.
3. **Wait for the App to confirm** — run `auth verify --qrCodeId <qrCodeId> --json` (no `--code`). It blocks until the user confirms the sign-in in the Binance App, then returns `status: PAIRING_REQUIRED` with `attemptsLeft`.
4. **Ask the user for the pairing code** — the 6-character pairing code is shown in the Binance App after confirmation. **Ask the user to type it to you. Never guess, generate, or reuse a code.** Do not read or invent codes from earlier output.
5. **Submit the code** — run `auth verify --qrCodeId <qrCodeId> --code <code> --json`. On success it returns `status: SUCCESS`. On a wrong code it returns `PAIRING_CODE_INVALID` with the remaining `attemptsLeft`; ask the user to re-enter the code (do not regenerate the sign-in).

> `auth verify` without `--code` only waits for the App confirmation; it does not sign in by itself. Sign-in completes only after step 5 returns `SUCCESS`.

---

## Sign-in troubleshooting

Sign-in has a few failure modes that the happy path above doesn't cover. Handle them explicitly instead of leaving the user stuck.

- **Keep `verify` running until it returns.** The wait-for-App step (`verify` without `--code`) is a foreground call. Do not abandon it before it returns `PAIRING_REQUIRED`, and do not background it.
- **Interrupted after a code was accepted.** If the process was killed after `verify --code` succeeded, or the result is unclear, **restart the sign-in** with `baw auth signin --json` (new QR, new `qrCodeId`) and repeat the steps. Do not try to resume the old `qrCodeId`.
- **Terminal errors — stop and restart from `auth signin`.** These end the sign-in; do not retry `verify` with the same `qrCodeId`:
  - `LOGIN_EXPIRED` ("expired after 5 minutes") — start over.
  - `LOGIN_REJECTED` ("blocked to protect your assets") — the sign-in was refused by the security check. Tell the user to sign in only from a Binance page opened by their own Agent; do not retry automatically.
  - `LOGIN_CANCELLED` ("cancelled in your Binance app") — the user cancelled; start over only if the user asks.
  - `PAIRING_LOCKED` ("Incorrect code entered 3 times") — start over.
- **Wrong pairing code (`PAIRING_CODE_INVALID`).** Not terminal: show `attemptsLeft` and ask the user to re-enter the code. After the last attempt the sign-in is locked (`PAIRING_LOCKED`).
- **`NO_PENDING_LOGIN`.** The local record for this `qrCodeId` is missing or expired. Start a new sign-in with `baw auth signin --json`.
- **`LOGIN_WAITING_CONFIRM`.** The user has not confirmed the sign-in in the App yet. This is not an error to retry: run `auth verify --qrCodeId <qrCodeId> --json` (no `--code`) and **wait for it to return** `PAIRING_REQUIRED`. It blocks until the user confirms, so do not interrupt it and do not ask the user for a code until `PAIRING_REQUIRED` is returned.
- **`CLI_VERSION_UNSUPPORTED` (10001006) or `PAIRING_NOT_AVAILABLE` (10001008).** The CLI is too old for the sign-in service. **Tell the user to upgrade the `baw` CLI to the latest version**, then sign in again. If the user already has the latest version and still sees this, say so and ask them to contact support; do not keep retrying. Updating the skill alone does not fix this.
- **`APP_VERSION_UNSUPPORTED` (10001007).** The Binance App is too old. Ask the user to update the App (or clear the app cache as the message says), then sign in again.
- **App shows "signed in" but CLI still `UNCONNECTED`.** This intermediate state can happen (e.g. `verify` returned `SUCCESS` but `wallet status` is still `UNCONNECTED`, or the blocking `verify` was interrupted). Re-check with `baw wallet status --json`; if still unconnected, **restart the flow from `auth signin`** (fresh code) rather than assuming the App's "success" means the CLI is connected. Confirm connection via `wallet status`, not via the App screen.
- **Confirm with `wallet status`, not the App.** The source of truth for "am I connected" is `baw wallet status --json`, not what the Binance App displays.

---

## `auth signin`

Start the sign-in flow. Open the returned `urlForWeb` in the browser so the user can scan the QR code with the Binance Wallet App. The pairing code is entered later, in step 5 of the flow above.

### Syntax

```bash
baw auth signin --json
```

### Parameters

No command-specific parameters.

### Example

```bash
baw auth signin --json
```

### Response

```json
{
  "success": true,
  "data": {
    "urlForWeb": "https://web3.binance.com/en/agent-login?expireAt=1772767626000&url=xxx",
    "qrCodeId": "P-a191884d-0e05-435b-a887-336bc242fafc",
    "expireAt": "1772767626000"
  }
}
```

If already logged in:

```json
{
  "success": true,
  "data": { "status": "ALREADY_CONNECTED" }
}
```

---

## `auth verify`

Continue a pending sign-in started by `auth signin --json`. It has two uses:

- **Without `--code`** — waits until the user confirms in the Binance App, then returns `PAIRING_REQUIRED`. It does not wait for the code.
- **With `--code`** — submits the 6-character pairing code shown in the App. Returns `SUCCESS` once the wallet is ready.

### Syntax

```bash
baw auth verify --qrCodeId <qrCodeId> --json
baw auth verify --qrCodeId <qrCodeId> --code <code> --json
```

### Parameters

| Parameter    | Required | Default | Description                                                  |
|--------------|----------|---------|--------------------------------------------------------------|
| `--qrCodeId` | Yes      | —       | QR code ID from `auth signin --json` response                |
| `--code`     | No       | —       | 6-character pairing code shown in the Binance App (step 5)   |

### Example

```bash
baw auth verify --qrCodeId P-a191884d-0e05-435b-a887-336bc242fafc --json
baw auth verify --qrCodeId P-a191884d-0e05-435b-a887-336bc242fafc --code AB12CD --json
```

### Response

Confirmed in the App, waiting for the code:

```json
{
  "success": true,
  "data": {
    "status": "PAIRING_REQUIRED",
    "attemptsLeft": 3
  }
}
```

Success (after a correct code):

```json
{
  "success": true,
  "data": {
    "status": "SUCCESS",
    "sessionStorage": "keychain"
  }
}
```

`sessionStorage` says where the CLI keeps the login session (newer CLI versions only; an older CLI omits it):

| Value      | Meaning                                                                                                   |
|------------|-----------------------------------------------------------------------------------------------------------|
| `keychain` | The OS keychain (the default). Nothing to tell the user.                                                  |
| `file`     | The keychain could not be used, so the session is saved in `~/.baw/session.json`, without keychain protection. |

**If `sessionStorage` is `file`, tell the user once, right after sign-in succeeds:** the login session is stored in a local file instead of the system keychain, so they should keep `~/.baw` private — do not back it up, sync it, or copy it into images or shared folders. This is a storage notice, not an error: the sign-in succeeded, and it does not mean any private key was exposed. Do not repeat it on later commands.

The CLI also prints the same notice to stderr when this happens; relay it if you can see it.

Wrong code (not terminal; re-enter the code). On the last attempt the message reads `Incorrect code. 1 attempt left. If it is wrong again, this sign-in will be cancelled.`

```json
{
  "success": false,
  "error": {
    "code": 10002009,
    "name": "PAIRING_CODE_INVALID",
    "message": "Incorrect code. Check the code in your Binance app and try again. 2 attempts left.",
    "data": { "attemptsLeft": 2 }
  }
}
```

Terminal failures (start over; see troubleshooting): `LOGIN_EXPIRED` (10002008), `LOGIN_REJECTED` (10002005), `LOGIN_CANCELLED` (10002006), `PAIRING_LOCKED` (10002007), `NO_PENDING_LOGIN` (10002011), `LOGIN_WAITING_CONFIRM` (10002010, retry the no-code call).

---

## `auth signout`

Sign out of the wallet and clear the local session.

### Syntax

```bash
baw auth signout --json
```

### Parameters

No command-specific parameters.

### Example

```bash
baw auth signout --json
```

### Response

Signed out, and the server confirmed it:

```json
{
  "success": true,
  "data": { "status": "LOGGED_OUT", "serverLogout": "CONFIRMED", "cleanupFailed": [] }
}
```

Signed out locally, but the server did not confirm the logout (network error, server error, or the server reported failure):

```json
{
  "success": true,
  "data": { "status": "LOGGED_OUT", "serverLogout": "UNCONFIRMED", "cleanupFailed": [] }
}
```

The local session could not be fully removed (exit code is non-zero; `cleanupFailed` lists what is left: `keychain` and/or `sessionFile`):

```json
{
  "success": false,
  "error": {
    "code": 10003007,
    "name": "LOCAL_CLEANUP_INCOMPLETE",
    "message": "Sign-out incomplete: local session could not be fully cleared (keychain). To finish manually: delete the \"baw\" / \"agentSessionId\" entry from the system keychain",
    "data": { "serverLogout": "CONFIRMED", "cleanupFailed": ["keychain"] }
  }
}
```

`serverLogout` and `cleanupFailed` exist only in newer CLI versions. An older CLI returns just `{ "status": "LOGGED_OUT" }`; in that case do not infer anything about the server side.

### Handling the result

- **`serverLogout: "CONFIRMED"`** — report that the user is signed out.
- **`serverLogout: "UNCONFIRMED"`** — the local session is gone, but the server may still treat it as valid until it expires. Tell the user exactly that. **Do not say a plain "signed out successfully", and do not retry `auth signout`**: the local session is already cleared, so a retry cannot reach the server session. They can also sign out from the server side in the Binance App → Agentic Wallet admin page.
- **`LOCAL_CLEANUP_INCOMPLETE` (10003007)** — the user is **not** fully signed out on this machine. Do not tell them they are. Relay the CLI message as returned: it names what is left and how to remove it. After they remove it, run `auth signout` again; it reports success only when nothing is left locally. (`wallet status` does not check the local keychain or file, so it cannot confirm this.)
