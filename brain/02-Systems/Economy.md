---
tags: [system]
status: spec'd
---

# Economy / Progression

## Currency
Gold is the **only** currency for MVP — no premium currency yet.

## Sinks (gold leaves the system)
- [[Rods]] upgrades
- [[Hired-Fishermen]] wages/purchase
- [[Market]] transaction fees (2%)

## Sources (gold enters the system)
- Selling fish (market or instant-sell)
- Passive fisherman output

## Design intent
This is a closed loop that needs active tuning once real content ([[Fish-Species]], [[Rods-Catalog]] values) exists: sinks must scale roughly with sources as the player progresses, or the game either stalls (sinks too aggressive) or hyperinflates (sources outpace sinks, tanking market prices via [[Market]] supply/demand).

## Open Questions
Numeric balance pass done 2026-07-10 — values live in [[Rarity-Tiers]], [[Fish-Species]], [[Rods-Catalog]]; wages pegged to ~25% of rod EV so the sink scales with the source. Anti-inflation levers: 2% fee + wages + the 20% instant-sell haircut, plus bot mean-reversion absorbing oversupply. **Still open** (deliberately deferred until real-player data): time-scaling wages independent of upgrades. See [[Open-Questions]].

## Related
- [[Core-Loop]]
- [[Market]]
- [[Hired-Fishermen]]
- [[Rods]]
