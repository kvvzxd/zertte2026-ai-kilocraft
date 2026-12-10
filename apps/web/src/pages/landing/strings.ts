// Landing copy. Kept out of the app dictionaries: the app never shows it, and the landing never needs theirs
// (except lesson/channel labels reused by PhoneMessage). Brands are the fictional ones from content/brands.yaml (C4).
import type { Lang } from '../../i18n';
import { typoDeep } from '../../lib/typo';

export type SceneMsg = { app: 'sms' | 'call' | 'chat'; sender: string; text: string; flag: string; why: string };

const ru = {
  title: 'SaqBol — тренажёр против мошенников',
  download: 'Скачать для Android',
  downloadShort: 'Скачать',
  meta: 'Android {min}+ · {size} МБ · версия {v}',
  metaShort: 'Android {min}+ · {size} МБ',
  iosNote: 'Пока есть только версия для Android. Откройте эту страницу на Android-телефоне.',
  install: {
    title: 'Как установить',
    steps: ['Нажмите «Скачать» и откройте файл SaqBol.apk.', 'Если телефон спросит, разрешите установку из этого источника.', 'Нажмите «Установить» и откройте SaqBol.'],
  },
  qr: 'Наведите камеру Android-телефона, чтобы скачать',
  hero: {
    title: 'Тренажёр против телефонных мошенников',
    lead: 'Иногда SaqBol звонит или пишет вам, как мошенник. Если поверите, ничего не случится: деньги и данные никуда не уходят, а приложение сразу покажет, на чём вас поймали.',
  },
  stamp: 'Подвох!',
  now: 'сейчас',
  apps: { sms: 'SMS', call: 'Звонок', chat: 'Мессенджер' },
  scene: [
    { app: 'sms', sender: 'Тұйғын Пошта', text: 'Посылка на складе. Оплатите хранение 490 ₸ сегодня, иначе её вернут: ссылка', flag: 'Оплатите хранение 490 ₸ сегодня', why: 'Торопят и просят заплатить по ссылке' },
    { app: 'call', sender: 'Таңшолпан Банк', text: 'С вашей карты пытаются снять деньги. Продиктуйте код из SMS, и мы отменим операцию.', flag: 'Продиктуйте код из SMS', why: 'Банк никогда не спрашивает код' },
    { app: 'chat', sender: '+7 701 ··· 42 18', text: 'Мама, это мой новый номер. Срочно нужны деньги, потом всё объясню.', flag: 'Срочно нужны деньги', why: 'Перезвоните сыну на старый номер' },
  ] as SceneMsg[],
  try: {
    title: 'Найдите подвохи сами',
    lead: 'Нажмите на подозрительные слова в сообщении.',
    sender: 'Ақбидай Банк',
    line: 'По карте *4417 оформлен перевод 186 400 ₸ на имя Ерлан К. Если это не вы, отмените операцию в течение 30 минут: ⟦link⟧',
    flags: [
      { quote: 'оформлен перевод 186 400 ₸', why: 'Крупная сумма нужна, чтобы вы испугались и перестали думать.' },
      { quote: 'отмените операцию', why: 'Перевод нельзя отменить по ссылке. Настоящий банк попросит позвонить по номеру с обратной стороны карты.' },
      { quote: 'в течение 30 минут', why: 'Срок придуман, чтобы вы не успели позвонить в банк или родным.' },
      { quote: '⟦link⟧', why: 'Банк не присылает ссылок для отмены операций. Откройте приложение банка сами.' },
    ],
    done: 'Все подвохи найдены! В приложении 30 таких схем.',
  },
  inside: {
    title: 'В приложении',
    items: [
      { t: '30 уроков', d: 'Частые схемы в Казахстане: «служба безопасности банка», «родственник в беде», доставка, выигрыш.' },
      { t: 'Проверка сообщений', d: 'Перешлите подозрительное SMS, и приложение объяснит, чем оно опасно.' },
      { t: 'Семья', d: 'Пригласите родных, следите за их успехами, отправьте им учебную атаку.' },
    ],
  },
  attacks: {
    title: 'А потом SaqBol позвонит сам',
    text: 'Однажды днём вам позвонит «служба безопасности банка». Голос живой и уверенный, просят продиктовать код из SMS. Что это был SaqBol, вы узнаете, только когда положите трубку или назовёте код. Код никуда не уйдёт, а приложение покажет, на какой фразе вас поймали.',
    note: 'Звонки и сообщения приходят, только если вы на это согласились, и никогда с 22:00 до 9:00. Темы болезней, аварий и арестов мы не трогаем.',
  },
  stat: { value: '12,2 млрд ₸', text: 'потеряли жители Казахстана из-за интернет-мошенников в 2025 году', source: 'bes.media, данные Генпрокуратуры' },
  outro: 'Сақ бол — будь начеку',
  footer: { privacy: 'Конфиденциальность', terms: 'Условия' },
  lang: 'Язык',
  example: 'Пример {n} из {total}',
};

export type LandingDict = typeof ru;

const kk: LandingDict = {
  title: 'SaqBol — алаяқтарға қарсы жаттықтырғыш',
  download: 'Android-ға жүктеу',
  downloadShort: 'Жүктеу',
  meta: 'Android {min}+ · {size} МБ · {v} нұсқа',
  metaShort: 'Android {min}+ · {size} МБ',
  iosNote: 'Әзірге тек Android нұсқасы бар. Бұл бетті Android телефонынан ашыңыз.',
  install: {
    title: 'Қалай орнату керек',
    steps: ['«Жүктеу» түймесін басып, SaqBol.apk файлын ашыңыз.', 'Телефон сұраса, осы көзден орнатуға рұқсат беріңіз.', '«Орнату» түймесін басып, SaqBol-ды ашыңыз.'],
  },
  qr: 'Жүктеу үшін Android телефонының камерасын бағыттаңыз',
  hero: {
    title: 'Телефон алаяқтарына қарсы жаттықтырғыш',
    lead: 'SaqBol кейде алаяқ сияқты қоңырау шалады немесе жазады. Сенсеңіз де, ештеңе болмайды: ақша мен деректер ешқайда кетпейді, ал қосымша сізді немен алдағанын бірден көрсетеді.',
  },
  stamp: 'Айла!',
  now: 'қазір',
  apps: { sms: 'SMS', call: 'Қоңырау', chat: 'Мессенджер' },
  scene: [
    { app: 'sms', sender: 'Тұйғын Пошта', text: 'Сәлемдеме қоймада. Сақтау ақысын 490 ₸ бүгін төлеңіз, әйтпесе қайтарылады: сілтеме', flag: 'Сақтау ақысын 490 ₸ бүгін төлеңіз', why: 'Асықтырып, сілтеме арқылы төлетеді' },
    { app: 'call', sender: 'Таңшолпан Банк', text: 'Картаңыздан ақша шешуге тырысып жатыр. SMS-тегі кодты айтыңыз, біз операцияны тоқтатамыз.', flag: 'SMS-тегі кодты айтыңыз', why: 'Банк ешқашан кодты сұрамайды' },
    { app: 'chat', sender: '+7 701 ··· 42 18', text: 'Анашым, бұл менің жаңа нөмірім. Шұғыл ақша керек, кейін бәрін түсіндіремін.', flag: 'Шұғыл ақша керек', why: 'Ұлыңыздың ескі нөміріне қоңырау шалыңыз' },
  ],
  try: {
    title: 'Айлаларды өзіңіз табыңыз',
    lead: 'Хабарламадағы күдікті сөздерді басыңыз.',
    sender: 'Ақбидай Банк',
    line: '*4417 картасы бойынша Ерлан К. атына 186 400 ₸ аударым рәсімделді. Бұл сіз болмасаңыз, операцияны 30 минут ішінде тоқтатыңыз: ⟦link⟧',
    flags: [
      { quote: '186 400 ₸ аударым рәсімделді', why: 'Үлкен сома сізді қорқытып, ойлануға мүмкіндік бермеу үшін керек.' },
      { quote: 'операцияны 30 минут ішінде тоқтатыңыз', why: 'Аударымды сілтеме арқылы тоқтату мүмкін емес. Нағыз банк картаның артындағы нөмірге қоңырау шалуды сұрайды.' },
      { quote: '⟦link⟧', why: 'Банк операцияны тоқтату үшін сілтеме жібермейді. Банк қосымшасын өзіңіз ашыңыз.' },
    ],
    done: 'Барлық айла табылды! Қосымшада осындай 30 схема бар.',
  },
  inside: {
    title: 'Қосымшада',
    items: [
      { t: '30 сабақ', d: 'Қазақстандағы жиі схемалар: «банктің қауіпсіздік қызметі», «туысқан қиын жағдайда», жеткізу, ұтыс.' },
      { t: 'Хабарламаны тексеру', d: 'Күдікті SMS-ті жіберіңіз, қосымша оның неге қауіпті екенін түсіндіреді.' },
      { t: 'Отбасы', d: 'Туыстарыңызды шақырып, жетістігін бақылаңыз, оларға оқу шабуылын жіберіңіз.' },
    ],
  },
  attacks: {
    title: 'Содан кейін SaqBol өзі қоңырау шалады',
    text: 'Бір күні түстен кейін сізге «банктің қауіпсіздік қызметі» қоңырау шалады. Дауыс тірі әрі сенімді, SMS-тегі кодты айтуды сұрайды. Бұл SaqBol екенін тұтқаны қойғанда немесе кодты айтқанда ғана білесіз. Код ешқайда кетпейді, ал қосымша сізді қай сөзбен алдағанын көрсетеді.',
    note: 'Қоңырау мен хабарламалар тек сіздің келісіміңізбен келеді және 22:00-ден 9:00-ге дейін ешқашан келмейді. Ауру, апат және қамау тақырыптарын қозғамаймыз.',
  },
  stat: { value: '12,2 млрд ₸', text: '2025 жылы Қазақстан тұрғындары интернет-алаяқтардың кесірінен осынша жоғалтты', source: 'bes.media, Бас прокуратура деректері' },
  outro: 'Алаяқтардан сақ болыңыз',
  footer: { privacy: 'Құпиялылық', terms: 'Шарттар' },
  lang: 'Тіл',
  example: 'Мысал {n} / {total}',
};

const en: LandingDict = {
  title: 'SaqBol — a scam-resistance trainer',
  download: 'Download for Android',
  downloadShort: 'Download',
  meta: 'Android {min}+ · {size} MB · version {v}',
  metaShort: 'Android {min}+ · {size} MB',
  iosNote: 'Only an Android version for now. Open this page on an Android phone.',
  install: {
    title: 'How to install',
    steps: ['Tap “Download” and open SaqBol.apk.', 'If the phone asks, allow installs from this source.', 'Tap “Install” and open SaqBol.'],
  },
  qr: 'Point an Android phone’s camera here to download',
  hero: {
    title: 'Practice against phone scammers',
    lead: 'Now and then SaqBol calls or texts you the way a scammer would. If you fall for it, nothing happens: no money or data goes anywhere, and the app shows you how you were caught.',
  },
  stamp: 'Scam!',
  now: 'now',
  apps: { sms: 'SMS', call: 'Call', chat: 'Messenger' },
  scene: [
    { app: 'sms', sender: 'Tuigyn Post', text: 'Your parcel is at the depot. Pay the 490 ₸ storage fee today or it goes back: link', flag: 'Pay the 490 ₸ storage fee today', why: 'Rushes you and asks to pay via a link' },
    { app: 'call', sender: 'Tansholpan Bank', text: 'Someone is trying to take money from your card. Read us the SMS code and we will cancel it.', flag: 'Read us the SMS code', why: 'A bank never asks for the code' },
    { app: 'chat', sender: '+7 701 ··· 42 18', text: 'Mum, this is my new number. I need money urgently, I’ll explain later.', flag: 'I need money urgently', why: 'Call your son back on his old number' },
  ],
  try: {
    title: 'Find the tricks yourself',
    lead: 'Tap the suspicious words in the message.',
    sender: 'Akbidai Bank',
    line: 'A transfer of 186,400 ₸ to Erlan K. has been made from card *4417. If this wasn’t you, cancel it within 30 minutes: ⟦link⟧',
    flags: [
      { quote: 'A transfer of 186,400 ₸', why: 'A big sum is there to scare you so you stop thinking.' },
      { quote: 'cancel it', why: 'A transfer can’t be cancelled through a link. A real bank asks you to call the number on the back of your card.' },
      { quote: 'within 30 minutes', why: 'The deadline is made up so you don’t have time to call the bank or your family.' },
      { quote: '⟦link⟧', why: 'Banks don’t send links to cancel payments. Open your bank’s app yourself.' },
    ],
    done: 'All tricks found! The app covers 30 schemes like this.',
  },
  inside: {
    title: 'In the app',
    items: [
      { t: '30 lessons', d: 'Common schemes in Kazakhstan: “bank security”, “relative in trouble”, delivery fees, prizes.' },
      { t: 'Message check', d: 'Share a suspicious SMS and the app explains what makes it dangerous.' },
      { t: 'Family', d: 'Invite relatives, follow their progress, send them a practice attack.' },
    ],
  },
  attacks: {
    title: 'Then one day SaqBol calls you',
    text: 'One afternoon, “bank security” calls. The voice is live and confident, and it asks you to read out the code from an SMS. You find out it was SaqBol only after you hang up or give the code. The code goes nowhere, and the app shows you the phrase that caught you.',
    note: 'Calls and messages come only if you agreed to them, and never between 22:00 and 9:00. We stay away from illness, accidents and arrests.',
  },
  stat: { value: '12.2 bn ₸', text: 'lost by people in Kazakhstan to online fraud in 2025', source: 'bes.media, Prosecutor General’s Office data' },
  outro: 'Saq bol means “stay alert”',
  footer: { privacy: 'Privacy', terms: 'Terms' },
  lang: 'Language',
  example: 'Example {n} of {total}',
};

const DICTS: Record<Lang, LandingDict> = { ru: typoDeep(ru), kk: typoDeep(kk), en: typoDeep(en) };
export const landingDict = (lang: Lang): LandingDict => DICTS[lang];

/** Same figure and source as the defense speech (docs/DEFENSE.md, «Источники»). */
export const STAT_SOURCE_URL = 'https://bes.media/news/zhertvam-internet-moshennichestva-vernuli-5-mlrd-tenge-za-2025-god-29b6f5/';
