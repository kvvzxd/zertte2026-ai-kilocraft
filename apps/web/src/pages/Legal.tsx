import { typoDeep } from '../lib/typo';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useI18n, type Lang } from '../i18n';

type Doc = { title: string; intro: string; sections: [string, string][] };

const PRIVACY: Record<Lang, Doc> = {
  ru: {
    title: 'Политика конфиденциальности',
    intro: 'SaqBol — учебный тренажёр. Мы собираем минимум данных и не продаём их.',
    sections: [
      ['Что мы храним', 'Имя и адрес почты (или данные входа через Google), настройки, прогресс обучения и результаты учебных атак. Подписки на уведомления нужны, чтобы присылать уведомления.'],
      ['Чего мы не храним', 'Тексты сообщений, которые вы проверяете, и переписку в учебных чатах. Учебная атака не принимает настоящие коды, номера карт и пароли: если начать их вводить, приложение остановит отправку прямо на телефоне.'],
      ['Где хранятся данные', 'На сервере в Казахстане, по Закону РК «О персональных данных и их защите». Резервные копии в зарубежные облака не отправляются.'],
      ['Нейросеть', 'Нейросеть, которая проверяет сообщения и играет мошенника в чате, работает на нашем сервере. Ваши сообщения не передаются сторонним сервисам искусственного интеллекта.'],
      ['Голос в учебных звонках', 'Реплики «звонящего» озвучивает сервис ElevenLabs. Ему отправляются только заранее написанные нами учебные фразы, без ваших данных, имени и ответов.'],
      ['Ваши права', 'Учебные атаки можно выключить или поставить на паузу, а аккаунт удалить вместе со всеми данными. Всё это есть в разделе «Профиль».'],
    ],
  },
  en: {
    title: 'Privacy policy',
    intro: 'SaqBol is a training app. We collect as little data as possible and never sell it.',
    sections: [
      ['What we store', 'Your name and email (or Google sign-in details), settings, learning progress and the results of practice attacks. Notification subscriptions are stored so that we can send notifications.'],
      ['What we do not store', 'The text of messages you check and the practice chat history. A practice attack never accepts real codes, card numbers or passwords: if you start typing one, the app stops it on your phone before anything is sent.'],
      ['Where data is kept', 'On a server in Kazakhstan, as required by the Law of the Republic of Kazakhstan “On Personal Data and Its Protection”. Backups are not sent to foreign clouds.'],
      ['AI model', 'The AI model that checks messages and plays the scammer in chats runs on our own server. Your messages are not passed to third-party AI services.'],
      ['Voice in practice calls', 'The caller’s lines are voiced by ElevenLabs. Only our pre-written practice lines are sent there, never your data, name or replies.'],
      ['Your rights', 'You can turn practice attacks off, pause them, or delete your account with all its data. All of this is in Profile.'],
    ],
  },
  kk: {
    title: 'Құпиялылық саясаты',
    intro: 'SaqBol — оқу тренажері. Біз деректерді барынша аз жинаймыз және оларды сатпаймыз.',
    sections: [
      ['Не сақталады', 'Атыңыз бен поштаңыз (немесе Google арқылы кіру деректері), баптаулар, оқу жетістігі және оқу шабуылдарының нәтижелері. Хабарландыру жіберу үшін хабарландыруға жазылу деректері сақталады.'],
      ['Не сақталмайды', 'Сіз тексеретін хабарламалардың мәтіні және оқу чаттарындағы хат алмасу. Оқу шабуылы нағыз кодтарды, карта нөмірлерін және құпиясөздерді қабылдамайды: оларды енгізе бастасаңыз, қосымша жіберуді телефонның өзінде тоқтатады.'],
      ['Деректер қайда сақталады', 'Қазақстандағы серверде, ҚР «Дербес деректер және оларды қорғау туралы» Заңына сәйкес. Резервтік көшірмелер шетелдік бұлттарға жіберілмейді.'],
      ['Нейрожелі', 'Хабарламаларды тексеретін және чатта алаяқтың рөлін ойнайтын нейрожелі біздің серверде жұмыс істейді. Хабарламаларыңыз басқа жасанды интеллект сервистеріне берілмейді.'],
      ['Оқу қоңырауларындағы дауыс', '«Қоңырау шалушының» сөздерін ElevenLabs сервисі дыбыстайды. Оған тек біз алдын ала жазған оқу сөйлемдері жіберіледі, сіздің деректеріңіз, атыңыз және жауаптарыңыз жіберілмейді.'],
      ['Сіздің құқықтарыңыз', 'Оқу шабуылдарын өшіруге немесе кідіртуге, аккаунтты барлық деректерімен бірге жоюға болады. Мұның бәрі «Профиль» бөлімінде.'],
    ],
  },
};

const TERMS: Record<Lang, Doc> = {
  ru: {
    title: 'Условия использования',
    intro: 'SaqBol учит распознавать мошенников с помощью учебных атак. Соглашаясь на атаки, вы соглашаетесь получать сообщения, похожие на мошеннические.',
    sections: [
      ['Учебные атаки', 'Все бренды в атаках вымышлены. С 22:00 до 9:00 атак нет. Темы болезней, аварий и арестов не используются. Атаки выключаются одной кнопкой.'],
      ['Семейный режим', 'Родственник видит ваш прогресс и может раз в сутки отправить учебную атаку из готовых шаблонов. Связь можно разорвать в любой момент.'],
      ['Ограничения', 'Проверка сообщений подсказывает, но не гарантирует. Если сомневаетесь, позвоните в банк по номеру на обратной стороне карты или в полицию по номеру 102.'],
    ],
  },
  en: {
    title: 'Terms of use',
    intro: 'SaqBol teaches people to recognise scams through practice attacks. By turning attacks on, you agree to receive messages that look like scams.',
    sections: [
      ['Practice attacks', 'All brands in the attacks are fictional. There are no attacks from 22:00 to 9:00. Illness, accidents and arrests are never used as topics. One tap turns attacks off.'],
      ['Family mode', 'A relative sees your progress and may send one practice attack a day from ready-made templates. You can leave the family at any time.'],
      ['Limitations', 'The message check gives a hint, not a guarantee. If in doubt, call your bank on the number on the back of your card, or the police on 102.'],
    ],
  },
  kk: {
    title: 'Пайдалану шарттары',
    intro: 'SaqBol оқу шабуылдары арқылы алаяқтарды тануға үйретеді. Шабуылдарға келісім бере отырып, сіз алаяқтардың хабарламасына ұқсас хабарламалар алуға келісесіз.',
    sections: [
      ['Оқу шабуылдары', 'Шабуылдардағы барлық брендтер ойдан шығарылған. 22:00-ден 9:00-ге дейін шабуыл болмайды. Ауру, апат және қамау тақырыптары қолданылмайды. Шабуылдар бір батырмамен өшіріледі.'],
      ['Отбасы режимі', 'Туысыңыз жетістігіңізді көреді және тәулігіне бір рет дайын үлгілерден оқу шабуылын жібере алады. Байланысты кез келген уақытта үзуге болады.'],
      ['Шектеулер', 'Хабарламаны тексеру кеңес береді, бірақ кепілдік бермейді. Күмәндансаңыз, картаның артындағы нөмір бойынша банкке немесе 102 нөмірі бойынша полицияға хабарласыңыз.'],
    ],
  },
};

function Page({ doc }: { doc: Doc }) {
  return (
    <main className="safe-top safe-bottom mx-auto max-w-2xl px-5 pb-10">
      <Link to="/" className="inline-flex items-center gap-1 py-2 font-extrabold text-brand-dark">
        <ArrowLeft size={20} /> SaqBol
      </Link>
      <h1 className="mt-2 text-[clamp(1.4rem,7.4vw,1.875rem)] leading-tight font-black">{doc.title}</h1>
      <div className="mt-4 space-y-4 text-lg leading-relaxed">
        <p>{doc.intro}</p>
        {doc.sections.map(([h, p]) => (
          <section key={h}>
            <h2 className="mt-6 text-xl font-black">{h}</h2>
            <p className="mt-1">{p}</p>
          </section>
        ))}
      </div>
    </main>
  );
}

export function Privacy() {
  const { lang } = useI18n();
  return <Page doc={typoDeep(PRIVACY[lang])} />;
}

export function Terms() {
  const { lang } = useI18n();
  return <Page doc={typoDeep(TERMS[lang])} />;
}
