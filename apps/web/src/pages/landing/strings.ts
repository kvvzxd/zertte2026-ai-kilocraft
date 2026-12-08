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
    line: 'Ваша карта заблокирована. Чтобы сохранить деньги, подтвердите данные в течение 30 минут: ⟦link⟧',
    flags: [
      { quote: 'Ваша карта заблокирована', why: 'Пугают, чтобы вы не успели подумать.' },
      { quote: 'подтвердите данные', why: 'Банк не просит данные по ссылке из SMS.' },
      { quote: 'в течение 30 минут', why: 'Торопят. Спешка — главный признак обмана.' },
    ],
    done: 'Все подвохи найдены! В приложении 18 таких схем.',
  },
  inside: {
    title: 'В приложении',
    items: [
      { t: '18 уроков', d: 'Частые схемы в Казахстане: «служба безопасности банка», «родственник в беде», доставка, выигрыш.' },
      { t: 'Проверка сообщений', d: 'Перешлите подозрительное SMS, и приложение объяснит, чем оно опасно.' },
      { t: 'Семья', d: 'Пригласите родных, следите за их успехами, отправьте им учебную атаку.' },
    ],
  },
  attacks: {
    title: 'Учебные атаки',
    items: [
      'Звонок с живым голосом, SMS, переписка или поддельный сайт.',
      'Только с вашего согласия. Можно оставить одни уроки.',
      'С 22:00 до 9:00 атак нет. Пауза включается одной кнопкой.',
      'Без тем о болезнях, авариях и арестах.',
    ],
  },
  stat: { value: '11,4 млрд ₸', text: 'потеряли люди и организации в Казахстане из-за интернет-мошенников в 2024 году', source: 'Forbes Kazakhstan, данные Генпрокуратуры' },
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
    line: 'Картаңыз бұғатталды. Ақшаңызды сақтау үшін 30 минут ішінде деректерді растаңыз: ⟦link⟧',
    flags: [
      { quote: 'Картаңыз бұғатталды', why: 'Ойлануға уақыт қалмасын деп қорқытады.' },
      { quote: '30 минут ішінде', why: 'Асықтырады. Асығыстық — алдаудың басты белгісі.' },
      { quote: 'деректерді растаңыз', why: 'Банк SMS-тегі сілтеме арқылы деректер сұрамайды.' },
    ],
    done: 'Барлық айла табылды! Қосымшада осындай 18 схема бар.',
  },
  inside: {
    title: 'Қосымшада',
    items: [
      { t: '18 сабақ', d: 'Қазақстандағы жиі схемалар: «банктің қауіпсіздік қызметі», «туысқан қиын жағдайда», жеткізу, ұтыс.' },
      { t: 'Хабарламаны тексеру', d: 'Күдікті SMS-ті жіберіңіз, қосымша оның неге қауіпті екенін түсіндіреді.' },
      { t: 'Отбасы', d: 'Туыстарыңызды шақырып, жетістігін бақылаңыз, оларға оқу шабуылын жіберіңіз.' },
    ],
  },
  attacks: {
    title: 'Оқу шабуылдары',
    items: [
      'Тірі дауыспен қоңырау, SMS, хат алмасу немесе жалған сайт.',
      'Тек сіздің келісіміңізбен. Тек сабақтарды қалдыруға болады.',
      '22:00-ден 9:00-ге дейін шабуыл болмайды. Үзіліс бір түймемен қосылады.',
      'Ауру, апат және қамауға алу тақырыптарынсыз.',
    ],
  },
  stat: { value: '11,4 млрд ₸', text: '2024 жылы Қазақстанда адамдар мен ұйымдар интернет-алаяқтардың кесірінен осынша жоғалтты', source: 'Forbes Kazakhstan, Бас прокуратура деректері' },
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
    line: 'Your card has been blocked. To keep your money safe, confirm your details within 30 minutes: ⟦link⟧',
    flags: [
      { quote: 'Your card has been blocked', why: 'They scare you so you don’t stop to think.' },
      { quote: 'confirm your details', why: 'A bank never asks for details via an SMS link.' },
      { quote: 'within 30 minutes', why: 'They rush you. Hurry is the main sign of a scam.' },
    ],
    done: 'All tricks found! The app covers 18 schemes like this.',
  },
  inside: {
    title: 'In the app',
    items: [
      { t: '18 lessons', d: 'Common schemes in Kazakhstan: “bank security”, “relative in trouble”, delivery fees, prizes.' },
      { t: 'Message check', d: 'Share a suspicious SMS and the app explains what makes it dangerous.' },
      { t: 'Family', d: 'Invite relatives, follow their progress, send them a practice attack.' },
    ],
  },
  attacks: {
    title: 'Practice attacks',
    items: [
      'A call with a real-sounding voice, an SMS, a chat or a fake website.',
      'Only with your consent. You can keep just the lessons.',
      'No attacks from 22:00 to 9:00. Pause them with one tap.',
      'No topics about illness, accidents or arrests.',
    ],
  },
  stat: { value: '11.4 bn ₸', text: 'lost by people and businesses in Kazakhstan to online fraud in 2024', source: 'Forbes Kazakhstan, Prosecutor General’s Office data' },
  outro: 'Saq bol means “stay alert”',
  footer: { privacy: 'Privacy', terms: 'Terms' },
  lang: 'Language',
  example: 'Example {n} of {total}',
};

const DICTS: Record<Lang, LandingDict> = { ru: typoDeep(ru), kk: typoDeep(kk), en: typoDeep(en) };
export const landingDict = (lang: Lang): LandingDict => DICTS[lang];

export const STAT_SOURCE_URL = 'https://forbes.kz/articles/114mlrd-tenge-pereveli-kazahstantsy-onlayn-moshennikam-v2024-godu-b94653';
