import React, { useMemo } from 'react';
import { AbsoluteFill } from 'remotion';
import QRCode from 'qrcode';
import { C, F } from '../theme';
import { Sak } from './TitleSlide';

// Two codes for the room: Android gets the landing (APK download); iPhone can't install an APK,
// so its code skips the landing (which tells iOS "Android only") and opens the web app's sign-up.
//   npx remotion still QrDualSlide out/saqbol-qr-dual.png
const BASE = 'https://saqbol.kilocraft.org';
const CODES = [
  { label: 'Android', sub: 'приложение', url: BASE, shown: 'saqbol.kilocraft.org' },
  { label: 'iPhone', sub: 'в браузере', url: `${BASE}/register`, shown: 'saqbol.kilocraft.org/register' },
];
const QR_PX = 540;
const QR_TOP = 140;
const GAP = 260;

const Qr: React.FC<{ url: string; left: number }> = ({ url, left }) => {
  const qr = useMemo(() => QRCode.create(url, { errorCorrectionLevel: 'M' }).modules, [url]);
  const q = 2;
  return (
    <svg
      viewBox={`${-q} ${-q} ${qr.size + 2 * q} ${qr.size + 2 * q}`}
      width={QR_PX}
      height={QR_PX}
      shapeRendering="crispEdges"
      style={{ position: 'absolute', left, top: QR_TOP, display: 'block' }}
    >
      {Array.from({ length: qr.size * qr.size }).map((_, i) =>
        qr.data[i] ? <rect key={i} x={i % qr.size} y={Math.floor(i / qr.size)} width={1} height={1} fill={C.ink} /> : null,
      )}
    </svg>
  );
};

export const QrDualSlide: React.FC = () => {
  const lefts = [(1920 - GAP) / 2 - QR_PX, (1920 + GAP) / 2];
  const sak = 220;
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      {CODES.map((c, k) => (
        <React.Fragment key={c.label}>
          <Qr url={c.url} left={lefts[k]} />
          <div style={{ position: 'absolute', left: lefts[k], width: QR_PX, top: QR_TOP + QR_PX + 36, textAlign: 'center', fontFamily: F.voice, color: C.ink }}>
            <div style={{ fontSize: 68, fontWeight: 600, letterSpacing: -1, lineHeight: 1.1 }}>{c.label}</div>
            <div style={{ marginTop: 4, fontSize: 40, fontWeight: 400, color: C.weak }}>{c.sub}</div>
            <div style={{ marginTop: 18, fontSize: 34, fontWeight: 500 }}>{c.shown}</div>
          </div>
        </React.Fragment>
      ))}

      {/* Сақ stands between the codes, on their bottom line */}
      <div style={{ position: 'absolute', left: (1920 - sak) / 2, top: QR_TOP + QR_PX - sak }}>
        <div style={{ position: 'absolute', left: '50%', bottom: -4, width: 160, height: 20, marginLeft: -80, borderRadius: '50%', background: C.faint, opacity: 0.55 }} />
        <Sak size={sak} />
      </div>
    </AbsoluteFill>
  );
};
