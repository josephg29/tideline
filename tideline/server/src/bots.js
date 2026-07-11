// Scripted market liquidity bots (NOT the deferred AI/LLM traders — see
// brain/06-Decisions/2026-07-10-defer-ai-market-traders.md).
//
// Two bot accounts so the noise trader can legally trade against the market
// maker's ladder — bot-vs-bot prints keep every chart moving even with zero
// humans online (a hard requirement from Success-Criteria).
//
//  - Marketmaker Mo: maintains a resting ladder of bids/asks around a per-species
//    "fair value" that random-walks with mean reversion toward the species base.
//  - Drifter Dan: fires immediate-or-cancel market orders that cross the spread,
//    printing trades and filling reasonably-priced player orders.

import { db, nowMs } from './db.js';
import { SPECIES, MARKET } from './gamedata.js';
import { placeOrder, botMarketOrder, cancelOrder, refPrice } from './market.js';

let makerBotId = null;
let noiseBotId = null;

function ensureBot(email, name) {
  const existing = db.prepare('SELECT id FROM players WHERE email = ?').get(email);
  if (existing) return existing.id;
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO players (email, name, pass_hash, gold, is_bot, created_at) VALUES (?, ?, NULL, 0, 1, ?)'
  ).run(email, name, nowMs());
  return Number(lastInsertRowid);
}

export function initBots() {
  makerBotId = ensureBot('maker@bots.tideline', 'Marketmaker Mo');
  noiseBotId = ensureBot('noise@bots.tideline', 'Drifter Dan');
}

// Approximately-gaussian noise in [-1, 1] (sum of three uniforms).
function gauss() {
  return (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
}

function tickSpecies(sp) {
  const state = db.prepare('SELECT * FROM market_state WHERE species = ?').get(sp.id);
  let fair = state.fair;

  // Random walk with mean reversion toward base, clamped.
  fair += fair * gauss() * MARKET.fairDriftSigma + (sp.base - fair) * MARKET.meanReversion;
  const [lo, hi] = MARKET.fairClamp;
  fair = Math.min(sp.base * hi, Math.max(sp.base * lo, fair));
  db.prepare('UPDATE market_state SET fair = ? WHERE species = ?').run(fair, sp.id);

  // Cancel maker orders that drifted too far from fair.
  const makerOrders = db.prepare(
    "SELECT id, side, price FROM orders WHERE player_id = ? AND species = ? AND status = 'open'"
  ).all(makerBotId, sp.id);
  for (const o of makerOrders) {
    if (Math.abs(o.price / fair - 1) > MARKET.staleBandPct) {
      try { cancelOrder(makerBotId, o.id); } catch { /* already gone */ }
    }
  }

  // Replenish the ladder: up to N resting orders per side at offset rungs.
  const open = db.prepare(
    "SELECT side, COUNT(*) AS n FROM orders WHERE player_id = ? AND species = ? AND status = 'open' GROUP BY side"
  ).all(makerBotId, sp.id);
  const counts = { buy: 0, sell: 0 };
  for (const r of open) counts[r.side] = r.n;

  const qty = () => MARKET.ladderQtyMin + Math.floor(Math.random() * (MARKET.ladderQtyMax - MARKET.ladderQtyMin + 1));
  for (let i = 0; i < MARKET.ladderMaxPerSide; i++) {
    if (counts.buy + i < MARKET.ladderMaxPerSide) {
      const price = Math.max(1, Math.floor(fair * MARKET.ladderBuyOffsets[i]));
      try { placeOrder(makerBotId, sp.id, 'buy', price, qty(), { skipRateLimit: true }); } catch { /* ignore */ }
    }
    if (counts.sell + i < MARKET.ladderMaxPerSide) {
      const price = Math.max(2, Math.ceil(fair * MARKET.ladderSellOffsets[i]));
      try { placeOrder(makerBotId, sp.id, 'sell', price, qty(), { skipRateLimit: true }); } catch { /* ignore */ }
    }
  }

  // Noise trade: cross the spread now and then so the tape always moves.
  if (Math.random() < MARKET.noiseTradeChance) {
    const last = refPrice(sp.id);
    // Slight pull toward fair: trading pressure pushes an overpriced fish down.
    const sellBias = Math.min(0.25, Math.max(-0.25, ((last - fair) / fair) * 2));
    const side = Math.random() < 0.5 + sellBias ? 'sell' : 'buy';
    const q = 1 + Math.floor(Math.random() * MARKET.noiseQtyMax);
    try { botMarketOrder(noiseBotId, sp.id, side, q); } catch { /* ignore */ }
  }
}

export function botTick() {
  for (const sp of Object.values(SPECIES)) {
    try {
      tickSpecies(sp);
    } catch (err) {
      console.error(`[bots] tick failed for ${sp.id}:`, err.message);
    }
  }
}

export function startBots() {
  initBots();
  botTick(); // seed the books synchronously at boot — no empty market on first paint
  setInterval(botTick, MARKET.botTickMs).unref();
}
