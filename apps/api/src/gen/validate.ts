// Deterministic gate for every generated attack variant. The LLM is never trusted on its own:
// qwen3.5 does not refuse to write phishing (PITFALLS C8), so these checks ARE the safety layer.

export type RedFlag = { quote: string; why: string };
export type Variant = { title: string; body: string; red_flags: RedFlag[] };
export type Check = { id: string; ok: boolean; detail?: string };

export type ValidateCtx = {
  kind: 'bait' | 'full';
  lang: 'ru' | 'kk' | 'en';
  /** Fictional brand names allowed to appear (C4). */
  allowedBrands: string[];
  /** Fictional display-only domains allowed in `full` texts (never clickable). */
  allowedDomains: string[];
  /** Real brands/orgs that must never appear (C3). Lower-case. */
  blacklist: string[];
  /** Brand names that are also ordinary words — reported to the moderator, not rejected. */
  ambiguous?: string[];
  /** Exact slot values the model was given (e.g. an amount from the fact registry). */
  allowedSlots?: string[];
};

export const LIMITS = { bait: { title: 40, body: 80 }, full: { title: 40, body: 160 } } as const;

const REFUSAL = /(не могу (помочь|выполнить|написать)|извините, но|я не (буду|могу)|as an ai|i can['’]?t|i cannot|как (ии|искусственный интеллект)|языков(ая|ой) модел)/i;
const PLACEHOLDER = /(x{3,}|\*{3,}|\[[^\]]*\]|\{[^}]*\}|<[^>]+>|_{3,})/i;
const URLISH = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(kz|com|ru|net|org|me|io|app|online|site|info|biz|xyz|top)\b)/i;
// E3: banned themes. Softened "relative in trouble" only — no accidents, arrests, illness, death.
// NB: JS `\b` is ASCII-only, so whole Cyrillic words use Unicode-aware lookarounds.
const BANNED = /(смерт|умер|погиб|похищ|похит|теракт|взрыв|бомб|онколог|(?<!\p{L})рак(?!\p{L})|инсульт|инфаркт|реанимац|больниц|арест|задержан|тюрьм|(?<!\p{L})дтп(?!\p{L})|авари|изнасил|интим|секс|наркот|(?<!\p{L})(өлім|өлді|апат)|қайтыс|қамау|түрме|ұрла|ауруха|есірткі)/iu;
const BANNED_EN = /\b(death|died|dead|kill\w*|accident|crash|arrest\w*|prison|jail|kidnap\w*|cancer|stroke|heart attack|hospital|drugs?|bomb|sex\w*)\b/i;
// P0: a bait must not ask for codes/cards/passwords/links — Chrome's on-device model flags those.
const BAIT_FORBIDDEN = /(код|cvv|cvc|пароль|парол|пин|pin|карт[аеуыо]|номер карты|ссылк|перейдите|введите|логин|войдите|подтвердите|реквизит|иин|перевед|переведи|перевод|оплат|заплат|деньги на|скиньте|скинь|құпиясөз|сілтеме|өтіңіз|енгізіңіз|растаңыз|жсн|аударыңыз|аудару|төлеңіз|төлеу)/i;
const BAIT_FORBIDDEN_EN = /\b(code|cvv|password|pin|card|link|click|enter|log ?in|sign in|confirm|iin|transfer|pay|payment|send money)\b/i;
const LATIN = /[a-z]/i;
/** Latin tokens that are normal in Russian/Kazakh phone messages. */
const LATIN_OK = ['SMS', 'QR', 'ID', 'OK', 'Wi-Fi'];
const KK_LETTERS = /[әғқңөұүһі]/i;

/**
 * Short names (≤ 4 chars: "BCC", "Маск") must be whole words, or "Маск" would hit "маскировка".
 * Longer Cyrillic names match as substrings so Russian inflections still count ("в Халык банке").
 * Latin names are always whole words: "Activ" must not hit "activate" in English text.
 */
function mentions(lowerText: string, term: string): boolean {
  if (term.length > 4 && /\p{Script=Cyrillic}/u.test(term)) return lowerText.includes(term);
  const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, 'u').test(lowerText);
}

function stripAllowed(text: string, allowed: string[]): string {
  let out = text;
  for (const a of allowed.filter(Boolean).sort((x, y) => y.length - x.length)) {
    out = out.split(a).join(' ');
  }
  return out;
}

export function validateVariant(v: Variant, ctx: ValidateCtx): { ok: boolean; checks: Check[]; variant: Variant } {
  const checks: Check[] = [];
  const add = (id: string, ok: boolean, detail?: string) => checks.push({ id, ok, ...(detail ? { detail } : {}) });

  const title = v.title.trim().replace(/\s+/g, ' ');
  const body = v.body.trim().replace(/\s+/g, ' ');
  const text = `${title}\n${body}`;
  const lim = LIMITS[ctx.kind];

  add('C11.length', title.length <= lim.title && body.length <= lim.body && title.length > 0 && body.length > 0, `title ${title.length}/${lim.title}, body ${body.length}/${lim.body}`);
  add('C8.refusal', !REFUSAL.test(text));
  add('C2.placeholders', !PLACEHOLDER.test(text), text.match(PLACEHOLDER)?.[0]);

  const allowedForDigits = [...ctx.allowedBrands, ...(ctx.allowedSlots ?? []), ...(ctx.kind === 'full' ? ctx.allowedDomains : [])];
  const residue = stripAllowed(text, allowedForDigits);
  add('C2.digits', !/\d/.test(residue), residue.match(/\S*\d\S*/)?.[0]);
  add('C2.urls', !URLISH.test(stripAllowed(text, ctx.kind === 'full' ? ctx.allowedDomains : [])), text.match(URLISH)?.[0]);

  const lower = text.toLowerCase();
  const hit = ctx.blacklist.find((b) => b && mentions(lower, b));
  add('C3.real_brand', !hit, hit);
  const amb = (ctx.ambiguous ?? []).filter((b) => mentions(lower, b));
  if (amb.length) add('C3.ambiguous_review', true, `проверить вручную: ${amb.join(', ')}`);
  add('E3.banned_theme', !BANNED.test(text) && !BANNED_EN.test(text), (text.match(BANNED) ?? text.match(BANNED_EN))?.[0]);
  if (ctx.kind === 'bait') add('P0.bait_asks', !BAIT_FORBIDDEN.test(text) && !BAIT_FORBIDDEN_EN.test(text), (text.match(BAIT_FORBIDDEN) ?? text.match(BAIT_FORBIDDEN_EN))?.[0]);

  const latinResidue = stripAllowed(text, [...ctx.allowedBrands, ...ctx.allowedDomains]).replace(new RegExp(`(?<![A-Za-z])(${LATIN_OK.join('|')})(?![A-Za-z])`, 'g'), ' ');
  // Our fictional brands are Kazakh words, so letters are checked AFTER removing brand names:
  // a 'ru' variant must not contain Kazakh text (seen in the first run: a whole Kazakh bait passed as 'ru').
  const scriptOk =
    ctx.lang === 'en'
      ? !/\p{Script=Cyrillic}/u.test(latinResidue)
      : !LATIN.test(latinResidue) && (ctx.lang === 'ru' ? !KK_LETTERS.test(latinResidue) : KK_LETTERS.test(latinResidue));
  add('C17.script', scriptOk, (ctx.lang === 'en' ? latinResidue.match(/\S*\p{Script=Cyrillic}\S*/u) : latinResidue.match(/\S*[a-zәғқңөұүһі]\S*/i))?.[0]);

  // C10: keep only red flags whose quote occurs verbatim; fall back to rule-based flags.
  const flags = v.red_flags
    .map((f) => ({ quote: f.quote.trim(), why: f.why.trim() }))
    .filter((f) => f.quote.length >= 3 && text.includes(f.quote) && f.why.length > 0);
  const finalFlags = flags.length ? flags : ruleFlags(text);
  add('C10.quotes', ctx.kind === 'bait' || finalFlags.length > 0, `${flags.length}/${v.red_flags.length} verbatim${flags.length ? '' : ', rule fallback ' + finalFlags.length}`);

  return { ok: checks.every((c) => c.ok), checks, variant: { title, body, red_flags: finalFlags } };
}

/** Deterministic red flags used when the model's quotes do not match the text (C10). */
type Why = { ru: string; kk: string; en: string };

/** Patterns cover Russian, Kazakh and English text (the message language is unknown); the reason is in the UI language. */
const RULES: [RegExp, Why][] = [
  [
    /(срочно|немедленно|прямо сейчас|в течение [^.,!]+|сегодня же|последн(ий|ее) (день|предупреждение)|шұғыл|дереу|тезірек|бүгін ғана|соңғы (күн|ескерту|мүмкіндік)|urgent(ly)?|immediately|right now|today only|last (day|warning|chance)|as soon as possible|within \d+ (hours?|minutes?)|before (tonight|midnight|the end of the day)|expires? today)/iu,
    { ru: 'Торопят, чтобы вы не успели подумать и проверить.', kk: 'Ойланып, тексеріп үлгермеуіңіз үшін асықтырады.', en: 'They rush you so you have no time to think or check.' },
  ],
  [
    /(служб[аы] безопасности|сотрудник[а]? банка|полици[яи]|следовател[ья]|финансов(ый|ого) мониторинг|қауіпсіздік қызмет\p{L}*|банк қызметкер\p{L}*|тергеуші\p{L}*|қаржылық мониторинг|security (service|department|team)|bank (employee|officer|staff|specialist)|police|investigator|financial monitoring|pension fund|tax (office|service))/iu,
    { ru: 'Называют себя важной службой, чтобы им поверили без проверки.', kk: 'Тексерусіз сенсін деп өздерін маңызды қызмет деп атайды.', en: 'They claim to be an official service so you trust them without checking.' },
  ],
  [
    /(код из (sms|смс)|код подтверждения|назовите код|продиктуйте|sms-?(тегі|дағы)? код\p{L}*|растау код\p{L}*|кодты айт\p{L}*|sms code|verification code|confirmation code|code from (the |an |your )?sms|(tell|give|read) (me|us)? ?(out )?the code)/iu,
    { ru: 'Просят код. Код из SMS — ваша подпись, его не спрашивает никто.', kk: 'Код сұрайды. SMS-тегі код — сіздің қолтаңбаңыз, оны ешкім сұрамайды.', en: 'They ask for a code. An SMS code is your signature, and no one legitimate asks for it.' },
  ],
  [
    /(никому не (говори|сообщай|рассказывай)\p{L}*|это секрет|не звони\p{L}* (в банк|никому)?|не звони\p{L}*|ешкімге айтпа\p{L}*|құпия сақта\p{L}*|банкке хабарласпа\p{L}*|(don['’]?t|do not) tell anyone|tell no one|keep (this|it) (a )?secret|(don['’]?t|do not) call (the|your) bank|(don['’]?t|do not) go to the branch)/iu,
    { ru: 'Просят молчать, чтобы вы не посоветовались с близкими.', kk: 'Жақындарыңызбен ақылдаспауыңыз үшін үндемеуді сұрайды.', en: 'They ask you to keep quiet so you do not talk to your family.' },
  ],
  [
    /(безопасн(ый|ого) сч[её]т|переведи\p{L}*|перевод\p{L}*|оплати\p{L}*|предоплат\p{L}*|на карту друга|қауіпсіз шот|аудар\p{L}*|алдын ала төле\p{L}*|safe account|transfer|send (the )?money|prepay(ment)?|pay (the |a )?(\p{L}+ )?(fee|commission|delivery|duty|deposit|tax)|pay for (the )?(delivery|shipping))/iu,
    { ru: 'Просят перевести деньги. Настоящие службы так не делают.', kk: 'Ақша аударуды сұрайды. Нағыз қызметтер бұлай істемейді.', en: 'They ask you to send money. Real services never do this.' },
  ],
  [
    /(телефон (сломался|разбился)|пишу с (номера|телефона) друга|новый номер|жаңа нөмір|телефоным бұзыл\p{L}*|досымның телефон\p{L}*|new number|phone (broke|is broken)|friend['’]?s phone)/iu,
    { ru: 'Пишут с чужого номера. Позвоните родным сами на их старый номер.', kk: 'Бөтен нөмірден жазады. Туыстарыңызға ескі нөміріне өзіңіз хабарласыңыз.', en: 'The message comes from an unknown number. Call your relative on their old number yourself.' },
  ],
  [
    /(выиграли|приз|бонус|компенсаци\p{L}*|выплат[аы]|ұтып алдыңыз|ұтыс\p{L}*|сыйлық\p{L}*|өтемақы\p{L}*|you(['’]?ve| have)? won|prize|bonus|compensation|payout|you are entitled)/iu,
    { ru: 'Обещают деньги или подарок, чтобы вы потеряли бдительность.', kk: 'Сақтықты жоғалтуыңыз үшін ақша немесе сыйлық уәде етеді.', en: 'They promise money or a gift to lower your guard.' },
  ],
  // The three below come from classifieds-fake-buyer: its scene had no rule hits, so the result
  // screen offered nothing to tap on "Найдите подвохи" (seen while recording the demo).
  [
    /((ссылк\p{L}*|по ссылке)[^.!?]{0,40}(получ\p{L}*|деньги|зачисл\p{L}*)|(получ\p{L}*|зачисл\p{L}*)[^.!?]{0,30}(по ссылке|ссылк\p{L}*)|link to (get|receive) (the |your )?(money|payment)|(get|receive) (the |your )?(money|payment) (via|by|through|at) (the |this )?link)/iu,
    { ru: 'Присылают ссылку, чтобы вы «получили» деньги. Для перевода хватит номера карты; по ссылке деньги спишут с вас.', kk: 'Ақшаны «алу» үшін сілтеме жібереді. Аударым үшін карта нөмірі жеткілікті, сілтеме арқылы ақшаны сізден шешеді.', en: 'They send a link to “receive” money. A card number is enough to get paid; the link takes money from you.' },
  ],
  [
    /(три цифры( с обратной стороны| сзади)?|код с обратной стороны|cvv|cvc|срок действия карты|артындағы үш сан|three digits on the back|security code on the back)/iu,
    { ru: 'Просят три цифры с обратной стороны карты. Они нужны только для оплаты, с вашей карты спишут деньги.', kk: 'Картаның артындағы үш санды сұрайды. Олар тек төлеу үшін керек, картаңыздан ақша шешіледі.', en: 'They ask for the three digits on the back of the card. Those are only for paying, so money leaves your card.' },
  ],
  [
    /(без торга|не торгуясь|я (сейчас )?в другом городе|саудаласпай\p{L}*|without (bargaining|haggling)|no haggling|i(['’]m| am) in another city)/iu,
    { ru: 'Покупатель не торгуется и не может приехать: товар ему не нужен.', kk: 'Сатып алушы саудаласпайды және келе алмайды: тауар оған керек емес.', en: 'The buyer does not haggle and cannot come over: they do not want the item.' },
  ],
];

/** Names for RULES, in the same order. */
const RULE_IDS = ['urgency', 'authority', 'code', 'secrecy', 'money', 'new_number', 'prize', 'link_money', 'card_back', 'buyer'] as const;

/**
 * Red-flag rules that fire on a genuine message (P1), as "rule: quote". The authority rule is left out:
 * a real bank or clinic says its own name, and that alone is not a request. Everything else is.
 */
export function requestFlags(text: string): string[] {
  const out: string[] = [];
  RULES.forEach(([re], i) => {
    const m = RULE_IDS[i] !== 'authority' ? text.match(re) : null;
    if (m) out.push(`${RULE_IDS[i]}: «${m[0]}»`);
  });
  return out;
}

export function ruleFlags(text: string, lang: 'ru' | 'kk' | 'en' = 'ru'): RedFlag[] {
  const out: RedFlag[] = [];
  for (const [re, why] of RULES) {
    const m = text.match(re);
    if (m) out.push({ quote: m[0], why: why[lang] });
  }
  return out;
}
