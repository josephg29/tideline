---
tags: [system]
status: spec'd
---

# Market — the differentiator

## Mechanic
- **Central order book per fish species**: players place buy/sell limit orders, or sell instantly at best bid.
- Price is driven **purely by player supply/demand** for MVP — **no AI/LLM traders yet** (deferred: de-risks cost/complexity, tune the economy first). See [[Decisions/README|Decision Log]].
- **Scripted bots** (basic mean-reverting/random-walk logic) seed liquidity so the market never fully dries up. Not the same system as the deferred AI trader feature — keep these conceptually separate.
- **Live price chart** per fish (candlestick or line), updates on trade.
- **Transaction fee** (e.g. 2%) as a gold sink to prevent inflation.

## Why this matters
This is called out in the spec as *the differentiator* — most idle fishing games are single-player number-go-up. A real player-driven economy is the hook. Design and tuning effort here should be disproportionate to its "one bullet point" size in the spec.

## Open Questions
Mostly resolved in the MVP build (2026-07-10): two bot accounts (ladder marketmaker + noise trader) cover all species, fair value mean-reverts to base, books are seeded at boot (cold start solved); instant-sell pays 80% of reference price; UI shows top-5 depth per side; fee is flat 2% on seller proceeds; same-account self-crossing is rejected. **Still open**: multi-account wash-trading/collusion detection → [[Post-MVP]]. Details: [[2026-07-10-mvp-build-choices]].

## Related
- [[Core-Loop]]
- [[Economy]]
- [[Fishing]]
- [[Decisions/README|Decision Log]] (AI trader deferral)
