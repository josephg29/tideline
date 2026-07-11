---
tags: [system]
status: spec'd
---

# Accounts & Persistence

## Mechanic
- Email/Google auth.
- **Server-authoritative state** (inventory, gold, rod, fishermen, orders) — client is just a view, to prevent obvious cheating on a market game.

## Why server-authoritative matters here
Because [[Market]] is a real economy, any client-trusted state (e.g. gold balance, inventory) is a direct cheating/duping vector that would break the economy for everyone, not just the cheater. This is a harder requirement than in a typical single-player idle game — treat it as load-bearing, not a nice-to-have.

## Open Questions
Both resolved in the MVP build (2026-07-10): resting orders live server-side so disconnects never affect them (client resyncs on reconnect, WS upgrades require a valid session); casts are cooldown-enforced server-side and orders are limited to 12 per 10s per player. Note: MVP auth is email+password — Google OAuth deferred to [[Post-MVP]] (needs provisioned credentials). See [[Architecture]].

## Related
- [[Architecture]]
- [[Data-Model]]
- [[Market]]
