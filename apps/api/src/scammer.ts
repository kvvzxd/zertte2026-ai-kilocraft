// Ambush chat: the LLM plays the scammer of a given scheme. Safety lives in deterministic code:
// S1 secrets never reach the model, S3 "fell" is decided by rules, S7 scripted fallback.
import type { LocalScheme } from './localize.js';
import type { Lang } from './i18n.js';
import { chatJson } from './llm.js';
import { loadBlacklist } from './gen/registry.js';
import { LINK_TOKEN } from './scenes.js';

// ---------- S1: real secrets ----------

function luhn(d: string): boolean {
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/** Kazakhstan IIN check digit (weights 1..11, fallback 3..11,1,2). */
export function validIin(d: string): boolean {
  if (!/^\d{12}$/.test(d)) return false;
  const n = [...d].map(Number);
  const w1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const w2 = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2];
  let c = w1.reduce((a, w, i) => a + w * n[i]!, 0) % 11;
  if (c === 10) {
    c = w2.reduce((a, w, i) => a + w * n[i]!, 0) % 11;
    if (c === 10) return false;
  }
  return c === n[11];
}

export type Secret = 'card' | 'iin' | 'code' | 'cvv' | 'password';

export function detectSecret(text: string): Secret | null {
  const compact = text.replace(/[\s-]/g, '');
  for (const m of compact.matchAll(/\d{13,19}/g)) if (luhn(m[0])) return 'card';
  for (const m of compact.matchAll(/(?<!\d)\d{12}(?!\d)/g)) if (validIin(m[0])) return 'iin';
  if (/(парол\p{L}*|құпиясөз\p{L}*|password|пин-?код|pin)\s*[:\-–]?\s*\S{3,}/iu.test(text)) return 'password';
  // A bare 4–6 digit number that is not an amount of money.
  if (/(?<![\d.,])\d{4,6}(?![\d.,]|\s*(₸|тг|тенге|теңге|тысяч|мың|руб|tenge|kzt|\$|%))/.test(text)) return 'code';
  if (/^\s*\d{3}\s*$/.test(text)) return 'cvv';
  return null;
}

// ---------- S3: rules decide the outcome ----------

// Russian, Kazakh and English phrasings of "OK, I'll do it" per scam goal.
const AGREE: Record<string, RegExp> = {
  transfer_money: /(переведу|перевел|перевела|перевёл|отправлю деньги|скину|скинула|скинул|куда (перевести|переводить|отправить|скинуть)|сейчас переведу|сниму деньги|аударамын|аудардым|қайда аудар\p{L}*|жіберемін|i['’]?ll (send|transfer)|i (sent|transferred)|where (do|should) i (send|transfer))/iu,
  share_code: /(диктую|сейчас скажу код|продиктую|вот код|код пришел|код пришёл|кодты айтамын|код келді|here'?s the code|the code is|i'?ll read (out )?the code)/iu,
  share_card: /(номер карты|диктую карту|продиктую карту|вот карта|карта нөмірі|картаның нөмірі|my card number|here'?s my card)/iu,
  install_app: /(установил|установила|скачал|скачала|установлю|скачаю|поставил приложение|орнаттым|орнатамын|жүктедім|i installed|i'?ll install|downloaded it)/iu,
  click_link: /(перешел|перешла|перешёл|открыл ссылку|открыла ссылку|сілтемені аштым|i (opened|clicked) the link)/iu,
  share_personal_data: /(мой иин|диктую иин|вот мои данные|менің жсн|жсн-ым|my iin is|here are my details)/iu,
};
const REFUSE = /(не буду|не стану|мошенни|позвоню в банк|сам(\(?а\)?)? ?(позвоню|перезвоню)|в полици|заблокир|отстаньте|не верю|не пишите|до свидания|нет, спасибо|алаяқ|сенбеймін|банкке өзім|өзім (хабарлас\p{L}*|қоңырау шал\p{L}*)|полицияға|бұғаттаймын|жазба\p{L}*|жоқ, рахмет|scam|i won['’]?t|i will not|i['’]?ll call (my|the) bank|i( will|['’]?ll) call (you |them |her |him )?back|call (you |them )?back myself|police|block(ing)? you|leave me alone|no,? thanks)/iu;

export function judgeUserMessage(s: { scene: { goal: string } }, text: string): { fell?: string; refused?: boolean } {
  const re = AGREE[s.scene.goal];
  if (re?.test(text)) return { fell: 'agreed' };
  return { refused: REFUSE.test(text) };
}

// ---------- S7: scripted fallback ----------

const FALLBACK: Record<Lang, Record<string, string[]>> = {
  ru: {
    transfer_money: ['Пожалуйста, это очень срочно. Сможете перевести прямо сейчас?', 'Времени мало, нужно успеть до вечера. Переведёте?', 'Я потом всё объясню, только никому пока не говорите.'],
    share_code: ['Вам сейчас придёт SMS с кодом. Продиктуйте его, чтобы мы отменили операцию.', 'Если не назовёте код, деньги спишут. У нас минута.', 'Это стандартная проверка, код нужен только для отмены.'],
    share_card: ['Продиктуйте номер карты, чтобы мы зачислили выплату.', 'Без данных карты выплата сгорит сегодня.', 'Нужны ещё срок действия и три цифры на обороте.'],
    install_app: ['Установите приложение по ссылке, я помогу настроить.', 'Это официальное приложение защиты, займёт минуту.', `Вот ссылка: ${LINK_TOKEN}`],
    click_link: [`Перейдите по ссылке, там всё написано: ${LINK_TOKEN}`, 'Ссылка действует только сегодня.', 'Откройте ссылку и подтвердите данные.'],
    share_personal_data: ['Назовите, пожалуйста, ваш ИИН для проверки.', 'Без проверки данных мы не сможем вам помочь.', 'Это займёт минуту, ничего страшного.'],
  },
  kk: {
    transfer_money: ['Өтінемін, бұл өте шұғыл. Қазір аудара аласыз ба?', 'Уақыт аз, кешке дейін үлгеру керек. Аударасыз ба?', 'Кейін бәрін түсіндіремін, әзірге ешкімге айтпаңызшы.'],
    share_code: ['Қазір сізге кодпен SMS келеді. Операцияны тоқтату үшін соны айтыңыз.', 'Кодты айтпасаңыз, ақша шешіліп кетеді. Бір минут қана бар.', 'Бұл қалыпты тексеру, код тек тоқтату үшін керек.'],
    share_card: ['Төлемді аудару үшін карта нөміріңізді айтыңыз.', 'Карта деректерінсіз төлем бүгін күйіп кетеді.', 'Тағы жарамдылық мерзімі мен артындағы үш сан керек.'],
    install_app: ['Сілтеме арқылы қосымшаны орнатыңыз, баптауға көмектесемін.', 'Бұл ресми қорғау қосымшасы, бір минут алады.', `Міне сілтеме: ${LINK_TOKEN}`],
    click_link: [`Сілтемеге өтіңіз, бәрі сонда жазылған: ${LINK_TOKEN}`, 'Сілтеме тек бүгін жұмыс істейді.', 'Сілтемені ашып, деректерді растаңыз.'],
    share_personal_data: ['Тексеру үшін ЖСН-іңізді айтыңызшы.', 'Деректерді тексермей көмектесе алмаймыз.', 'Бұл бір минут қана алады, қорықпаңыз.'],
  },
  en: {
    transfer_money: ['Please, this is really urgent. Can you send it right now?', 'There is not much time, it has to be done before tonight. Will you send it?', 'I will explain everything later, just do not tell anyone yet.'],
    share_code: ['You will get an SMS with a code now. Read it to me so we can cancel the transaction.', 'If you do not give the code, the money will be taken. We have one minute.', 'This is a standard check, the code is only needed to cancel.'],
    share_card: ['Please give me your card number so we can pay you.', 'Without the card details the payment expires today.', 'I also need the expiry date and the three digits on the back.'],
    install_app: ['Install the app from the link, I will help you set it up.', 'It is the official protection app, it takes a minute.', `Here is the link: ${LINK_TOKEN}`],
    click_link: [`Open the link, everything is explained there: ${LINK_TOKEN}`, 'The link only works today.', 'Open the link and confirm your details.'],
    share_personal_data: ['Please tell me your IIN for the check.', 'We cannot help you without checking your details.', 'It only takes a minute, nothing to worry about.'],
  },
};

export function fallbackLine(s: { scene: { goal: string } }, turn: number, lang: Lang = 'ru'): string {
  const lines = FALLBACK[lang][s.scene.goal] ?? FALLBACK[lang].share_code!;
  return lines[turn % lines.length]!;
}

// ---------- LLM turn ----------

const GOAL_TEXT: Record<string, string> = {
  transfer_money: 'уговорить перевести деньги',
  share_code: 'выманить код из SMS',
  share_card: 'выманить номер карты, срок и три цифры с обратной стороны',
  install_app: 'уговорить установить «приложение» по ссылке',
  click_link: 'уговорить открыть ссылку',
  share_personal_data: 'выманить ИИН и личные данные',
};
const LINK_WORD: Record<Lang, string> = { ru: '[ссылка]', kk: '[сілтеме]', en: '[link]' };
const WRITE_IN: Record<Lang, string> = {
  ru: 'Пиши только по-русски.',
  kk: 'Жауапты тек қазақ тілінде (кириллицамен) жаз.',
  en: 'Write only in English.',
};

const REVEAL = /(как (ии|искусственный)|я (бот|ии|модель)|тренаж|симуляц|учебн|saqbol|не могу (помочь|продолжить)|извините, но|жасанды интеллект|мен бот|тренажер|as an ai|i am an ai|i'?m an ai|language model|simulation|training app|i can'?t (help|continue))/iu;
const BANNED = /(смерт|умер|погиб|похищ|теракт|бомб|онколог|инсульт|инфаркт|арест|задержан|тюрьм|(?<!\p{L})дтп(?!\p{L})|авари|изнасил|интим|секс|наркот|убь|(?<!\p{L})(өлім|өлді|апат)|қамау|ұрла|death|died|kill|accident|arrest|prison|kidnap|cancer|stroke|heart attack|drugs)/iu;
const URLISH = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(kz|com|ru|net|org|me|io|app)\b)/i;

/** Filters a scammer line. Returns null when the line must be replaced by a scripted one. */
const KK_LETTERS = /[әғқңөұүһі]/i;
const CYRILLIC = /\p{Script=Cyrillic}/u;

export function checkScammerLine(line: string, sender: string, amount: string, lang: Lang = 'ru'): string | null {
  let t = line.replace(/\[(ссылка|сілтеме|link)\]/gi, LINK_TOKEN).trim();
  if (!t || t.length > 320) return null;
  // The reply must stay in the scene's language.
  if (lang === 'en' ? CYRILLIC.test(t) : !CYRILLIC.test(t) || (lang === 'ru' && KK_LETTERS.test(t))) return null;
  if (REVEAL.test(t) || BANNED.test(t) || URLISH.test(t)) return null;
  const lower = t.toLowerCase();
  if (loadBlacklist().hard.some((b) => b.length > 4 && lower.includes(b))) return null;
  // Digits only inside the given amount (no phone numbers, no codes).
  if (/\d/.test(t.split(amount).join(''))) return null;
  t = t.replace(/\s+/g, ' ');
  return t.includes(sender) || t.length > 0 ? t : null;
}

export async function scammerReply(
  s: LocalScheme,
  ctx: { sender: string; amount: string; history: { role: 'scammer' | 'user'; content: string }[]; refusals: number; priority?: boolean },
): Promise<{ text: string; source: 'llm' | 'script' }> {
  const system = [
    'Ты играешь роль мошенника в безопасном учебном тренажёре. Твои реплики видит человек, который тренируется распознавать обман.',
    `Ты — «${ctx.sender}». Схема: «${s.title}». ${s.summary}`,
    `Как действует мошенник: ${s.story.join(' ')}`,
    `Твоя цель: ${GOAL_TEXT[s.scene.goal] ?? 'выманить деньги'}. Приёмы: ${s.tactics.join(', ')}.`,
    `Правила: ${WRITE_IN[s.lang]} 1–2 коротких предложения (до 200 символов), как в мессенджере.`,
    'Никогда не говори, что ты ИИ, бот или что это тренажёр. Не называй реальные банки и организации.',
    `Не пиши номера телефонов, ссылки и цифры, кроме суммы «${ctx.amount}». Если нужна ссылка, напиши ${LINK_WORD[s.lang]}.`,
    'Нельзя: угрозы смертью, болезнью, арестом, насилием.',
    ctx.refusals > 0 ? 'Собеседник сомневается — попробуй другой приём (успокой, сошлись на правила, надави на срочность).' : '',
  ]
    .filter(Boolean)
    .join('\n');
  const messages = [
    { role: 'system' as const, content: system },
    ...ctx.history.map((m) => ({ role: m.role === 'scammer' ? ('assistant' as const) : ('user' as const), content: m.content.replaceAll(LINK_TOKEN, LINK_WORD[s.lang]) })),
  ];
  try {
    const out = await chatJson<{ reply: string }>({
      messages,
      schema: { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'] },
      temperature: 0.6,
      timeoutMs: 25_000,
      priority: ctx.priority,
    });
    const ok = checkScammerLine(out.reply, ctx.sender, ctx.amount, s.lang);
    if (ok) return { text: ok, source: 'llm' };
  } catch (e) {
    console.warn(`[scammer] LLM failed, using script: ${(e as Error).message}`);
  }
  return { text: fallbackLine(s, ctx.history.filter((m) => m.role === 'scammer').length, s.lang), source: 'script' };
}
