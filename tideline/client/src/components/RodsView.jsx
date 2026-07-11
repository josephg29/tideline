import React from 'react';
import { api, fmt } from '../api.js';

const RARITY_VAR = {
  junk: 'var(--r-junk)', common: 'var(--r-common)', uncommon: 'var(--r-uncommon)',
  rare: 'var(--r-rare)', legendary: 'var(--r-legendary)',
};

export default function RodsView({ me, gamedata, applyState, toast }) {
  const gold = me.player.gold;

  const act = async (path, body, okMsg) => {
    try {
      applyState(await api(path, body));
      if (okMsg) toast(okMsg, 'gold');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="rod-grid">
      {Object.values(gamedata.rods).map((rod) => {
        const owned = me.rods.find((r) => r.line === rod.id);
        const tier = owned?.tier ?? 0;
        const shownTier = rod.tiers[Math.max(0, tier - 1)];
        const nextTier = tier > 0 && tier < 3 ? rod.tiers[tier] : null;
        const equipped = me.player.equippedRod === rod.id;
        const weights = shownTier.weights;
        const totalW = Object.values(weights).reduce((a, b) => a + b, 0);

        return (
          <div className="panel rod-card" key={rod.id}>
            <div className="head">
              <span className="emoji">{rod.emoji}</span>
              <h3>{rod.name}</h3>
              <div className="spacer" />
              {equipped && <span className="equipped-tag">EQUIPPED</span>}
            </div>
            <div className="muted small">{rod.blurb}</div>
            <div className="row">
              <span className="muted small">Tier</span>
              <div className="tier-pips">
                {[1, 2, 3].map((n) => <span key={n} className={n <= tier ? 'on' : ''} />)}
              </div>
              <div className="spacer" />
              <span className="muted small">
                {(shownTier.catchRate * 100).toFixed(0)}% hook rate · {(shownTier.castMs / 1000).toFixed(1)}s cast
              </span>
            </div>
            <div>
              <div className="wbar">
                {Object.entries(weights).map(([rar, w]) => (
                  w > 0 && <div key={rar} style={{ width: `${(w / totalW) * 100}%`, background: RARITY_VAR[rar] }} title={`${rar} ${w}%`} />
                ))}
              </div>
              <div className="wlegend" style={{ marginTop: 6 }}>
                {Object.entries(weights).map(([rar, w]) => (
                  w > 0 && <span key={rar}><i style={{ background: RARITY_VAR[rar] }} />{rar} {w}%</span>
                ))}
              </div>
            </div>
            <div className="actions">
              {tier === 0 && (
                <button className="primary" disabled={gold < rod.price} onClick={() => act('/rods/buy', { line: rod.id }, `Bought the ${rod.name}!`)}>
                  Buy — {fmt(rod.price)} 🪙
                </button>
              )}
              {tier > 0 && !equipped && (
                <button onClick={() => act('/rods/equip', { line: rod.id })}>Equip</button>
              )}
              {nextTier && (
                <button className="buy" disabled={gold < nextTier.upgradeCost} onClick={() => act('/rods/upgrade', { line: rod.id }, `${rod.name} upgraded to Tier ${tier + 1}!`)}>
                  Upgrade to T{tier + 1} — {fmt(nextTier.upgradeCost)} 🪙
                </button>
              )}
              {tier === 3 && <span className="muted small" style={{ alignSelf: 'center' }}>Fully upgraded</span>}
            </div>
            {nextTier && (
              <div className="muted small">
                T{tier + 1}: {Object.entries(nextTier.weights).filter(([, w]) => w > 0).map(([r, w]) => `${r} ${w}%`).join(' · ')}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
