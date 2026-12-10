import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { MsgText } from '../components/Wall';
import { C, F } from '../theme';
import { IN, prog } from '../lib/anim';
import { MSGS, find } from '../lib/archive';

// 1:35–2:15. Inoculation shown on two real messages of the same scheme: the weakened one is read
// slowly and its trick is marked; the real one is recognised at once.
// Then the research as a reference list. (The forgetting curve now belongs to "How the AI works" in S5.)
export const S3_DURATION = 930;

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
