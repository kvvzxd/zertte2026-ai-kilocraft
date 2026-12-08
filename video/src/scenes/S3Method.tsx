import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { MsgText } from '../components/Wall';
import { Ink, Pen } from '../components/Ink';
import { C, F } from '../theme';
import { IN, INOUT, prog } from '../lib/anim';
import { MSGS, find } from '../lib/archive';

// 1:35–2:15. Inoculation shown on two real messages of the same scheme: the weakened one is read
// slowly and its trick is marked; the real one is recognised at once.
// Then the research as a reference list, and the forgetting curve drawn by hand.
export const S3_DURATION = 1200;

const weak = MSGS[find('Добрый день, банк проводит плановую проверку')];
const real = MSGS[find('По вашему счёту прошла подозрительная операция')];

export const S3Method: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper }}>
    <Sequence durationInFrames={390}>
      <Dose />
    </Sequence>
    <Sequence from={380} durationInFrames={550}>
      <References />
    </Sequence>
    <Sequence from={920} durationInFrames={280}>
      <Curve />
    </Sequence>
  </AbsoluteFill>
);

const redMark = (t: number, base: string): React.CSSProperties => ({
  color: t > 0 ? C.red : base,
  backgroundImage: `linear-gradient(${C.red}, ${C.red})`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: '0 96%',
  backgroundSize: `${t * 100}% 0.07em`,
  boxDecorationBreak: 'clone',
  WebkitBoxDecorationBreak: 'clone',
});

const Dose: React.FC = () => {
  const f = useCurrentFrame();
  const o = Math.min(prog(f, 0, 12), 1 - prog(f, 376, 14, IN));
  const [before, after] = weak.text.split('назовите');
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 140, top: 110, fontFamily: F.voice, fontWeight: 800, fontSize: 110, lineHeight: 1, letterSpacing: '-0.03em', color: C.ink }}>
        Психологическая прививка
      </div>
      <div style={{ position: 'absolute', left: 140, top: 250, width: 1300, fontFamily: F.voice, fontWeight: 300, fontSize: 40, lineHeight: 1.3, color: C.ink, opacity: prog(f, 20, 14) }}>
        Сначала ослабленная атака и разбор, потом настоящая узнаётся сразу
      </div>

      <div style={{ position: 'absolute', left: 140, top: 450, width: 760, opacity: prog(f, 40, 14) }}>
        <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 28, color: '#6E6E6A' }}>учебная, в SaqBol</div>
        <div style={{ fontFamily: F.doc, fontSize: 46, lineHeight: 1.3, color: C.weak, marginTop: 16 }}>
          «{before}
          <span style={redMark(prog(f, 110, 50), C.weak)}>назовите{after.replace(/\.$/, '')}</span>
          .»
        </div>
        <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 32, color: C.ink, marginTop: 22, opacity: prog(f, 160, 14) }}>
          Код из SMS — ваша подпись. Его не спрашивает никто.
        </div>
      </div>

      <div style={{ position: 'absolute', left: 1020, top: 450, width: 760, opacity: prog(f, 220, 12) }}>
        <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 28, color: '#6E6E6A' }}>настоящая, через неделю</div>
        <div style={{ fontFamily: F.doc, fontSize: 46, lineHeight: 1.3, marginTop: 16 }}>
          «<MsgText m={real} mark={prog(f, 238, 6)} />»
        </div>
      </div>
    </AbsoluteFill>
  );
};

type Ref = { year: string; who: string; what: string; at: number };
// Ordered by year; `at` follows the order the speaker names them.
const REFS: Ref[] = [
  { year: '1961', who: 'Уильям Макгвайр', what: 'теория психологической прививки', at: 20 },
  { year: '2014', who: 'Стэнфордский центр долголетия и AARP', what: 'предупреждённые жертвы телефонных мошенников реже соглашались на поддельное предложение', at: 230 },
  { year: '2016', who: 'Duolingo', what: 'модель забывания Half-Life Regression', at: 400 },
  { year: '2022', who: 'Кембридж и Google Jigsaw', what: 'эксперимент на 22 632 зрителях YouTube', at: 120 },
];

const References: React.FC = () => {
  const f = useCurrentFrame();
  const o = Math.min(prog(f, 0, 12), 1 - prog(f, 536, 14, IN));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 140, top: 130, right: 140 }}>
        {REFS.map((r) => {
          const on = prog(f, r.at, 16);
          return (
            <div key={r.year} style={{ display: 'flex', alignItems: 'baseline', gap: 56, marginBottom: 54, opacity: 0.16 + 0.84 * on, color: C.ink }}>
              <div style={{ fontFamily: F.voice, fontWeight: 800, fontSize: 132, lineHeight: 0.9, letterSpacing: '-0.04em', width: 340, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{r.year}</div>
              <div>
                <div style={{ fontFamily: F.doc, fontWeight: 700, fontSize: 46, lineHeight: 1.15 }}>{r.who}</div>
                <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 36, lineHeight: 1.3, marginTop: 6, maxWidth: 1080 }}>{r.what}</div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Curve: React.FC = () => {
  const f = useCurrentFrame();
  const o = Math.min(prog(f, 0, 12), 1 - prog(f, 266, 14, IN));
  const X0 = 80;
  const X1 = 1500;
  const Y0 = 60;
  const Y1 = 620;
  const toX = (d: number) => X0 + (d / 30) * (X1 - X0);
  const toY = (m: number) => Y1 - m * (Y1 - Y0);
  let plain = '';
  for (let d = 0; d <= 30; d += 0.5) plain += `${plain ? 'L' : 'M'}${toX(d).toFixed(1)} ${toY(Math.pow(2, -d / 2)).toFixed(1)} `;
  const reviews = [0, 2, 6, 14];
  let rep = '';
  reviews.forEach((from, r) => {
    const to = r + 1 < reviews.length ? reviews[r + 1] : 30;
    const hl = 2 * Math.pow(2.4, r);
    for (let d = from; d <= to + 0.001; d += 0.25) rep += `${rep ? 'L' : 'M'}${toX(d).toFixed(1)} ${toY(Math.pow(2, -(d - from) / hl)).toFixed(1)} `;
  });
  const draw = prog(f, 20, 130, INOUT);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 140, top: 100, fontFamily: F.voice, fontWeight: 300, fontSize: 44, color: C.ink, width: 1400, lineHeight: 1.25 }}>
        Повторяем ту схему, которую человек вот-вот забудет
      </div>
      <div style={{ position: 'absolute', left: 120, top: 260 }}>
        <Ink viewBox="0 0 1640 700" width={1640}>
          <Pen d={`M${X0} ${Y0 - 20} V${Y1} H${X1 + 40}`} w={2.4} t={prog(f, 4, 20)} />
          <Pen d={plain} w={2.4} t={draw} color={C.weak} double={false} />
          <Pen d={rep} w={4.2} t={draw} />
          {reviews.slice(1).map((d) => (
            <circle key={d} cx={toX(d)} cy={toY(1)} r={8} fill={C.ink} opacity={draw > d / 30 ? 1 : 0} />
          ))}
        </Ink>
        <div style={{ position: 'absolute', left: toX(30) - 380, top: toY(0.04) - 46, width: 380, textAlign: 'right', fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, color: C.weak, opacity: prog(f, 150, 14) }}>
          без повторения
        </div>
        <div style={{ position: 'absolute', left: toX(30) - 380, top: toY(0.92) - 30, width: 380, textAlign: 'right', fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, color: C.ink, opacity: prog(f, 160, 14) }}>
          с повторением
        </div>
        <div style={{ position: 'absolute', left: X0, top: Y1 + 30, fontFamily: F.doc, fontStyle: 'italic', fontSize: 26, color: '#6E6E6A', opacity: prog(f, 170, 14) }}>
          Half-Life Regression, Settles и Meeder, ACL 2016. В SaqBol — отдельно для каждого приёма мошенников
        </div>
      </div>
    </AbsoluteFill>
  );
};
