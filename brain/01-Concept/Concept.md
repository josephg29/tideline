---
tags: [concept]
status: spec'd
---

# Concept

Tideline is a **web-based idle/incremental fishing tycoon**. Players fish (manually or via hired fishermen) for luck-based rewards, upgrade/swap rods for different catch profiles, and trade caught fish on a **live player-driven market**.

## What makes it different
The [[Market]] is the differentiator — not just an idle game with a shop, but a real order-book economy per fish species where price is driven by player supply/demand (plus scripted bot liquidity for MVP). See [[Decisions/README|Decision Log]] for why AI/LLM traders were deliberately deferred post-MVP.

## Platform
- Web app, 2D graphics — sprite-based, top-down or side-view dock/boat scene.
- Suggested stack: React/Vite frontend + Canvas or PixiJS for fishing scene animation; Node/Postgres backend; WebSockets for live market ticks. See [[Stack]] for the living decision on this (suggestion, not locked).
- No native app, no wallet/crypto — email/Google login only.

## Related
- [[Core-Loop]]
- [[Scope]]
- [[Success-Criteria]]
