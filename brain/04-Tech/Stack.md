---
tags: [tech]
status: spec'd
---

# Stack

Locked for MVP as built in `tideline/` — deviations from the spec suggestion are logged in [[2026-07-10-mvp-build-choices]].

- **Frontend**: React 18 + Vite (as suggested).
- **Fishing scene**: plain Canvas 2D (PixiJS not needed at this animation complexity).
- **Backend**: Node 20 + Express.
- **Database**: SQLite via better-sqlite3 — *deviation from the Postgres suggestion*, chosen for zero-service local runs and because its synchronous transactions serialize the market matching engine by construction. SQL is portable if Postgres is needed at scale.
- **Live market**: `ws` WebSockets — book snapshots, trade prints, fill notifications, gold updates.
- **Auth**: email + password (scrypt) with server-side sessions; Google OAuth is post-MVP (needs provisioned credentials).

## Resolved open questions
- ~~PixiJS vs plain Canvas~~ → plain Canvas.
- ~~Where does tick logic live~~ → lazy catch-up per player request + 30s interval for connected players; a continuous 5s loop for market bots only. See [[Architecture]].

## Related
- [[Architecture]]
- [[Data-Model]]
- [[2026-07-10-mvp-build-choices]]
