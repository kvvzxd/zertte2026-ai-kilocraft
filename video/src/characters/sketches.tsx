import React from 'react';
import { C } from '../theme';
import { Hatch, Ink, Pen } from '../components/Ink';

// Pen sketches. `t` draws the lines on (0..1); `ink` is the line colour (white at night, red for the scammer).

// ---------------------------------------------------------------------------------------------
// Апа: three-quarter portrait, eyes down on the phone, орамал with a few қошқар мүйіз curls.
const FACE = 'M322 300 C330 240 400 214 462 222 C526 230 566 276 568 332 C574 402 556 470 520 512 C498 534 470 542 445 540 C410 540 372 520 345 482 C312 432 304 362 322 300 Z';
const SCARF = 'M246 340 C236 186 340 92 452 92 C574 96 654 192 644 340 C640 428 616 504 574 566 L520 560 C548 520 566 470 570 420 L570 330 C566 274 526 230 462 222 C400 214 330 240 322 300 C306 360 310 430 336 486 C350 516 360 540 372 560 L318 566 C272 500 250 420 246 340 Z';

export const ApaSketch: React.FC<{ width: number; t?: number; ink?: string; screen?: boolean; screenColor?: string; style?: React.CSSProperties }> = ({
  width,
  t = 1,
  ink = C.ink,
  screen = true,
  screenColor = '#FFFFFF',
  style,
}) => {
  const s = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  return (
    <Ink viewBox="0 0 800 1000" width={width} style={style}>
      {/* phone screen: the only filled shape, it is the light source */}
      {screen && (
        <g transform="rotate(-14 380 830)">
          <rect x="300" y="700" width="160" height="290" rx="20" fill={screenColor} opacity={s(0.55, 0.7)} />
        </g>
      )}
      {/* scarf outer contour and the opening around the face */}
      <Pen d="M318 566 C272 500 250 420 246 340 C236 186 340 92 452 92 C574 96 654 192 644 340 C640 428 616 504 574 566" t={s(0, 0.25)} w={4} color={ink} />
      <Pen d="M330 296 C342 238 404 206 464 212 C530 220 576 268 580 334 C586 404 566 474 528 520" t={s(0.05, 0.28)} w={3} color={ink} />
      <Pen d="M330 296 C314 360 318 432 344 486 C356 512 366 534 378 556" t={s(0.08, 0.3)} w={3} color={ink} />
      {/* folds of the scarf */}
      <Pen d="M270 330 C268 250 310 170 380 130" t={s(0.12, 0.3)} w={2} color={ink} />
      <Pen d="M618 330 C622 260 596 190 540 140" t={s(0.12, 0.3)} w={2} color={ink} />
      <Pen d="M262 420 C270 480 292 530 318 566" t={s(0.14, 0.32)} w={2} color={ink} />
      {/* қошқар мүйіз on the scarf: a few curls, not a pattern fill */}
      {[
        [300, 200],
        [560, 170],
        [610, 420],
        [272, 470],
      ].map(([x, y], k) => (
        <g key={k} transform={`translate(${x} ${y}) scale(1.4)`}>
          <Pen d="M0 16 V6 C0 -2 -9 -4 -11 2 C-13 7 -7 9 -5 5" t={s(0.3 + k * 0.03, 0.45)} w={2} color={ink} />
          <Pen d="M0 6 C0 -2 9 -4 11 2 C13 7 7 9 5 5" t={s(0.3 + k * 0.03, 0.45)} w={2} color={ink} />
        </g>
      ))}
      {/* face */}
      <Pen d="M334 312 C318 372 322 440 352 486 C378 524 414 542 446 541 C478 540 508 526 528 504" t={s(0.18, 0.4)} w={3} color={ink} />
      <Pen d="M366 336 Q392 322 422 330" t={s(0.3, 0.4)} w={3} color={ink} />
      <Pen d="M476 326 Q502 316 532 326" t={s(0.3, 0.4)} w={3} color={ink} />
      {/* downcast eyes */}
      <Pen d="M372 374 Q396 388 420 374" t={s(0.36, 0.46)} w={3} color={ink} />
      <Pen d="M480 370 Q503 384 526 370" t={s(0.36, 0.46)} w={3} color={ink} />
      <Pen d="M376 382 l-6 8 M392 386 l-2 9 M408 384 l2 8" t={s(0.4, 0.5)} w={1.6} color={ink} />
      <Pen d="M484 378 l-5 8 M500 382 l-1 9 M516 380 l3 8" t={s(0.4, 0.5)} w={1.6} color={ink} />
      {/* glasses */}
      <Pen d="M396 324 a44 44 0 1 0 0.1 0" t={s(0.42, 0.56)} w={2.6} color={ink} />
      <Pen d="M502 320 a44 44 0 1 0 0.1 0" t={s(0.44, 0.58)} w={2.6} color={ink} />
      <Pen d="M440 364 Q449 354 458 362" t={s(0.5, 0.58)} w={2.6} color={ink} />
      <Pen d="M352 362 L326 352" t={s(0.5, 0.58)} w={2.6} color={ink} />
      {/* nose, mouth, age lines */}
      <Pen d="M452 384 Q442 424 448 444 Q460 452 476 444" t={s(0.46, 0.56)} w={2.6} color={ink} />
      <Pen d="M422 486 Q448 494 478 484" t={s(0.5, 0.6)} w={3} color={ink} />
      <Pen d="M410 452 Q400 476 414 498" t={s(0.52, 0.62)} w={1.8} color={ink} />
      <Pen d="M492 446 Q502 470 490 494" t={s(0.52, 0.62)} w={1.8} color={ink} />
      <Pen d="M372 404 Q392 414 414 406 M482 402 Q504 412 524 402" t={s(0.54, 0.64)} w={1.4} color={ink} />
      <Pen d="M384 262 Q440 250 500 258" t={s(0.54, 0.64)} w={1.4} color={ink} opacity={0.7} />
      {/* shadow side of the face, hatched */}
      <Hatch clip={`${FACE} M0 0`} box={[300, 280, 70, 240]} gap={11} angle={-30} w={1.3} color={ink} t={s(0.6, 0.8)} opacity={0.7} />
      <Hatch clip={SCARF} box={[236, 150, 90, 420]} gap={12} angle={-40} w={1.3} color={ink} t={s(0.62, 0.82)} opacity={0.55} />
      {/* knot */}
      <Pen d="M412 548 C424 580 470 584 484 552" t={s(0.58, 0.68)} w={3} color={ink} />
      <Pen d="M440 574 L414 668 M460 574 L494 660" t={s(0.6, 0.7)} w={2.6} color={ink} />
      {/* shoulders and cardigan */}
      <Pen d="M150 1000 C168 780 250 650 330 604" t={s(0.6, 0.78)} w={3.4} color={ink} />
      <Pen d="M566 596 C664 640 728 770 744 1000" t={s(0.6, 0.78)} w={3.4} color={ink} />
      <Pen d="M340 604 L430 760 M560 600 L500 760" t={s(0.66, 0.8)} w={2.4} color={ink} />
      {/* hand around the phone */}
      <g transform="rotate(-14 380 830)">
        <Pen d="M300 720 h160 a20 20 0 0 1 20 20 v250 M300 720 a20 20 0 0 0 -20 20 v260" t={s(0.66, 0.8)} w={3} color={ink} />
        <Pen d="M282 800 C252 806 248 834 276 842 M280 846 C248 852 246 880 276 888 M278 892 C250 898 250 924 278 930" t={s(0.72, 0.86)} w={2.6} color={ink} />
        <Pen d="M482 812 C512 806 526 840 500 862 C520 876 512 904 486 904" t={s(0.74, 0.88)} w={2.6} color={ink} />
      </g>
    </Ink>
  );
};

// ---------------------------------------------------------------------------------------------
// The scammer: only a hand with a phone and a printed list, in red line. Never a face.
export const ScammerHand: React.FC<{ width: number; t?: number; style?: React.CSSProperties }> = ({ width, t = 1, style }) => {
  const s = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const ink = C.red;
  return (
    <Ink viewBox="0 0 700 600" width={width} style={style}>
      {/* printed list of leaked records */}
      <g transform="rotate(6 260 300)">
        <Pen d="M80 120 H400 V520 H80 Z" t={s(0, 0.25)} w={3} color={ink} />
        {Array.from({ length: 11 }).map((_, k) => (
          <Pen key={k} d={`M104 ${160 + k * 32} H${200 + ((k * 53) % 150)} M${230 + ((k * 37) % 40)} ${160 + k * 32} H${372 - ((k * 29) % 60)}`} t={s(0.2 + k * 0.03, 0.55 + k * 0.02)} w={2.2} color={ink} />
        ))}
      </g>
      {/* hand holding the phone, thumb on the screen */}
      <Pen d="M470 600 C470 520 480 470 500 430 L520 300 C524 278 556 278 560 302 L566 360" t={s(0.3, 0.6)} w={3.4} color={ink} />
      <Pen d="M560 300 h90 a14 14 0 0 1 14 14 v196 a14 14 0 0 1 -14 14 h-90 a14 14 0 0 1 -14 -14 v-196 a14 14 0 0 1 14 -14 Z" t={s(0.35, 0.65)} w={3} color={ink} />
      <Pen d="M548 420 C600 400 640 420 620 452 C600 470 570 462 552 470" t={s(0.5, 0.75)} w={3} color={ink} />
      <Pen d="M500 430 C540 440 560 470 548 500 M690 600 C680 540 676 500 664 470" t={s(0.55, 0.8)} w={3} color={ink} />
      <Hatch clip="M470 600 C470 520 480 470 500 430 L548 500 L560 600 Z" box={[460, 420, 110, 180]} gap={9} angle={-50} w={1.4} color={ink} t={s(0.7, 0.95)} />
    </Ink>
  );
};

// ---------------------------------------------------------------------------------------------
// Video call with four drawn participants; deepfakes are drawn in red.
export const CallGrid: React.FC<{ width: number; t?: number; fake?: number; style?: React.CSSProperties }> = ({ width, t = 1, fake = 0, style }) => {
  const s = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const tiles = [
    [20, 20],
    [370, 20],
    [20, 280],
    [370, 280],
  ];
  return (
    <Ink viewBox="0 0 720 560" width={width} style={style}>
      {tiles.map(([x, y], k) => {
        const col = fake > (k + 1) / 5 ? C.red : C.ink;
        return (
          <g key={k}>
            <Pen d={`M${x} ${y} h330 v240 h-330 Z`} t={s(k * 0.08, 0.3 + k * 0.08)} w={2.6} color={col} />
            <g transform={`translate(${x + 165} ${y + 120})`}>
              <Pen d="M-46 -20 C-46 -78 46 -78 46 -20 C46 30 24 56 0 58 C-24 56 -46 30 -46 -20 Z" t={s(0.2 + k * 0.08, 0.5 + k * 0.08)} w={2.4} color={col} />
              <Pen d="M-24 -12 h14 M10 -12 h14 M-4 0 q-3 14 4 16 M-14 30 q14 8 28 0" t={s(0.3 + k * 0.08, 0.6 + k * 0.08)} w={2} color={col} />
              <Pen d="M-110 120 C-96 76 -56 60 0 60 C56 60 96 76 110 120" t={s(0.3 + k * 0.08, 0.6 + k * 0.08)} w={2.4} color={col} />
              {k === 0 && <Pen d="M-16 64 L0 96 L16 64" t={s(0.5, 0.7)} w={2} color={col} />}
            </g>
          </g>
        );
      })}
    </Ink>
  );
};

// ---------------------------------------------------------------------------------------------
// Hands at a cash-in terminal.
export const TerminalHands: React.FC<{ width: number; t?: number; style?: React.CSSProperties }> = ({ width, t = 1, style }) => {
  const s = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  return (
    <Ink viewBox="0 0 700 640" width={width} style={style}>
      <Pen d="M180 40 H560 V640 M180 40 V640" t={s(0, 0.3)} w={3.2} />
      <Pen d="M230 100 H510 V300 H230 Z" t={s(0.1, 0.35)} w={2.6} />
      <Pen d="M260 150 H420 M260 190 H470 M260 240 H360" t={s(0.25, 0.45)} w={2} />
      <Pen d="M300 380 H440 V400 H300 Z" t={s(0.3, 0.5)} w={2.6} />
      {/* banknotes going in */}
      <Pen d="M310 330 L432 330 L440 390 L318 390 Z" t={s(0.4, 0.6)} w={2.4} />
      <Pen d="M330 350 h80" t={s(0.5, 0.65)} w={1.6} />
      {/* two hands */}
      <Pen d="M40 520 C120 470 220 430 300 380 C320 368 334 386 318 400 L250 452 C290 448 320 460 316 480 C300 500 250 492 220 500" t={s(0.5, 0.8)} w={3} />
      <Pen d="M690 470 C620 440 520 420 450 392 C430 384 418 404 436 414 L500 444" t={s(0.55, 0.85)} w={3} />
      <Hatch clip="M40 520 C120 470 220 430 300 380 L320 400 L220 500 L60 600 Z" box={[40, 370, 290, 240]} gap={9} angle={-40} w={1.3} t={s(0.75, 1)} opacity={0.6} />
    </Ink>
  );
};

// ---------------------------------------------------------------------------------------------
// Grandson: young man, three-quarter, looking at his phone.
export const GrandsonSketch: React.FC<{ width: number; t?: number; ink?: string; style?: React.CSSProperties }> = ({ width, t = 1, ink = C.ink, style }) => {
  const s = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const FACE_G = 'M300 210 C304 150 360 120 420 128 C486 136 520 186 516 250 C512 330 486 392 440 414 C400 430 352 412 328 370 C304 330 296 270 300 210 Z';
  return (
    <Ink viewBox="0 0 760 900" width={width} style={style}>
      <Pen d="M300 210 C304 150 360 120 420 128 C486 136 520 186 516 250 C512 330 486 392 440 414 C400 430 352 412 328 370 C304 330 296 270 300 210" t={s(0, 0.3)} w={3.2} color={ink} />
      {/* hair */}
      <Pen d="M292 220 C270 140 330 70 420 76 C500 82 548 140 530 214 C508 170 470 156 420 160 C370 164 330 184 300 222" t={s(0.1, 0.35)} w={3} color={ink} />
      <Hatch clip="M292 220 C270 140 330 70 420 76 C500 82 548 140 530 214 C508 170 470 156 420 160 C370 164 330 184 300 222 Z" box={[270, 70, 280, 160]} gap={7} angle={-60} w={1.6} color={ink} t={s(0.3, 0.55)} />
      {/* ear, brows, eyes down, nose, mouth */}
      <Pen d="M304 246 C286 240 280 272 296 292" t={s(0.3, 0.45)} w={2.4} color={ink} />
      <Pen d="M356 232 Q378 222 400 228 M436 226 Q458 220 480 230" t={s(0.35, 0.5)} w={3} color={ink} />
      <Pen d="M360 262 Q380 272 398 262 M440 260 Q460 270 478 260" t={s(0.4, 0.55)} w={2.6} color={ink} />
      <Pen d="M424 270 Q414 306 422 322 Q434 328 446 320" t={s(0.45, 0.6)} w={2.4} color={ink} />
      <Pen d="M396 360 Q424 370 454 358" t={s(0.5, 0.62)} w={2.8} color={ink} />
      <Hatch clip={FACE_G} box={[296, 200, 70, 220]} gap={10} angle={-25} w={1.3} color={ink} t={s(0.55, 0.75)} opacity={0.7} />
      {/* neck, sweater */}
      <Pen d="M360 410 L356 470 M452 404 L462 466" t={s(0.55, 0.7)} w={2.6} color={ink} />
      <Pen d="M110 900 C130 640 240 500 356 470 C390 500 430 500 462 466 C580 496 680 620 700 900" t={s(0.6, 0.85)} w={3.2} color={ink} />
      <Pen d="M340 478 C380 520 440 518 476 474" t={s(0.65, 0.8)} w={2.2} color={ink} />
      {/* phone in hand */}
      <g transform="rotate(10 540 720)">
        <Pen d="M480 600 h120 a16 16 0 0 1 16 16 v200 a16 16 0 0 1 -16 16 h-120 a16 16 0 0 1 -16 -16 v-200 a16 16 0 0 1 16 -16 Z" t={s(0.7, 0.88)} w={3} color={ink} />
        <Pen d="M462 690 C430 694 428 722 460 728 M462 734 C432 738 430 764 462 770" t={s(0.75, 0.92)} w={2.6} color={ink} />
      </g>
    </Ink>
  );
};

// ---------------------------------------------------------------------------------------------
// Сақ, the app mascot (apps/web/src/components/Mascot.tsx), as pen line only.
export const LeopardInk: React.FC<{ width: number; t?: number; ink?: string; style?: React.CSSProperties }> = ({ width, t = 1, ink = C.ink, style }) => {
  const s = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  return (
    <Ink viewBox="0 0 200 200" width={width} boil={1.6} style={style}>
      <Pen d="M48 160 Q100 186 152 160 L156 176 Q100 200 44 176 Z" t={s(0.6, 0.85)} w={2.4} color={ink} />
      <Pen d="M24 58 a22 22 0 1 1 30 20 M176 58 a22 22 0 1 0 -30 20" t={s(0, 0.25)} w={2.4} color={ink} />
      <Pen d="M26 108 C26 64 60 44 100 44 C140 44 174 64 174 108 C174 150 140 172 100 172 C60 172 26 150 26 108" t={s(0.05, 0.4)} w={2.6} color={ink} />
      <Pen d="M92 58 q8 -6 16 0 M38 104 q6 -8 12 0 M150 104 q6 -8 12 0 M44 128 q5 -5 10 0 M146 128 q5 -5 10 0" t={s(0.35, 0.55)} w={2} color={ink} />
      <Pen d="M60 104 q12 -14 24 0 M116 104 q12 -14 24 0" t={s(0.45, 0.65)} w={2.6} color={ink} />
      <Pen d="M70 132 C70 116 130 116 130 132 C130 148 70 148 70 132 M90 120 q10 -6 20 0 q-2 8 -10 10 q-8 -2 -10 -10 M86 138 q7 10 14 2 q7 8 14 -2" t={s(0.5, 0.75)} w={2} color={ink} />
    </Ink>
  );
};
