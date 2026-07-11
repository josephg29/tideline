---
tags: [tech]
status: spec'd
---

# Data Model

As built — schema lives in `tideline/server/src/db.js` (SQLite, WAL). Static reference data (species, rods, catch tables, wages) is code in `gamedata.js`, not rows — it ships with the server and the client fetches a read-only copy via `/api/gamedata`.

| Table | Purpose / key fields |
|---|---|
| `players` | auth identity + `gold`, `equipped_rod`, `next_cast_at` (server-side cast cooldown), `is_bot` flag (liquidity bots are players so orders/trades stay uniform) |
| `sessions` | token → player, 30-day expiry |
| `player_rods` | (player, line) → `tier` — **tier mutated in place** (resolved open question) |
| `inventory` | (player, species) → qty; `junk` is a pseudo-species row |
| `fishermen` | `rod_line`, `status` (active/idle), `auto_sell`, and the three clocks: `next_catch_at`, `paid_until`, `last_processed` (offline catch-up + 8h cap live off these) |
| `orders` | player, species, side, price, `qty`/`filled`, status (open/filled/canceled) — the order book is just `status='open'` |
| `trades` | matched fills: price, qty, buyer/seller, `fee` taken — feeds candles & reference price |
| `market_state` | per species: bot `fair` value + `last_price` (reference price = last trade, else base) |

## Resolved open questions
- ~~Rod tiers: rows vs mutated field~~ → single row per line, tier field mutated.
- ~~Trade retention~~ → store every trade raw; 1-minute OHLC candles are computed on read from a 60-minute window. Roll-up/pruning becomes worthwhile only post-MVP.

## Related
- [[Architecture]]
- [[Market]]
- [[Accounts-Persistence]]
