import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import AuthScreen from './components/AuthScreen.jsx';
import TopBar from './components/TopBar.jsx';
import Ticker from './components/Ticker.jsx';
import Dashboard from './components/Dashboard.jsx';
import InventoryView from './components/InventoryView.jsx';
import RodsView from './components/RodsView.jsx';
import CrewView from './components/CrewView.jsx';
import MarketView from './components/MarketView.jsx';
import AwayReportModal from './components/AwayReportModal.jsx';

export default function App() {
  const [me, setMe] = useState(undefined); // undefined = loading, null = logged out
  const [gamedata, setGamedata] = useState(null);
  const [summary, setSummary] = useState(null);
  const [tab, setTab] = useState('dock');
  const [marketSpecies, setMarketSpecies] = useState('dock_minnow');
  const [toasts, setToasts] = useState([]);
  const [awayReport, setAwayReport] = useState(null);
  const wsBus = useRef(new EventTarget());
  const wsRef = useRef(null);

  const toast = useCallback((text, kind = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const applyState = useCallback((state) => {
    setMe(state);
    if (state?.awayReport) setAwayReport(state.awayReport);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      applyState(await api('/state'));
    } catch (err) {
      if (err.status === 401) setMe(null);
    }
  }, [applyState]);

  const refreshSummary = useCallback(async () => {
    try {
      setSummary(await api('/market/summary'));
    } catch { /* not signed in yet */ }
  }, []);

  useEffect(() => {
    api('/gamedata').then(setGamedata).catch(() => toast('Could not reach the server.', 'error'));
    refreshState();
  }, []);

  useEffect(() => {
    if (me) refreshSummary();
  }, [!!me]);

  // Debounced summary refresh on any trade tick.
  const summaryTimer = useRef(null);
  const scheduleSummary = useCallback(() => {
    if (summaryTimer.current) return;
    summaryTimer.current = setTimeout(() => {
      summaryTimer.current = null;
      refreshSummary();
    }, 3000);
  }, [refreshSummary]);

  // WebSocket lifecycle — connect while signed in, resync on reconnect.
  useEffect(() => {
    if (!me) return;
    let closed = false;
    let retry = 800;

    function connect() {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${proto}://${location.host}/ws`);
      wsRef.current = ws;
      ws.onopen = () => { retry = 800; refreshState(); };
      ws.onmessage = (e) => {
        let msg;
        try { msg = JSON.parse(e.data); } catch { return; }
        wsBus.current.dispatchEvent(new CustomEvent(msg.t, { detail: msg }));
        if (msg.t === 'gold') setMe((m) => (m ? { ...m, player: { ...m.player, gold: msg.gold } } : m));
        if (msg.t === 'sync') refreshState();
        if (msg.t === 'trade') scheduleSummary();
        if (msg.t === 'fill') {
          toast(`${msg.side === 'buy' ? 'Bought' : 'Sold'} ${msg.qty} × ${gamedataName(msg.species)} @ ${msg.price} 🪙`, 'gold');
          refreshState();
        }
      };
      ws.onclose = () => {
        if (closed) return;
        setTimeout(connect, retry);
        retry = Math.min(retry * 2, 10_000);
      };
    }
    connect();
    return () => { closed = true; wsRef.current?.close(); };
  }, [!!me]);

  function gamedataName(sp) {
    return gamedata?.species?.[sp]?.name || sp;
  }

  const logout = async () => {
    await api('/logout', {});
    setMe(null);
  };

  const goTrade = (species) => {
    setMarketSpecies(species);
    setTab('market');
  };

  if (me === undefined || !gamedata) {
    return <div className="auth-wrap"><div className="muted">Reeling in…</div></div>;
  }
  if (me === null) {
    return <AuthScreen onAuthed={(state) => { applyState(state); setTab('dock'); }} />;
  }

  return (
    <div className="app">
      <TopBar me={me} tab={tab} setTab={setTab} onLogout={logout} />
      <Ticker gamedata={gamedata} summary={summary} onPick={goTrade} />
      <div className="main">
        {tab === 'dock' && (
          <Dashboard
            me={me} gamedata={gamedata} summary={summary} applyState={applyState}
            refreshState={refreshState} toast={toast} goTrade={goTrade} setTab={setTab}
          />
        )}
        {tab === 'inventory' && (
          <InventoryView me={me} gamedata={gamedata} summary={summary} applyState={applyState} toast={toast} goTrade={goTrade} />
        )}
        {tab === 'rods' && (
          <RodsView me={me} gamedata={gamedata} applyState={applyState} toast={toast} />
        )}
        {tab === 'crew' && (
          <CrewView me={me} gamedata={gamedata} applyState={applyState} toast={toast} />
        )}
        {tab === 'market' && (
          <MarketView
            me={me} gamedata={gamedata} summary={summary} species={marketSpecies}
            setSpecies={setMarketSpecies} applyState={applyState} toast={toast} wsBus={wsBus.current}
          />
        )}
      </div>
      <div className="toasts">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}
      </div>
      {awayReport && (
        <AwayReportModal report={awayReport} gamedata={gamedata} onClose={() => setAwayReport(null)} />
      )}
    </div>
  );
}
