// Deterministic layer of "Проверь сообщение" (C22: the final verdict is never below it).
// Kept free of config/DB/LLM imports so it can be unit-tested on its own.
import { ruleFlags } from './gen/validate.js';
import type { Lang } from './i18n.js';

export type Risk = 'low' | 'medium' | 'high';

// Kazakh is agglutinative: one stem takes many endings (код → кодты, кодын, кодыңызды; айт → айтыңыз, айтып,
// айтыңызшы). Patterns therefore match a stem plus \p{L}* and exclude the negative verb forms (-па/-пе/-ма/-ме/-ба/-бе),
// because "кодты ешкімге айтпаңыз" ("tell the code to no one") is a standard bank warning, not a scam request.
// JS \b is ASCII-only, so word ends in Cyrillic are written as a lookahead on space/punctuation instead.
const END = '(?=[\\s,.!?:;»"\')]|$)';

// Only imperative / "you must" forms: "коды жіберілді" ("the code was sent") is an ordinary bank SMS.
// Negative forms (айтпаңыз, жібермеңіз) never match because the negation sits between stem and ending.
const KK_TELL = `(айт|жібер|хабарла|бер|көрсет|жаз)(ыңызшы|іңізші|ңызшы|ңізші|ыңыз|іңіз|ңыз|ңіз|шы|ші|уыңыз керек|уіңіз керек|у керек|а сал\\p{L}*|е сал\\p{L}*|${END})`;
const KK_SECRET = '\\p{L}*';

// Extra deterministic signals beyond ruleFlags (weights tuned by hand on the ru testset, see docs/EVAL.md).
// Each regex also carries Kazakh and English phrasings, so the checker works in all three languages.
export const SIGNALS: { re: RegExp; w: number; text: Record<Lang, string> }[] = [
  {
    re: new RegExp(
      [
        '(?<!не\\s)(назови|продиктуй|сообщи|скажи|отправь|перешли|пришли)\\p{L}*[^.!?]{0,30}(код|cvv|пароль|три цифры|цифры из)',
        `(код|құпиясөз|үш сан|cvv)\\p{L}*[^.!?]{0,30}${KK_TELL}`,
        "(?<!(n'?t|not|never)\\s)\\b(tell|give|send|read|forward)\\b[^.!?]{0,30}(code|cvv|password|three digits)",
      ].join('|'),
      'iu',
    ),
    w: 3,
    text: { ru: 'Просят назвать код или данные карты', kk: 'Кодты немесе карта деректерін сұрайды', en: 'Asks for a code or card details' },
  },
  {
    re: /(безопасн\S* сч[её]т|защищ\S* сч[её]т|резервн\S* сч[её]т|қауіпсіз шот|қорғалған шот|safe account|secure account|protected account)/iu,
    w: 3,
    text: { ru: '«Безопасный счёт»: такого не бывает', kk: '«Қауіпсіз шот» деген болмайды', en: 'A “safe account” does not exist' },
  },
  {
    re: /(https?:\/\/|www\.|\b[a-z0-9-]+\.(kz|com|ru|net|org|top|xyz|site|online)\b|ссылк|сілтеме|\blink\b)/iu,
    w: 1,
    text: { ru: 'Есть ссылка', kk: 'Сілтеме бар', en: 'Contains a link' },
  },
  {
    re: /(срочно|немедленно|в течение|сегодня же|прямо сейчас|последн\S* (день|шанс)|шұғыл|дереу|дәл қазір|бүгін ғана|тез арада|тезірек|\d+\s*(сағат|минут)\s*ішінде|urgent|immediately|right now|within \d+|today only|last chance)/iu,
    w: 1,
    text: { ru: 'Торопят', kk: 'Асықтырады', en: 'Rushes you' },
  },
  {
    // "Никому не сообщайте этот код" / "Кодты ешкімге айтпаңыз" is the bank's own warning, so secrecy about a CODE is not a signal.
    re: new RegExp(
      [
        'никому не (говори|сообщай|рассказывай)\\p{L}*(?![^.!?]{0,20}код)',
        'не звоните в банк|не ходите в отделение',
        `(?<!(код|құпиясөз)\\p{L}*\\s+)ешкімге (айтпа|айтпаңыз)${KK_SECRET}`,
        'банкке (хабарласпа|бармаңыз)\\p{L}*',
        "(don'?t|do not) tell anyone(?![^.!?]{0,20}code)|(don'?t|do not) call (the|your) bank",
      ].join('|'),
      'iu',
    ),
    w: 2,
    text: { ru: 'Просят держать в тайне', kk: 'Құпия ұстауды сұрайды', en: 'Asks you to keep it secret' },
  },
  {
    re: new RegExp(
      [
        'переведи\\p{L}*|перевести|предоплат|оплатите (доставку|комиссию|пошлину)|скинь\\p{L}*',
        `аудар(ыңыз|ыңызшы|шы|а сал\\p{L}*|ып жібер\\p{L}*|${END})|алдын ала төле`,
        '(жеткізу|комиссия|баж|алым|айыппұл)\\p{L}*[^.!?]{0,30}төле(ңіз|ңізші|сеңіз|у керек)',
        'send (the )?money|transfer (the )?(money|funds|\\d)|prepay|pay (the|a) (fee|delivery|duty)|pay [^.!?]{0,20}for (the )?(delivery|shipping)',
      ].join('|'),
      'iu',
    ),
    w: 1,
    text: { ru: 'Просят перевести деньги', kk: 'Ақша аударуды сұрайды', en: 'Asks you to send money' },
  },
  {
    re: /(выиграли|приз|розыгрыш|компенсаци|выплат[аыу] положен|ұтып алдыңыз|сыйлық|ұтыс|өтемақы|you(’|')?ve won|you won|prize|lottery|compensation|you are entitled)/iu,
    w: 1,
    text: { ru: 'Обещают выигрыш или выплату', kk: 'Ұтыс немесе төлем уәде етеді', en: 'Promises a prize or a payout' },
  },
  {
    re: /((установите|скачайте)[^.!?]{0,30}(приложени|программ)|қосымша\p{L}* (орнат|жүкте)\p{L}*|(install|download)[^.!?]{0,30}(app|application|program))/iu,
    w: 2,
    text: { ru: 'Просят установить приложение', kk: 'Қосымша орнатуды сұрайды', en: 'Asks you to install an app' },
  },
  {
    re: /(нов\p{L}* номер\p{L}*|(телефон|старый) (сломался|разбился)|попал\p{L}* в (беду|неприятност)|жаңа нөмір|(телефон\p{L}*|ескі\p{L}*) (сынып|сынды|бұзыл)\p{L}*|new number|my phone (broke|is broken)|i(’|')?m in trouble)/iu,
    w: 2,
    text: { ru: '«Родственник» с чужого номера просит помощи', kk: 'Бөгде нөмірден «туысыңыз» көмек сұрайды', en: 'A “relative” on a new number asks for help' },
  },
];

export function rules(text: string, lang: Lang = 'ru') {
  const hits = SIGNALS.filter((s) => s.re.test(text));
  const score = hits.reduce((a, s) => a + s.w, 0);
  const risk: Risk = score >= 3 ? 'high' : score >= 1 ? 'medium' : 'low';
  return { risk, score, hits: hits.map((h) => h.text[lang]), quotes: ruleFlags(text, lang) };
}
