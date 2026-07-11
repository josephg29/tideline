import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPECIES } from './gamedata.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.TIDELINE_DB || join(__dirname, '..', 'data', 'tideline.db');
mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS players (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT UNIQUE,
  name          TEXT NOT NULL,
  pass_hash     TEXT,
  gold          INTEGER NOT NULL DEFAULT 0,
  equipped_rod  TEXT NOT NULL DEFAULT 'basic',
  next_cast_at  INTEGER NOT NULL DEFAULT 0,
  is_bot        INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,
  player_id   INTEGER NOT NULL REFERENCES players(id),
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS player_rods (
  player_id  INTEGER NOT NULL REFERENCES players(id),
  line       TEXT NOT NULL,
  tier       INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (player_id, line)
);

CREATE TABLE IF NOT EXISTS inventory (
  player_id  INTEGER NOT NULL REFERENCES players(id),
  species    TEXT NOT NULL,
  qty        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, species)
);

CREATE TABLE IF NOT EXISTS fishermen (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id       INTEGER NOT NULL REFERENCES players(id),
  name            TEXT NOT NULL,
  rod_line        TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'active',  -- active | idle (unpaid)
  auto_sell       INTEGER NOT NULL DEFAULT 0,
  next_catch_at   INTEGER NOT NULL,
  paid_until      INTEGER NOT NULL,
  last_processed  INTEGER NOT NULL,
  hired_at        INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id   INTEGER NOT NULL REFERENCES players(id),
  species     TEXT NOT NULL,
  side        TEXT NOT NULL,               -- buy | sell
  price       INTEGER NOT NULL,
  qty         INTEGER NOT NULL,
  filled      INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'open', -- open | filled | canceled
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_book ON orders (species, side, status, price);
CREATE INDEX IF NOT EXISTS idx_orders_player ON orders (player_id, status);

CREATE TABLE IF NOT EXISTS trades (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  species        TEXT NOT NULL,
  price          INTEGER NOT NULL,
  qty            INTEGER NOT NULL,
  buyer_id       INTEGER NOT NULL,
  seller_id      INTEGER NOT NULL,
  fee            INTEGER NOT NULL DEFAULT 0,
  ts             INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_trades_species_ts ON trades (species, ts);

CREATE TABLE IF NOT EXISTS market_state (
  species     TEXT PRIMARY KEY,
  fair        REAL NOT NULL,
  last_price  INTEGER
);
`);

// Seed market state rows for every species (idempotent).
const seedMarket = db.prepare(
  'INSERT OR IGNORE INTO market_state (species, fair, last_price) VALUES (?, ?, NULL)'
);
for (const sp of Object.values(SPECIES)) seedMarket.run(sp.id, sp.base);

export function nowMs() {
  return Date.now();
}
