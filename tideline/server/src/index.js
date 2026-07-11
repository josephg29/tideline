import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { db, nowMs } from './db.js';
import {
  ApiError, createPlayer, login, createSession, destroySession,
  requireAuth, setSessionCookie, clearSessionCookie, tokenFromRequest,
} from './auth.js';
import {
  processPlayer, getState, doCast, buyRod, upgradeRod, equipRod,
  hireFisherman, assignRod, setAutoSell, payFisherman, getPlayer,
} from './game.js';
import {
  marketEvents, getBook, recentTrades, candles, marketSummary,
  myOrders, placeOrder, cancelOrder, instantSell,
} from './market.js';
import { publicGamedata, SPECIES } from './gamedata.js';
import { startBots } from './bots.js';
import { attachWs, sendTo, broadcast, connectedPlayerIds } from './wshub.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4000;
const app = express();
app.use(express.json());

const wrap = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (err instanceof ApiError) return res.status(err.status).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server.' });
  }
};

// A "while you were away" report is only interesting after a real absence.
const AWAY_REPORT_MIN_MS = 10 * 60_000;

function syncAndState(playerId) {
  const report = processPlayer(playerId);
  const hasActivity = Object.keys(report.catches).length > 0 || report.wagesPaid > 0 || report.idled.length > 0;
  const away = report.elapsedMs >= AWAY_REPORT_MIN_MS && hasActivity ? report : null;
  return getState(playerId, away);
}

// --- auth ---------------------------------------------------------------

app.post('/api/register', wrap((req, res) => {
  const { email, password, name } = req.body || {};
  const playerId = createPlayer(email, password, name);
  const token = createSession(playerId);
  setSessionCookie(res, token);
  res.json({ ok: true, token, state: getState(playerId) });
}));

app.post('/api/login', wrap((req, res) => {
  const { email, password } = req.body || {};
  const playerId = login(email, password);
  const token = createSession(playerId);
  setSessionCookie(res, token);
  res.json({ ok: true, token, state: syncAndState(playerId) });
}));

app.post('/api/logout', wrap((req, res) => {
  destroySession(tokenFromRequest(req));
  clearSessionCookie(res);
  res.json({ ok: true });
}));

// --- game data & player state --------------------------------------------

app.get('/api/gamedata', wrap((req, res) => res.json(publicGamedata())));

app.get('/api/state', requireAuth, wrap((req, res) => {
  res.json(syncAndState(req.playerId));
}));

app.post('/api/cast', requireAuth, wrap((req, res) => {
  processPlayer(req.playerId);
  const result = doCast(req.playerId);
  res.json({ ...result, gold: getPlayer(req.playerId).gold });
}));

// --- rods ------------------------------------------------------------------

app.post('/api/rods/buy', requireAuth, wrap((req, res) => {
  processPlayer(req.playerId);
  buyRod(req.playerId, req.body?.line);
  res.json(getState(req.playerId));
}));

app.post('/api/rods/upgrade', requireAuth, wrap((req, res) => {
  processPlayer(req.playerId);
  upgradeRod(req.playerId, req.body?.line);
  res.json(getState(req.playerId));
}));

app.post('/api/rods/equip', requireAuth, wrap((req, res) => {
  equipRod(req.playerId, req.body?.line);
  res.json(getState(req.playerId));
}));

// --- fishermen ----------------------------------------------------------------

app.post('/api/fishermen/hire', requireAuth, wrap((req, res) => {
  processPlayer(req.playerId);
  hireFisherman(req.playerId, req.body?.rodLine);
  res.json(getState(req.playerId));
}));

app.post('/api/fishermen/:id/assign', requireAuth, wrap((req, res) => {
  processPlayer(req.playerId);
  assignRod(req.playerId, Number(req.params.id), req.body?.rodLine);
  res.json(getState(req.playerId));
}));

app.post('/api/fishermen/:id/autosell', requireAuth, wrap((req, res) => {
  processPlayer(req.playerId);
  setAutoSell(req.playerId, Number(req.params.id), !!req.body?.enabled);
  res.json(getState(req.playerId));
}));

app.post('/api/fishermen/:id/pay', requireAuth, wrap((req, res) => {
  processPlayer(req.playerId);
  payFisherman(req.playerId, Number(req.params.id));
  res.json(getState(req.playerId));
}));

// --- market -------------------------------------------------------------------

app.get('/api/market/summary', requireAuth, wrap((req, res) => {
  res.json(marketSummary());
}));

app.get('/api/market/:species', requireAuth, wrap((req, res) => {
  const sp = req.params.species;
  if (!SPECIES[sp]) throw new ApiError(404, 'Unknown species.');
  res.json({
    book: getBook(sp),
    trades: recentTrades(sp),
    candles: candles(sp),
  });
}));

app.post('/api/instant-sell', requireAuth, wrap((req, res) => {
  processPlayer(req.playerId);
  const { species, qty } = req.body || {};
  const result = instantSell(req.playerId, species, qty);
  res.json({ ...result, state: getState(req.playerId) });
}));

app.get('/api/orders/mine', requireAuth, wrap((req, res) => {
  res.json(myOrders(req.playerId));
}));

app.post('/api/orders', requireAuth, wrap((req, res) => {
  processPlayer(req.playerId);
  const { species, side, price, qty } = req.body || {};
  const order = placeOrder(req.playerId, species, side, price, qty);
  res.json({ order, state: getState(req.playerId) });
}));

app.post('/api/orders/:id/cancel', requireAuth, wrap((req, res) => {
  cancelOrder(req.playerId, Number(req.params.id));
  res.json(getState(req.playerId));
}));

// --- static client (production build) -----------------------------------------

const distDir = join(__dirname, '..', '..', 'client', 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api|ws).*/, (req, res) => res.sendFile(join(distDir, 'index.html')));
}

// --- wire it up ------------------------------------------------------------------

const server = createServer(app);
attachWs(server);

marketEvents.on('trade', (ev) => broadcast({ t: 'trade', species: ev.species, price: ev.price, qty: ev.qty, ts: ev.ts }));
marketEvents.on('book', (ev) => broadcast({ t: 'book', species: ev.species, book: ev.book }));
marketEvents.on('fill', (ev) => {
  sendTo(ev.playerId, { t: 'fill', species: ev.species, side: ev.side, price: ev.price, qty: ev.qty });
  sendTo(ev.playerId, { t: 'gold', gold: getPlayer(ev.playerId).gold });
});

// Keep connected players' fishermen ticking so catches appear near-live and
// the 8h offline cap only ever applies to genuinely offline time.
setInterval(() => {
  for (const playerId of connectedPlayerIds()) {
    try {
      const report = processPlayer(playerId);
      if (Object.keys(report.catches).length > 0 || report.wagesPaid > 0 || report.idled.length > 0) {
        sendTo(playerId, { t: 'sync' });
      }
    } catch (err) {
      console.error('[tick] processPlayer failed:', err.message);
    }
  }
}, 30_000).unref();

startBots();

server.listen(PORT, () => {
  console.log(`Tideline server on http://localhost:${PORT} (db: ${db.name})`);
});
