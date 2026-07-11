import React from 'react';
import { fmt } from '../api.js';

// Old-web marquee, but earnest: a live price tape for all species.
export default function Ticker({ gamedata, summary, onPick }) {
  const items = Object.values(gamedata.species).map((sp) => {
    const m = summary?.[sp.id];
    const pct = m?.changePct ?? 0;
    return (
      <span className="it" key={sp.id} onClick={() => onPick(sp.id)}>
        {sp.emoji} {sp.name.toUpperCase()} {fmt(m?.last ?? sp.base)}g{' '}
        <span className={pct >= 0 ? 'pct-up' : 'pct-down'}>{pct >= 0 ? '▲' : '▼'}{Math.abs(pct).toFixed(1)}%</span>
      </span>
    );
  });
  const run = (key) => (
    <React.Fragment key={key}>
      <span className="sep">✦ TIDELINE FISH EXCHANGE ✦</span>
      {items}
      <span className="sep">✦ OPEN 24/7 ✦</span>
    </React.Fragment>
  );
  return (
    <div className="ticker">
      <div className="ticker-inner">{[run('a'), run('b')]}</div>
    </div>
  );
}
