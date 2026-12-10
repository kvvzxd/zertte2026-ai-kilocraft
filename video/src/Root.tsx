import './fonts';
import React from 'react';
import { AbsoluteFill, Composition, Folder, Still } from 'remotion';
import { QrSlide } from './scenes/QrSlide';
import { QrDualSlide } from './scenes/QrDualSlide';
import { TitleSlide } from './scenes/TitleSlide';
import { FPS, H, W, C } from './theme';
import { ApaSketch, CallGrid, GrandsonSketch, LeopardInk, ScammerHand, TerminalHands } from './characters/sketches';
import { Wall } from './components/Wall';
import { Camera } from './components/Camera';
import { WALL_H, WALL_W } from './lib/archive';
import { Defense, DEFENSE_DURATION, SCENES } from './Defense';

const Sketches: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', flexWrap: 'wrap' }}>
    <div style={{ background: C.night, padding: 10 }}>
      <ApaSketch width={420} ink={C.nightInk} />
    </div>
    <ApaSketch width={420} />
    <GrandsonSketch width={360} />
    <ScammerHand width={360} />
    <CallGrid width={360} fake={1} />
    <TerminalHands width={300} />
    <LeopardInk width={200} />
  </AbsoluteFill>
);

const WallTest: React.FC = () => (
  <AbsoluteFill style={{ background: C.paper }}>
    <Camera shots={[{ at: 0, x: WALL_W / 2, y: WALL_H / 2, s: 0.21 }, { at: 60, x: 2400, y: 900, s: 1 }]}>
      <Wall look={() => ({ mark: 1, source: true })} />
    </Camera>
  </AbsoluteFill>
);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Defense" component={Defense} durationInFrames={DEFENSE_DURATION} fps={FPS} width={W} height={H} />
    <Folder name="Scenes">
      {SCENES.map((s) => (
        <Composition key={s.id} id={s.id} component={s.C} durationInFrames={s.dur} fps={FPS} width={W} height={H} />
      ))}
    </Folder>
    <Still id="TitleSlide" component={TitleSlide} width={W} height={H} />
    <Still id="QrSlide" component={QrSlide} width={W} height={H} />
    <Still id="QrDualSlide" component={QrDualSlide} width={W} height={H} />
    <Folder name="Lab">
      <Composition id="Sketches" component={Sketches} durationInFrames={60} fps={FPS} width={W} height={H} />
      <Composition id="WallTest" component={WallTest} durationInFrames={61} fps={FPS} width={W} height={H} />
    </Folder>
  </>
);
