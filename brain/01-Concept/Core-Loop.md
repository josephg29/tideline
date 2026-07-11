---
tags: [concept]
status: spec'd
---

# Core Loop (MVP)

1. **Cast line** → wait (short timer, ~3–8s) → luck roll against current rod's [[Fishing|catch table]] → get a fish (or junk).
2. Fish go to **inventory**.
3. **Sell** fish on the [[Market]] (real-time order book) or to an instant NPC buyer (fallback liquidity).
4. Use gold to buy better [[Rods]], bait, or [[Hired-Fishermen|hire fishermen]].
5. Hired fishermen auto-fish on a timer while the player is offline/idle, paid hourly in gold, output added to inventory/auto-sold.

```
Cast → Wait → Roll → Catch/Junk → Inventory → Sell (Market or NPC) → Gold → Upgrade (Rod/Fisherman) → back to Cast
```

## Loop tensions to keep in mind while designing
- Manual casting should feel meaningfully better/different from hired-fisherman output, or there's no reason to ever click.
- Selling on the Market vs instant-sell is a real choice (speed vs price) — see [[Market]] open questions.
- Every gold sink ([[Rods]] upgrades, [[Hired-Fishermen]] wages, [[Market]] fees) needs to stay tuned against gold sources or the [[Economy]] breaks.

## Related
- [[Concept]]
- [[Fishing]]
- [[Economy]]
