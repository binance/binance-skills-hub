# Awlin skill

Agent skill for [Awlin](https://awlin.app): read events, book and cancel seats, check in with the attendance code the user types, claim a refundable deposit or an attendance reward, and (for organizers) create, cancel, settle and collect events on **BNB Smart Chain mainnet** (chain 56).

Install:

```bash
npx skills add awlinapp/awlin-skill
```

This skill requires the official [`binance-agentic-wallet`](https://github.com/binance/binance-skills-hub) skill (`baw` CLI, Developer Mode for every write) and Foundry `cast`. Run both on the user's computer. There is no QR code, no pairing flow, and no stored wallet session. Every transaction goes through `baw contract-call preview`, a plain summary, and the user's explicit yes before `execute`, one transaction at a time.

Awlin is an independent project. It is not made, endorsed or operated by Binance.

## What Awlin is

An organizer creates an event with a **refundable deposit** and a ticket price of at least 0.01 BNB (every event is paid; the platform fee is 5% of the ticket price; the attendees present share 10%–50% of the net ticket proceeds after the fee, default split 90/10/0; there is no minimum number of tickets sold). Each seat costs `deposit + price` in BNB. During the event, the Awlin player shows each attendee a personal attendance code. The **human attendee** types it to their agent, which signs in to the Awlin keeper (a typed-data signature only, confirmed by the user), requests a check-in voucher, prepares the check-in transaction and asks for confirmation; the agent never looks for a code by itself. After the outcome:

- present attendees claim their **deposit** back as soon as the event is held;
- if the event is canceled or not held, every attendee claims **deposit + price** back;
- seats that did not check in, or checked in late or with a wrong code, lose their deposit to the event's **cause**;
- every event sets aside part of the ticket proceeds as an **attendance reward**, funded by the organizer and not guaranteed, paid to present attendees who claim between the payout Thursday (00:00 UTC after the event's Monday–Sunday UTC week) and the claim deadline (30 days after the reveal deadline). After the claim deadline, any unclaimed deposit and attendance reward are lost and can be swept to the cause.

The best case for a deposit is getting the same amount back. It is not an investment.

## Mainnet contracts (chain 56)

This skill targets AttendanceBond **v4**. Addresses (AttendanceBond, CreatorShowcase, Agent ID registry), deploy blocks, runtime codehashes, constants and status enums live in one place only: [references/networks.md](references/networks.md). This skill covers mainnet only.

## Start here

Read [SKILL.md](SKILL.md) for routing, the preview-then-confirm rule, and the wording rules. Use "deposit", "refund" and "attendance reward". Never use investment wording.

Contact: [contact@awlin.app](mailto:contact@awlin.app)

## License

Apache License 2.0. See [LICENSE.md](LICENSE.md) and [NOTICE](NOTICE). Copyright 2026 awlinapp.
