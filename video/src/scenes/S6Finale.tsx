import React, { useMemo } from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import QRCode from 'qrcode';
import { Camera } from '../components/Camera';
import { Wall } from '../components/Wall';
import { LeopardInk } from '../characters/sketches';
import { C, F } from '../theme';
import { IN, OUT, prog } from '../lib/anim';
import { MSGS, WALL_H, WALL_W, cell } from '../lib/archive';

// 4:35–5:00. Mitnick's line corrected; the archive's red phrases are struck out one by one from the
// centre; the wordmark is cut out of the 161 messages themselves.
export const S6_DURATION = 540;
const URL = 'https://saqbol.kilocraft.org';

export const S6Finale: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper }}>
    <Sequence durationInFrames={210}>
      <Corrected />
    </Sequence>
    <Sequence from={200} durationInFrames={340}>
      <Wordmark />
    </Sequence>
  </AbsoluteFill>
);

const Corrected: React.FC = () => {
  const f = useCurrentFrame();
  const o = 1 - prog(f, 196, 14, IN);
  const strike = prog(f, 30, 14);
  const write = prog(f, 48, 36, OUT);
  return (
    <AbsoluteFill style={{ background: C.night, opacity: o }}>
      <div style={{ position: 'absolute', left: 150, top: 330, width: 1640, fontFamily: F.doc, fontStyle: 'italic', fontSize: 104, lineHeight: 2.05, color: C.nightInk }}>
        «Человеческий фактор — самое{' '}
        <span style={{ position: 'relative', display: 'inline-block' }}>
          <span style={{ color: strike > 0 ? C.weak : C.nightInk }}>слабое</span>
          <span style={{ position: 'absolute', left: -6, right: -6, top: '55%', height: 7, background: C.red, transform: `scaleX(${strike})`, transformOrigin: 'left' }} />
          <span style={{ position: 'absolute', left: -14, top: -112, whiteSpace: 'nowrap', fontWeight: 700, fontSize: 96, clipPath: `inset(-30% ${(1 - write) * 100}% -30% 0)` }}>
            тренированное
          </span>
        </span>{' '}
        звено»
      </div>
    </AbsoluteFill>
  );
};

const Wordmark: React.FC = () => {
  const f = useCurrentFrame();
  const centre = { x: WALL_W / 2, y: WALL_H / 2 };
  // strike order: distance from the centre of the wall
  const dist = useMemo(() => MSGS.map((_, i) => Math.hypot(cell(i).cx - centre.x, (cell(i).cy - centre.y) * 2.2)), []);
  const maxD = Math.max(...dist);
  const cut = prog(f, 100, 30);
  const qr = useMemo(() => QRCode.create(URL, { errorCorrectionLevel: 'M' }).modules, []);
  const look = (m: (typeof MSGS)[number], i: number) => {
    const at = 6 + (dist[i] / maxD) * 90;
    const struck = m.label === 'scam' && f >= at;
    return { mark: m.label === 'scam' && !struck ? 1 : 0, strike: struck ? 1 : 0 };
  };
  const shots = [
    { at: 0, x: centre.x, y: centre.y, s: 0.3 },
    { at: 120, x: centre.x, y: centre.y, s: 0.24, ease: OUT },
  ];
  const end = prog(f, 318, 20, IN);
  return (
    <AbsoluteFill>
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <clipPath id="wordmark" clipPathUnits="userSpaceOnUse">
          <text x="960" y="560" textAnchor="middle" fontFamily="Geologica Variable" fontWeight={900} fontSize={470} letterSpacing={-18}>
            SaqBol
          </text>
        </clipPath>
      </svg>
      {/* everything outside the letters recedes */}
      <AbsoluteFill style={{ opacity: 1 - cut * 0.88 }}>
        <Camera shots={shots}>
          <Wall look={look} />
        </Camera>
      </AbsoluteFill>
      {/* inside the letters the archive stays in full ink */}
      <AbsoluteFill style={{ clipPath: 'url(#wordmark)', opacity: cut }}>
        <AbsoluteFill style={{ background: '#DCDCD7' }} />
        <Camera shots={[{ at: 0, x: centre.x, y: centre.y, s: 0.62 }, { at: 340, x: centre.x + 300, y: centre.y, s: 0.6 }]}>
          <Wall look={(m, i) => ({ ...look(m, i), color: C.ink })} />
        </Camera>
      </AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 700, textAlign: 'center', fontFamily: F.doc, fontStyle: 'italic', fontSize: 64, color: C.ink, opacity: prog(f, 130, 20) }}>
        Сақ бол — будь начеку
      </div>
      <div style={{ position: 'absolute', left: 150, bottom: 90, display: 'flex', alignItems: 'center', gap: 30, opacity: prog(f, 160, 20) }}>
        <LeopardInk width={130} t={prog(f, 160, 50)} />
        <div>
          <div style={{ fontFamily: F.voice, fontWeight: 500, fontSize: 40, color: C.ink }}>saqbol.kilocraft.org</div>
          <div style={{ fontFamily: F.doc, fontStyle: 'italic', fontSize: 26, color: '#55554F', marginTop: 6 }}>Все атаки в ролике учебные, бренды вымышлены</div>
        </div>
      </div>
      <div style={{ position: 'absolute', right: 150, bottom: 70, opacity: prog(f, 170, 20) }}>
        <svg viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} width={220} height={220} shapeRendering="crispEdges">
          <rect x={-2} y={-2} width={qr.size + 4} height={qr.size + 4} fill={C.paper} />
          {Array.from({ length: qr.size * qr.size }).map((_, i) =>
            qr.data[i] ? <rect key={i} x={i % qr.size} y={Math.floor(i / qr.size)} width={1} height={1} fill={C.ink} /> : null,
          )}
        </svg>
      </div>
      <AbsoluteFill style={{ background: C.night, opacity: end }} />
    </AbsoluteFill>
  );
};
