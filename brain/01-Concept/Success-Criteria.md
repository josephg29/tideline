---
tags: [concept]
status: spec'd
---

# Success Criteria (MVP)

- A new player can **sign up, fish manually, sell a fish on the market, buy a fisherman, and come back later to collected offline earnings** — all within a first session under 10 minutes.
- The [[Market]] has enough scripted-bot liquidity that a player's sell order fills within a reasonable time **even with zero other humans online**.

## Turning this into checkable work
- [x] First-session timing test: fresh account → first market sale, timed. *(2026-07-10: automated e2e — register → cast → sell fills in seconds; reaching fisherman #1 (2,800g + first wage) needs ~4–5 min of Basic Rod casting at ~49g EV/cast. Well under 10 min.)*
- [x] Liquidity test: single-player account, no other humans, sell order fill-time measurement against bots. *(2026-07-10: resting sell placed exactly at bot fair value filled in 14–24s across runs; sells at/below best bid fill instantly.)*
- [x] Offline-earnings test: assign fisherman, log out, wait past the tick interval, log back in, confirm capped accumulation applied correctly. *(2026-07-10: 10h absence → 608–612 catches ≈ the 8h/45s cap, wages charged only for the capped window, unpaid fisherman idles with no debt, away-report shown once.)*

Verified by `scratchpad` e2e suite against the running server (43 checks). Track regressions in [[MVP-Roadmap]].
