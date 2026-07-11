import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, nowMs } from './db.js';
import { ECON } from './gamedata.js';

const SESSION_TTL = 30 * 24 * 3600_000;
const COOKIE = 'tl_session';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split('$');
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function createPlayer(email, password, name) {
  email = String(email || '').trim().toLowerCase();
  name = String(name || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'Enter a valid email address.');
  if (!password || String(password).length < 6) throw new ApiError(400, 'Password must be at least 6 characters.');
  if (!name || name.length > 24) throw new ApiError(400, 'Pick a display name (1–24 characters).');
  const existing = db.prepare('SELECT id FROM players WHERE email = ?').get(email);
  if (existing) throw new ApiError(409, 'An account with that email already exists.');

  const now = nowMs();
  const create = db.transaction(() => {
    const { lastInsertRowid: id } = db
      .prepare('INSERT INTO players (email, name, pass_hash, gold, equipped_rod, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(email, name, hashPassword(String(password)), ECON.startGold, 'basic', now);
    db.prepare('INSERT INTO player_rods (player_id, line, tier) VALUES (?, ?, 1)').run(id, 'basic');
    return Number(id);
  });
  return create();
}

export function login(email, password) {
  email = String(email || '').trim().toLowerCase();
  const player = db.prepare('SELECT * FROM players WHERE email = ? AND is_bot = 0').get(email);
  if (!player || !verifyPassword(String(password || ''), player.pass_hash)) {
    throw new ApiError(401, 'Wrong email or password.');
  }
  return player.id;
}

export function createSession(playerId) {
  const token = randomBytes(32).toString('hex');
  const now = nowMs();
  db.prepare('INSERT INTO sessions (token, player_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(token, playerId, now, now + SESSION_TTL);
  return token;
}

export function destroySession(token) {
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function sessionPlayerId(token) {
  if (!token) return null;
  const row = db.prepare('SELECT player_id, expires_at FROM sessions WHERE token = ?').get(token);
  if (!row) return null;
  if (row.expires_at < nowMs()) {
    destroySession(token);
    return null;
  }
  return row.player_id;
}

export function tokenFromRequest(req) {
  const auth = req.headers['authorization'];
  if (auth && auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const cookies = req.headers.cookie;
  if (!cookies) return null;
  for (const part of cookies.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function setSessionCookie(res, token) {
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`);
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}

// Express middleware: attaches req.playerId or 401s.
export function requireAuth(req, res, next) {
  const playerId = sessionPlayerId(tokenFromRequest(req));
  if (!playerId) return res.status(401).json({ error: 'Not signed in.' });
  req.playerId = playerId;
  next();
}
