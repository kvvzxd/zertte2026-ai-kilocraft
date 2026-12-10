// XP ledger + streak (огонёк). A day counts if the user did anything educational that day,
// in THEIR timezone (P8: Asia/Almaty, UTC+5).
import { db } from './db/index.js';

export const XP = {
  lesson: 10,
  quiz_correct: 5,
  resisted: 20,
  fell: 5, // still learned something — never punish (C12)
  trusted: 20, // a genuine message handled as a normal one (P1)
  verified: 15, // a genuine message checked through the official channel: never wrong, just not needed
  false_alarm: 5,
  check: 5,
  confirmed: 10,
} as const;

function localDay(tz: string, d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function recordActivity(userId: string, kind: string, amount: number, ref?: string) {
  const tz = (db.prepare('SELECT timezone FROM profile WHERE user_id=?').pluck().get(userId) as string | undefined) ?? 'Asia/Almaty';
  const today = localDay(tz);
  db.transaction(() => {
    if (amount) db.prepare('INSERT INTO xp_event (user_id, kind, amount, ref) VALUES (?, ?, ?, ?)').run(userId, kind, amount, ref ?? null);
    db.prepare('INSERT OR IGNORE INTO streak (user_id) VALUES (?)').run(userId);
    const s = db.prepare('SELECT current, longest, last_day, freezes FROM streak WHERE user_id=?').get(userId) as {
      current: number;
      longest: number;
      last_day: string | null;
      freezes: number;
    };
    if (s.last_day === today) return;
    let current = 1;
    let freezes = s.freezes;
    if (s.last_day) {
      const gap = dayDiff(s.last_day, today);
      if (gap === 1) current = s.current + 1;
      else if (gap === 2 && freezes > 0) {
        current = s.current + 1; // one missed day eaten by a freeze
        freezes -= 1;
      }
    }
    // Earn a freeze every 7 days (max 2).
    if (current % 7 === 0) freezes = Math.min(2, freezes + 1);
    db.prepare('UPDATE streak SET current=?, longest=MAX(longest, ?), last_day=?, freezes=? WHERE user_id=?').run(current, current, today, freezes, userId);
  })();
}

export function activeToday(userId: string): boolean {
  const tz = (db.prepare('SELECT timezone FROM profile WHERE user_id=?').pluck().get(userId) as string | undefined) ?? 'Asia/Almaty';
  return (db.prepare('SELECT last_day FROM streak WHERE user_id=?').pluck().get(userId) as string | undefined) === localDay(tz);
}

export { localDay };
