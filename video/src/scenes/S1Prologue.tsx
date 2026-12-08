import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import { ApaSketch } from '../characters/sketches';
import { C, F } from '../theme';
import { IN, OUT, prog } from '../lib/anim';

// 0:00–0:25, night. A message at 23:47 → the joke, set so the person literally stands between
// "креслом" and "монитором" → Mitnick's line.
export const S1_DURATION = 750;

export const S1Prologue: React.FC = () => (
  <AbsoluteFill style={{ background: C.night }}>
    <Sequence durationInFrames={150}>
      <Message />
    </Sequence>
    <Sequence from={150} durationInFrames={240}>
      <Joke />
    </Sequence>
    <Sequence from={390} durationInFrames={360}>
      <Quote />
    </Sequence>
  </AbsoluteFill>
);

const red = (t: number): React.CSSProperties => ({
  color: t > 0 ? C.red : undefined,
  backgroundImage: `linear-gradient(${C.red}, ${C.red})`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: '0 96%',
  backgroundSize: `${t * 100}% 0.07em`,
  boxDecorationBreak: 'clone',
  WebkitBoxDecorationBreak: 'clone',
});

const Message: React.FC = () => {
  const f = useCurrentFrame();
  const out = 1 - prog(f, 140, 10, IN);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: 'absolute', right: 40, top: 30 }}>
        <ApaSketch width={820} ink={C.nightInk} t={prog(f, 0, 120, OUT)} />
      </div>
      <div style={{ position: 'absolute', left: 150, top: 300, width: 860, opacity: prog(f, 30, 10) }}>
        <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, color: C.weak }}>+7 747 ••• •• 18, 23:47</div>
        <div style={{ fontFamily: F.doc, fontSize: 64, lineHeight: 1.22, color: C.nightInk, marginTop: 22 }}>
          Мама, это я. <span style={red(prog(f, 78, 14))}>Телефон разбился</span>, пишу с&nbsp;нового номера. <span style={red(prog(f, 96, 14))}>Срочно</span> нужны деньги.
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Joke: React.FC = () => {
  const f = useCurrentFrame();
  const o = Math.min(prog(f, 0, 10), 1 - prog(f, 226, 14, IN));
  const apart = prog(f, 60, 50, OUT);
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 150, top: 150, width: 1500, lineHeight: 1.15, fontFamily: F.voice, fontWeight: 300, fontSize: 72, color: C.nightInk, opacity: prog(f, 4, 14) }}>
        Самое уязвимое место любой системы находится между
      </div>
      {/* the person between the chair and the monitor */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 470,
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'center',
          gap: 40 + apart * 420,
          fontFamily: F.voice,
          fontWeight: 800,
          fontSize: 120,
          color: C.nightInk,
          opacity: prog(f, 30, 12),
        }}
      >
        <span>креслом</span>
        <span>и&nbsp;монитором</span>
      </div>
      <div style={{ position: 'absolute', left: 680, top: 340, opacity: prog(f, 80, 20) }}>
        <ApaSketch width={280} ink={C.red} screen={false} t={prog(f, 80, 70, OUT)} />
      </div>
      <div style={{ position: 'absolute', left: 150, bottom: 110, fontFamily: F.doc, fontStyle: 'italic', fontSize: 30, color: C.weak, opacity: prog(f, 120, 20) }}>
        так шутят айтишники
      </div>
    </AbsoluteFill>
  );
};

const Quote: React.FC = () => {
  const f = useCurrentFrame();
  const o = Math.min(prog(f, 0, 14), 1 - prog(f, 346, 14, IN));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <div style={{ position: 'absolute', left: 150, top: 230, width: 1620 }}>
        <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 104, lineHeight: 1.14, color: C.nightInk }}>
          «Человеческий фактор — по-настоящему <span style={red(prog(f, 110, 30))}>самое слабое звено</span> безопасности»
        </div>
        <div style={{ fontFamily: F.doc, fontSize: 32, color: C.weak, marginTop: 50, opacity: prog(f, 50, 20) }}>
          Кевин Митник, «Искусство обмана», 2002
        </div>
      </div>
    </AbsoluteFill>
  );
};
