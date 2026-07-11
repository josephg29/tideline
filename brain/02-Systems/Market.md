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
Mostly resolved in the MVP build (2026-07-10), liquidity bots upgraded 2026-07-10 evening: **9 scripted archetypes** (tight/deep/asymmetric makers, net-seller fleet, chef demand, momentum spec, retail scatter, mean-reverting swing, rare whale) with **private valuation ranges**, **per-species regimes** (range / trend / vol / shock), desynced cadences, and holey books — not a fixed ±3/7/12% ladder. Cold-start seed still guarantees two-sided depth; instant-sell 80% of ref; fee 2% seller; same-account self-cross rejected. **Still open**: multi-account wash-trading/collusion detection → [[Post-MVP]].

## Related
- [[Core-Loop]]
- [[Economy]]
- [[Fishing]]
- [[Decisions/README|Decision Log]] (AI trader deferral)
