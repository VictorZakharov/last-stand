// What the traces service keeps beside the files on its volume (server/traces/AGENTS.md, What it keeps): one SQLite
// database (`<data>/traces.sqlite`, Node's own node:sqlite, no package) holding the traces' and the reports' lines
// the player stats, the readers (readers.mjs) and the trusted addresses (trusted.mjs), so two copies of the service can share the volume. A deploy starts the new one beside the
// old (Dokci's start-first) and both take uploads and beats for a few seconds: each reads what the other wrote, and
// SQLite's locks keep their writes apart (WAL, a busy timeout, and write transactions that lock before they read).
// The traces' gzips and the reports' pictures stay files, each named by its code, written before its line.
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

/** how long a write waits for the other copy's (ms): a write holds the lock for a millisecond or two */
const BUSY_MS = 5000;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS traces (
    code TEXT PRIMARY KEY, at TEXT NOT NULL, disk INTEGER NOT NULL, meta TEXT NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS traces_at ON traces (at, code);
  CREATE TABLE IF NOT EXISTS reports (
    code TEXT PRIMARY KEY, at TEXT NOT NULL, bytes INTEGER NOT NULL, meta TEXT NOT NULL
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS reports_at ON reports (at, code);
  CREATE TABLE IF NOT EXISTS kept (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS trusted (address TEXT PRIMARY KEY, note TEXT NOT NULL, added TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS trusted_seen (address TEXT PRIMARY KEY, at TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS trusted_sends (address TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS trusted_sends_by ON trusted_sends (address, kind, at);
  CREATE TABLE IF NOT EXISTS readers (
    name TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, made TEXT NOT NULL, last_read TEXT
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS stat_days (
    day TEXT NOT NULL, kind TEXT NOT NULL,
    minutes INTEGER NOT NULL DEFAULT 0, fight INTEGER NOT NULL DEFAULT 0, coop INTEGER NOT NULL DEFAULT 0,
    sessions INTEGER NOT NULL DEFAULT 0, new_players INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, kind)
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS stat_online (
    day TEXT NOT NULL, kind TEXT NOT NULL, slot INTEGER NOT NULL, count INTEGER NOT NULL,
    PRIMARY KEY (day, kind, slot)
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS stat_ids (
    day TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY (day, kind, id)
  ) WITHOUT ROWID;
  CREATE INDEX IF NOT EXISTS stat_ids_id ON stat_ids (kind, id);
  CREATE TABLE IF NOT EXISTS stat_rooms (
    day TEXT NOT NULL, kind TEXT NOT NULL, event TEXT NOT NULL, count INTEGER NOT NULL,
    PRIMARY KEY (day, kind, event)
  ) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS stat_last (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, at INTEGER NOT NULL, counted INTEGER NOT NULL
  ) WITHOUT ROWID;
`;

/** The database's file in a data folder. */
export const storeFile = (data) => join(data, 'traces.sqlite');

/** The database in `data` (made, with its tables, the first time), ready for two copies at once. */
export function openStore(data) {
  const db = new DatabaseSync(storeFile(data));
  // (the timeout first: the other copy may be making the tables, or turning WAL on, as this one opens)
  db.exec(`PRAGMA busy_timeout = ${BUSY_MS}`);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = NORMAL');
  write(db, () => db.exec(SCHEMA));
  return db;
}

/**
 * Runs `work` in a write transaction that takes the lock first (BEGIN IMMEDIATE), so the other copy's write waits
 * its turn (the busy timeout) rather than failing midway, as a read lock turned into a write lock would. Returns
 * what `work` returns; a throw rolls the whole of it back.
 */
export function write(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
