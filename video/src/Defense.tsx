import React from 'react';
import { AbsoluteFill, Series } from 'remotion';
import { C } from './theme';
import { S1Prologue, S1_DURATION } from './scenes/S1Prologue';
import { S2Problem, S2_DURATION } from './scenes/S2Problem';
import { S3Method, S3_DURATION } from './scenes/S3Method';
import { S4Demo, S4_DURATION } from './scenes/S4Demo';
import { S5Tech, S5_DURATION } from './scenes/S5Tech';
import { S6Finale, S6_DURATION } from './scenes/S6Finale';

// Timeline follows docs/DEFENSE.md (5:00 at 30 fps = 9000 frames).
export const SCENES = [
  { id: 'S1', label: 'Предисловие', C: S1Prologue, dur: S1_DURATION },
  { id: 'S2', label: 'Проблема', C: S2Problem, dur: S2_DURATION },
  { id: 'S3', label: 'Методика', C: S3Method, dur: S3_DURATION },
  { id: 'S4', label: 'Демо', C: S4Demo, dur: S4_DURATION },
  { id: 'S5', label: 'Технологии', C: S5Tech, dur: S5_DURATION },
  { id: 'S6', label: 'Финал', C: S6Finale, dur: S6_DURATION },
] as const;

export const DEFENSE_DURATION = SCENES.reduce((a, s) => a + s.dur, 0);

export const Defense: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper }}>
    <Series>
      {SCENES.map((s) => (
        <Series.Sequence key={s.id} durationInFrames={s.dur} name={s.label}>
          <s.C />
        </Series.Sequence>
      ))}
    </Series>
  </AbsoluteFill>
);
