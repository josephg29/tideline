---
tags: [content]
status: spec'd
---

# Rarity Tiers

Five tiers per spec: Junk, Common, Uncommon, Rare, Legendary. Each has a **base gold value** that [[Market]] price fluctuates around. Values below are live in `tideline/server/src/gamedata.js` (RARITY_BASE / per-species `base`).

| Tier | Base gold value | Notes |
|---|---|---|
| Junk | 2 | Pure sink item: instant-sell only, **never tradable on the market** (resolved [[Fishing]] open question). Junk names are cosmetic flavor. |
| Common | ~64 (56–72 per species) | High-volume income floor. |
| Uncommon | ~200 (176–224) | |
| Rare | ~720 (680–760) | |
| Legendary | ~3200 (3040–3360) | Drop rates tuned so a Steady T1 legendary is ~1/270 casts, Gambler T1 ~1/74 — an event, not routine. |

Species-level values vary within a tier (see [[Fish-Species]]) so the market has real relative-value texture instead of one price per tier.

## Related
- [[Fishing]]
- [[Fish-Species]]
- [[Economy]]
