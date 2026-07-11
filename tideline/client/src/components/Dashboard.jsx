import React, { useEffect, useRef, useState } from 'react';
import { api, fmt } from '../api.js';
import VoxelScene from './VoxelScene.jsx';

const RARITY_COLOR = {
  junk: '#8a6f4d',
  common: '#5c7d99',
  uncommon: '#3fae5a',
  rare: '#3f6fd6',
  legendary: '#e8862a',
  miss: '#9db4c4',
};

function countdown(ts, now) {
  const ms = Math.max(0, ts - now);
  const m = Math.floor(ms / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return m > 0 ? `${m}m${String(s).padStart(2, '0')}s` : `${s}s`;
}

export default function Dashboard({ me, gamedata, summary, applyState, refreshState, toast, goTrade, setTab }) {
  const sceneRef = useRef(null);
  const [banner, setBanner] = useState(null);
  const [recent, setRecent] = useState([]);
  const [now, setNow] = useState(Date.now());
  const pendingReveal = useRef(null);

  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(iv);
  }, []);
  useEffect(() => () => {
    if (pendingReveal.current) clearTimeout(pendingReveal.current);
  }, []);

  const rod = gamedata.rods[me.player.equippedRod];
  const ownedTier = me.rods.find((r) => r.line === me.player.equippedRod)?.tier ?? 1;
  const tierDef = rod.tiers[ownedTier - 1];
  const cooldownLeft = Math.max(0, (me.player.nextCastAt || 0) - now);
  const canCast = cooldownLeft <= 0 && !pendingReveal.current;

  const cast = async () => {
    if (!canCast) return;
    setBanner(null);
    try {
      const res = await api('/cast', {});
      applyState({ ...me, player: { ...me.player, nextCastAt: res.nextCastAt, gold: res.gold } });
      sceneRef.current?.castOut();
      const revealDelay = Math.max(600, res.castMs - 700);
      pendingReveal.current = setTimeout(() => {
        pendingReveal.current = null;
        let emoji, title, sub, rarity;
        if (res.result === 'miss') {
          emoji = '💧'; title = 'Nothing biting…'; sub = 'The line came back empty.'; rarity = 'miss';
        } else if (res.result === 'junk') {
          emoji = '🥾'; title = res.junkName; sub = 'Junk — scraps for 2 gold.'; rarity = 'junk';
        } else {
          const sp = gamedata.species[res.species];
          emoji = sp.emoji; title = sp.name;
          sub = `${sp.rarity.toUpperCase()} · base ${fmt(sp.base)} gold`;
          rarity = sp.rarity;
        }
        if (res.result !== 'miss') sceneRef.current?.reveal(emoji, RARITY_COLOR[rarity]);
        else sceneRef.current?.settle();
        setBanner({ emoji, title, sub, rarity });
        setRecent((r) => [{ emoji, title, rarity }, ...r].slice(0, 8));
        refreshState();
      }, revealDelay);
    } catch (err) {
      toast(err.message, 'error');
      refreshState();
    }
  };

  const equip = async (line) => {
    try {
      applyState(await api('/rods/equip', { line }));
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  // --- cooler (quick inventory) ---
  const instantOf = (sp) =>
    sp === 'junk' ? gamedata.econ.junkValue : summary?.[sp]?.instant ?? Math.floor(gamedata.species[sp].base * gamedata.econ.instantSellRate);
  const invRows = me.inventory
    .filter((i) => i.qty > 0)
    .map((i) => ({ ...i, unit: instantOf(i.species), total: instantOf(i.species) * i.qty }))
    .sort((a, b) => b.total - a.total);
  const coolerTotal = invRows.reduce((s, r) => s + r.total, 0);

  const sellOne = async (species, qty) => {
    try {
      const res = await api('/instant-sell', { species, qty });
      applyState(res.state);
      toast(`Sold ${qty} for ${fmt(res.gold)} gold`, 'gold');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const sellEverything = async () => {
    let got = 0;
    try {
      for (const r of invRows) {
        const res = await api('/instant-sell', { species: r.species, qty: r.qty });
        got += res.gold;
        applyState(res.state);
      }
      if (got > 0) toast(`Cooler emptied: +${fmt(got)} gold`, 'gold');
    } catch (err) {
      toast(err.message, 'error');
      refreshState();
    }
  };

  const payCrew = async (id) => {
    try {
      applyState(await api(`/fishermen/${id}/pay`, {}));
      toast('Back on the line!', 'gold');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  // --- movers ---
  const movers = Object.values(gamedata.species)
    .map((sp) => ({ sp, m: summary?.[sp.id] }))
    .filter((x) => x.m)
    .sort((a, b) => Math.abs(b.m.changePct) - Math.abs(a.m.changePct))
    .slice(0, 4);

  const progress = tierDef.castMs > 0 ? cooldownLeft / tierDef.castMs : 0;

  return (
    <div className="dash-grid">
      <div className="stack">
        <div className="scene-wrap">
          <VoxelScene ref={sceneRef} />
          {banner && (
            <div className={`result-banner ${banner.rarity}`}>
              <div className="name">{banner.emoji} {banner.title}</div>
              <div className="muted small">{banner.sub}</div>
            </div>
          )}
          <div className="scene-foot">
            <button className="primary cast-btn" onClick={cast} disabled={!canCast}>
              {canCast ? '🎣 CAST LINE' : 'waiting for a bite…'}
              {cooldownLeft > 0 && <span className="cooldown" style={{ transform: `scaleX(${progress})` }} />}
            </button>
            <div className="row" style={{ gap: 6 }}>
              <span className="muted small">rod</span>
              <select value={me.player.equippedRod} onChange={(e) => equip(e.target.value)}>
                {me.rods.map((r) => (
                  <option key={r.line} value={r.line}>
                    {gamedata.rods[r.line].emoji} {gamedata.rods[r.line].name} T{r.tier}
                  </option>
                ))}
              </select>
            </div>
            <div className="spacer" />
            <span className="muted small">
              {(tierDef.catchRate * 100).toFixed(0)}% hook · {(tierDef.castMs / 1000).toFixed(1)}s
              {' '}· <a style={{ cursor: 'pointer', color: 'var(--blue)', fontWeight: 700 }} onClick={() => setTab('rods')}>upgrade ↗</a>
            </span>
          </div>
        </div>

        <div className="panel">
          <h3>Latest catches</h3>
          {recent.length === 0
            ? <div className="muted small">Hit CAST — your haul shows up here.</div>
            : (
              <div className="catch-strip">
                {recent.map((r, i) => (
                  <span className="item" key={i}>{r.emoji} {r.title}<span className={`chip ${r.rarity === 'miss' ? 'common' : r.rarity}`}>{r.rarity}</span></span>
                ))}
              </div>
            )}
        </div>
      </div>

      <div className="stack">
        <div className="panel">
          <h3>🧊 Cooler <span className="lite">— quick sell</span></h3>
          {invRows.length === 0 && <div className="muted small">Empty. Fish land here.</div>}
          {invRows.slice(0, 6).map((r) => {
            const sp = gamedata.species[r.species];
            return (
              <div className="qrow" key={r.species}>
                <span>{sp ? sp.emoji : '🥾'}</span>
                <span className="nm">{sp ? sp.name : 'Junk'} <span className="muted">×{r.qty}</span></span>
                <span className="val muted">{fmt(r.unit)}g</span>
                <button className="small" onClick={() => sellOne(r.species, r.qty)}>sell</button>
              </div>
            );
          })}
          {invRows.length > 6 && (
            <div className="muted small" style={{ padding: '4px 0' }}>
              +{invRows.length - 6} more — <a style={{ color: 'var(--blue)', cursor: 'pointer', fontWeight: 700 }} onClick={() => setTab('inventory')}>open inventory ↗</a>
            </div>
          )}
          {invRows.length > 0 && (
            <div className="row" style={{ marginTop: 10 }}>
              <button className="sell" style={{ flex: 1 }} onClick={sellEverything}>
                SELL ALL ≈ {fmt(coolerTotal)}g
              </button>
            </div>
          )}
          <div className="muted small" style={{ marginTop: 8 }}>
            instant = {Math.round(gamedata.econ.instantSellRate * 100)}% of market · better prices on the <a style={{ color: 'var(--blue)', cursor: 'pointer', fontWeight: 700 }} onClick={() => setTab('market')}>market ↗</a>
          </div>
        </div>

        <div className="panel">
          <h3>👥 Crew</h3>
          {me.fishermen.length === 0 && (
            <div className="muted small">
              Nobody hired yet. First deckhand costs {fmt(gamedata.fishermen.hireCosts[0])}g —{' '}
              <a style={{ color: 'var(--blue)', cursor: 'pointer', fontWeight: 700 }} onClick={() => setTab('crew')}>hire ↗</a>
            </div>
          )}
          {me.fishermen.map((f) => (
            <div className="qrow" key={f.id}>
              <span className={`dot ${f.status}`} />
              <span className="nm">{f.name} <span className="muted">{gamedata.rods[f.rodLine].emoji}</span></span>
              {f.status === 'active'
                ? <span className="val muted">🐟 in {countdown(f.nextCatchAt, now)}</span>
                : <button className="small primary" onClick={() => payCrew(f.id)}>pay {fmt(f.wage)}g</button>}
            </div>
          ))}
          {me.fishermen.length > 0 && me.fishermen.length < gamedata.fishermen.maxCount && (
            <div className="muted small" style={{ marginTop: 6 }}>
              slot open — next hire {fmt(gamedata.fishermen.hireCosts[me.fishermen.length])}g ·{' '}
              <a style={{ color: 'var(--blue)', cursor: 'pointer', fontWeight: 700 }} onClick={() => setTab('crew')}>crew ↗</a>
            </div>
          )}
        </div>

        <div className="panel">
          <h3>📈 Movers</h3>
          {movers.length === 0 && <div className="muted small">Warming up the tape…</div>}
          {movers.map(({ sp, m }) => (
            <div className="qrow" key={sp.id} style={{ cursor: 'pointer' }} onClick={() => goTrade(sp.id)}>
              <span>{sp.emoji}</span>
              <span className="nm">{sp.name}</span>
              <span className="val">{fmt(m.last)}g</span>
              <span className={m.changePct >= 0 ? 'pct-up' : 'pct-down'}>
                {m.changePct >= 0 ? '▲' : '▼'}{Math.abs(m.changePct).toFixed(1)}%
              </span>
            </div>
          ))}
          <div className="statline" style={{ marginTop: 6 }}>
            <span>MKT OPEN 24/7</span><span>● bots trading</span>
          </div>
        </div>
      </div>
    </div>
  );
}
