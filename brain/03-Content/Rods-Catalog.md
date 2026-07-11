---
tags: [content]
status: spec'd
---

# Rods Catalog

Concrete catch-table weights and upgrade costs per rod, per tier. Live in `tideline/server/src/gamedata.js` (RODS). Follows the [[Rods]] design rule: upgrades shift weights **within** the rod's personality — a T3 Gambler is a better gambler, not a Steady clone.

"Catch rate" = chance a cast hooks anything; weights are the distribution *given* a catch. Cast time is the server-enforced cooldown. EV/cast is at species base values.

## Basic Rod — free starter
High catch rate, mostly common/junk, small chance of uncommon. Fast caster.

| Tier | Cost | Cast | Catch rate | Junk % | Common % | Uncommon % | Rare % | Legendary % | ≈EV/cast |
|---|---|---|---|---|---|---|---|---|---|
| 1 | starter | 4.0s | 95% | 40 | 52 | 8 | 0 | 0 | 49 |
| 2 | 1,600 | 3.8s | 95% | 33 | 55 | 11 | 1 | 0 | 60 |
| 3 | 5,600 | 3.6s | 96% | 27 | 58 | 13 | 2 | 0 | 74 |

## Steady Rod — 6,000 gold
Better odds across common→rare; highest expected value, lowest variance.

| Tier | Cost | Cast | Catch rate | Junk % | Common % | Uncommon % | Rare % | Legendary % | ≈EV/cast |
|---|---|---|---|---|---|---|---|---|---|
| 1 | (buy 6,000) | 5.0s | 75% | 15 | 50 | 27 | 7.5 | 0.5 | 116 |
| 2 | 9,600 | 4.8s | 78% | 12 | 45 | 31 | 11 | 1 | 156 |
| 3 | 32,000 | 4.6s | 80% | 10 | 40 | 34 | 14 | 2 | 203 |

## Gambler Rod — 3,200 gold
Mostly junk/tiddlers, low catch rate, but the only line that can pull the **Sweetfin Sovereign** (the "SWEET" fish).

| Tier | Cost | Cast | Catch rate | Junk % | Common % | Uncommon % | Rare % | Legendary/SWEET % | ≈EV/cast |
|---|---|---|---|---|---|---|---|---|---|
| 1 | (buy 3,200) | 6.0s | 45% | 70 | 25 | 0 | 2 | 3 | 62 |
| 2 | 7,200 | 5.8s | 48% | 66 | 26 | 0 | 3 | 5 | 100 |
| 3 | 24,000 | 5.6s | 50% | 62 | 25 | 0 | 4 | 9 | 177 |

## Resolved design rulings (from [[Rods]] open questions)
- **Cost curve**: roughly ×3.5 per tier within a line; Steady is the premium line.
- **Ownership**: players own one instance per line (tier mutates in place) and can **switch freely**; one rod equipped at a time. Fishermen may be assigned any owned line — rods are not exclusive between player and crew (keeps the sub-10-minute first-session flow intact).
- **Bait**: deferred to [[Post-MVP]] — mentioned once in the original spec's core loop, never detailed; not needed for loop tension at MVP.

## Related
- [[Rods]]
- [[Fish-Species]]
- [[Economy]]
