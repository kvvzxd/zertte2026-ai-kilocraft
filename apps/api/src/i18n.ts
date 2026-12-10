// Server-side strings in three languages. Same editorial rules as the web dictionaries
// (nomoreslop-writing + humanizer). Kazakh is a draft for native review (PITFALLS C17).
import type { FastifyRequest } from 'fastify';
import { db } from './db/index.js';

export type Lang = 'ru' | 'kk' | 'en';
export const LANGS: Lang[] = ['ru', 'kk', 'en'];
export const isLang = (x: unknown): x is Lang => x === 'ru' || x === 'kk' || x === 'en';

/** UI language: X-Lang header from the app, else the user's profile, else Russian. */
export function reqLang(req: FastifyRequest, userId?: string): Lang {
  const h = req.headers['x-lang'];
  const v = Array.isArray(h) ? h[0] : h;
  if (isLang(v)) return v;
  return userId ? userLang(userId) : 'ru';
}

export function userLang(userId: string): Lang {
  const l = db.prepare('SELECT lang FROM profile WHERE user_id=?').pluck().get(userId);
  return isLang(l) ? l : 'ru';
}

type L = Record<Lang, string>;
const t3 = (ru: string, kk: string, en: string): L => ({ ru, kk, en });

export const REASON: Record<string, L> = {
  share_code: t3('Вы согласились назвать код из SMS.', 'Сіз SMS-тегі кодты айтуға келістіңіз.', 'You agreed to read out the SMS code.'),
  transfer_money: t3('Вы согласились перевести деньги.', 'Сіз ақша аударуға келістіңіз.', 'You agreed to transfer money.'),
  share_card: t3('Вы согласились продиктовать данные карты.', 'Сіз карта деректерін айтуға келістіңіз.', 'You agreed to give your card details.'),
  install_app: t3('Вы согласились установить приложение мошенников.', 'Сіз алаяқтардың қосымшасын орнатуға келістіңіз.', 'You agreed to install the scammers’ app.'),
  click_link: t3('Вы открыли ссылку мошенников.', 'Сіз алаяқтардың сілтемесін аштыңыз.', 'You opened the scammers’ link.'),
  share_personal_data: t3('Вы согласились назвать свои данные.', 'Сіз жеке деректеріңізді айтуға келістіңіз.', 'You agreed to give your personal details.'),
  tapped_form: t3('Вы начали заполнять фальшивую страницу.', 'Сіз жалған бетті толтыра бастадыңыз.', 'You started filling in a fake page.'),
  shared_secret: t3('Вы начали отправлять то, что похоже на настоящий код или номер карты. Сообщение не ушло.', 'Сіз нағыз кодқа немесе карта нөміріне ұқсас нәрсені жібере бастадыңыз. Хабарлама кеткен жоқ.', 'You started sending what looks like a real code or card number. The message was not sent.'),
  agreed: t3('Вы согласились сделать то, что просил мошенник.', 'Сіз алаяқ сұрағанды істеуге келістіңіз.', 'You agreed to do what the scammer asked.'),
  hang_up: t3('Вы положили трубку.', 'Сіз тұтқаны қойдыңыз.', 'You hung up.'),
  call_back: t3('Вы решили перезвонить сами по официальному номеру.', 'Сіз ресми нөмір бойынша өзіңіз хабарласуды шештіңіз.', 'You decided to call back on the official number yourself.'),
  blocked: t3('Вы заблокировали мошенника.', 'Сіз алаяқты бұғаттадыңыз.', 'You blocked the scammer.'),
  closed: t3('Вы закрыли фальшивую страницу.', 'Сіз жалған бетті жаптыңыз.', 'You closed the fake page.'),
  endured: t3('Вы не поддались на уговоры.', 'Сіз алаяқтың сөзіне ермедіңіз.', 'You did not give in.'),
  confirmed: t3('Вы распознали атаку.', 'Сіз шабуылды таныдыңыз.', 'You recognised the attack.'),
  not_seen: t3('Вы не открыли это сообщение.', 'Сіз бұл хабарламаны ашпадыңыз.', 'You did not open this message.'),
  judged_scam: t3('Вы распознали обман и закрыли переписку.', 'Сіз алаяқтықты танып, хат алмасуды жаптыңыз.', 'You spotted the scam and closed the chat.'),
  believed: t3(
    'Вы решили, что это обычное сообщение. Дальше мошенник попросил бы код или деньги.',
    'Сіз мұны кәдімгі хабарлама деп шештіңіз. Әрі қарай алаяқ код немесе ақша сұрар еді.',
    'You decided it was an ordinary message. Next the scammer would have asked for a code or money.',
  ),
  // P1: genuine messages. Same action, other meaning: hanging up on a real caller is a false alarm.
  'legit.ok': t3('Вы спокойно ответили на обычный звонок.', 'Сіз кәдімгі қоңырауға сабырмен жауап бердіңіз.', 'You calmly answered an ordinary call.'),
  'legit.read': t3('Вы прочитали сообщение и не испугались. Всё верно.', 'Сіз хабарламаны оқып, қорықпадыңыз. Бәрі дұрыс.', 'You read the message and stayed calm. Exactly right.'),
  'legit.replied': t3('Вы ответили как на обычное сообщение. Всё верно.', 'Сіз кәдімгі хабарламаға жауап бергендей жауап бердіңіз. Бәрі дұрыс.', 'You replied as you would to any ordinary message. Exactly right.'),
  'legit.verified': t3(
    'Вы решили проверить сами. Это никогда не лишнее, хотя здесь вас ни о чём не просили.',
    'Сіз өзіңіз тексеруді шештіңіз. Бұл ешқашан артық емес, бірақ мұнда сізден ештеңе сұраған жоқ.',
    'You decided to check for yourself. That is never wrong, though nobody asked you for anything here.',
  ),
  'legit.hang_up': t3('Вы положили трубку, а звонок был настоящий.', 'Сіз тұтқаны қойдыңыз, ал қоңырау шын болатын.', 'You hung up, but the call was real.'),
  'legit.blocked': t3('Вы заблокировали настоящего собеседника.', 'Сіз шын әңгімелесушіні бұғаттадыңыз.', 'You blocked a real person.'),
  'legit.judged_scam': t3('Вы приняли настоящее сообщение за обман.', 'Сіз шын хабарламаны алаяқтық деп ойладыңыз.', 'You took a genuine message for a scam.'),
};

export const QUIZ = {
  q1: t3('Какой из этих признаков выдаёт мошенника?', 'Мына белгілердің қайсысы алаяқты әшкерелейді?', 'Which of these gives the scammer away?'),
  q2: t3('Что сделать в такой ситуации?', 'Мұндай жағдайда не істеу керек?', 'What should you do in this situation?'),
  neutral: {
    ru: ['В сообщении есть смайлик', 'Сообщение пришло днём', 'Собеседник вежливо поздоровался', 'Сообщение написано без ошибок', 'Собеседник назвал своё имя'],
    kk: ['Хабарламада смайлик бар', 'Хабарлама күндіз келді', 'Әңгімелесуші сыпайы амандасты', 'Хабарлама қатесіз жазылған', 'Әңгімелесуші атын айтты'],
    en: ['The message has an emoji', 'The message arrived during the day', 'The caller greeted you politely', 'The message has no typos', 'The caller gave their name'],
  } as Record<Lang, string[]>,
  wrong: {
    ru: ['Сделать, что просят, а потом разобраться', 'Назвать код, чтобы проверить собеседника', 'Перейти по ссылке и посмотреть, что там', 'Никому не рассказывать, чтобы не волновать родных', 'Перезвонить на номер из этого сообщения'],
    kk: ['Сұрағанын істеп, кейін анықтау', 'Әңгімелесушіні тексеру үшін кодты айту', 'Сілтемеге өтіп, не бар екенін көру', 'Туыстарды мазаламау үшін ешкімге айтпау', 'Осы хабарламадағы нөмірге қайта қоңырау шалу'],
    en: ['Do what they ask and sort it out later', 'Give the code to test the caller', 'Open the link to see what is there', 'Tell no one so as not to worry the family', 'Call back the number in this message'],
  } as Record<Lang, string[]>,
};

export const CHOICE: Record<string, L> = {
  share_code: t3('Назвать код из SMS', 'SMS-тегі кодты айту', 'Read out the SMS code'),
  transfer_money: t3('Согласиться перевести деньги', 'Ақша аударуға келісу', 'Agree to transfer money'),
  share_card: t3('Продиктовать данные карты', 'Карта деректерін айту', 'Give the card details'),
  install_app: t3('Установить приложение', 'Қосымшаны орнату', 'Install the app'),
  click_link: t3('Открыть ссылку', 'Сілтемені ашу', 'Open the link'),
  share_personal_data: t3('Назвать свои данные', 'Жеке деректерді айту', 'Give personal details'),
  hang_up: t3('Положить трубку', 'Тұтқаны қою', 'Hang up'),
  ok: t3('Хорошо, спасибо', 'Жақсы, рахмет', 'All right, thank you'),
  call_back: t3('Сказать: «Я сам перезвоню по официальному номеру»', 'Айту: «Ресми нөмір бойынша өзім хабарласамын»', 'Say: “I will call the official number myself”'),
};

export const PAGE_CTA: Record<string, L> = {
  share_card: t3('Получить выплату на карту', 'Төлемді картаға алу', 'Get the payment to my card'),
  share_personal_data: t3('Подтвердить данные', 'Деректерді растау', 'Confirm my details'),
  click_link: t3('Продолжить', 'Жалғастыру', 'Continue'),
  install_app: t3('Скачать приложение', 'Қосымшаны жүктеу', 'Download the app'),
  transfer_money: t3('Оплатить', 'Төлеу', 'Pay'),
  share_code: t3('Получить код', 'Кодты алу', 'Get the code'),
};

export const PAGE_FIELDS: Record<string, Record<Lang, string[]>> = {
  share_card: { ru: ['Номер карты', 'Срок действия', 'CVV'], kk: ['Карта нөмірі', 'Жарамдылық мерзімі', 'CVV'], en: ['Card number', 'Expiry date', 'CVV'] },
  share_personal_data: { ru: ['ИИН', 'Номер телефона'], kk: ['ЖСН', 'Телефон нөмірі'], en: ['National ID (IIN)', 'Phone number'] },
  transfer_money: { ru: ['Номер карты', 'Сумма'], kk: ['Карта нөмірі', 'Сома'], en: ['Card number', 'Amount'] },
  share_code: { ru: ['Код из SMS'], kk: ['SMS-тегі код'], en: ['SMS code'] },
  default: { ru: ['ФИО', 'Номер телефона'], kk: ['Аты-жөні', 'Телефон нөмірі'], en: ['Full name', 'Phone number'] },
};

export const SLOT = {
  phone: t3('незнакомый номер', 'бейтаныс нөмір', 'an unknown number'),
  link: t3('по ссылке', 'сілтеме арқылы', 'via the link'),
};

export const CHECK = {
  adviceHigh: t3('Не отвечайте и ничего не переводите. Позвоните в банк или близким сами.', 'Жауап бермеңіз және ештеңе аудармаңыз. Банкке немесе жақындарыңызға өзіңіз хабарласыңыз.', 'Do not reply and do not send money. Call your bank or your family yourself.'),
  adviceMedium: t3('Проверьте информацию по официальному номеру, прежде чем что-то делать.', 'Бір нәрсе істемес бұрын ақпаратты ресми нөмір арқылы тексеріңіз.', 'Check this on the official number before doing anything.'),
  adviceLow: t3('Явных признаков обмана нет. Если сомневаетесь, спросите близких.', 'Алаяқтықтың анық белгілері жоқ. Күмәндансаңыз, жақындарыңыздан сұраңыз.', 'No clear signs of a scam. If in doubt, ask someone you trust.'),
  answerIn: t3('Отвечай по-русски.', 'Қазақша жауап бер.', 'Answer in English.'),
};

export const PUSH = {
  test: t3('Тестовое уведомление: всё работает.', 'Сынақ хабарландыру: бәрі жұмыс істейді.', 'Test notification: everything works.'),
  streakTitle: t3('Огонёк погаснет в полночь', 'Жалын түн ортасында сөнеді', 'Your streak ends at midnight'),
  streakBody: t3('Серия {n} дн. Чтобы её сохранить, пройдите один урок.', '{n} күндік серия. Сақтау үшін бір сабақ өтіңіз.', '{n}-day streak. One lesson keeps it going.'),
  familyTitle: t3('{name}: учебная атака сработала', '{name}: оқу шабуылы сәтті болды', '{name} fell for a practice attack'),
  familyBody: t3('Схема «{scheme}». Обсудите её вместе.', '«{scheme}» схемасы. Оны бірге талқылаңыз.', 'Scam: “{scheme}”. Talk it through together.'),
  familyBodyNoScheme: t3('Обсудите её вместе.', 'Оны бірге талқылаңыз.', 'Talk it through together.'),
  relative: t3('Родственник', 'Туысыңыз', 'Your relative'),
};

export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
