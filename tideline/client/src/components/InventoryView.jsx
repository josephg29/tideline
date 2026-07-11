import React from 'react';
import { api, fmt } from '../api.js';

export default function InventoryView({ me, gamedata, summary, applyState, toast, goTrade }) {
  const rows = me.inventory.filter((i) => i.qty > 0);

  const sell = async (species, qty) => {
    try {
      const res = await api('/instant-sell', { species, qty });
      applyState(res.state);
      toast(`Sold ${qty} for ${fmt(res.gold)} 🪙 (${fmt(res.unit)} each)`, 'gold');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const instantOf = (species) =>
    species === 'junk' ? gamedata.econ.junkValue : summary?.[species]?.instant ?? Math.floor(gamedata.species[species].base * gamedata.econ.instantSellRate);

  const totalInstant = rows.reduce((s, r) => s + instantOf(r.species) * r.qty, 0);

  return (
    <div className="panel" style={{ maxWidth: 860, margin: '0 auto' }}>
      <h3>Inventory {rows.length > 0 && <span className="muted small">— instant-sells for ≈{fmt(totalInstant)} 🪙 total</span>}</h3>
      {rows.length === 0 && <div className="muted">Nothing in the cooler yet. Go cast a line on the Dock.</div>}
      {rows.length > 0 && (
        <table className="data">
          <thead>
            <tr>
              <th>Catch</th><th>Rarity</th><th className="right">Qty</th>
              <th className="right">Market last</th><th className="right">Instant / ea</th><th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const sp = gamedata.species[r.species];
              const isJunk = r.species === 'junk';
              const unit = instantOf(r.species);
              return (
                <tr key={r.species}>
                  <td>{isJunk ? '🥾 Junk' : `${sp.emoji} ${sp.name}`}</td>
                  <td><span className={`chip ${isJunk ? 'junk' : sp.rarity}`}>{isJunk ? 'junk' : sp.rarity}</span></td>
                  <td className="right">{fmt(r.qty)}</td>
                  <td className="right">{isJunk ? <span className="muted">not traded</span> : `${fmt(summary?.[r.species]?.last ?? sp.base)} 🪙`}</td>
                  <td className="right">{fmt(unit)} 🪙</td>
                  <td className="right">
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <button className="small" onClick={() => sell(r.species, 1)}>Sell 1</button>
                      <button className="small" onClick={() => sell(r.species, r.qty)}>Sell all</button>
                      {!isJunk && <button className="small buy" onClick={() => goTrade(r.species)}>Trade ↗</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="muted small" style={{ marginTop: 12 }}>
        Instant-sell pays {Math.round(gamedata.econ.instantSellRate * 100)}% of the current market price — fast but below market.
        Placing a sell order on the Market usually nets more.
      </div>
    </div>
  );
}
