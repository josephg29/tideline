// End-to-end verification of Tideline against brain/01-Concept/Success-Criteria.md
// Drives the real HTTP API; uses direct DB access only for test setup (grant gold,
// rewind clocks) — never to fake an assertion.
import Database from 'better-sqlite3';

const BASE = 'http://localhost:4000/api';
const db = new Database(new URL('../server/data/tideline.db', import.meta.url).pathname);

let pass = 0, fail = 0;
const ok = (cond, label, extra = '') => {
  if (cond) { pass++; console.log(`  ✓ ${label}`); }
  else { fail++; console.log(`  ✗ FAIL: ${label} ${extra}`); }
};

async function call(token, path, body, method) {
  const res = await fetch(BASE + path, {
    method: method || (body !== undefined ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = Math.random().toString(36).slice(2, 8);

console.log('— Auth & first-session flow —');
const reg = await call(null, '/register', { email: `a-${uid}@test.dev`, password: 'hunter22', name: 'Tester A' });
ok(reg.status === 200 && reg.data.token, 'register works');
const A = reg.data.token;
const idA = reg.data.state.player.id;
ok(reg.data.state.player.gold === 800, 'starts with 800 gold', `got ${reg.data.state.player.gold}`);
ok(reg.data.state.rods.some(r => r.line === 'basic' && r.tier === 1), 'starts with Basic Rod T1');
ok(reg.data.state.player.equippedRod === 'basic', 'basic rod equipped');

const dupe = await call(null, '/register', { email: `a-${uid}@test.dev`, password: 'hunter22', name: 'X' });
ok(dupe.status === 409, 'duplicate email rejected');
const badpw = await call(null, '/login', { email: `a-${uid}@test.dev`, password: 'wrong' });
ok(badpw.status === 401, 'wrong password rejected');
const noauth = await call(null, '/state');
ok(noauth.status === 401, 'unauthenticated /state rejected');

console.log('— Casting (server-authoritative cooldown) —');
const c1 = await call(A, '/cast', {});
ok(c1.status === 200 && ['miss', 'junk', 'catch'].includes(c1.data.result), `cast works (got: ${c1.data.result})`);
const c2 = await call(A, '/cast', {});
ok(c2.status === 429, 'immediate re-cast blocked by cooldown');

console.log('— Bot liquidity (cold start) —');
const mkt = await call(A, '/market/dock_minnow');
ok(mkt.data.book.bids.length > 0 && mkt.data.book.asks.length > 0, 'bots seeded bids and asks',
  JSON.stringify(mkt.data.book));
const summary = await call(A, '/market/summary');
ok(Object.keys(summary.data).length === 10, 'summary covers all 10 species');

console.log('— Sell fill against bot bid (escrow + 2% fee) —');
db.prepare(`INSERT INTO inventory (player_id, species, qty) VALUES (?, 'dock_minnow', 50)
            ON CONFLICT (player_id, species) DO UPDATE SET qty = qty + 50`).run(idA);
const goldBefore = (await call(A, '/state')).data.player.gold;
const bestBid = (await call(A, '/market/dock_minnow')).data.book.bids[0][0];
const sellRes = await call(A, '/orders', { species: 'dock_minnow', side: 'sell', price: 1, qty: 5 });
// Bots usually absorb all 5 instantly; if their ladder was momentarily thin the
// remainder rests — either way some quantity must fill immediately.
ok(sellRes.status === 200 && sellRes.data.order.filled > 0, 'aggressive sell fills against bot bids instantly',
  JSON.stringify(sellRes.data.order));
if (sellRes.data.order.status === 'open') await call(A, `/orders/${sellRes.data.order.id}/cancel`, {});
const lastTrades = db.prepare(`SELECT * FROM trades WHERE species='dock_minnow' AND seller_id=? ORDER BY id DESC LIMIT 5`).all(idA);
const proceeds = lastTrades.reduce((s, t) => s + t.price * t.qty, 0);
const fees = lastTrades.reduce((s, t) => s + t.fee, 0);
const goldAfter = (await call(A, '/state')).data.player.gold;
ok(goldAfter === goldBefore + proceeds - fees, 'seller credited proceeds minus fee exactly',
  `before=${goldBefore} after=${goldAfter} proceeds=${proceeds} fees=${fees}`);
ok(fees === lastTrades.reduce((s, t) => s + Math.floor(t.price * t.qty * 0.02), 0), '2% fee per fill');
ok(lastTrades.every(t => t.price >= Math.floor(bestBid * 0.8)), `fills near best bid (${bestBid})`);

console.log('— Buy escrow + cancel refund —');
const g0 = (await call(A, '/state')).data.player.gold;
const buyRes = await call(A, '/orders', { species: 'sunken_emperor', side: 'buy', price: 10, qty: 2 });
ok(buyRes.status === 200 && buyRes.data.order.status === 'open', 'lowball buy rests open');
ok(buyRes.data.state.player.gold === g0 - 20, 'buy escrows price×qty', `got ${buyRes.data.state.player.gold}, want ${g0 - 20}`);
const cancelRes = await call(A, `/orders/${buyRes.data.order.id}/cancel`, {});
ok(cancelRes.data.player.gold === g0, 'cancel refunds escrow exactly');

console.log('— Wash-trade guard —');
db.prepare('UPDATE players SET gold = 10000 WHERE id = ?').run(idA);
// Bid below the bot ask band (~fair×1.03) so it rests instead of filling.
const eelFair = db.prepare(`SELECT fair FROM market_state WHERE species='ghost_eel'`).get().fair;
// 0.7×fair sits safely below the bots' stale-order band (fair×0.84 minimum ask),
// so this bid can never cross an ask and must rest.
const restBid = Math.max(1, Math.round(eelFair * 0.7));
const wt1 = await call(A, '/orders', { species: 'ghost_eel', side: 'buy', price: restBid, qty: 1 });
ok(wt1.status === 200 && wt1.data.order.status === 'open', `own bid rests open @ ${restBid}`);
db.prepare(`INSERT INTO inventory (player_id, species, qty) VALUES (?, 'ghost_eel', 5)
            ON CONFLICT (player_id, species) DO UPDATE SET qty = qty + 5`).run(idA);
const wt2 = await call(A, '/orders', { species: 'ghost_eel', side: 'sell', price: restBid - 5, qty: 1 });
ok(wt2.status === 400, 'order crossing own resting order rejected', JSON.stringify(wt2.data));
if (wt1.data.order?.status === 'open') await call(A, `/orders/${wt1.data.order.id}/cancel`, {});

console.log('— Junk: instant-sell only, never on the market —');
db.prepare(`INSERT INTO inventory (player_id, species, qty) VALUES (?, 'junk', 3)
            ON CONFLICT (player_id, species) DO UPDATE SET qty = qty + 3`).run(idA);
const junkSell = await call(A, '/instant-sell', { species: 'junk', qty: 3 });
ok(junkSell.status === 200 && junkSell.data.gold === 6, 'junk instant-sells at 2g each');
const junkOrder = await call(A, '/orders', { species: 'junk', side: 'sell', price: 5, qty: 1 });
ok(junkOrder.status === 400, 'junk cannot be listed on the market');

console.log('— Rods: buy, upgrade, equip, weight-shifting —');
db.prepare('UPDATE players SET gold = 100000 WHERE id = ?').run(idA);
const rb = await call(A, '/rods/buy', { line: 'gambler' });
ok(rb.status === 200 && rb.data.rods.some(r => r.line === 'gambler'), 'bought Gambler Rod');
const ru = await call(A, '/rods/upgrade', { line: 'gambler' });
ok(ru.status === 200 && ru.data.rods.find(r => r.line === 'gambler').tier === 2, 'upgraded to T2');
const re = await call(A, '/rods/equip', { line: 'gambler' });
ok(re.status === 200 && re.data.player.equippedRod === 'gambler', 'equipped Gambler Rod');
const rbad = await call(A, '/rods/upgrade', { line: 'steady' });
ok(rbad.status === 400, 'cannot upgrade unowned rod');

console.log('— Hire fisherman + offline catch-up (8h cap) —');
const hire = await call(A, '/fishermen/hire', { rodLine: 'basic' });
ok(hire.status === 200 && hire.data.fishermen.length === 1, 'hired fisherman #1');
const f = hire.data.fishermen[0];
ok(f.wage === 950, 'wage matches basic T1 rate', `got ${f.wage}`);
// Rewind 10 hours; cap should limit accumulation to 8h.
const TEN_H = 10 * 3600_000;
db.prepare('UPDATE fishermen SET last_processed = last_processed - ?, paid_until = paid_until - ?, next_catch_at = next_catch_at - ? WHERE player_id = ?')
  .run(TEN_H, TEN_H, TEN_H, idA);
const st = await call(A, '/state');
const rep = st.data.awayReport;
ok(!!rep, 'away report present after long absence');
const totalCatches = Object.values(rep?.catches ?? {}).reduce((a, b) => a + b, 0);
const maxAttempts = Math.floor(8 * 3600_000 / 45_000) + 1;
ok(totalCatches > 400 && totalCatches <= maxAttempts, `offline catches capped at 8h (${totalCatches} ≤ ${maxAttempts})`);
ok(rep.wagesPaid > 0 && rep.wagesPaid <= 9 * 950, `wages charged during window (${rep.wagesPaid})`);
const st2 = await call(A, '/state');
ok(!st2.data.awayReport, 'away report only shown once');
const totalInv = st2.data.inventory.reduce((s, i) => s + i.qty, 0);
ok(totalInv >= totalCatches * 0.5, 'offline catches landed in inventory');

console.log('— Wage nonpayment → idle (no debt) —');
const regB = await call(null, '/register', { email: `b-${uid}@test.dev`, password: 'hunter22', name: 'Tester B' });
const B = regB.data.token;
const idB = regB.data.state.player.id;
db.prepare('UPDATE players SET gold = 4000 WHERE id = ?').run(idB);
const hireB = await call(B, '/fishermen/hire', { rodLine: 'basic' });
ok(hireB.status === 200, 'B hired fisherman');
db.prepare('UPDATE players SET gold = 100 WHERE id = ?').run(idB); // can't afford next wage
db.prepare('UPDATE fishermen SET last_processed = last_processed - ?, paid_until = paid_until - ?, next_catch_at = next_catch_at - ? WHERE player_id = ?')
  .run(TEN_H, TEN_H, TEN_H, idB);
const stB = await call(B, '/state');
const fB = stB.data.fishermen[0];
ok(fB.status === 'idle', 'fisherman idles when wage unpayable');
ok(stB.data.player.gold >= 0, 'no negative gold / debt', `gold=${stB.data.player.gold}`);
const catchesB = Object.values(stB.data.awayReport?.catches ?? {}).reduce((a, b) => a + b, 0);
ok(catchesB <= Math.ceil(3600_000 / 45_000) + 1, `idle stops catches after coverage ends (${catchesB} ≤ ~80)`);
db.prepare('UPDATE players SET gold = 5000 WHERE id = ?').run(idB);
const payB = await call(B, `/fishermen/${fB.id}/pay`, {});
ok(payB.status === 200 && payB.data.fishermen[0].status === 'active', 'pay & resume reactivates');

console.log('— Liquidity criterion: resting sell fills vs bots only —');
db.prepare(`INSERT INTO inventory (player_id, species, qty) VALUES (?, 'tide_sardine', 3)
            ON CONFLICT (player_id, species) DO UPDATE SET qty = qty + 3`).run(idB);
const fair = db.prepare(`SELECT fair FROM market_state WHERE species='tide_sardine'`).get().fair;
const askPx = Math.max(1, Math.round(fair)); // at fair value — no human buyers exist
const lo = await call(B, '/orders', { species: 'tide_sardine', side: 'sell', price: askPx, qty: 2 });
ok(lo.status === 200, `resting sell placed @ ${askPx} (fair ${fair.toFixed(1)})`);
let filledIn = null;
const t0 = Date.now();
while (Date.now() - t0 < 120_000) {
  const o = db.prepare('SELECT status FROM orders WHERE id = ?').get(lo.data.order.id);
  if (o.status === 'filled') { filledIn = (Date.now() - t0) / 1000; break; }
  await sleep(2000);
}
ok(filledIn !== null, `sell at fair value filled by bots in ${filledIn?.toFixed(0)}s (criterion: reasonable time, zero humans)`);

console.log('— Order rate limit —');
let limited = false;
for (let i = 0; i < 14; i++) {
  const r = await call(B, '/orders', { species: 'sunken_emperor', side: 'buy', price: 1, qty: 1 });
  if (r.status === 429) { limited = true; break; }
}
ok(limited, 'order spam throttled (429)');

console.log('— Market data endpoints —');
const cd = await call(A, '/market/dock_minnow');
ok(Array.isArray(cd.data.candles) && cd.data.candles.length > 0, 'candles present');
ok(Array.isArray(cd.data.trades) && cd.data.trades.length > 0, 'trade tape present');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
