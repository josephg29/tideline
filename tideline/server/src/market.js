// Order-book market engine. Price-time priority, partial fills, escrowed funds.
//
// Invariants this file protects (the economy depends on them):
//  - Placing a buy escrows price*qty gold; placing a sell escrows the fish.
//  - Fills release escrow exactly once; cancels refund the unfilled remainder.
//  - Sellers pay a 2% fee on proceeds (gold sink). Buyers pay their limit at most;
//    price improvement is refunded per fill.
//  - Humans can never trade with themselves (wash-trade guard).
//  - Bots (is_bot=1) have infinite gold/fish: no escrow or balance mutations.
//
// All mutation happens inside better-sqlite3 transactions (synchronous), so the
// matching engine is serialized by construction — no concurrent-order races.

import { EventEmitter } from 'node:events';
import { db, nowMs } from './db.js';
import { SPECIES, ECON, MARKET } from './gamedata.js';
import { ApiError } from './auth.js';

export const marketEvents = new EventEmitter();

const MAX_PRICE = 1_000_000_000;

const getPlayer = db.prepare('SELECT * FROM players WHERE id = ?');
const getInv = db.prepare('SELECT qty FROM inventory WHERE player_id = ? AND species = ?');
const upsertInv = db.prepare(`
  INSERT INTO inventory (player_id, species, qty) VALUES (?, ?, ?)
  ON CONFLICT (player_id, species) DO UPDATE SET qty = qty + excluded.qty
`);
const addGold = db.prepare('UPDATE players SET gold = gold + ? WHERE id = ?');

export function refPrice(species) {
  const row = db.prepare('SELECT last_price FROM market_state WHERE species = ?').get(species);
  return row?.last_price ?? SPECIES[species].base;
}

export function instantSellPrice(species) {
  if (species === 'junk') return ECON.junkValue;
  return Math.max(1, Math.floor(refPrice(species) * ECON.instantSellRate));
}

export function getBook(species, depth = 5) {
  const bids = db.prepare(`
    SELECT price, SUM(qty - filled) AS q FROM orders
    WHERE species = ? AND side = 'buy' AND status = 'open'
    GROUP BY price ORDER BY price DESC LIMIT ?
  `).all(species, depth);
  const asks = db.prepare(`
    SELECT price, SUM(qty - filled) AS q FROM orders
    WHERE species = ? AND side = 'sell' AND status = 'open'
    GROUP BY price ORDER BY price ASC LIMIT ?
  `).all(species, depth);
  return {
    bids: bids.map((r) => [r.price, r.q]),
    asks: asks.map((r) => [r.price, r.q]),
  };
}

export function recentTrades(species, limit = 15) {
  return db.prepare(
    'SELECT price, qty, ts FROM trades WHERE species = ? ORDER BY ts DESC, id DESC LIMIT ?'
  ).all(species, limit);
}

export function candles(species, bucketMs = 60_000, limit = 60) {
  const since = nowMs() - bucketMs * limit;
  const rows = db.prepare(
    'SELECT price, qty, ts FROM trades WHERE species = ? AND ts >= ? ORDER BY ts ASC, id ASC'
  ).all(species, since);
  const buckets = new Map();
  for (const r of rows) {
    const t = Math.floor(r.ts / bucketMs) * bucketMs;
    const b = buckets.get(t);
    if (!b) buckets.set(t, { t, o: r.price, h: r.price, l: r.price, c: r.price, v: r.qty });
    else {
      b.h = Math.max(b.h, r.price);
      b.l = Math.min(b.l, r.price);
      b.c = r.price;
      b.v += r.qty;
    }
  }
  return [...buckets.values()];
}

export function marketSummary() {
  const out = {};
  const cutoff = nowMs() - 30 * 60_000;
  for (const sp of Object.values(SPECIES)) {
    const last = refPrice(sp.id);
    const oldRow = db.prepare(
      'SELECT price FROM trades WHERE species = ? AND ts <= ? ORDER BY ts DESC, id DESC LIMIT 1'
    ).get(sp.id, cutoff)
      ?? db.prepare('SELECT price FROM trades WHERE species = ? ORDER BY ts ASC, id ASC LIMIT 1').get(sp.id);
    const anchor = oldRow?.price ?? sp.base;
    const book = getBook(sp.id, 1);
    out[sp.id] = {
      last,
      changePct: anchor > 0 ? ((last - anchor) / anchor) * 100 : 0,
      bestBid: book.bids[0]?.[0] ?? null,
      bestAsk: book.asks[0]?.[0] ?? null,
      instant: instantSellPrice(sp.id),
    };
  }
  return out;
}

export function myOrders(playerId) {
  return db.prepare(`
    SELECT id, species, side, price, qty, filled, created_at FROM orders
    WHERE player_id = ? AND status = 'open' ORDER BY created_at DESC
  `).all(playerId);
}

// --- order placement & matching -------------------------------------------

// Per-player sliding-window rate limit on order placement (anti-script throttle).
const orderTimestamps = new Map();
function checkOrderRate(playerId) {
  const now = nowMs();
  const { count, windowMs } = MARKET.orderRateLimit;
  const list = (orderTimestamps.get(playerId) || []).filter((t) => now - t < windowMs);
  if (list.length >= count) throw new ApiError(429, 'Slow down — too many orders at once.');
  list.push(now);
  orderTimestamps.set(playerId, list);
}

const txPlaceOrder = db.transaction((playerId, species, side, price, qty, opts) => {
  const player = getPlayer.get(playerId);
  const isBot = !!player.is_bot;
  const now = nowMs();
  const events = [];

  if (!isBot) {
    // Wash-trade guard: reject any order that would cross the player's own resting order.
    const cross = side === 'buy'
      ? db.prepare(`SELECT 1 FROM orders WHERE species = ? AND side = 'sell' AND status = 'open' AND player_id = ? AND price <= ?`).get(species, playerId, price)
      : db.prepare(`SELECT 1 FROM orders WHERE species = ? AND side = 'buy' AND status = 'open' AND player_id = ? AND price >= ?`).get(species, playerId, price);
    if (cross) throw new ApiError(400, 'That order would trade against your own open order.');

    // Escrow.
    if (side === 'buy') {
      const cost = price * qty;
      if (player.gold < cost) throw new ApiError(400, `Not enough gold — that order needs ${cost.toLocaleString()}.`);
      addGold.run(-cost, playerId);
    } else {
      const inv = getInv.get(playerId, species);
      if (!inv || inv.qty < qty) throw new ApiError(400, 'You don\'t have that many fish.');
      upsertInv.run(playerId, species, -qty);
    }
  }

  const { lastInsertRowid } = db.prepare(
    'INSERT INTO orders (player_id, species, side, price, qty, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(playerId, species, side, price, qty, now);
  const orderId = Number(lastInsertRowid);

  let remaining = qty;
  while (remaining > 0) {
    const best = side === 'buy'
      ? db.prepare(`
          SELECT o.*, p.is_bot AS maker_is_bot FROM orders o JOIN players p ON p.id = o.player_id
          WHERE o.species = ? AND o.side = 'sell' AND o.status = 'open' AND o.price <= ? AND o.player_id != ?
          ORDER BY o.price ASC, o.id ASC LIMIT 1
        `).get(species, price, playerId)
      : db.prepare(`
          SELECT o.*, p.is_bot AS maker_is_bot FROM orders o JOIN players p ON p.id = o.player_id
          WHERE o.species = ? AND o.side = 'buy' AND o.status = 'open' AND o.price >= ? AND o.player_id != ?
          ORDER BY o.price DESC, o.id ASC LIMIT 1
        `).get(species, price, playerId);
    if (!best) break;

    const fillQty = Math.min(remaining, best.qty - best.filled);
    const execPrice = best.price; // maker's price
    const proceeds = execPrice * fillQty;

    const buyerId = side === 'buy' ? playerId : best.player_id;
    const sellerId = side === 'buy' ? best.player_id : playerId;
    const buyerIsBot = side === 'buy' ? isBot : !!best.maker_is_bot;
    const sellerIsBot = side === 'buy' ? !!best.maker_is_bot : isBot;
    const fee = sellerIsBot ? 0 : Math.floor(proceeds * ECON.feeRate);

    // Settle buyer: receives fish; taker-buyer gets price improvement refunded.
    if (!buyerIsBot) {
      upsertInv.run(buyerId, species, fillQty);
      if (side === 'buy' && execPrice < price) addGold.run((price - execPrice) * fillQty, buyerId);
    }
    // Settle seller: receives proceeds minus fee (escrowed fish already deducted).
    if (!sellerIsBot) addGold.run(proceeds - fee, sellerId);

    db.prepare('UPDATE orders SET filled = filled + ?, status = CASE WHEN filled + ? >= qty THEN \'filled\' ELSE status END WHERE id = ?')
      .run(fillQty, fillQty, best.id);
    remaining -= fillQty;
    db.prepare('UPDATE orders SET filled = filled + ?, status = CASE WHEN filled + ? >= qty THEN \'filled\' ELSE status END WHERE id = ?')
      .run(fillQty, fillQty, orderId);

    db.prepare('INSERT INTO trades (species, price, qty, buyer_id, seller_id, fee, ts) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(species, execPrice, fillQty, buyerId, sellerId, fee, now);
    db.prepare('UPDATE market_state SET last_price = ? WHERE species = ?').run(execPrice, species);

    events.push({ type: 'trade', species, price: execPrice, qty: fillQty, ts: now });
    if (!buyerIsBot) events.push({ type: 'fill', playerId: buyerId, species, side: 'buy', price: execPrice, qty: fillQty });
    if (!sellerIsBot) events.push({ type: 'fill', playerId: sellerId, species, side: 'sell', price: execPrice, qty: fillQty });
  }

  // Immediate-or-cancel (bot market orders): cancel the unfilled remainder.
  if (remaining > 0 && opts.ioc) {
    db.prepare('UPDATE orders SET status = \'canceled\' WHERE id = ? AND status = \'open\'').run(orderId);
    if (!isBot) {
      if (side === 'buy') addGold.run(price * remaining, playerId);
      else upsertInv.run(playerId, species, remaining);
    }
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  return { order, events };
});

export function placeOrder(playerId, species, side, price, qty, opts = {}) {
  if (!SPECIES[species]) throw new ApiError(400, 'Unknown species.');
  if (side !== 'buy' && side !== 'sell') throw new ApiError(400, 'Side must be buy or sell.');
  price = Math.floor(Number(price));
  qty = Math.floor(Number(qty));
  if (!Number.isFinite(price) || price < 1 || price > MAX_PRICE) throw new ApiError(400, 'Price must be at least 1 gold.');
  if (!Number.isFinite(qty) || qty < 1 || qty > 10_000) throw new ApiError(400, 'Quantity must be between 1 and 10,000.');
  if (!opts.skipRateLimit) checkOrderRate(playerId);

  const { order, events } = txPlaceOrder(playerId, species, side, price, qty, opts);
  emitAll(species, events);
  return order;
}

// Bot-only: cross the book immediately for up to qty, cancel the rest.
export function botMarketOrder(botId, species, side, qty) {
  const price = side === 'buy' ? MAX_PRICE : 1;
  const { order, events } = txPlaceOrder(botId, species, side, price, qty, { ioc: true, skipRateLimit: true });
  emitAll(species, events);
  return order;
}

const txCancel = db.transaction((playerId, orderId) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order || order.player_id !== playerId) throw new ApiError(404, 'Order not found.');
  if (order.status !== 'open') throw new ApiError(400, 'Order is no longer open.');
  db.prepare('UPDATE orders SET status = \'canceled\' WHERE id = ?').run(orderId);
  const player = getPlayer.get(playerId);
  if (!player.is_bot) {
    const remainder = order.qty - order.filled;
    if (order.side === 'buy') addGold.run(order.price * remainder, playerId);
    else upsertInv.run(playerId, order.species, remainder);
  }
  return order;
});

export function cancelOrder(playerId, orderId) {
  const order = txCancel(playerId, orderId);
  emitAll(order.species, []);
  return order;
}

// Instant-sell to the NPC buyer — fallback liquidity, bypasses the book entirely.
const txInstantSell = db.transaction((playerId, species, qty) => {
  const inv = getInv.get(playerId, species);
  if (!inv || inv.qty < qty) throw new ApiError(400, 'You don\'t have that many.');
  const unit = instantSellPrice(species);
  const gold = unit * qty;
  upsertInv.run(playerId, species, -qty);
  addGold.run(gold, playerId);
  return { unit, gold };
});

export function instantSell(playerId, species, qty) {
  qty = Math.floor(Number(qty));
  if (species !== 'junk' && !SPECIES[species]) throw new ApiError(400, 'Unknown species.');
  if (!Number.isFinite(qty) || qty < 1) throw new ApiError(400, 'Nothing to sell.');
  return txInstantSell(playerId, species, qty);
}

function emitAll(species, events) {
  for (const ev of events) marketEvents.emit(ev.type, ev);
  marketEvents.emit('book', { species, book: getBook(species) });
}
