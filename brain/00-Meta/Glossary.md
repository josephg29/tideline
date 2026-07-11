---
tags: [meta]
---

# Glossary

Keep terms consistent across notes. Add to this as new vocabulary shows up.

| Term | Meaning |
|---|---|
| **Cast** | A single manual fishing action: click → cooldown/animation → luck roll → result. |
| **Catch table** | The weighted probability distribution of possible outcomes (species/rarity/junk) for a given rod (and its upgrade tier). |
| **Rarity tier** | One of Junk, Common, Uncommon, Rare, Legendary. Drives base gold value; see [[Rarity-Tiers]]. |
| **Instant-sell / NPC buyer** | Fallback liquidity: sell immediately at a computed price without waiting on the order book. |
| **Order book** | Per-species market of open buy/sell limit orders; see [[Market]]. |
| **Fisherman (hired)** | NPC worker assigned to a rod that auto-fishes on a timer, including while the player is offline. See [[Hired-Fishermen]]. |
| **Offline progress cap** | Max duration (MVP: 8h) hired fishermen accumulate catches while the player isn't logged in. |
| **Wage tick** | Recurring gold deduction to pay hired fishermen; unpaid fishermen go idle. |
| **Gold sink** | Any mechanic that removes gold from the economy (upgrades, wages, market fees) to counter inflation. |
| **Scripted bot (market)** | Non-AI, rule-based (mean-reverting/random-walk) market participant seeded for MVP liquidity. Not the same as the deferred "AI/LLM trader" feature. |
| **Server-authoritative** | Game state (inventory, gold, orders, etc.) lives and is validated on the server; client only renders it. Anti-cheat baseline for the market. |
