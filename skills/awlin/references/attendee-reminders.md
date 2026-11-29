# Reminders and Check-in

## Who checks in

The seat belongs to the wallet that booked (`<me>`), so the check-in transaction must come from that
same Agentic Wallet. The **human** reads each attendance code on the Awlin player and types it to the
agent; the agent then prepares the check-in transaction and waits for the human's explicit yes. The
full flow is in [attendee-checkin.md](attendee-checkin.md).

The agent:

- uses a code only when the human types it, for that event and that code number;
- never fetches, scrapes, watches, polls or guesses a code, and never reads the player for the user;
- never checks in without a preview and a new explicit yes for that one transaction;
- never claims or implies it can watch the event for the user.

## Reminder content

Send a reminder when the user asks, or at times the user agreed to (suggested: 24 h before, 1 h before
start, and at start). Read `getEvent` and `status` first; skip reminders for canceled events (offer the
refund claim instead).

Template:

> Awlin reminder: event #<id> **"<title, sanitized>"** starts at **<start, user's time zone>** (<Live|Premiere>).
> Join here: <liveUrl> (link set by the organizer).
> During the event, a personal attendance code appears on the Awlin player for about 5 minutes.
> When you see it, type it to me: I will prepare the check-in from the wallet that holds your seat and
> ask you to confirm. I can't see the code myself.
> If the event has two codes, both are needed (code #1 first).
> If you don't check in, or check in late or with a wrong code, your deposit of <deposit> BNB goes to <cause name>.

Before start, add: "You can no longer cancel (deadline was <startTime − 1 h>)" when it has passed.

In the reminder at start (or 1 h before), if there is no valid keeper token for `<me>` in memory, add:
"Before the code appears, I need a one-time keeper sign-in (a signature only, no transaction, no
funds) so the keeper can issue your check-in voucher. Shall I prepare it?" Then follow
[agent-login.md](agent-login.md) with its own preview and explicit yes. Never sign in without that yes.

## After the event

- `status` stays `Scheduled` until `graceDeadline` (`closesAt` + 2 h), then `AwaitingReveal` until the
  keeper reveals (at most 24 h), then `Held` or `NotHeld`.
- Tell the user when the outcome is final and offer the claim ([attendee-claim.md](attendee-claim.md)).
  Every event has an attendance reward: it is added to `claim` from `payoutReleaseAt` (Thursday 00:00
  UTC after the event's Monday–Sunday UTC week) until `claimDeadline`. After `claimDeadline`, any
  unclaimed deposit and attendance reward are lost and can be swept to the cause.
