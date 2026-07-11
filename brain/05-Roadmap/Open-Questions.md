---
tags: [roadmap]
status: spec'd
---

# Open Questions

Rolled up from every system note's "Open Questions" section. When a question here gets resolved, move the resolution into the relevant system note and either delete the row or log it in [[Decisions/README|Decision Log]] if it was non-obvious.

> 2026-07-10: MVP build pass resolved nearly everything below — details in [[2026-07-10-mvp-build-choices]] and the linked system/content notes. Kept as a checked list for one review cycle; prune next pass.

## Fishing
- [x] Cast timer → fixed per rod tier (4–6s), faster at higher tiers — [[Rods-Catalog]]
- [x] Junk value → instant-sell only (2g flat), never market-tradable — [[Rarity-Tiers]]
- [x] Stamina/energy → none; cooldown-gated only — [[2026-07-10-mvp-build-choices]]

## Rods
- [x] Cost curve → ~×3.5 per tier; full table in [[Rods-Catalog]]
- [x] Ownership → own one per line, switch freely, one equipped — [[Rods-Catalog]]
- [x] Bait → deferred to [[Post-MVP]]

## Hired Fishermen
- [x] Hire costs → 2,800 / 16,000 / 64,000 — [[2026-07-10-mvp-build-choices]]
- [x] Wage curve → ~25% of assigned rod-tier's expected hourly output — [[2026-07-10-mvp-build-choices]]
- [x] Offline auto-sold output → opt-in per fisherman at instant-sell price; default to inventory
- [x] Reassignment → free/instant, wage follows from next hourly charge

## Market
- [x] Bot logic → 2 bot accounts, mean-reverting fair value, ±3/7/12% ladder, IOC noise trades; seeds books at boot (cold start solved) — [[2026-07-10-mvp-build-choices]]
- [x] Instant-sell price → 80% of reference price (last trade, else base)
- [x] Book depth in UI → top 5 levels per side + own open orders
- [x] Fee → flat 2% on seller proceeds per fill
- [x] Wash trading → same-account self-cross rejected outright; **multi-account collusion detection still open** → [[Post-MVP]]

## Economy
- [x] Anti-inflation levers → 2% fee + wages + 20% instant-sell haircut; oversupply already self-corrects via bot mean-reversion band. Watch after real players.
- [ ] Should wages scale with game-time independent of upgrades? → deliberately not for MVP; revisit with real player gold-stockpile data.
- [x] Numeric balance pass → done; EV tables in [[Rods-Catalog]], values in [[Rarity-Tiers]]/[[Fish-Species]]

## Accounts & Persistence
- [x] WS reconnect → resting orders unaffected by disconnects; client resyncs state on reconnect — [[Architecture]]
- [x] Rate limiting → server-side cast cooldown + 12 orders/10s — [[Architecture]]

## Tech
- [x] PixiJS vs Canvas → plain Canvas — [[Stack]]
- [x] Tick logic → lazy catch-up + continuous bot loop — [[Architecture]]
- [x] Rod tiers storage → mutated-in-place field — [[Data-Model]]
- [x] Trade retention → raw trades, candles on read — [[Data-Model]]

## Related
- [[MVP-Roadmap]]
- [[Decisions/README|Decision Log]]
