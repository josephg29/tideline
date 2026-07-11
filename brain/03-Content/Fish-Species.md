---
tags: [content]
status: spec'd
---

# Fish Species

10 species for MVP (spec range: 8–12). Live in `tideline/server/src/gamedata.js` (SPECIES + per-rod pools). Every species is reachable from at least one rod's catch table — no orphans.

| Species | Rarity tier | Base value | Which rods can catch it | Notes |
|---|---|---|---|---|
| Dock Minnow | Common | 56 | Basic, Steady, Gambler | Universal starter fish. |
| Gray Mullet | Common | 64 | Basic, Steady | |
| Tide Sardine | Common | 72 | Basic, Gambler | |
| Brackish Bass | Uncommon | 176 | Basic, Steady | |
| Copper Snapper | Uncommon | 200 | Basic, Steady | |
| Moonlit Mackerel | Uncommon | 224 | Steady only | Steady's uncommon edge. |
| Silver Kingfish | Rare | 680 | Basic (T2+), Steady | Basic's rare weight is 0 at T1, so effectively T2+. |
| Ghost Eel | Rare | 760 | Steady, Gambler | |
| Sunken Emperor | Legendary | 3040 | Steady only | The patient angler's crown. |
| Sweetfin Sovereign | Legendary | 3360 | **Gambler only** | The concrete "SWEET" fish from the spec — the Gambler Rod's whole identity. |

## Design notes
- The Gambler's SWEET fish placeholder is resolved: **Sweetfin Sovereign**, exclusive to the Gambler line at every tier.
- Junk is not a species (instant-sell only, 2g) — see [[Rarity-Tiers]].

## Related
- [[Rarity-Tiers]]
- [[Rods-Catalog]]
- [[Fishing]]
