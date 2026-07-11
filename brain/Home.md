---
tags: [home]
---

# 🎣 Tideline — Game Design Brain

Web-based idle/incremental fishing tycoon. Fish for luck-based rewards, upgrade rods, hire fishermen, trade on a live player-driven market.

> Status as of 2026-07-10: **MVP built.** The game lives in `tideline/` next to this vault — `npm install && npm run build && npm start`, then open http://localhost:4000. All in-scope systems are implemented and verified against [[Success-Criteria]] (43-check e2e suite + UI smoke test). Content tables are filled in, open questions resolved (see [[Open-Questions]]), build decisions logged in [[2026-07-10-mvp-build-choices]]. Next: human play-testing, then [[Post-MVP]].

## Start here
- [[Concept]] — one-paragraph pitch, platform, what makes this different
- [[Core-Loop]] — the moment-to-moment player loop
- [[Scope]] — MVP scope vs explicitly out of scope
- [[Success-Criteria]] — what "MVP is done" means

## Systems
- [[Fishing]]
- [[Rods]]
- [[Hired-Fishermen]]
- [[Market]]
- [[Economy]]
- [[Accounts-Persistence]]

## Content (fill in as designed)
- [[Rarity-Tiers]]
- [[Fish-Species]]
- [[Rods-Catalog]]

## Tech
- [[Architecture]]
- [[Stack]]
- [[Data-Model]]

## Planning
- [[MVP-Roadmap]]
- [[Post-MVP]]
- [[Open-Questions]]
- [[Decisions/README|Decision Log]]

## Vault meta
- [[Vault-Guide]] — how this vault is organized, conventions used
- [[Glossary]] — game-specific terms, kept consistent across notes

---
### Quick nav by concern
- "Why does gold work this way?" → [[Economy]], [[Decisions/README|Decision Log]]
- "What's a fisherman do again?" → [[Hired-Fishermen]]
- "What's left before MVP ships?" → [[MVP-Roadmap]], [[Open-Questions]]
- "What did we decide and why?" → [[Decisions/README|Decision Log]]
