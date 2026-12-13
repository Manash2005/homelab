import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const path = process.env.DB_PATH ?? fileURLToPath(new URL('../../data/hub.db', import.meta.url))
if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })

export const db = new Database(path)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

/**
 * Append only: never edit an entry that has shipped, add a new one.
 * SQLite's user_version counts how many have run.
 * Times are Unix milliseconds; `detail` columns hold JSON.
 */
const migrations = [
  `
  CREATE TABLE services (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    kind        TEXT NOT NULL,
    url         TEXT NOT NULL,
    health_path TEXT NOT NULL,
    enabled     INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE health_checks (
    id         INTEGER PRIMARY KEY,
    service_id TEXT NOT NULL REFERENCES services(id),
    checked_at INTEGER NOT NULL,
    status     TEXT NOT NULL CHECK (status IN ('up', 'degraded', 'down')),
    latency_ms INTEGER,
    detail     TEXT NOT NULL
  );
  CREATE INDEX health_checks_by_service ON health_checks (service_id, checked_at);
  CREATE TABLE events (
    id         INTEGER PRIMARY KEY,
    created_at INTEGER NOT NULL,
    level      TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error')),
    source     TEXT NOT NULL,
    title      TEXT NOT NULL,
    detail     TEXT
  );
  `,
]

const applied = db.pragma('user_version', { simple: true }) as number
for (let i = applied; i < migrations.length; i++) {
  db.transaction(() => {
    db.exec(migrations[i])
    db.pragma(`user_version = ${i + 1}`)
  })()
}
