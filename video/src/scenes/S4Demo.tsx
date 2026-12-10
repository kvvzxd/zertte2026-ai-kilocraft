import React from 'react';
import { AbsoluteFill, Freeze, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Ink, Pen } from '../components/Ink';
import { ApaSketch, GrandsonSketch } from '../characters/sketches';
import { CallScreen, ChatScreen, CheckScreen, FamilyScreen, GenuineScreen, OnboardingScreen, PushScreen, ResultScreen } from '../app/screens';
import { SH, SW } from '../app/ui';
import recordings from '../data/recordings.json';
import { C, F } from '../theme';
import { INOUT, prog } from '../lib/anim';

// 2:15–3:50. The product as a strip of eight phones laid along the archive, like a contact sheet.
// The camera walks along the strip; only the phone in front plays. Real screen recordings from
// public/demo replace the drawn mock-ups (see scripts/recordings.mjs).

type StepId = 'onboarding' | 'push' | 'chat' | 'call' | 'genuine' | 'result' | 'check' | 'family';
type Step = { id: StepId; dur: number; title: string; line: string; Mock: React.FC<{ f: number }> };

const STEPS: Step[] = [
  { id: 'onboarding', dur: 240, title: 'Согласие', line: 'Человек сам включает учебные атаки. Ночью их нет', Mock: OnboardingScreen },
  { id: 'push', dur: 195, title: 'Атака', line: 'Приходит днём. Бренды выдуманы, приёмы из реальных дел', Mock: PushScreen },
  { id: 'chat', dur: 480, title: 'Мошенника играет нейросеть', line: 'Номер карты не уходит с телефона', Mock: ChatScreen },
  { id: 'call', dur: 400, title: 'Звонок', line: 'Правильный ответ один: положить трубку', Mock: CallScreen },
  // P1: genuine messages come the same way; taking one for a scam is a false alarm.
  { id: 'genuine', dur: 390, title: 'Настоящее сообщение', line: 'Принять внука за мошенника — ложная тревога', Mock: GenuineScreen },
  { id: 'result', dur: 450, title: 'Разбор', line: 'Признаки обмана в тексте, что делать, задание', Mock: ResultScreen },
  { id: 'check', dur: 350, title: 'Проверить сообщение', line: 'Правила, поиск по базе схем, локальная нейросеть', Mock: CheckScreen },
  { id: 'family', dur: 345, title: 'Семья', line: 'Только шаблоны, только с согласия, не чаще раза в день', Mock: FamilyScreen },
];

export const S4_DURATION = STEPS.reduce((a, s) => a + s.dur, 0); // 2850

const GAP = 760; // distance between phone centres
const SCALE = 0.86;
const PW = SW * SCALE;
const PH = SH * SCALE;
const REC = recordings as Record<string, { file: string; frames: number }>;

const starts = STEPS.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + STEPS[i - 1].dur], []);

export const S4Demo: React.FC = () => {
  const f = useCurrentFrame();
  // camera x: hold on each phone, travel 24 frames into the next one
  let pos = 0;
  STEPS.forEach((s, i) => {
    if (i === 0) return;
    pos += interpolate(f, [starts[i] - 12, starts[i] + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: INOUT });
  });
  const offset = 960 - pos * GAP;
  return (
    <AbsoluteFill style={{ background: C.paper, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: offset, top: 0 }}>
        {/* the start of the strip: it is her phone */}
        <div style={{ position: 'absolute', left: -GAP - 330, top: 150, opacity: 0.9 }}>
          <ApaSketch width={560} t={1} screen={false} />
        </div>
        {STEPS.map((s, i) => {
          const active = Math.abs(pos - i) < 0.5;
          const local = f - starts[i];
          return (
            <div key={s.id} style={{ position: 'absolute', left: i * GAP - PW / 2, top: 70 }}>
              <PhoneSketch drawn={prog(f, starts[i] - 30, 30)} />
              <div style={{ position: 'absolute', left: 0, top: 0, width: PW, height: PH, borderRadius: 38, overflow: 'hidden', opacity: active ? 1 : 0.32 }}>
                <div style={{ width: SW, height: SH, transform: `scale(${SCALE})`, transformOrigin: '0 0', fontFamily: F.app, background: '#f4faff', position: 'relative' }}>
                  <Screen step={s} start={starts[i]} local={local} playing={active} />
                </div>
              </div>
              <div style={{ position: 'absolute', left: PW / 2 - 450, width: 900, top: PH + 46, textAlign: 'center', opacity: active ? prog(local, 8, 12) : 0 }}>
                <div style={{ fontFamily: F.voice, fontWeight: 500, fontSize: 46, color: C.ink, letterSpacing: '-0.01em' }}>{s.title}</div>
                <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 32, color: '#55554F', marginTop: 8 }}>{s.line}</div>
              </div>
            </div>
          );
        })}
        {/* the end of the strip: the grandson who sends the training attack */}
        <div style={{ position: 'absolute', left: STEPS.length * GAP - 300, top: 160, opacity: 0.9 }}>
          <GrandsonSketch width={520} t={prog(f, starts[STEPS.length - 1], 90)} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// A recording longer than its step plays slightly faster (never slower than real time);
// a shorter one holds its last frame.
const Screen: React.FC<{ step: Step; start: number; local: number; playing: boolean }> = ({ step, start, local, playing }) => {
  const rec = REC[step.id];
  if (rec) {
    const rate = Math.max(1, rec.frames / step.dur);
    const shown = Math.floor(rec.frames / rate);
    const video = <OffthreadVideo src={staticFile(rec.file)} muted playbackRate={rate} style={{ width: SW, height: SH, objectFit: 'cover' }} />;
    if (!playing || local >= shown - 1) return <Freeze frame={local < 0 ? 0 : shown - 1}>{video}</Freeze>;
    return (
      <Sequence from={start} layout="none">
        {video}
      </Sequence>
    );
  }
  const Mock = step.Mock;
  return <Mock f={playing ? local : local < 0 ? 0 : step.dur} />;
};

const PhoneSketch: React.FC<{ drawn: number }> = ({ drawn }) => {
  const pad = 16;
  const w = PW + pad * 2;
  const h = PH + pad * 2;
  return (
    <div style={{ position: 'absolute', left: -pad, top: -pad }}>
      <Ink viewBox={`0 0 ${w} ${h}`} width={w} boil={2}>
        <Pen d={`M46 2 H${w - 46} Q${w - 2} 2 ${w - 2} 46 V${h - 46} Q${w - 2} ${h - 2} ${w - 46} ${h - 2} H46 Q2 ${h - 2} 2 ${h - 46} V46 Q2 2 46 2 Z`} t={drawn} w={3} />
        <Pen d={`M${w + 4} 190 V260 M-4 170 V210 M-4 230 V290`} t={drawn} w={3} />
      </Ink>
    </div>
  );
};
