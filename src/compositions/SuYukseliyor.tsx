import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { TIMELINE } from "../data/build";
import type { TimedScene } from "../data/types";
import { SceneProvider, useScene } from "../lib/SceneContext";
import { shotAt } from "../lib/camera";
import { Plate } from "../components/Plate";
import { Hud } from "../components/Hud";
import { Fx, HeadCam, Subtitles, Texts, TransitionIn, WaterSurface } from "../components/Overlays";
import { ChoiceScreen, EndCard, SimOverlay } from "../components/Layouts";
import { MusicBed, SceneAudio } from "../components/Audio";
import { interpolate } from "remotion";

const SceneView: React.FC = () => {
  const { scene, t } = useScene();
  const shot = shotAt(scene, t);
  const cctv = shot.photo === "kontrol_odasi";
  const hud = !scene.hideHud && scene.layout !== "choice";
  const simFlood = scene.layout === "sim" ? interpolate(t, [scene.lines[3]?.start ?? scene.dur, scene.dur], [0, 0.55], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Plate />
      {scene.layout !== "choice" && !cctv && shot.photo !== "yuzey_rogar" ? <WaterSurface boost={simFlood} /> : null}
      <HeadCam cctv={cctv} />
      {scene.layout === "sim" ? <SimOverlay /> : null}
      {hud ? <Hud /> : null}
      {scene.layout === "choice" ? <ChoiceScreen /> : null}
      {scene.layout === "end" ? <EndCard /> : null}
      <Texts />
      <Fx />
      {scene.layout !== "end" ? <Subtitles bottom={hud ? 150 : 70} /> : <Subtitles bottom={30} />}
      <TransitionIn />
      <SceneAudio />
    </AbsoluteFill>
  );
};

export const SceneBlock: React.FC<{ scene: TimedScene }> = ({ scene }) => (
  <SceneProvider scene={scene}>
    <SceneView />
  </SceneProvider>
);

export const SuYukseliyor: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    {TIMELINE.map((s) => (
      <Sequence key={s.id} from={s.startFrame} durationInFrames={s.durationInFrames} name={`${s.id} · ${s.title}`}>
        <SceneBlock scene={s} />
      </Sequence>
    ))}
    <MusicBed />
  </AbsoluteFill>
);
