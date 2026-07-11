---
tags: [roadmap]
status: built
---

# MVP Roadmap

> 2026-07-10: **MVP built** — code lives in `tideline/` (see its README for run instructions: `npm install && npm run build && npm start`). All six steps below landed in one build pass; success criteria verified by automated end-to-end tests against the running server.

## Build order (as executed)
1. ✅ **Foundation**: [[Accounts-Persistence]] — email/password auth (scrypt + sessions), server-authoritative SQLite schema for Player/Inventory/Rod ([[Data-Model]]).
2. ✅ **Fishing loop**: [[Fishing]] cast with server-enforced cooldown, 3 rod lines × 3 tiers from [[Rods-Catalog]], instant-sell. Canvas dock scene with cast/reveal animation.
3. ✅ **Hired Fishermen**: purchase (3 slots), rod assignment, hourly wage ticks, idle-on-nonpayment, 8h-capped offline catch-up, opt-in auto-sell, "while you were away" report.
4. ✅ **Market**: per-species order book with price-time matching, escrow, 2% seller fee, wash-trade guard, scripted bot liquidity (ladder + noise), live candlestick chart, WebSocket pushes.
5. ✅ **Balance pass**: real numbers across [[Rarity-Tiers]], [[Fish-Species]], [[Rods-Catalog]]; wages set to ~25% of rod EV so sinks scale with sources ([[Economy]]).
6. ✅ **Success criteria validation**: see [[Success-Criteria]] — all three checks pass.

## What's next
- Play-test tuning with real humans (numbers are simulated-sane, not play-proven).
- Then [[Post-MVP]]: AI traders, biomes, bait, Google OAuth.

## Related
- [[Scope]]
- [[Open-Questions]]
- [[Post-MVP]]
