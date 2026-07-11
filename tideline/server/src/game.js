// Core game logic: casting, rods, hired fishermen, offline catch-up.
//
// Fisherman time model (see brain/02-Systems/Hired-Fishermen.md):
//  - paid_until: coverage bought so far. A wage charge at t buys [t, t+1h).
//  - next_catch_at: next scheduled catch. Catches require coverage (<= paid_until)
//    and must fall inside the offline accumulation window (last_processed + 8h cap).
//  - Unpayable wage => status 'idle' (no catches, no debt) until the player
//    explicitly pays to resume.
//  - Time beyond the 8h cap is simply lost (no catches, no wages) — on the next
//    processing pass the clock resumes from "now".

import { db, nowMs } from './db.js';
import {
  RODS, SPECIES, FISHERMEN, ECON, rodTierDef, rollCatch, wageFor,
} from './gamedata.js';
import { ApiError } from './auth.js';
import { instantSellPrice } from './market.js';

const getPlayerStmt = db.prepare('SELECT * FROM players WHERE id = ?');
const addGold = db.prepare('UPDATE players SET gold = gold + ? WHERE id = ?');
const upsertInv = db.prepare(`
  INSERT INTO inventory (player_id, species, qty) VALUES (?, ?, ?)
  ON CONFLICT (player_id, species) DO UPDATE SET qty = qty + excluded.qty
`);

export function getPlayer(playerId) {
  const p = getPlayerStmt.get(playerId);
  if (!p) throw new ApiError(404, 'Player not found.');
  return p;
}

function rodTierOf(playerId, line) {
  const row = db.prepare('SELECT tier FROM player_rods WHERE player_id = ? AND line = ?').get(playerId, line);
  return row?.tier ?? null;
}

// --- offline / idle catch-up ------------------------------------------------

// Process one fisherman's timeline up to `now`. Mutates gold via SQL, returns deltas.
function processFisherman(f, now, report) {
  const capEnd = Math.min(now, f.last_processed + FISHERMEN.offlineCapMs);
  let { status, next_catch_at, paid_until } = f;

  if (status === 'active') {
    const tier = rodTierOf(f.player_id, f.rod_line) ?? 1;
    const wage = wageFor(f.rod_line, tier);
    while (true) {
      const catchDue = next_catch_at <= capEnd && next_catch_at <= paid_until;
      const wageDue = paid_until < capEnd;
      if (catchDue) {
        const roll = rollCatch(f.rod_line, tier);
        if (roll.result !== 'miss') {
          const species = roll.result === 'junk' ? 'junk' : roll.species;
          if (f.auto_sell) {
            const gold = instantSellPrice(species);
            addGold.run(gold, f.player_id);
            report.autoSoldGold += gold;
          } else {
            upsertInv.run(f.player_id, species, 1);
          }
          report.catches[species] = (report.catches[species] || 0) + 1;
        }
        next_catch_at += FISHERMEN.castIntervalMs;
      } else if (wageDue) {
        const player = getPlayerStmt.get(f.player_id);
        if (player.gold >= wage) {
          addGold.run(-wage, f.player_id);
          report.wagesPaid += wage;
          paid_until += 3600_000;
        } else {
          status = 'idle';
          report.idled.push(f.name);
          break;
        }
      } else {
        break;
      }
    }
    if (status === 'active') {
      // Anything scheduled before "now" but beyond the cap window is lost time.
      if (next_catch_at < now) next_catch_at = now + FISHERMEN.castIntervalMs;
      if (paid_until < now) paid_until = now; // coverage clock resumes fresh after a long absence
    }
  }

  db.prepare('UPDATE fishermen SET status = ?, next_catch_at = ?, paid_until = ?, last_processed = ? WHERE id = ?')
    .run(status, next_catch_at, paid_until, now, f.id);
}

// Bring a player fully up to date. Returns an activity report for "while you
// were away" UX. Called at the top of every authenticated request and on a 30s
// interval for connected players, so the 8h cap only ever binds offline time.
export const processPlayer = db.transaction((playerId) => {
  const now = nowMs();
  const fishermen = db.prepare('SELECT * FROM fishermen WHERE player_id = ? ORDER BY id').all(playerId);
  const report = { catches: {}, wagesPaid: 0, autoSoldGold: 0, idled: [], elapsedMs: 0 };
  for (const f of fishermen) {
    report.elapsedMs = Math.max(report.elapsedMs, now - f.last_processed);
    processFisherman(f, now, report);
  }
  return report;
});

// --- casting -----------------------------------------------------------------

export const doCast = db.transaction((playerId) => {
  const now = nowMs();
  const player = getPlayer(playerId);
  if (now < player.next_cast_at) {
    throw new ApiError(429, 'Your line is still in the water.');
  }
  const tier = rodTierOf(playerId, player.equipped_rod);
  const def = rodTierDef(player.equipped_rod, tier);
  const nextCastAt = now + def.castMs;
  db.prepare('UPDATE players SET next_cast_at = ? WHERE id = ?').run(nextCastAt, playerId);

  const roll = rollCatch(player.equipped_rod, tier);
  if (roll.result === 'junk') upsertInv.run(playerId, 'junk', 1);
  else if (roll.result === 'catch') upsertInv.run(playerId, roll.species, 1);

  return {
    ...roll,
    rarity: roll.result === 'catch' ? SPECIES[roll.species].rarity : roll.result === 'junk' ? 'junk' : null,
    nextCastAt,
    castMs: def.castMs,
  };
});

// --- rods ----------------------------------------------------------------------

export const buyRod = db.transaction((playerId, line) => {
  const rod = RODS[line];
  if (!rod) throw new ApiError(400, 'Unknown rod.');
  if (rodTierOf(playerId, line)) throw new ApiError(400, 'You already own that rod.');
  const player = getPlayer(playerId);
  if (player.gold < rod.price) throw new ApiError(400, `The ${rod.name} costs ${rod.price.toLocaleString()} gold.`);
  addGold.run(-rod.price, playerId);
  db.prepare('INSERT INTO player_rods (player_id, line, tier) VALUES (?, ?, 1)').run(playerId, line);
});

export const upgradeRod = db.transaction((playerId, line) => {
  const rod = RODS[line];
  if (!rod) throw new ApiError(400, 'Unknown rod.');
  const tier = rodTierOf(playerId, line);
  if (!tier) throw new ApiError(400, 'You don\'t own that rod yet.');
  if (tier >= 3) throw new ApiError(400, 'That rod is already fully upgraded.');
  const cost = rod.tiers[tier].upgradeCost;
  const player = getPlayer(playerId);
  if (player.gold < cost) throw new ApiError(400, `Tier ${tier + 1} costs ${cost.toLocaleString()} gold.`);
  addGold.run(-cost, playerId);
  db.prepare('UPDATE player_rods SET tier = tier + 1 WHERE player_id = ? AND line = ?').run(playerId, line);
});

export function equipRod(playerId, line) {
  if (!RODS[line]) throw new ApiError(400, 'Unknown rod.');
  if (!rodTierOf(playerId, line)) throw new ApiError(400, 'You don\'t own that rod.');
  db.prepare('UPDATE players SET equipped_rod = ? WHERE id = ?').run(line, playerId);
}

// --- hired fishermen -----------------------------------------------------------

export const hireFisherman = db.transaction((playerId, rodLine) => {
  if (!RODS[rodLine]) throw new ApiError(400, 'Unknown rod.');
  const tier = rodTierOf(playerId, rodLine);
  if (!tier) throw new ApiError(400, 'You need to own that rod before a fisherman can use it.');
  const count = db.prepare('SELECT COUNT(*) AS n FROM fishermen WHERE player_id = ?').get(playerId).n;
  if (count >= FISHERMEN.maxCount) throw new ApiError(400, 'Your crew is full.');
  const hireCost = FISHERMEN.hireCosts[count];
  const firstWage = wageFor(rodLine, tier);
  const player = getPlayer(playerId);
  if (player.gold < hireCost + firstWage) {
    throw new ApiError(400, `Hiring costs ${hireCost.toLocaleString()} gold plus ${firstWage.toLocaleString()} for the first hour's wage.`);
  }
  addGold.run(-(hireCost + firstWage), playerId);

  const taken = db.prepare('SELECT name FROM fishermen WHERE player_id = ?').all(playerId).map((r) => r.name);
  const name = FISHERMEN.names.find((n) => !taken.includes(n)) || `Deckhand #${count + 1}`;
  const now = nowMs();
  db.prepare(`
    INSERT INTO fishermen (player_id, name, rod_line, status, next_catch_at, paid_until, last_processed, hired_at)
    VALUES (?, ?, ?, 'active', ?, ?, ?, ?)
  `).run(playerId, name, rodLine, now + FISHERMEN.castIntervalMs, now + 3600_000, now, now);
});

function getOwnFisherman(playerId, fishermanId) {
  const f = db.prepare('SELECT * FROM fishermen WHERE id = ?').get(fishermanId);
  if (!f || f.player_id !== playerId) throw new ApiError(404, 'Fisherman not found.');
  return f;
}

// Reassignment is free and instant (MVP decision); wages follow the new rod
// from the next hourly charge.
export function assignRod(playerId, fishermanId, rodLine) {
  if (!RODS[rodLine]) throw new ApiError(400, 'Unknown rod.');
  if (!rodTierOf(playerId, rodLine)) throw new ApiError(400, 'You don\'t own that rod.');
  getOwnFisherman(playerId, fishermanId);
  db.prepare('UPDATE fishermen SET rod_line = ? WHERE id = ?').run(rodLine, fishermanId);
}

export function setAutoSell(playerId, fishermanId, enabled) {
  getOwnFisherman(playerId, fishermanId);
  db.prepare('UPDATE fishermen SET auto_sell = ? WHERE id = ?').run(enabled ? 1 : 0, fishermanId);
}

// Pay an idle fisherman's next hour up front and put them back to work.
export const payFisherman = db.transaction((playerId, fishermanId) => {
  const f = getOwnFisherman(playerId, fishermanId);
  if (f.status !== 'idle') throw new ApiError(400, `${f.name} is already working.`);
  const tier = rodTierOf(playerId, f.rod_line) ?? 1;
  const wage = wageFor(f.rod_line, tier);
  const player = getPlayer(playerId);
  if (player.gold < wage) throw new ApiError(400, `You need ${wage.toLocaleString()} gold for an hour's wage.`);
  addGold.run(-wage, playerId);
  const now = nowMs();
  db.prepare(`
    UPDATE fishermen SET status = 'active', paid_until = ?, next_catch_at = ?, last_processed = ? WHERE id = ?
  `).run(now + 3600_000, now + FISHERMEN.castIntervalMs, now, fishermanId);
});

// --- state snapshot --------------------------------------------------------------

export function getState(playerId, awayReport = null) {
  const player = getPlayer(playerId);
  const rods = db.prepare('SELECT line, tier FROM player_rods WHERE player_id = ? ORDER BY line').all(playerId);
  const inventory = db.prepare('SELECT species, qty FROM inventory WHERE player_id = ? AND qty > 0 ORDER BY species').all(playerId);
  const fishermen = db.prepare('SELECT id, name, rod_line, status, auto_sell, paid_until, next_catch_at, hired_at FROM fishermen WHERE player_id = ? ORDER BY id').all(playerId);
  return {
    player: {
      id: player.id,
      name: player.name,
      email: player.email,
      gold: player.gold,
      equippedRod: player.equipped_rod,
      nextCastAt: player.next_cast_at,
    },
    rods,
    inventory,
    fishermen: fishermen.map((f) => ({
      id: f.id,
      name: f.name,
      rodLine: f.rod_line,
      status: f.status,
      autoSell: !!f.auto_sell,
      paidUntil: f.paid_until,
      nextCatchAt: f.next_catch_at,
      wage: wageFor(f.rod_line, rodTierOf(playerId, f.rod_line) ?? 1),
    })),
    awayReport,
    serverTime: nowMs(),
  };
}
