---
tags: [roadmap]
status: idea
---

# Post-MVP

Explicitly deferred per [[Scope]] — don't build these before MVP ships, but capture ideas here so they're not lost.

- **DeepSeek/LLM-driven AI traders** — add once [[Market]] mechanics are proven and abuse-resistant. This was the original headline idea before being descoped for MVP cost/complexity reasons; see [[Decisions/README|Decision Log]].
- Multiple fishing locations/biomes.
- Cosmetics, guilds/clans, chat.
- Mobile app / native builds.
- Real-money purchases.

## Ideas to revisit (not yet decided, not yet scoped)
- Premium currency (spec explicitly says gold-only "for MVP," implying this is expected later).
- Bait as a distinct mechanic from rods (raised as an open question in [[Rods]], formally deferred during the MVP build).

## Deferred during the 2026-07-10 MVP build (see [[2026-07-10-mvp-build-choices]])
- **Google OAuth** — MVP shipped email+password only; Google needs provisioned client credentials. Session layer is already OAuth-shaped.
- **Multi-account wash-trade / collusion detection** — same-account self-crossing is blocked; cross-account manipulation needs real detection work once there are real players.
- **Postgres migration** — if/when the game outgrows single-process SQLite.
- **Trade-history roll-up/pruning** — raw trades are kept forever right now; fine at MVP scale.

## Related
- [[Scope]]
- [[MVP-Roadmap]]
