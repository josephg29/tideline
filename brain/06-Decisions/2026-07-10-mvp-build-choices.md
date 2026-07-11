---
tags: [decision]
date: 2026-07-10
---

# MVP build choices (stack + gameplay rulings)

Decisions made while building the MVP (`tideline/`). Grouped here rather than one-note-each because they were made together in one build pass; anything contentious can be split out later.

## Stack
- **SQLite (better-sqlite3), not Postgres.** [[Stack]] said "strong default: Postgres, revisit on concrete constraint + log it." Two concrete constraints: (1) the MVP must run locally with zero external services (Postgres isn't even installed on the dev machine); (2) better-sqlite3 is *synchronous*, so every matching-engine transaction is serialized by construction — which resolves [[Architecture]]'s "how does order matching stay consistent under concurrent orders" question for free. Revisit at real multi-user scale; the SQL is vanilla and portable.
- **Plain Canvas, not PixiJS.** The dock scene is gradients, sine waves, particles and a bobber — nowhere near sprite/batching complexity that would justify the dependency.
- **Email + password only for now.** Google OAuth requires provisioned client credentials, which can't ship inside a self-contained local build. Auth is scrypt-hashed passwords + 30-day server-side session tokens (httpOnly cookie or Bearer). The session layer is OAuth-ready — Google becomes "create session after callback."
- **Tick logic: lazy catch-up for fishermen, continuous loop for bots** — exactly the split [[Architecture]] anticipated. Player state is caught up on every authenticated request (plus a 30s interval for connected players); market bots run on a 1s scheduler with per-bot desynced periods so the market moves with zero humans (per [[Success-Criteria]]).

## Gameplay rulings (resolved open questions)
- **Cast timer**: fixed per rod tier (4–6s band), slightly faster at higher tiers. RNG lives in the outcome, not the wait.
- **Junk**: never market-tradable; instant-sells flat at 2g. Pure flavor + tiny income floor. No stamina system — cooldown-gated only.
- **Instant-sell price**: 80% of current reference price (last trade, else base). The 20% haircut is the speed-vs-price tension the [[Core-Loop]] wants; market fee is only 2%, so patient selling clearly wins.
- **Transaction fee**: flat 2% on **seller proceeds** per fill (floor, so dust trades are free). No maker/taker asymmetry at MVP.
- **Wash-trade guard**: an order that would cross your own resting order is rejected outright. Cheap, airtight for single accounts; multi-account collusion is a post-MVP concern.
- **Fisherman costs**: 2,800 / 16,000 / 64,000 gold. **Wages** ≈ 25% of the assigned rod-tier's expected hourly output (e.g. Basic T1 = 950/h, Steady T3 = 4,100/h) — passive income buys its own standing gold sink, per [[Hired-Fishermen]] design intent.
- **Nonpayment**: fisherman idles from the failed wage tick, no debt state. Explicit "pay & resume" action (one hour up front).
- **Offline auto-sell**: opt-in per fisherman, at instant-sell price; default is catches → inventory.
- **Reassignment**: free, instant; wage follows the new rod from the next hourly charge.
- **Fisherman pace**: one cast per 45s vs the player's ~4s — manual play is ~9× the catch rate, so clicking stays meaningfully better ([[Core-Loop]] tension #1).
- **Bots (v1)**: 2 accounts (ladder MM + IOC noise); fixed ±3/7/12% rungs — readable pattern.
- **Bots (v2, same day)**: 9 archetypes with private valuation ranges, regime-driven shared fair (clamp 0.45×–2.4× base), desynced periods, intentional book holes, fleet/chef imbalance, opportunistic whale. Solves "market is a pattern you crack" without AI traders. See `tideline/server/src/bots.js`.
- **Order rate limit**: 12 orders per 10s per player; cast cooldown is server-authoritative (`next_cast_at`).
- **Data model**: rod tier mutated in place; trades stored raw, bucketed to 1-min candles on read (fine at MVP scale).

## Related
- [[Stack]] · [[Architecture]] · [[Market]] · [[Hired-Fishermen]] · [[Economy]]
- [[2026-07-10-defer-ai-market-traders]]
