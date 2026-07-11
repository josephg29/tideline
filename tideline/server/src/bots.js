// Scripted market liquidity bots (NOT the deferred AI/LLM traders — see
// brain/06-Decisions/2026-07-10-defer-ai-market-traders.md).
//
// Goal: a market that *feels* traded — not a fixed ±3/7/12% ladder you can
// solve — while still seeding cold-start liquidity and filling fair-value
// player sells within a reasonable window (Success-Criteria).
//
// Architecture
//  1. Per-species FAIR distance-walks under a REGIME (range / trend / vol / shock).
//  2. Several ARCHETYPE accounts, each with its own private valuation range,
//     species focus, size band, cadence, and action mix.
//  3. Master scheduler (~1s) only runs bots whose next-action timer is due,
//     so you never see synchronised parade ticks.
//  4. Makers deliberately leave holes (skip rungs, partial restock) so spreads
//     and depth actually move; whales and fleets can shove mid for a while.

import { db, nowMs } from './db.js';
import { SPECIES, MARKET } from './gamedata.js';
import { placeOrder, botMarketOrder, cancelOrder, refPrice, getBook } from './market.js';

// --- registry -----------------------------------------------------------------

/** @typedef {'mm' | 'fisher' | 'chef' | 'spec' | 'retail' | 'whale' | 'swing'} Role */

/**
 * Each bot is a full player row (is_bot=1) so orders/trades stay uniform.
 * `biasRange` = private valuation as multiple of shared fair, slow-walked.
 * `speciesBias` weights which species they care about (missing = 1.0).
 */
const BOT_DEFS = [
  {
    key: 'harbor',
    email: 'harbor@bots.tideline',
    name: 'Harbor House',
    role: 'mm',
    // Tight maker — nicks inside the spread, small size, high turnover.
    biasRange: [0.97, 1.03],
    halfSpread: [0.008, 0.025],
    levels: [1, 2],
    qty: [1, 4],
    stalePct: 0.07,
    periodMs: [2500, 5500],
    cancelChance: 0.35,
    skipLevelChance: 0.25,
    coverage: 0.85, // fraction of species this tick may touch
  },
  {
    key: 'bulk',
    email: 'bulk@bots.tideline',
    name: 'Bulk Bait Co',
    role: 'mm',
    // Deep maker — wider book wall, bigger size, slower.
    biasRange: [0.92, 1.08],
    halfSpread: [0.03, 0.08],
    levels: [2, 4],
    qty: [4, 14],
    stalePct: 0.18,
    periodMs: [6000, 14000],
    cancelChance: 0.2,
    skipLevelChance: 0.4,
    coverage: 1.0,
  },
  {
    key: 'wharf',
    email: 'wharf@bots.tideline',
    name: 'Wharf Wholesaler',
    role: 'mm',
    // Asymmetric shelves — sometimes top-heavy bids, sometimes heavy offers.
    biasRange: [0.9, 1.1],
    halfSpread: [0.02, 0.06],
    levels: [1, 3],
    qty: [2, 9],
    stalePct: 0.14,
    periodMs: [5000, 11000],
    cancelChance: 0.3,
    skipLevelChance: 0.35,
    coverage: 0.7,
    asymmetric: true,
  },
  {
    key: 'fleet',
    email: 'fleet@bots.tideline',
    name: 'Fleet Skipper',
    role: 'fisher',
    // Net seller — "boats coming in." Dumps into strength, posts ask walls.
    biasRange: [0.88, 1.05],
    periodMs: [4000, 9000],
    qty: [2, 10],
    sellBias: 0.72,
    coverage: 0.8,
    speciesBias: {
      dock_minnow: 1.4, gray_mullet: 1.3, tide_sardine: 1.4,
      brackish_bass: 1.1, copper_snapper: 1.0, moonlit_mackerel: 0.9,
      silver_kingfish: 0.6, ghost_eel: 0.5,
      sunken_emperor: 0.25, sweetfin_sovereign: 0.2,
    },
  },
  {
    key: 'chef',
    email: 'chef@bots.tideline',
    name: 'Dockside Chef',
    role: 'chef',
    // Net buyer — kitchen demand. Prefers uncommon/rare, posts steady bids.
    biasRange: [0.95, 1.12],
    periodMs: [3000, 8000],
    qty: [1, 6],
    buyBias: 0.78,
    coverage: 0.9,
    speciesBias: {
      dock_minnow: 0.6, gray_mullet: 0.7, tide_sardine: 0.8,
      brackish_bass: 1.3, copper_snapper: 1.4, moonlit_mackerel: 1.5,
      silver_kingfish: 1.3, ghost_eel: 1.2,
      sunken_emperor: 0.9, sweetfin_sovereign: 0.8,
    },
  },
  {
    key: 'spec',
    email: 'spec@bots.tideline',
    name: 'Tide Speculator',
    role: 'spec',
    // Momentum chaser — amplifies short-term moves, OTC risk.
    biasRange: [0.85, 1.15],
    periodMs: [3000, 8000],
    qty: [1, 5],
    coverage: 0.55,
  },
  {
    key: 'scatter',
    email: 'scatter@bots.tideline',
    name: 'Pier Scatter',
    role: 'retail',
    // Retail noise — random small crosses + occasional stray limits.
    biasRange: [0.85, 1.15],
    periodMs: [2000, 5000],
    qty: [1, 3],
    coverage: 1.0,
  },
  {
    key: 'swing',
    email: 'swing@bots.tideline',
    name: 'Swing Trader Sy',
    role: 'swing',
    // Mean-reversion trader — fades extremes vs base, posts patient limits.
    biasRange: [0.94, 1.06],
    periodMs: [8000, 18000],
    qty: [2, 7],
    coverage: 0.6,
  },
  {
    key: 'consortium',
    email: 'whale@bots.tideline',
    name: 'The Consortium',
    role: 'whale',
    // Rare beast. Big IOC or resting walls that shove mid for minutes.
    biasRange: [0.75, 1.25],
    periodMs: [20000, 55000],
    qty: [8, 28],
    coverage: 0.35,
  },
];

/** @type {Map<string, { id: number, def: typeof BOT_DEFS[0], bias: Map<string, number>, nextAt: number }>} */
const bots = new Map();

/** @type {Map<string, { regime: string, until: number, momentum: number }>} */
const regimes = new Map();

// --- rng helpers --------------------------------------------------------------

function rand() { return Math.random(); }
function randBetween(a, b) { return a + rand() * (b - a); }
function randInt(a, b) { return a + Math.floor(rand() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(rand() * arr.length)]; }
function chance(p) { return rand() < p; }
// Approx-gaussian in ~[-1, 1].
function gauss() { return (rand() + rand() + rand()) / 1.5 - 1; }

function ensureBot(email, name) {
  const existing = db.prepare('SELECT id FROM players WHERE email = ?').get(email);
  if (existing) return existing.id;
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO players (email, name, pass_hash, gold, is_bot, created_at) VALUES (?, ?, NULL, 0, 1, ?)'
  ).run(email, name, nowMs());
  return Number(lastInsertRowid);
}

export function initBots() {
  for (const def of BOT_DEFS) {
    const id = ensureBot(def.email, def.name);
    const bias = new Map();
    for (const sp of Object.values(SPECIES)) {
      bias.set(sp.id, randBetween(def.biasRange[0], def.biasRange[1]));
    }
    bots.set(def.key, {
      id,
      def,
      bias,
      nextAt: nowMs() + randBetween(0, def.periodMs[1]),
    });
  }
  for (const sp of Object.values(SPECIES)) {
    regimes.set(sp.id, rollRegime(null));
  }
}

// --- shared fair + regime -----------------------------------------------------

const REGIME_TABLE = [
  { name: 'range', weight: 38, dwell: [45_000, 180_000], drift: 0.004, rev: 0.03, mom: 0 },
  { name: 'trend_up', weight: 16, dwell: [30_000, 120_000], drift: 0.01, rev: 0.008, mom: 0.012 },
  { name: 'trend_down', weight: 16, dwell: [30_000, 120_000], drift: 0.01, rev: 0.008, mom: -0.012 },
  { name: 'volatile', weight: 18, dwell: [25_000, 90_000], drift: 0.022, rev: 0.015, mom: 0 },
  { name: 'shock', weight: 12, dwell: [12_000, 40_000], drift: 0.04, rev: 0.05, mom: 0 },
];

function rollRegime(prev) {
  // Soft anti-repeat so the tape changes modes.
  let pool = REGIME_TABLE;
  if (prev) pool = REGIME_TABLE.filter((r) => r.name !== prev || chance(0.25));
  const total = pool.reduce((s, r) => s + r.weight, 0);
  let roll = rand() * total;
  let chosen = pool[0];
  for (const r of pool) {
    roll -= r.weight;
    if (roll <= 0) { chosen = r; break; }
  }
  // Shock lands as a directional punch once, then rebounds into range-like dwell.
  const momentum = chosen.name === 'shock'
    ? (chance(0.5) ? 1 : -1) * randBetween(0.04, 0.14)
    : chosen.mom * randBetween(0.5, 1.5);
  return {
    regime: chosen.name,
    until: nowMs() + randBetween(chosen.dwell[0], chosen.dwell[1]),
    momentum,
    drift: chosen.drift,
    rev: chosen.rev,
  };
}

function advanceFair(sp) {
  let reg = regimes.get(sp.id);
  if (!reg || nowMs() >= reg.until) {
    reg = rollRegime(reg?.regime ?? null);
    regimes.set(sp.id, reg);
  }

  const row = db.prepare('SELECT fair FROM market_state WHERE species = ?').get(sp.id);
  let fair = row.fair;

  // Regime motion + soft mean reversion + rare residual shock residue.
  fair += fair * gauss() * reg.drift;
  fair += fair * reg.momentum * 0.15;
  fair += (sp.base - fair) * reg.rev;

  // Absorb book pressure: if tape runs away from fair, fair follows a little.
  const last = refPrice(sp.id);
  if (last > 0) fair += (last - fair) * 0.04;

  const [lo, hi] = MARKET.fairClamp;
  fair = Math.min(sp.base * hi, Math.max(sp.base * lo, fair));
  db.prepare('UPDATE market_state SET fair = ? WHERE species = ?').run(fair, sp.id);
  return fair;
}

function privateValue(bot, speciesId, fair) {
  // Slow private-bias walk inside the bot's valuation range.
  let b = bot.bias.get(speciesId) ?? 1;
  const [lo, hi] = bot.def.biasRange;
  b += gauss() * 0.012;
  b += ((lo + hi) / 2 - b) * 0.05;
  b = Math.min(hi, Math.max(lo, b));
  bot.bias.set(speciesId, b);
  return Math.max(1, fair * b);
}

function speciesWeight(def, speciesId) {
  return def.speciesBias?.[speciesId] ?? 1;
}

function openCounts(botId, species) {
  const rows = db.prepare(
    "SELECT side, COUNT(*) AS n FROM orders WHERE player_id = ? AND species = ? AND status = 'open' GROUP BY side"
  ).all(botId, species);
  const counts = { buy: 0, sell: 0 };
  for (const r of rows) counts[r.side] = r.n;
  return counts;
}

function cancelStale(botId, species, mid, stalePct) {
  const orders = db.prepare(
    "SELECT id, price FROM orders WHERE player_id = ? AND species = ? AND status = 'open'"
  ).all(botId, species);
  for (const o of orders) {
    if (Math.abs(o.price / mid - 1) > stalePct || chance(0.05)) {
      try { cancelOrder(botId, o.id); } catch { /* already gone */ }
    }
  }
}

function cancelAll(botId, species) {
  const orders = db.prepare(
    "SELECT id FROM orders WHERE player_id = ? AND species = ? AND status = 'open'"
  ).all(botId, species);
  for (const o of orders) {
    try { cancelOrder(botId, o.id); } catch { /* ignore */ }
  }
}

function placeQuiet(botId, species, side, price, qty) {
  try {
    placeOrder(botId, species, side, Math.max(1, Math.floor(price)), Math.max(1, qty), {
      skipRateLimit: true,
    });
  } catch { /* ignore rejects (wash, etc.) */ }
}

function iocQuiet(botId, species, side, qty) {
  try {
    botMarketOrder(botId, species, side, Math.max(1, qty));
  } catch { /* ignore */ }
}

// Lift/hit the touch when it sits near this bot's private mid (or an explicit
// ceiling/floor). Keeps fair-value player rests fillable without a rigid ladder.
function maybeTakeTouch(botId, species, mid, qty, {
  liftAsk = 0.5,
  hitBid = 0.35,
  takeAskMax = mid * 1.03,
  takeBidMin = mid * 0.97,
} = {}) {
  const book = getBook(species, 1);
  const bestAsk = book.asks[0]?.[0];
  const bestBid = book.bids[0]?.[0];
  if (bestAsk && bestAsk <= takeAskMax && chance(liftAsk)) {
    iocQuiet(botId, species, 'buy', qty);
    return true;
  }
  if (bestBid && bestBid >= takeBidMin && chance(hitBid)) {
    iocQuiet(botId, species, 'sell', qty);
    return true;
  }
  return false;
}

// --- role actions -------------------------------------------------------------

function actMaker(bot, sp, fair) {
  const def = bot.def;
  const mid = privateValue(bot, sp.id, fair);
  if (chance(def.cancelChance)) cancelStale(bot.id, sp.id, mid, def.stalePct);

  const counts = openCounts(bot.id, sp.id);
  const nLevels = randInt(def.levels[0], def.levels[1]);
  const half = randBetween(def.halfSpread[0], def.halfSpread[1]);

  // Asymmetric wholesaler leans one side of the book.
  let bidLean = 1;
  let askLean = 1;
  if (def.asymmetric) {
    if (chance(0.5)) bidLean = randBetween(1.1, 1.6);
    else askLean = randBetween(1.1, 1.6);
  }

  for (let i = 0; i < nLevels; i++) {
    if (chance(def.skipLevelChance)) continue;
    const rung = half * (1 + i * randBetween(0.7, 1.4));
    const qty = randInt(def.qty[0], def.qty[1]);

    if (counts.buy < nLevels + 1) {
      const px = Math.max(1, Math.floor(mid * (1 - rung * bidLean) * randBetween(0.995, 1.005)));
      placeQuiet(bot.id, sp.id, 'buy', px, Math.max(1, Math.round(qty * bidLean)));
    }
    if (counts.sell < nLevels + 1) {
      const px = Math.max(2, Math.ceil(mid * (1 + rung * askLean) * randBetween(0.995, 1.005)));
      placeQuiet(bot.id, sp.id, 'sell', px, Math.max(1, Math.round(qty * askLean)));
    }
  }

  // Occasional join-the-touch quote so spreads don't stagnate.
  if (chance(0.2)) {
    const book = getBook(sp.id, 1);
    const bestBid = book.bids[0]?.[0];
    const bestAsk = book.asks[0]?.[0];
    if (bestBid && chance(0.5)) placeQuiet(bot.id, sp.id, 'buy', bestBid + 1, randInt(1, 3));
    else if (bestAsk) placeQuiet(bot.id, sp.id, 'sell', Math.max(1, bestAsk - 1), randInt(1, 3));
  }
}

function actFisher(bot, sp, fair) {
  const mid = privateValue(bot, sp.id, fair);
  const last = refPrice(sp.id);
  const q = randInt(bot.def.qty[0], bot.def.qty[1]);
  if (maybeTakeTouch(bot.id, sp.id, mid, q, { liftAsk: 0.25, hitBid: 0.55 })) return;

  // Sell more when market is rich vs private value.
  const rich = last / mid - 1;
  const sellP = Math.min(0.9, Math.max(0.35, bot.def.sellBias + rich * 1.5));

  if (chance(sellP)) {
    if (chance(0.45)) {
      // Hit bids now — "unloading the hold".
      iocQuiet(bot.id, sp.id, 'sell', q);
    } else {
      const px = Math.max(1, Math.floor(mid * randBetween(0.99, 1.06)));
      placeQuiet(bot.id, sp.id, 'sell', px, q);
    }
  } else {
    // Restock bait / rare flip buys when cheap.
    if (last < mid * 0.94 && chance(0.4)) iocQuiet(bot.id, sp.id, 'buy', randInt(1, 3));
    else placeQuiet(bot.id, sp.id, 'buy', Math.max(1, Math.floor(mid * randBetween(0.9, 0.97))), randInt(1, 4));
  }

  // Cap resting inventory of remote asks — cancel farthest every so often.
  if (chance(0.4)) cancelStale(bot.id, sp.id, mid, 0.22);
}

function actChef(bot, sp, fair) {
  const mid = privateValue(bot, sp.id, fair);
  const last = refPrice(sp.id);
  const q = randInt(bot.def.qty[0], bot.def.qty[1]);
  // Kitchen always checks the board first — fair player asks get lifted.
  if (maybeTakeTouch(bot.id, sp.id, mid, q, {
    liftAsk: 0.85,
    hitBid: 0.12,
    takeAskMax: Math.max(mid * 1.05, fair * 1.03),
    takeBidMin: mid * 0.96,
  })) {
    if (chance(0.35)) cancelStale(bot.id, sp.id, mid, 0.18);
    return;
  }
  const cheap = 1 - last / mid;
  const buyP = Math.min(0.92, Math.max(0.5, bot.def.buyBias + cheap * 1.2));

  if (chance(buyP)) {
    if (chance(0.55) || last <= mid * 1.02) {
      iocQuiet(bot.id, sp.id, 'buy', q);
    } else {
      placeQuiet(bot.id, sp.id, 'buy', Math.max(1, Math.floor(mid * randBetween(0.96, 1.02))), q);
    }
  } else {
    // Flip inventory when overstocked vs kitchen price.
    placeQuiet(bot.id, sp.id, 'sell', Math.max(2, Math.ceil(mid * randBetween(1.03, 1.12))), randInt(1, 3));
  }
  if (chance(0.35)) cancelStale(bot.id, sp.id, mid, 0.18);
}

function actSpec(bot, sp, fair) {
  const mid = privateValue(bot, sp.id, fair);
  const q = randInt(bot.def.qty[0], bot.def.qty[1]);
  if (maybeTakeTouch(bot.id, sp.id, mid, q, { liftAsk: 0.45, hitBid: 0.45 })) return;

  // Short-horizon momentum from last ~6 trades.
  const trades = db.prepare(
    'SELECT price FROM trades WHERE species = ? ORDER BY ts DESC, id DESC LIMIT 6'
  ).all(sp.id);
  let side = chance(0.5) ? 'buy' : 'sell';
  if (trades.length >= 3) {
    const recent = trades[0].price;
    const older = trades[trades.length - 1].price;
    const ret = (recent - older) / Math.max(1, older);
    if (ret > 0.01) side = chance(0.75) ? 'buy' : 'sell';
    else if (ret < -0.01) side = chance(0.75) ? 'sell' : 'buy';
  }
  if (chance(0.65)) iocQuiet(bot.id, sp.id, side, q);
  else {
    const px = side === 'buy'
      ? Math.floor(mid * randBetween(0.98, 1.04))
      : Math.ceil(mid * randBetween(0.96, 1.02));
    placeQuiet(bot.id, sp.id, side, Math.max(1, px), q);
  }
}

function actRetail(bot, sp, fair) {
  const mid = privateValue(bot, sp.id, fair);
  const q = randInt(bot.def.qty[0], bot.def.qty[1]);
  if (maybeTakeTouch(bot.id, sp.id, mid, q, {
    liftAsk: 0.6,
    hitBid: 0.4,
    takeAskMax: Math.max(mid * 1.04, fair * 1.02),
  })) return;
  if (chance(0.55)) {
    iocQuiet(bot.id, sp.id, chance(0.5) ? 'buy' : 'sell', q);
  } else {
    // Stray limit — sometimes well off touch, which other bots may pick off.
    const side = chance(0.5) ? 'buy' : 'sell';
    const mult = side === 'buy' ? randBetween(0.7, 1.02) : randBetween(0.98, 1.35);
    placeQuiet(bot.id, sp.id, side, Math.max(1, Math.floor(mid * mult)), q);
  }
  // Clean out ancient tourist orders.
  if (chance(0.3)) cancelStale(bot.id, sp.id, mid, 0.3);
}

function actSwing(bot, sp, fair) {
  const mid = privateValue(bot, sp.id, fair);
  const last = refPrice(sp.id);
  const q = randInt(bot.def.qty[0], bot.def.qty[1]);
  if (maybeTakeTouch(bot.id, sp.id, mid, q, { liftAsk: 0.5, hitBid: 0.5 })) return;

  const vsBase = last / sp.base - 1;
  // Fade extremes vs fundamental base (not just fair).
  let side;
  if (vsBase > 0.12) side = 'sell';
  else if (vsBase < -0.12) side = 'buy';
  else side = last > mid ? 'sell' : 'buy';

  if (Math.abs(vsBase) > 0.18 && chance(0.5)) {
    iocQuiet(bot.id, sp.id, side, q);
  } else {
    const px = side === 'buy'
      ? Math.floor(Math.min(mid, sp.base) * randBetween(0.9, 0.99))
      : Math.ceil(Math.max(mid, sp.base) * randBetween(1.01, 1.12));
    placeQuiet(bot.id, sp.id, side, Math.max(1, px), q);
  }
  if (chance(0.4)) cancelStale(bot.id, sp.id, mid, 0.25);
}

function actWhale(bot, sp, fair) {
  const mid = privateValue(bot, sp.id, fair);
  const side = chance(0.5) ? 'buy' : 'sell';
  const q = randInt(bot.def.qty[0], bot.def.qty[1]);

  if (chance(0.55)) {
    // Iceberg wall at a displace price — sits until absorbed.
    cancelAll(bot.id, sp.id);
    const wall = side === 'buy'
      ? Math.floor(mid * randBetween(0.9, 0.99))
      : Math.ceil(mid * randBetween(1.01, 1.12));
    placeQuiet(bot.id, sp.id, side, Math.max(1, wall), q);
  } else {
    // Market smash.
    iocQuiet(bot.id, sp.id, side, q);
  }
}

function act(bot, sp, fair) {
  switch (bot.def.role) {
    case 'mm': return actMaker(bot, sp, fair);
    case 'fisher': return actFisher(bot, sp, fair);
    case 'chef': return actChef(bot, sp, fair);
    case 'spec': return actSpec(bot, sp, fair);
    case 'retail': return actRetail(bot, sp, fair);
    case 'swing': return actSwing(bot, sp, fair);
    case 'whale': return actWhale(bot, sp, fair);
    default: break;
  }
}

// --- tick loop ----------------------------------------------------------------

function weightedSpecies(def) {
  const list = Object.values(SPECIES);
  const weights = list.map((sp) => Math.max(0.05, speciesWeight(def, sp.id)));
  // How many species this bot touches this fire.
  const maxN = Math.max(1, Math.round(list.length * (def.coverage ?? 1)));
  const n = randInt(1, maxN);
  const chosen = [];
  const pool = list.map((sp, i) => ({ sp, w: weights[i] }));
  for (let k = 0; k < n && pool.length; k++) {
    let roll = rand() * pool.reduce((s, x) => s + x.w, 0);
    let idx = 0;
    for (let i = 0; i < pool.length; i++) {
      roll -= pool[i].w;
      if (roll <= 0) { idx = i; break; }
    }
    chosen.push(pool[idx].sp);
    pool.splice(idx, 1);
  }
  return chosen;
}

function seedBooks() {
  // Guarantee two-sided depth on every species so first paint isn't empty,
  // but use jittered rungs so the seed is not the ±3/7/12 fingerprint.
  const harbor = bots.get('harbor');
  const bulk = bots.get('bulk');
  for (const sp of Object.values(SPECIES)) {
    const fair = advanceFair(sp);
    for (const bot of [harbor, bulk]) {
      if (!bot) continue;
      const mid = privateValue(bot, sp.id, fair);
      const spreads = bot === harbor
        ? [0.012, 0.028, 0.05]
        : [0.04, 0.09, 0.15];
      for (let i = 0; i < spreads.length; i++) {
        if (chance(0.2)) continue;
        const q = randInt(bot.def.qty[0], bot.def.qty[1]);
        const jitter = randBetween(0.99, 1.01);
        placeQuiet(bot.id, sp.id, 'buy', Math.max(1, Math.floor(mid * (1 - spreads[i]) * jitter)), q);
        placeQuiet(bot.id, sp.id, 'sell', Math.max(2, Math.ceil(mid * (1 + spreads[i]) * jitter)), q);
      }
    }
    // A few opening prints so charts aren't flat on first view.
    const scatter = bots.get('scatter');
    const chef = bots.get('chef');
    if (scatter && chance(0.8)) iocQuiet(scatter.id, sp.id, chance(0.5) ? 'buy' : 'sell', randInt(1, 3));
    if (chef && chance(0.6)) iocQuiet(chef.id, sp.id, 'buy', randInt(1, 2));
  }
}

export function botTick() {
  // Advance fair once per master tick for every species, then fire due bots.
  const fairs = new Map();
  for (const sp of Object.values(SPECIES)) fairs.set(sp.id, advanceFair(sp));

  const now = nowMs();
  for (const bot of bots.values()) {
    if (now < bot.nextAt) continue;
    bot.nextAt = now + randInt(bot.def.periodMs[0], bot.def.periodMs[1]);
    try {
      for (const sp of weightedSpecies(bot.def)) {
        act(bot, sp, fairs.get(sp.id));
      }
    } catch (err) {
      console.error(`[bots] ${bot.def.name} tick failed:`, err.message);
    }
  }
}

export function startBots() {
  initBots();
  // Drop any bot resting orders (legacy Mo/Dan ladders or stale state from a prior
  // process) so cold-start seed is the only v2 fingerprint on boot.
  db.prepare(`
    UPDATE orders SET status = 'canceled'
    WHERE status = 'open' AND player_id IN (SELECT id FROM players WHERE is_bot = 1)
  `).run();
  seedBooks(); // cold start: books + a few trades before any human arrives
  setInterval(botTick, MARKET.botTickMs).unref();
}

// Test/debug helper — current regimen snapshot (not exposed over HTTP).
export function debugMarketPulse() {
  const out = {};
  for (const sp of Object.values(SPECIES)) {
    const row = db.prepare('SELECT fair, last_price FROM market_state WHERE species = ?').get(sp.id);
    const reg = regimes.get(sp.id);
    out[sp.id] = {
      fair: row.fair,
      last: row.last_price,
      regime: reg?.regime,
      untilMs: reg ? Math.max(0, reg.until - nowMs()) : 0,
    };
  }
  return out;
}
