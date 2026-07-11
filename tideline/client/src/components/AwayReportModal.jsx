import React from 'react';
import { fmt } from '../api.js';

function human(ms) {
  const h = Math.floor(ms / 3600_000);
  const m = Math.round((ms % 3600_000) / 60_000);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function AwayReportModal({ report, gamedata, onClose }) {
  const entries = Object.entries(report.catches || {});
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>⚓ While you were away…</h2>
        <div className="muted small" style={{ marginBottom: 12 }}>
          Your crew fished for {human(Math.min(report.elapsedMs, gamedata.fishermen.offlineCapMs))}
          {report.elapsedMs > gamedata.fishermen.offlineCapMs ? ' (offline cap reached)' : ''}.
        </div>
        {entries.length > 0 && (
          <table className="data">
            <tbody>
              {entries.map(([sp, n]) => {
                const s = gamedata.species[sp];
                return (
                  <tr key={sp}>
                    <td>{s ? `${s.emoji} ${s.name}` : '🥾 Junk'}</td>
                    <td className="right">× {n}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <div style={{ marginTop: 12 }} className="small">
          {report.autoSoldGold > 0 && <div>Auto-sold for <b style={{ color: 'var(--gold)' }}>{fmt(report.autoSoldGold)} 🪙</b></div>}
          {report.wagesPaid > 0 && <div>Wages paid: <b style={{ color: 'var(--red)' }}>−{fmt(report.wagesPaid)} 🪙</b></div>}
          {report.idled.length > 0 && (
            <div style={{ color: 'var(--red)', marginTop: 6 }}>
              ⚠️ {report.idled.join(', ')} stopped working — you couldn't cover wages. Pay them on the Crew tab.
            </div>
          )}
        </div>
        <div style={{ marginTop: 18, textAlign: 'right' }}>
          <button className="primary" onClick={onClose}>Back to the docks</button>
        </div>
      </div>
    </div>
  );
}
