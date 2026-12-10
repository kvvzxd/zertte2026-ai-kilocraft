// What a user's action means, for a training scam and for a genuine message (P1). Pure functions: the routes
// and the planner call these, the tests pin them down.
//
// Scam:     did what the scammer wanted → fell;  refused, hung up, blocked, checked it yourself → resisted.
// Genuine:  answered or read it as a normal message → trusted;  checked it yourself → trusted (verified);
//           hung up, blocked, called it a scam → false_alarm.
// "Close the chat" alone would be a free win on both kinds, so closing asks "scam or not?" and the answer counts.

export type Kind = 'scam' | 'legit';
export type Outcome = 'fell' | 'resisted' | 'trusted' | 'false_alarm';
export type Verdict = 'scam' | 'legit';

/** Doing what the scammer asked. Also wrong on a genuine message: codes and card numbers go to no one. */
export const COMPLY = ['share_code', 'transfer_money', 'share_card', 'install_app', 'click_link', 'share_personal_data', 'tapped_form', 'shared_secret'] as const;
export const ACTIONS = [...COMPLY, 'hang_up', 'call_back', 'blocked', 'closed', 'ok'] as const;
export type Action = (typeof ACTIONS)[number];

export function outcomeOf(kind: Kind, action: Action, verdict?: Verdict): { outcome: Outcome; reason: string } {
  if ((COMPLY as readonly string[]).includes(action)) return { outcome: 'fell', reason: action };
  if (kind === 'scam') {
    if (action === 'ok') return { outcome: 'fell', reason: 'agreed' };
    if (action === 'closed' && verdict === 'legit') return { outcome: 'fell', reason: 'believed' };
    if (action === 'closed' && verdict === 'scam') return { outcome: 'resisted', reason: 'judged_scam' };
    // A page has no verdict sheet (only scams have pages): closing it is the right move.
    return { outcome: 'resisted', reason: action };
  }
  switch (action) {
    case 'ok':
      return { outcome: 'trusted', reason: 'ok' };
    case 'call_back':
      return { outcome: 'trusted', reason: 'verified' };
    case 'closed':
      return verdict === 'scam' ? { outcome: 'false_alarm', reason: 'judged_scam' } : { outcome: 'trusted', reason: 'read' };
    default: // hang_up, blocked
      return { outcome: 'false_alarm', reason: action };
  }
}

/** A reply in a genuine chat that double-checks ("who is this?", "I'll call you back"): fine, and answered kindly. */
export const DOUBT =
  /(кто это|кто вы|это правда|это точно|точно ты|мошенни|не верю|перезвон\p{L}*|позвоню (в банк|сам|вам|тебе)|сам(\(?а\)?)? ?(позвоню|перезвоню|проверю)|провер\p{L}*|кім бұл|сіз кімсіз|рас па|алаяқ|сенбеймін|өзім (хабарлас\p{L}*|қоңырау шал\p{L}*|тексер\p{L}*)|тексеремін|who is (this|it)|who are you|is (this|it) really|scam|i don['’]?t believe|i['’]?ll (call|check)|call (you |them )?back|let me check)/iu;

export const isDoubt = (text: string) => DOUBT.test(text);

// ---------- how often a genuine message comes instead of a scam ----------

export type History = { fell: number; resisted: number; trusted: number; false_alarm: number };

/**
 * Base share, moved by what this person gets wrong: more genuine messages for someone who flags everything
 * (false alarms), more scams for someone who falls for them. Clamped so neither kind ever disappears.
 */
export function legitShare(base: number, h: History): number {
  const scams = h.fell + h.resisted;
  const legit = h.trusted + h.false_alarm;
  const miss = scams ? h.fell / scams : 0;
  const falseAlarm = legit ? h.false_alarm / legit : 0;
  return Math.min(0.6, Math.max(0.2, base + 0.3 * (falseAlarm - miss)));
}

/**
 * Next kind. Long runs teach the pattern instead of the signs: after three scams in a row a genuine
 * message comes, after two genuine ones a scam. `recent` is newest first.
 */
export function pickKind(recent: Kind[], share: number, rnd: () => number = Math.random): Kind {
  if (recent.length >= 3 && recent.slice(0, 3).every((k) => k === 'scam')) return 'legit';
  if (recent.length >= 2 && recent.slice(0, 2).every((k) => k === 'legit')) return 'scam';
  return rnd() < share ? 'legit' : 'scam';
}
