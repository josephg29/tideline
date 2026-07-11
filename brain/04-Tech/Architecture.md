---
tags: [tech]
status: spec'd
---

# Architecture

As built in `tideline/` (2026-07-10). A single Node process — monolith on purpose at this size.

```
client (React/Vite, canvas scene)          server (Node/Express, one process)
  ├─ REST /api/* ──────────────────────▶   auth.js      sessions, scrypt, cookies/Bearer
  └─ WebSocket /ws ◀───────────────────    wshub.js     book/trade/fill/gold pushes
                                           game.js      cast rolls, rods, crew, offline catch-up
                                           market.js    order book, matching, escrow, fees
                                           bots.js      5s liquidity loop (runs with 0 players)
                                           gamedata.js  static content (species/rods/economy)
                                           db.js        SQLite (WAL), schema
```

## How the hard requirements landed
- **Server-authoritative state** — gold, inventory, orders, cast cooldown (`players.next_cast_at`), and fisherman clocks live only in SQLite; the client renders API responses. Order placement escrows gold/fish up front; every mutation is a synchronous transaction.
- **Real-time market** — every fill/book change broadcasts over `/ws` (authenticated at upgrade; unauthenticated sockets are refused). Disconnects never cancel resting orders; clients resync `/api/state` on reconnect.
- **Offline simulation** — *lazy catch-up*: `processPlayer()` replays each fisherman's timeline (45s catch events interleaved with hourly wage charges, 8h accumulation cap, idle-on-nonpayment) at the top of every authenticated request and every 30s for connected players. Bots are the one continuously-ticking loop (1s scheduler, desynced per-bot periods), so the market moves with nobody online.
- **Matching consistency** — better-sqlite3 is synchronous single-writer: matching transactions cannot interleave. Concurrency question closed by construction ([[2026-07-10-mvp-build-choices]]).

## Boundaries & flow notes
- Auth flow: register/login → server session token (httpOnly cookie, Bearer also accepted for tools/tests).
- Rate limits: 12 orders / 10s per player; cast enforced by cooldown timestamp.
- Deployment target: still unchosen — runs anywhere Node 20 runs; single process + one SQLite file.

## Related
- [[Stack]]
- [[Data-Model]]
- [[Accounts-Persistence]]
- [[Market]]
