import { db } from './db/index.js';

export type Job = { id: number; kind: string; payload_json: string; attempts: number };

export function enqueue(kind: string, payload: Record<string, unknown>): number {
  return Number(db.prepare('INSERT INTO job (kind, payload_json) VALUES (?, ?)').run(kind, JSON.stringify(payload)).lastInsertRowid);
}

export function claim(): Job | null {
  return (
    (db
      .prepare(
        `UPDATE job SET status='running', attempts=attempts+1, started_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
         WHERE id = (SELECT id FROM job WHERE status='queued' ORDER BY id LIMIT 1)
         RETURNING id, kind, payload_json, attempts`,
      )
      .get() as Job | undefined) ?? null
  );
}

export function finish(id: number, result: unknown) {
  db.prepare(`UPDATE job SET status='done', result_json=?, finished_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).run(JSON.stringify(result), id);
}

export function fail(id: number, error: string) {
  db.prepare(`UPDATE job SET status='failed', error=?, finished_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).run(error.slice(0, 2000), id);
}

/** Jobs left 'running' by a crashed worker go back to the queue. */
export function requeueStale() {
  return db.prepare(`UPDATE job SET status='queued' WHERE status='running'`).run().changes;
}

export function getFlag(key: string): string | null {
  return (db.prepare('SELECT value FROM kv WHERE key=?').pluck().get(key) as string | undefined) ?? null;
}

export function setFlag(key: string, value: string) {
  db.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, value);
}

/** L5: batch generation pauses while the demo needs the GPU for live features. */
export const generationPaused = () => getFlag('generation_paused') === '1';
