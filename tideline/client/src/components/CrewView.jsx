import React, { useEffect, useState } from 'react';
import { api, fmt } from '../api.js';

function countdown(ts, now) {
  const ms = ts - now;
  if (ms <= 0) return 'now';
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export default function CrewView({ me, gamedata, applyState, toast }) {
  const [now, setNow] = useState(Date.now());
  const [hireRod, setHireRod] = useState(me.player.equippedRod);

  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  const act = async (path, body, okMsg) => {
    try {
      applyState(await api(path, body));
      if (okMsg) toast(okMsg, 'gold');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const slots = [];
  for (let i = 0; i < gamedata.fishermen.maxCount; i++) slots.push(me.fishermen[i] || null);
  const nextCost = gamedata.fishermen.hireCosts[me.fishermen.length];
  const ownedRods = me.rods;

  return (
    <div className="stack">
      <div className="crew-grid">
        {slots.map((f, i) => {
          if (!f) {
            const isNext = i === me.fishermen.length;
            return (
              <div className="panel crew-empty" key={`empty-${i}`}>
                {isNext ? (
                  <div className="stack" style={{ gap: 10, alignItems: 'center' }}>
                    <div style={{ fontSize: 28 }}>🧑‍🦳</div>
                    <div className="muted small">A weathered angler waits by the harbor office.</div>
                    <div className="row">
                      <select value={hireRod} onChange={(e) => setHireRod(e.target.value)}>
                        {ownedRods.map((r) => (
                          <option key={r.line} value={r.line}>{gamedata.rods[r.line].name} T{r.tier}</option>
                        ))}
                      </select>
                      <button
                        className="primary"
                        disabled={me.player.gold < nextCost}
                        onClick={() => act('/fishermen/hire', { rodLine: hireRod }, 'Welcome aboard!')}
                      >
                        Hire — {fmt(nextCost)} 🪙
                      </button>
                    </div>
                    <div className="muted small">+ first hour's wage up front</div>
                  </div>
                ) : (
                  <div className="muted small">Hire your {me.fishermen.length + 1}{['st', 'nd', 'rd'][me.fishermen.length] || 'th'} crew member first.</div>
                )}
              </div>
            );
          }
          const rod = gamedata.rods[f.rodLine];
          return (
            <div className="panel crew-card" key={f.id}>
              <div className="row">
                <span style={{ fontSize: 24 }}>🧑‍🌾</span>
                <div>
                  <div style={{ fontWeight: 650 }}>{f.name}</div>
                  <div className={`status ${f.status}`}>{f.status === 'active' ? '● Fishing' : '○ Idle — unpaid'}</div>
                </div>
                <div className="spacer" />
                <span className="muted small">{fmt(f.wage)} 🪙/h</span>
              </div>
              <div className="row">
                <span className="muted small" style={{ width: 52 }}>Rod</span>
                <select value={f.rodLine} onChange={(e) => act(`/fishermen/${f.id}/assign`, { rodLine: e.target.value })}>
                  {ownedRods.map((r) => (
                    <option key={r.line} value={r.line}>{gamedata.rods[r.line].name} T{r.tier}</option>
                  ))}
                </select>
                <span style={{ fontSize: 18 }}>{rod.emoji}</span>
              </div>
              {f.status === 'active' ? (
                <div className="muted small">
                  Next catch in {countdown(f.nextCatchAt, now)} · paid through {countdown(f.paidUntil, now)}
                </div>
              ) : (
                <button className="primary" onClick={() => act(`/fishermen/${f.id}/pay`, {}, `${f.name} is back on the line.`)}>
                  Pay {fmt(f.wage)} 🪙 & resume
                </button>
              )}
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={f.autoSell}
                  onChange={(e) => act(`/fishermen/${f.id}/autosell`, { enabled: e.target.checked })}
                />
                Auto-sell catches (instant-sell price)
              </label>
            </div>
          );
        })}
      </div>
      <div className="panel muted small" style={{ maxWidth: 720 }}>
        Crew keep fishing while you're away — up to <b>{gamedata.fishermen.offlineCapMs / 3600_000} hours</b> of
        offline progress. Wages are charged hourly; if you can't cover a wage, that fisherman goes idle (no debt)
        until you pay them. One cast every {gamedata.fishermen.castIntervalMs / 1000}s using their assigned rod.
      </div>
    </div>
  );
}
