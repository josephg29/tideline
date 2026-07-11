import React, { useEffect, useRef, useState } from 'react';
import { fmt } from '../api.js';

const TABS = [
  ['dock', 'Dock'],
  ['inventory', 'Inventory'],
  ['rods', 'Rods'],
  ['crew', 'Crew'],
  ['market', 'Market'],
];

export default function TopBar({ me, tab, setTab, onLogout }) {
  const gold = me.player.gold;
  const prev = useRef(gold);
  const [flash, setFlash] = useState('');

  useEffect(() => {
    if (gold !== prev.current) {
      setFlash(gold > prev.current ? 'flash-up' : 'flash-down');
      prev.current = gold;
      const t = setTimeout(() => setFlash(''), 700);
      return () => clearTimeout(t);
    }
  }, [gold]);

  return (
    <div className="topbar">
      <div className="logo">🎣 Tide<em>line</em></div>
      <div className="tabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div className={`goldpill ${flash}`}>🪙 {fmt(gold)}</div>
      <div className="whoami">{me.player.name}</div>
      <button className="small" onClick={onLogout}>Sign out</button>
    </div>
  );
}
