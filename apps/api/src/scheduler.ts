// Random-but-bounded attack scheduling (P8) and honest reminders mixed in (P1).
import { db } from './db/index.js';
import { activeToday, localDay } from './activity.js';
import { createAttack, expireOld } from './attacks.js';
import { notify } from './push.js';
import { fill, PUSH, userLang } from './i18n.js';
import { getFlag, setFlag } from './jobs.js';

type Candidate = {
  user_id: string;
  timezone: string;
  quiet_start: number;
  quiet_end: number;
  max_attacks_per_day: number;
  attacks_paused_until: string | null;
};

const MIN_GAP_H = 3;
const P_PER_MINUTE = 1 / 90; // ≈ one attack per 1.5 h of eligible time, capped per day

function localHour(tz: string, d = new Date()): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(d)) % 24;
}

function inQuiet(h: number, start: number, end: number): boolean {
  return start > end ? h >= start || h < end : h >= start && h < end;
}

export async function schedulerTick(now = new Date()) {
  const expired = expireOld();
  if (expired) console.log(`[sched] expired ${expired} unopened attack(s)`);

  const users = db
    .prepare(
      `SELECT p.user_id, p.timezone, p.quiet_start, p.quiet_end, p.max_attacks_per_day, p.attacks_paused_until
       FROM profile p WHERE p.attacks_enabled=1 AND EXISTS (SELECT 1 FROM device d WHERE d.user_id=p.user_id)`,
    )
    .all() as Candidate[];

  for (const u of users) {
    const h = localHour(u.timezone, now);
    if (inQuiet(h, u.quiet_start, u.quiet_end)) continue;
    if (u.attacks_paused_until && new Date(u.attacks_paused_until) > now) continue;

    // Honest reminder at 19:00 when the streak is about to go out.
    if (h === 19 && !activeToday(u.user_id)) {
      const key = `remind:${u.user_id}:${localDay(u.timezone, now)}`;
      const streak = db.prepare('SELECT current FROM streak WHERE user_id=?').pluck().get(u.user_id) as number | undefined;
      if (streak && !getFlag(key)) {
        setFlag(key, '1');
        const lang = userLang(u.user_id);
        await notify(u.user_id, { title: PUSH.streakTitle[lang], body: fill(PUSH.streakBody[lang], { n: streak }), url: '/lessons', tag: 'streak' });
      }
    }

    // P8: no new message while the last one waits unopened or missed — someone who is away comes back
    // to one message, not a stack of them.
    const waiting = db
      .prepare("SELECT 1 FROM attack_event WHERE user_id=? AND ((outcome='pending' AND opened_at IS NULL) OR (outcome='expired' AND outcome_reason IS NULL)) LIMIT 1")
      .get(u.user_id);
    if (waiting) continue;

    const last = db.prepare('SELECT MAX(sent_at) FROM attack_event WHERE user_id=?').pluck().get(u.user_id) as string | null;
    if (last && now.getTime() - Date.parse(last) < MIN_GAP_H * 3_600_000) continue;
    const today = localDay(u.timezone, now);
    const sentToday = (db.prepare('SELECT sent_at FROM attack_event WHERE user_id=? ORDER BY sent_at DESC LIMIT 10').pluck().all(u.user_id) as string[]).filter(
      (s) => localDay(u.timezone, new Date(s)) === today,
    ).length;
    if (sentToday >= u.max_attacks_per_day) continue;
    if (Math.random() > P_PER_MINUTE) continue;

    const r = await createAttack(u.user_id, { origin: 'scheduler' });
    if (r) console.log(`[sched] attack ${r.attack.id} → ${u.user_id} (${r.attack.scheme_id}), pushed=${r.pushed}`);
  }
}
