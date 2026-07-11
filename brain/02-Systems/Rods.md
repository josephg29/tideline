---
tags: [system]
status: spec'd
---

# Rods

## Starter rods (3, each a distinct personality)
| Rod | Personality |
|---|---|
| **Basic Rod** | High catch rate, mostly common/junk, small chance of uncommon. |
| **Steady Rod** | Better odds across common→rare; no "always catches" guarantee changes. |
| **Gambler Rod** | Mostly junk/tiny fish, low catch rate, rare chance at a high-value "SWEET" fish. |

Full stat/catch-table breakdown lives in [[Rods-Catalog]] once designed.

## Upgrades
- Simple upgrade tree per rod line, **tiers 1–3**, purchasable with gold.
- Upgrading **changes catch-table weights**, not just flat multipliers — rods must stay personality-distinct at every tier. A tier-3 Gambler Rod should still feel like a gambler, just a better-odds one.

## Design constraint
Every rod's identity is defined by its *catch table shape*, not raw power. When designing tier 2/3 upgrades, shift weights within the rod's existing personality (e.g. Gambler gets slightly better jackpot odds, not a flatter distribution) rather than smoothing rods toward sameness.

## Open Questions
All resolved in the MVP build (2026-07-10): cost curve ≈ ×3.5 per tier; players own one rod per line and switch freely with one equipped; bait deferred to [[Post-MVP]]. Full tables + rulings: [[Rods-Catalog]].

## Related
- [[Fishing]]
- [[Rods-Catalog]]
- [[Economy]]
