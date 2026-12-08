import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { Camera, Shot } from '../components/Camera';
import { Wall } from '../components/Wall';
import { CallGrid, ScammerHand, TerminalHands } from '../characters/sketches';
import { C, F } from '../theme';
import { IN, OUT, prog } from '../lib/anim';
import { MSGS, WALL_H, WALL_W, cell, find } from '../lib/archive';

// 0:25–1:35. The archive itself carries the numbers: a quarter of it, then 60 % of it light up.
// Three published cases are shown as headlines of the press, as they were printed.
export const S2_DURATION = 2100;

const iOpen = find('Кто-то пытается взломать');
const iLeakA = find('ваши данные утекли');
const iLeakB = find('Финмониторинг');
const FULL = { x: WALL_W / 2, y: WALL_H / 2, s: 0.34 };

export const S2Problem: React.FC = () => {
  const f = useCurrentFrame();
  const o = cell(iOpen);
  const la = cell(iLeakA);
  const lb = cell(iLeakB);
  const shots: Shot[] = [
    { at: 0, x: o.cx, y: o.cy, s: 2.6 },
    { at: 40, x: o.cx, y: o.cy, s: 2.45 },
    { at: 130, ...FULL, ease: OUT },
    { at: 430, x: FULL.x + 300, y: FULL.y, s: 0.36 },
    { at: 520, x: (la.cx + lb.cx) / 2 - 560 / 0.9, y: (la.cy + lb.cy) / 2, s: 0.9 },
    { at: 720, x: (la.cx + lb.cx) / 2 - 560 / 0.95 + 60, y: (la.cy + lb.cy) / 2, s: 0.95 },
    { at: 800, ...FULL },
    { at: 930, x: FULL.x - 200, y: FULL.y, s: 0.36 },
    { at: 1830, x: FULL.x + 600, y: FULL.y, s: 0.4, ease: (t) => t },
  ];

  // which messages are "lit" (full ink) — the rest recede
  const look = (m: (typeof MSGS)[number], i: number) => {
    const scam = m.label === 'scam';
    let opacity = 1;
    if (f >= 120 && f < 160) opacity = 1 - 0.8 * prog(f, 120, 30);
    else if (f >= 160 && f < 430) opacity = f >= 215 && f < 320 && i % 4 === 0 ? 1 : 0.2; // 23,3 % ≈ every fourth
    else if (f >= 430 && f < 730) opacity = i === iLeakA || i === iLeakB ? 1 : 0.18;
    else if (f >= 730 && f < 940) opacity = i % 5 < 3 ? 1 : 0.18; // 60 %
    else if (f >= 940) opacity = 0.14;
    const mark = scam ? (i === iOpen ? prog(f, 6, 30) : f >= 430 && f < 730 ? prog(f, 520, 40) : f >= 90 ? 1 : 0) : 0;
    return { opacity, mark };
  };

  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <Camera shots={shots}>
        <Wall look={look} />
      </Camera>

      {/* 28 900 / 23,3 % / 12,2 млрд */}
      <Sequence from={120} durationInFrames={312}>
        <Plate>
          <Swap from={0} to={95}>
            <Big n="28 900" start={0} />
            <Line start={8}>дел об интернет-мошенничестве в Казахстане за 2025 год</Line>
          </Swap>
          <Swap from={95} to={200}>
            <Big n="23,3 %" start={0} />
            <Line start={6}>всех уголовных правонарушений. Почти каждое четвёртое</Line>
          </Swap>
          <Swap from={200} to={320}>
            <Big n="12,2 млрд ₸" start={0} size={180} />
            <Line start={6}>ущерба. Вернуть удалось 5&nbsp;млрд</Line>
          </Swap>
          <Src start={10}>КПСиСУ Генпрокуратуры РК, по данным kapital.kz и bes.media, 2025</Src>
        </Plate>
      </Sequence>

      {/* leak */}
      <Sequence from={440} durationInFrames={290}>
        <Plate>
          <Big n="16 300 000" start={6} size={168} />
          <Line start={14}>казахстанцев: ФИО, ИИН, адреса и телефоны оказались в сети в июне 2025</Line>
          <Src start={40}>bes.media, tengrinews.kz; возбуждено уголовное дело</Src>
        </Plate>
        <div style={{ position: 'absolute', right: 80, bottom: 30, opacity: prog(f - 440, 60, 20) }}>
          <ScammerHand width={560} t={prog(f - 440, 60, 110, OUT)} />
        </div>
      </Sequence>

      {/* Verizon */}
      <Sequence from={740} durationInFrames={200}>
        <Plate>
          <Big n="60 %" start={6} />
          <Line start={14}>утечек данных в мире начинаются с ошибки человека</Line>
          <Src start={30}>Verizon, Data Breach Investigations Report 2025: 12 195 подтверждённых утечек</Src>
        </Plate>
      </Sequence>

      <Sequence from={940} durationInFrames={300}>
        <Clipping
          outlet="The Register, 25 марта 2025"
          headline="Infosec pro Troy Hunt HasBeenPwned in Mailchimp phish"
          lang="en"
          note="Создатель сервиса Have I Been Pwned устал и ввёл пароль и одноразовый код на поддельной странице"
          art={(t) => <Domain t={t} />}
        />
      </Sequence>
      <Sequence from={1240} durationInFrames={300}>
        <Clipping
          outlet="CNN, 17 мая 2024"
          headline="British engineering giant Arup revealed as $25 million deepfake scam victim"
          lang="en"
          note="Сотрудник перевёл 25 млн долларов в 15 переводах после видеозвонка, где все участники были дипфейками"
          art={(t, g) => <CallGrid width={620} t={t} fake={prog(g, 140, 80)} />}
        />
      </Sequence>
      <Sequence from={1540} durationInFrames={290}>
        <Clipping
          outlet="zakon.kz, 1 сентября 2026"
          headline="Звонок из «налоговой» лишил казахстанского пенсионера 2,6 млн тенге"
          lang="ru"
          note="Акмолинская область: перевёл 2 590 000 ₸ через терминалы на «безопасные счета»"
          art={(t) => <TerminalHands width={560} t={t} />}
        />
      </Sequence>

      <Sequence from={1830} durationInFrames={270}>
        <Haste />
      </Sequence>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------------------------
// A paper plate cut out of the wall; it holds one statement, not a card per item.
const Plate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  const o = Math.min(prog(f, 0, 10), 1);
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 1180, background: C.paper, opacity: o, padding: '120px 120px 0 140px', boxSizing: 'border-box' }}>
      {children}
    </div>
  );
};

// Shows its children only between `from` and `to` (local frames), in the same place.
const Swap: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => {
  const f = useCurrentFrame();
  if (f < from || f >= to) return null;
  return (
    <Sequence from={from} layout="none">
      <div style={{ height: 470 }}>{children}</div>
    </Sequence>
  );
};

const Big: React.FC<{ n: string; start: number; size?: number }> = ({ n, start, size = 220 }) => {
  const f = useCurrentFrame();
  if (f < start) return null;
  return (
    <div style={{ fontFamily: F.voice, fontWeight: 800, fontSize: size, lineHeight: 0.95, letterSpacing: '-0.035em', color: C.ink, marginTop: 18, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
      {n}
    </div>
  );
};

const Line: React.FC<{ children: React.ReactNode; start: number }> = ({ children, start }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ fontFamily: F.voice, fontWeight: 300, fontSize: 40, lineHeight: 1.25, color: C.ink, marginTop: 10, opacity: prog(f, start, 10) }}>{children}</div>
  );
};

const Src: React.FC<{ children: React.ReactNode; start: number }> = ({ children, start }) => {
  const f = useCurrentFrame();
  return <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 26, color: '#6E6E6A', marginTop: 34, opacity: prog(f, start, 14) }}>{children}</div>;
};

// A press headline as printed, with our one-line account under it and a pen drawing.
const Clipping: React.FC<{ outlet: string; headline: string; lang: 'en' | 'ru'; note: string; art: (t: number, f: number) => React.ReactNode }> = ({
  outlet,
  headline,
  lang,
  note,
  art,
}) => {
  const f = useCurrentFrame();
  const o = Math.min(prog(f, 0, 12), 1 - prog(f, 290, 10, IN));
  const words = headline.split(' ');
  const shown = Math.floor(prog(f, 8, 40, (x) => x) * words.length);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <AbsoluteFill style={{ background: 'rgba(243,243,241,0.86)' }} />
      <div style={{ position: 'absolute', left: 140, top: 120, width: 1100 }}>
        <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, color: '#6E6E6A' }}>{outlet}</div>
        <div lang={lang} style={{ fontFamily: F.doc, fontWeight: 700, fontSize: lang === 'en' ? 76 : 72, lineHeight: 1.08, color: C.ink, marginTop: 16 }}>
          {words.map((w, k) => (
            <span key={k} style={{ opacity: k < shown ? 1 : 0 }}>
              {w}{' '}
            </span>
          ))}
        </div>
        <div style={{ fontFamily: F.voice, fontWeight: 300, fontSize: 40, lineHeight: 1.28, color: C.ink, marginTop: 40, width: 980, opacity: prog(f, 70, 14) }}>{note}</div>
      </div>
      <div style={{ position: 'absolute', right: 90, bottom: 60 }}>{art(prog(f, 40, 120, OUT), f)}</div>
    </AbsoluteFill>
  );
};

const Domain: React.FC<{ t: number }> = ({ t }) => {
  const f = useCurrentFrame();
  const dots = Math.max(0, Math.min(10, Math.floor((f - 120) / 5)));
  return (
    <div style={{ width: 560, fontFamily: F.doc, opacity: t > 0 ? 1 : 0 }}>
      <div style={{ fontSize: 44, color: C.ink }}>
        mailchimp<span style={{ color: f > 170 ? C.red : C.ink, borderBottom: f > 170 ? `4px solid ${C.red}` : 'none' }}>-sso</span>.com
      </div>
      <div style={{ marginTop: 28, borderBottom: `2px solid ${C.ink}`, fontSize: 34, height: 52, letterSpacing: '0.2em' }}>{'•'.repeat(dots)}</div>
      <div style={{ marginTop: 22, borderBottom: `2px solid ${C.ink}`, fontSize: 34, height: 52, letterSpacing: '0.2em' }}>{'•'.repeat(Math.max(0, Math.min(6, Math.floor((f - 175) / 6))))}</div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Night again: the rules everyone knows, overwritten by the real red phrases from the archive.
const PRESSURE = (() => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of MSGS) {
    if (m.label !== 'scam') continue;
    for (const s of m.spans) {
      const t = m.text.slice(s.start, s.end).replace(/:.*$/, '').trim();
      const k = t.toLowerCase();
      if (t.length > 3 && !seen.has(k)) {
        seen.add(k);
        out.push(t);
      }
    }
  }
  return out;
})();

const Haste: React.FC = () => {
  const f = useCurrentFrame();
  const o = Math.min(prog(f, 0, 8), 1 - prog(f, 258, 12, IN));
  const calm = prog(f, 176, 24);
  return (
    <AbsoluteFill style={{ background: C.night, opacity: o }}>
      <div style={{ position: 'absolute', left: 150, top: 200, fontFamily: F.doc, fontSize: 64, lineHeight: 1.5, color: C.nightInk, opacity: 1 - calm }}>
        <div>Не называть код из SMS.</div>
        <div>Положить трубку.</div>
        <div>Перезвонить в банк самому.</div>
      </div>
      {PRESSURE.slice(0, 22).map((p, k) => {
        const at = 30 + k * 6;
        if (f < at) return null;
        const size = 54 + ((k * 13) % 50);
        const w = p.length * size * 0.5;
        const x = Math.min(80 + ((k * 397) % 1500), 1860 - w);
        const y = 120 + ((k * 263) % 840);
        return (
          <div
            key={p}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              fontFamily: F.doc,
              fontStyle: 'italic',
              fontSize: size,
              color: C.red,
              whiteSpace: 'nowrap',
              opacity: 1 - calm,
            }}
          >
            {p}
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 150, right: 150, top: 380, opacity: calm }}>
        <div style={{ fontFamily: F.voice, fontWeight: 800, fontSize: 104, lineHeight: 1.05, color: C.nightInk, letterSpacing: '-0.02em' }}>Знать правила — не то же самое,</div>
        <div style={{ fontFamily: F.voice, fontWeight: 300, fontSize: 104, lineHeight: 1.05, color: C.nightInk, letterSpacing: '-0.02em' }}>что выполнить их в нужную секунду</div>
      </div>
    </AbsoluteFill>
  );
};

