import React, { useMemo } from 'react';
import { AbsoluteFill } from 'remotion';
import QRCode from 'qrcode';
import { C, F } from '../theme';
import { Sak } from './TitleSlide';

// Static slide shown after the video while the live demo runs: one job — scan the code.
// Same paper, type and mascot as TitleSlide; no taglines, no frame, nothing to read but the address.
//   npx remotion still QrSlide out/saqbol-qr.png
const URL = 'https://saqbol.kilocraft.org';
const QR_PX = 700;
const QR_TOP = 100;

export const QrSlide: React.FC = () => {
  const qr = useMemo(() => QRCode.create(URL, { errorCorrectionLevel: 'M' }).modules, []);
  const q = 2; // the paper around it is the rest of the quiet zone
  const left = (1920 - QR_PX) / 2;
  return (
    <AbsoluteFill style={{ background: C.paper }}>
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

      {/* Сақ stands next to the code, on the same ground line as on the title slide */}
      <div style={{ position: 'absolute', left: left + QR_PX + 40, top: QR_TOP + QR_PX - 300 }}>
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: -4,
            width: 210,
            height: 24,
            marginLeft: -105,
            borderRadius: '50%',
            background: C.faint,
            opacity: 0.55,
          }}
        />
        <Sak size={300} />
      </div>

      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: QR_TOP + QR_PX + 60,
          textAlign: 'center',
          fontFamily: F.voice,
          fontWeight: 500,
          fontSize: 72,
          letterSpacing: -1,
          color: C.ink,
        }}
      >
        saqbol.kilocraft.org
      </div>
    </AbsoluteFill>
  );
};
