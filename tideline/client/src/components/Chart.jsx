import React, { useEffect, useRef } from 'react';

// Candlestick chart drawn on canvas. Missing minutes are filled with flat
// carry-forward candles so the timeline reads continuously.

const W = 640;
const H = 240;
const PAD_R = 54;
const PAD_T = 12;
const PAD_B = 22;
const BUCKET = 60_000;
const MAX_BUCKETS = 60;

export default function Chart({ candles, last }) {
  const ref = useRef(null);

  useEffect(() => {
    const ctx = ref.current.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#eaf3f7';
    ctx.fillRect(0, 0, W, H);

    // Build a continuous series.
    const nowB = Math.floor(Date.now() / BUCKET) * BUCKET;
    const series = [];
    if (candles && candles.length > 0) {
      const byT = new Map(candles.map((c) => [c.t, c]));
      const firstT = Math.max(candles[0].t, nowB - (MAX_BUCKETS - 1) * BUCKET);
      let prevClose = candles[0].c;
      for (let t = firstT; t <= nowB; t += BUCKET) {
        const c = byT.get(t);
        if (c) {
          series.push(c);
          prevClose = c.c;
        } else {
          series.push({ t, o: prevClose, h: prevClose, l: prevClose, c: prevClose, v: 0 });
        }
      }
    }

    if (series.length === 0) {
      ctx.fillStyle = '#7d6b52';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No trades yet — the tape starts with the first fill.', W / 2, H / 2);
      return;
    }

    let lo = Infinity;
    let hi = -Infinity;
    for (const c of series) {
      lo = Math.min(lo, c.l);
      hi = Math.max(hi, c.h);
    }
    if (last != null) { lo = Math.min(lo, last); hi = Math.max(hi, last); }
    const range = Math.max(1, hi - lo);
    lo -= range * 0.08;
    hi += range * 0.08;

    const plotW = W - PAD_R;
    const plotH = H - PAD_T - PAD_B;
    const y = (p) => PAD_T + plotH * (1 - (p - lo) / (hi - lo));
    const step = plotW / series.length;
    const bw = Math.max(2, Math.min(9, step * 0.6));

    // Grid + labels
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    for (let i = 0; i <= 4; i++) {
      const p = lo + ((hi - lo) * i) / 4;
      const yy = y(p);
      ctx.strokeStyle = 'rgba(51, 38, 26, 0.10)';
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(plotW, yy);
      ctx.stroke();
      ctx.fillStyle = '#7d6b52';
      ctx.fillText(Math.round(p).toLocaleString(), plotW + 6, yy + 4);
    }

    // Candles
    series.forEach((c, i) => {
      const x = i * step + step / 2;
      const up = c.c >= c.o;
      const color = c.v === 0 ? 'rgba(125, 107, 82, 0.35)' : up ? '#2f9e51' : '#d94f43';
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y(c.h));
      ctx.lineTo(x, y(c.l));
      ctx.stroke();
      const top = y(Math.max(c.o, c.c));
      const hgt = Math.max(1.5, Math.abs(y(c.o) - y(c.c)));
      ctx.fillRect(x - bw / 2, top, bw, hgt);
    });

    // Last price dashed line
    if (last != null) {
      ctx.strokeStyle = '#e79f1e';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(0, y(last));
      ctx.lineTo(plotW, y(last));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#c07f0a';
      ctx.fillText(Math.round(last).toLocaleString(), plotW + 6, y(last) + 4);
    }

    // Time labels (sparse)
    ctx.fillStyle = '#7d6b52';
    ctx.textAlign = 'center';
    const every = Math.ceil(series.length / 6);
    series.forEach((c, i) => {
      if (i % every !== 0) return;
      const d = new Date(c.t);
      const label = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
      ctx.fillText(label, i * step + step / 2, H - 6);
    });
  }, [candles, last]);

  return <canvas ref={ref} width={W} height={H} style={{ width: '100%', borderRadius: 8 }} />;
}
