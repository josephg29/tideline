---
tags: [decision]
date: 2026-07-10
---

# Defer AI/LLM-driven market traders to post-MVP

## Decision
[[Market]] liquidity for MVP comes from **scripted bots** (mean-reverting/random-walk logic), not AI/LLM-driven traders, even though AI traders were part of the original concept for Tideline.

## Why
De-risks cost and complexity. LLM-driven traders mean per-action inference cost at scale (every bot trade potentially calling out to a model) and unproven behavior in a real-money-adjacent (gold) system. Better to prove the market mechanics and economy tuning work at all with cheap, deterministic bots first, then layer in AI traders once the core loop and abuse-resistance are validated.

## Implication
- [[Market]] spec explicitly separates "scripted bot" (in scope) from "AI/LLM trader" (out of scope) — don't conflate them in implementation.
- [[Post-MVP]] carries this forward as the first major post-launch feature.
- Scripted bot logic still needs real design work (see [[Market]] open questions) — "simple" bots still have to solve cold-start liquidity and not be trivially exploitable.

## Related
- [[Market]]
- [[Scope]]
- [[Post-MVP]]
