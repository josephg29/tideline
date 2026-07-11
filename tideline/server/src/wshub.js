// WebSocket hub: authenticated connections, per-player and broadcast pushes.
// Resting orders live server-side, so a disconnect never cancels anything —
// the client simply resyncs full state on reconnect.

import { WebSocketServer } from 'ws';
import { sessionPlayerId, tokenFromRequest } from './auth.js';

const conns = new Map(); // playerId -> Set<ws>

export function attachWs(httpServer) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    if (!req.url.startsWith('/ws')) return socket.destroy();
    let token = tokenFromRequest(req);
    const url = new URL(req.url, 'http://localhost');
    if (!token) token = url.searchParams.get('token');
    const playerId = sessionPlayerId(token);
    if (!playerId) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      return socket.destroy();
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.playerId = playerId;
      let set = conns.get(playerId);
      if (!set) conns.set(playerId, (set = new Set()));
      set.add(ws);
      ws.on('close', () => {
        set.delete(ws);
        if (set.size === 0) conns.delete(playerId);
      });
      ws.send(JSON.stringify({ t: 'hello', playerId }));
    });
  });

  return wss;
}

export function sendTo(playerId, msg) {
  const set = conns.get(playerId);
  if (!set) return;
  const data = JSON.stringify(msg);
  for (const ws of set) {
    if (ws.readyState === ws.OPEN) ws.send(data);
  }
}

export function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const set of conns.values()) {
    for (const ws of set) {
      if (ws.readyState === ws.OPEN) ws.send(data);
    }
  }
}

export function connectedPlayerIds() {
  return [...conns.keys()];
}
