import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, fmt } from '../api.js';
import Chart from './Chart.jsx';

export default function MarketView({ me, gamedata, summary, species, setSpecies, applyState, toast, wsBus }) {
  const [data, setData] = useState(null); // { book, trades, candles }
  const [orders, setOrders] = useState([]);
  const [side, setSide] = useState('sell');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('1');
  const priceTouched = useRef(false);
  const candleTimer = useRef(null);

  const sp = gamedata.species[species];
  const sum = summary?.[species];
  const held = me.inventory.find((i) => i.species === species)?.qty ?? 0;

  const loadMarket = useCallback(async () => {
    try {
      setData(await api(`/market/${species}`));
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [species]);

  const loadOrders = useCallback(async () => {
    try {
      setOrders(await api('/orders/mine'));
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    setData(null);
    priceTouched.current = false;
    loadMarket();
    loadOrders();
  }, [species]);

  // Live updates over the ws bus.
  useEffect(() => {
    const onBook = (e) => {
      if (e.detail.species !== species) return;
      setData((d) => (d ? { ...d, book: e.detail.book } : d));
    };
    const onTrade = (e) => {
      if (e.detail.species !== species) return;
      setData((d) => (d ? { ...d, trades: [{ price: e.detail.price, qty: e.detail.qty, ts: e.detail.ts }, ...d.trades].slice(0, 15) } : d));
      if (!candleTimer.current) {
        candleTimer.current = setTimeout(() => {
          candleTimer.current = null;
          loadMarket();
        }, 4000);
      }
    };
    const onFill = () => loadOrders();
    wsBus.addEventListener('book', onBook);
    wsBus.addEventListener('trade', onTrade);
    wsBus.addEventListener('fill', onFill);
    return () => {
      wsBus.removeEventListener('book', onBook);
      wsBus.removeEventListener('trade', onTrade);
      wsBus.removeEventListener('fill', onFill);
    };
  }, [species, wsBus, loadMarket, loadOrders]);

  // Sensible default price: join the best level on your side of the spread.
  useEffect(() => {
    if (priceTouched.current || !data) return;
    const best = side === 'sell'
      ? data.book.asks[0]?.[0] ?? sum?.last ?? sp.base
      : data.book.bids[0]?.[0] ?? sum?.last ?? sp.base;
    setPrice(String(best));
  }, [data, side, species]);

  const placeOrder = async () => {
    try {
      const res = await api('/orders', { species, side, price: Number(price), qty: Number(qty) });
      applyState(res.state);
      const o = res.order;
      if (o.status === 'filled') toast(`Filled: ${o.side} ${o.qty} ${sp.name} @ ≤${fmt(o.price)} 🪙`, 'gold');
      else if (o.filled > 0) toast(`Partially filled (${o.filled}/${o.qty}) — rest is resting on the book.`);
      else toast('Order resting on the book.');
      loadOrders();
      loadMarket();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const instantSell = async () => {
    try {
      const q = Math.min(held, Math.max(1, Number(qty) || 1));
      const res = await api('/instant-sell', { species, qty: q });
      applyState(res.state);
      toast(`Instant-sold ${q} for ${fmt(res.gold)} 🪙`, 'gold');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const cancel = async (id) => {
    try {
      applyState(await api(`/orders/${id}/cancel`, {}));
      loadOrders();
      loadMarket();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const est = Number(price) * Number(qty) || 0;
  const fee = side === 'sell' ? Math.floor(est * gamedata.econ.feeRate) : 0;

  const bySpecies = Object.values(gamedata.species);

  return (
    <div className="market-grid">
      {/* species list */}
      <div className="panel" style={{ padding: 10 }}>
        <div className="col-h muted small" style={{ padding: '4px 10px', textTransform: 'uppercase', fontSize: 11 }}>Species</div>
        <div className="species-list">
          {bySpecies.map((s) => {
            const m = summary?.[s.id];
            const pct = m?.changePct ?? 0;
            return (
              <div key={s.id} className={`sp ${s.id === species ? 'active' : ''}`} onClick={() => setSpecies(s.id)}>
                <span>{s.emoji}</span>
                <span className="nm">{s.name}</span>
                <span className="px">{fmt(m?.last ?? s.base)}</span>
                <span className={pct >= 0 ? 'pct-up' : 'pct-down'}>{pct >= 0 ? '▲' : '▼'}{Math.abs(pct).toFixed(1)}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* chart + book + tape */}
      <div className="stack">
        <div className="panel">
          <div className="row" style={{ marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>{sp.emoji} {sp.name}</h3>
            <span className={`chip ${sp.rarity}`}>{sp.rarity}</span>
            <div className="spacer" />
            <span className="muted small">last <b style={{ color: 'var(--gold)' }}>{fmt(sum?.last ?? sp.base)} 🪙</b> · base {fmt(sp.base)}</span>
          </div>
          <Chart candles={data?.candles ?? []} last={sum?.last ?? null} />
        </div>
        <div className="panel">
          <h3>Order book</h3>
          <div className="book">
            <div>
              <div className="col-h">Buyers (bids)</div>
              {(data?.book.bids ?? []).map(([p, q], i) => (
                <div className="lvl bid" key={i}><span>{fmt(p)} 🪙</span><span>× {fmt(q)}</span></div>
              ))}
              {(data?.book.bids ?? []).length === 0 && <div className="muted small">No bids.</div>}
            </div>
            <div>
              <div className="col-h">Sellers (asks)</div>
              {(data?.book.asks ?? []).map(([p, q], i) => (
                <div className="lvl ask" key={i}><span>{fmt(p)} 🪙</span><span>× {fmt(q)}</span></div>
              ))}
              {(data?.book.asks ?? []).length === 0 && <div className="muted small">No asks.</div>}
            </div>
          </div>
        </div>
      </div>

      {/* trade panel */}
      <div className="stack">
        <div className="panel trade-form">
          <h3>Trade {sp.name}</h3>
          <div className="muted small">You hold <b>{fmt(held)}</b> · gold {fmt(me.player.gold)} 🪙</div>
          <div className="sides">
            <button className={side === 'buy' ? 'on-buy' : ''} onClick={() => { setSide('buy'); priceTouched.current = false; }}>Buy</button>
            <button className={side === 'sell' ? 'on-sell' : ''} onClick={() => { setSide('sell'); priceTouched.current = false; }}>Sell</button>
          </div>
          <div className="frow">
            <label>Price</label>
            <input type="number" min="1" value={price} onChange={(e) => { priceTouched.current = true; setPrice(e.target.value); }} />
          </div>
          <div className="frow">
            <label>Qty</label>
            <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} />
          </div>
          <div className="est">
            {side === 'buy'
              ? <>Escrows <b>{fmt(est)} 🪙</b> until filled or canceled.</>
              : <>Proceeds ≈ <b>{fmt(est - fee)} 🪙</b> after {Math.round(gamedata.econ.feeRate * 100)}% fee.</>}
          </div>
          <button className={side === 'buy' ? 'buy' : 'sell'} onClick={placeOrder}>
            Place {side} order
          </button>
          {side === 'sell' && held > 0 && (
            <button onClick={instantSell}>
              ⚡ Instant-sell {Math.min(held, Math.max(1, Number(qty) || 1))} @ {fmt(sum?.instant ?? 0)} 🪙
            </button>
          )}
        </div>

        <div className="panel orders-list">
          <h3>My open orders</h3>
          {orders.length === 0 && <div className="muted small">None resting.</div>}
          {orders.map((o) => (
            <div className="o" key={o.id}>
              <span className={o.side === 'buy' ? 'pct-up' : 'pct-down'}>{o.side.toUpperCase()}</span>
              <span style={{ flex: 1 }}>{gamedata.species[o.species]?.emoji} {gamedata.species[o.species]?.name}</span>
              <span>{fmt(o.qty - o.filled)} @ {fmt(o.price)}</span>
              <button className="small danger" onClick={() => cancel(o.id)}>✕</button>
            </div>
          ))}
        </div>

        <div className="panel">
          <h3>Recent trades</h3>
          <div className="tape">
            {(data?.trades ?? []).map((tr, i) => (
              <div className="t" key={i}>
                <span className="muted">{new Date(tr.ts).toLocaleTimeString()}</span>
                <span>{fmt(tr.qty)} × {fmt(tr.price)} 🪙</span>
              </div>
            ))}
            {(data?.trades ?? []).length === 0 && <div className="muted small">Quiet out there.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
