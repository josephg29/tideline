---
tags: [system]
status: spec'd
---

# Hired Fishermen

## Mechanic
- Buy up to **N fishermen** (start cap: **3**) at increasing gold cost.
- Assign a fisherman to a rod; they auto-fish on a fixed interval and produce catches **even while offline**.
- Offline accumulation is **capped** — MVP cap: **8 hours**.
- **Hourly wage** deducted from gold on a tick. If the player can't pay, the fisherman **goes idle (no catches)** until paid/re-funded.

## Design intent
Fishermen are the idle-game engine — they let the game progress without the player present, but wages create a standing gold sink that scales with how much passive income the player has bought, keeping the [[Economy]] self-balancing rather than snowballing.

## Open Questions
All resolved in the MVP build (2026-07-10): hire costs 2,800/16,000/64,000; wages scale with assigned rod line+tier (~25% of its expected hourly output); nonpayment = idle from the failed tick, no debt, explicit pay-&-resume; auto-sell is opt-in per fisherman at the instant-sell rate (default: inventory); reassignment is free and instant. Details: [[2026-07-10-mvp-build-choices]].

## Related
- [[Core-Loop]]
- [[Rods]]
- [[Economy]]
- [[Market]]
