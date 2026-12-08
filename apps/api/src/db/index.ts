import Database from 'better-sqlite3';
import * as sqliteVec from 'sqlite-vec';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { config } from '../config.js';
import { migrations } from './migrations.js';

mkdirSync(dirname(config.DATABASE_PATH), { recursive: true });

// I3: the DB lives on a named Docker volume, never on an NTFS bind mount.
export const db = new Database(config.DATABASE_PATH);
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');
sqliteVec.load(db);

/** Applies pending app migrations. Call after Better Auth migrations (our FKs reference `user`). */
export function migrate() {
  db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  )`);
  const applied = new Set(
    db.prepare('SELECT name FROM _migrations').pluck().all() as string[],
  );
  for (const m of migrations) {
    if (applied.has(m.name)) continue;
    // Table rebuilds need FKs off (the pragma is ignored inside a transaction), then an integrity check.
    if (m.noForeignKeys) db.pragma('foreign_keys = OFF');
    try {
      db.transaction(() => {
        db.exec(m.sql);
        if (m.noForeignKeys) {
          const broken = db.pragma('foreign_key_check') as unknown[];
          if (broken.length) throw new Error(`foreign key check failed after ${m.name}: ${JSON.stringify(broken.slice(0, 3))}`);
        }
        db.prepare('INSERT INTO _migrations (name) VALUES (?)').run(m.name);
      })();
    } finally {
      if (m.noForeignKeys) db.pragma('foreign_keys = ON');
    }
    console.log(`[db] applied migration ${m.name}`);
  }
}

export function audit(userId: string | null, action: string, meta?: Record<string, unknown>) {
  db.prepare('INSERT INTO audit_log (user_id, action, meta_json) VALUES (?, ?, ?)').run(
    userId,
    action,
    meta ? JSON.stringify(meta) : null,
  );
}

export const nowIso = () => new Date().toISOString();
