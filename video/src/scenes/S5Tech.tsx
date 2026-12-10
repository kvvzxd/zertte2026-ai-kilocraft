import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Camera } from '../components/Camera';
import { Wall } from '../components/Wall';
import { Ink, Pen } from '../components/Ink';
import { C, F } from '../theme';
import { IN, OUT, prog } from '../lib/anim';
import { MODES, MSGS, WALL_H, WALL_W } from '../lib/archive';

// 3:41–4:42. How it is built, as a hand-drawn diagram of words; where the AI works, step by step;
// the quality measured on the very archive the viewer has been looking at (each mode's real errors
// framed in red); what happens to data.
export const S5_DURATION = 1830;

export const S5Tech: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper }}>
    <Sequence durationInFrames={450}>
      <Stack />
    </Sequence>
    <Sequence from={440} durationInFrames={600}>
      <Engine />
    </Sequence>
    <Sequence from={1030} durationInFrames={370}>
      <Quality />
    </Sequence>
    <Sequence from={1390} durationInFrames={440}>
      <Data />
    </Sequence>
  </AbsoluteFill>
);

const edge = (f: number, dur: number) => Math.min(prog(f, 0, 12), 1 - prog(f, dur - 12, 12, IN));

// ---------------------------------------------------------------------------------------------
type Node = { id: string; x: number; y: number; name: string; note: string; at: number };
const NODES: Node[] = [
  { id: 'phone', x: 140, y: 300, name: 'Телефон', note: 'веб-приложение, ставится с сайта', at: 10 },
  { id: 'tunnel', x: 140, y: 610, name: 'Cloudflare Tunnel', note: 'наружу не открыт ни один порт', at: 40 },
  { id: 'api', x: 760, y: 300, name: 'Node.js, Fastify', note: 'API и очередь генерации', at: 70 },
  { id: 'db', x: 760, y: 610, name: 'SQLite', note: 'полнотекстовый и векторный поиск', at: 110 },
  { id: 'llm', x: 1290, y: 300, name: 'Qwen 3.5, 9 млрд параметров', note: 'на нашей видеокарте RTX 3060', at: 150 },
  { id: 'human', x: 1290, y: 610, name: 'Человек', note: 'одобряет каждую атаку до показа', at: 300 },
];

const Stack: React.FC = () => {
  const f = useCurrentFrame();
  const o = edge(f, 450);
  const kz = prog(f, 200, 60, OUT);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 140, top: 110, fontFamily: F.voice, fontWeight: 800, fontSize: 96, letterSpacing: '-0.03em', color: C.ink }}>Как это устроено</div>
      <div style={{ position: 'absolute', inset: 0 }}>
        <Ink viewBox="0 0 1920 1080" width={1920} boil={2}>
          {/* links */}
          <Pen d="M330 470 V590" t={prog(f, 30, 20)} w={2.4} />
          <Pen d="M560 680 C640 600 680 420 740 380" t={prog(f, 60, 20)} w={2.4} />
          <Pen d="M950 470 V590" t={prog(f, 100, 20)} w={2.4} />
          <Pen d="M1180 360 H1270" t={prog(f, 140, 20)} w={2.4} />
          <Pen d="M1480 470 V590" t={prog(f, 290, 20)} w={2.4} />
          {/* hand-drawn boundary around what physically sits in Kazakhstan */}
          <Pen d="M700 250 C1100 236 1500 236 1830 252 C1846 470 1846 700 1830 820 C1400 838 1100 836 700 820 C688 640 688 430 700 250" t={kz} w={2.6} />
        </Ink>
      </div>
      <div style={{ position: 'absolute', left: 1500, top: 846, fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, color: C.ink, opacity: prog(f, 250, 14) }}>
        всё это — в Казахстане
      </div>
      {NODES.map((n) => (
        <div key={n.id} style={{ position: 'absolute', left: n.x, top: n.y, width: 440, opacity: prog(f, n.at, 12) }}>
          <div style={{ fontFamily: F.voice, fontWeight: 500, fontSize: 44, lineHeight: 1.1, color: C.ink, letterSpacing: '-0.01em' }}>{n.name}</div>
          <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, lineHeight: 1.3, color: '#55554F', marginTop: 8 }}>{n.note}</div>
        </div>
      ))}
      <div style={{ position: 'absolute', left: 140, top: 900, width: 520, fontFamily: F.doc, fontStyle: 'italic', fontSize: 28, color: '#55554F', opacity: prog(f, 340, 14) }}>
        Голос звонка синтезирует ElevenLabs: туда уходят только наши заранее написанные реплики
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// Where the AI works: four jobs, each as a chain of what really happens in the code. The model is
// never trusted alone — every chain ends in rules or a person.
type Job = { n: string; title: string; chain: string[]; guard: string; at: number };
const JOBS: Job[] = [
  {
    n: '1',
    title: 'Пишет учебные атаки',
    chain: ['карточка реальной схемы', 'Qwen 3.5', 'фильтры: бренды, темы, цифры', 'без повторов (эмбеддинги)'],
    guard: 'в показ — только после одобрения человеком',
    at: 20,
  },
  {
    n: '2',
    title: 'Играет мошенника в чате',
    chain: ['сценарий схемы', 'Qwen 3.5 отвечает'],
    guard: 'исход решают правила, коды и номера карт до модели не доходят',
    at: 150,
  },
  {
    n: '3',
    title: 'Проверяет сообщения',
    chain: ['правила', 'поиск по базе схем: текст и векторы', 'вердикт модели в JSON'],
    guard: 'каждый слой объясняет, что нашёл',
    at: 280,
  },
  {
    n: '4',
    title: 'Решает, что прислать',
    chain: ['модель забывания по тактикам', 'доля настоящих сообщений'],
    guard: 'чаще то, в чём человек ошибается',
    at: 410,
  },
];

const Engine: React.FC = () => {
  const f = useCurrentFrame();
  const o = edge(f, 600);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 140, top: 90, fontFamily: F.voice, fontWeight: 800, fontSize: 96, letterSpacing: '-0.03em', color: C.ink }}>Как работает ИИ</div>
      <div style={{ position: 'absolute', left: 1180, top: 128, width: 600, fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, lineHeight: 1.3, color: '#55554F', opacity: prog(f, 30, 14) }}>
        Модель работает на нашей видеокарте. Последнее слово — за правилами или человеком
      </div>
      {JOBS.map((j, i) => {
        const t = prog(f, j.at, 14);
        return (
          <div key={j.n} style={{ position: 'absolute', left: 140 + (i % 2) * 840, top: 290 + Math.floor(i / 2) * 360, width: 780, opacity: t, transform: `translateY(${(1 - t) * 16}px)` }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 22 }}>
              <span style={{ fontFamily: F.voice, fontWeight: 800, fontSize: 88, lineHeight: 0.9, color: C.red }}>{j.n}</span>
              <span style={{ fontFamily: F.voice, fontWeight: 500, fontSize: 50, letterSpacing: '-0.01em', color: C.ink }}>{j.title}</span>
            </div>
            <div style={{ marginTop: 18, fontFamily: F.doc, fontSize: 32, lineHeight: 1.45, color: C.ink }}>
              {j.chain.map((c, k) => (
                <span key={k} style={{ opacity: prog(f, j.at + 10 + k * 12, 10) }}>
                  {k > 0 && <span style={{ color: '#55554F' }}> → </span>}
                  {c}
                </span>
              ))}
            </div>
            <div style={{ marginTop: 10, fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, lineHeight: 1.3, color: '#55554F', opacity: prog(f, j.at + 60, 12) }}>{j.guard}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
const PASSES = [
  { mode: 'rules', label: 'правила', at: 60 },
  { mode: 'rules+rag', label: '+ поиск по базе схем', at: 170 },
  { mode: 'full', label: '+ локальная нейросеть', at: 280 },
] as const;

const Quality: React.FC = () => {
  const f = useCurrentFrame();
  const o = edge(f, 370);
  const current = [...PASSES].reverse().find((p) => f >= p.at);
  const look = (m: (typeof MSGS)[number]) => ({
    opacity: 0.85,
    mark: m.label === 'scam' ? 1 : 0,
    frame: current && m.wrong[current.mode] ? prog(f, current.at, 10) : 0,
  });
  const errors = current ? MSGS.filter((m) => m.wrong[current.mode]).length : 0;
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <Camera shots={[{ at: 0, x: WALL_W / 2, y: WALL_H / 2, s: 0.205 }, { at: 360, x: WALL_W / 2, y: WALL_H / 2, s: 0.215 }]}>
        <Wall look={look} />
      </Camera>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 300, background: C.paper, display: 'flex', alignItems: 'flex-start', padding: '40px 140px 0', gap: 100, boxSizing: 'border-box' }}>
        <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, color: '#55554F', width: 420, paddingTop: 30 }}>
          161 сообщение. Красная рамка — ошибка проверки{current ? `: ${errors}` : ''}
        </div>
        {PASSES.map((p) => (
          <div key={p.mode} style={{ opacity: f >= p.at ? 1 : 0.14 }}>
            <div style={{ fontFamily: F.voice, fontWeight: 800, fontSize: 150, lineHeight: 0.9, letterSpacing: '-0.04em', color: C.ink }}>{MODES[p.mode].f1.toFixed(2).replace('.', ',')}</div>
            <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, color: C.ink, marginTop: 10, whiteSpace: 'nowrap' }}>{p.label}</div>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 140, top: 70, fontFamily: F.voice, fontWeight: 300, fontSize: 40, color: C.ink, background: C.paper, padding: '6px 14px', opacity: prog(f, 10, 12) }}>
        F1 на отложенном тест-наборе
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
const CARD = '4111 1111 1111 1111';
const CHAT = 'Продиктуйте номер карты и код из SMS';

const Data: React.FC = () => {
  const f = useCurrentFrame();
  const o = edge(f, 440);
  const typed = Math.max(0, Math.min(CARD.length, Math.floor((f - 40) / 3)));
  const struck = prog(f, 110, 16);
  const erased = Math.max(0, CHAT.length - Math.floor(prog(f, 200, 60, (x) => x) * CHAT.length));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 140, top: 110, fontFamily: F.voice, fontWeight: 800, fontSize: 96, letterSpacing: '-0.03em', color: C.ink }}>Данные</div>
      <Row top={300} at={10} title="Номер карты, ИИН и коды не покидают телефон">
        <span style={{ fontFamily: F.doc, fontSize: 52, position: 'relative', color: struck > 0 ? C.weak : C.ink }}>
          {CARD.slice(0, typed)}
          <span style={{ position: 'absolute', left: 0, top: '52%', height: 5, width: `${struck * 100}%`, background: C.red }} />
        </span>
        <span style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 34, color: C.red, marginLeft: 30, opacity: prog(f, 124, 10) }}>не отправлено</span>
      </Row>
      <Row top={520} at={150} title="Переписка с мошенником удаляется после разбора">
        <span style={{ fontFamily: F.doc, fontSize: 52, color: C.ink }}>
          {erased > 0 ? `«${CHAT.slice(0, erased)}»` : ''}
        </span>
      </Row>
      <Row top={740} at={280} title="Тексты проверок не храним, данные в Казахстане">
        <span style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 34, color: '#55554F' }}>Закон РК № 94-V. В чужие ИИ-сервисы сообщения не уходят</span>
      </Row>
      <div style={{ position: 'absolute', left: 140, top: 960, fontFamily: F.voice, fontWeight: 300, fontSize: 40, color: C.ink, opacity: prog(f, 360, 14) }}>
        Аккаунт удаляется вместе со всеми данными
      </div>
    </AbsoluteFill>
  );
};

const Row: React.FC<{ top: number; at: number; title: string; children: React.ReactNode }> = ({ top, at, title, children }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', left: 140, top, right: 140, opacity: prog(f, at, 12) }}>
      <div style={{ fontFamily: F.voice, fontWeight: 500, fontSize: 52, color: C.ink, letterSpacing: '-0.01em' }}>{title}</div>
      <div style={{ marginTop: 18, minHeight: 70 }}>{children}</div>
    </div>
  );
};
