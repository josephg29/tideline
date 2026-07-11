# 🎣 Tideline

Web-based idle/incremental fishing tycoon: cast for luck-based catches, upgrade
personality-distinct rods, hire fishermen who work while you're offline, and trade
every fish on a live order-book market with scripted bot liquidity.

Built from the design vault in `../brain/` (see `brain/Home.md`).

## Run it

```bash
npm install          # installs server + client workspaces
npm run build        # builds the client
npm start            # serves game + API + WebSockets on http://localhost:4000
```

Development (hot reload, client on :5173 proxying to the API on :4000):

```bash
npm run dev
```

The SQLite database lives at `server/data/tideline.db` (created on first boot,
liquidity bots seed the market within seconds). Delete it for a fresh world.

End-to-end tests (43 checks covering auth, casting, escrow/fees, wash-trade guard,
offline catch-up + 8h cap, wage nonpayment, and the bot-liquidity success criterion)
run against a live server:

```bash
npm start          # in one terminal
npm run test:e2e   # in another (takes ~1 min; waits on a real bot fill)
```

## What's inside

| Piece | Where | Notes |
|---|---|---|
| Game content & balance | `server/src/gamedata.js` | species, rods/catch tables, wages, economy constants |
| Auth & sessions | `server/src/auth.js` | email + password (scrypt), server-authoritative |
| Fishing / rods / crew | `server/src/game.js` | cast rolls, offline catch-up (8h cap), hourly wage ticks |
| Market engine | `server/src/market.js` | order book, price-time matching, escrow, 2% seller fee, wash-trade guard |
| Liquidity bots | `server/src/bots.js` | 9 archetypes (makers, fleet, chef, spec, retail, swing, whale), per-species regimes, private valuation ranges |
| Live updates | `server/src/wshub.js` | WebSocket pushes: book, trades, fills, gold |
| Client | `client/src/` | React + Vite; isometric voxel dock diorama (canvas), one-screen dashboard (cast / quick-sell / crew / movers), price-tape marquee, candlestick chart |

## Server-authoritative by design

Gold, inventory, cast cooldowns, orders, and fisherman timers all live on the
server; the client is a view. Cast cooldowns and order rate limits are enforced
server-side. Market prices come only from actual trades.
