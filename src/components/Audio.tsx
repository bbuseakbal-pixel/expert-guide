import React from "react";
import { Audio, Sequence, interpolate, staticFile } from "remotion";
import { AVAILABLE_AUDIO } from "../data/audioManifest";
import { FPS } from "../data/scenes";
import { TIMELINE } from "../data/build";
import { MUSIC_FILES, MUSIC_VOL } from "../data/music";
import { useScene } from "../lib/SceneContext";

export const hasAudio = (f: string | null | undefined): f is string => !!f && AVAILABLE_AUDIO.has(f);
const SFX_GAIN = 0.85;

export const SceneAudio: React.FC = () => {
  const { scene } = useScene();
  return (
    <>
      {hasAudio(scene.voFile) ? <Audio src={staticFile(scene.voFile)} /> : null}
      {scene.sfx.map((c, i) => {
        const file = `audio/sfx/${c.file}.wav`;
        if (!hasAudio(file)) return null;
        const from = Math.round(c.at * FPS);
        const remain = scene.durationInFrames - from;
        if (remain <= 2) return null;
        const len = Math.min(remain, c.dur ? Math.round(c.dur * FPS) : c.loop ? remain : remain);
        const fadeOut = c.loop || c.dur ? 24 : 1;
        return (
          <Sequence key={i} from={from} durationInFrames={len} layout="none">
            <Audio
              src={staticFile(file)}
              loop={c.loop || (c.dur ?? 0) > 0}
              volume={(f) => (c.vol ?? 1) * SFX_GAIN * interpolate(f, [0, 6, len - fadeOut, len], [c.loop ? 0 : 1, 1, 1, c.loop || c.dur ? 0 : 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
            />
          </Sequence>
        );
      })}
    </>
  );
};

interface Seg {
  key: keyof typeof MUSIC_FILES;
  from: number;
  dur: number;
}
const SEGS: Seg[] = TIMELINE.reduce<Seg[]>((acc, s) => {
  const last = acc[acc.length - 1];
  if (s.music && last && last.key === s.music && last.from + last.dur === s.startFrame) last.dur += s.durationInFrames;
  else if (s.music) acc.push({ key: s.music, from: s.startFrame, dur: s.durationInFrames });
  return acc;
}, []);

const SPEECH: [number, number][] = TIMELINE.flatMap((s) => s.lines.map((l): [number, number] => [s.startFrame + Math.round(l.start * FPS), s.startFrame + Math.round((l.start + l.dur) * FPS)]));
const DUCK = 0.5;
const RAMP = 18;
const duck = (fr: number) => {
  let d = 1;
  for (const [a, b] of SPEECH) {
    if (fr < a - RAMP || fr > b + RAMP) continue;
    const k = fr < a ? (a - fr) / RAMP : fr > b ? (fr - b) / RAMP : 0;
    d = Math.min(d, DUCK + (1 - DUCK) * k);
  }
  return d;
};

export const MusicBed: React.FC = () => (
  <>
    {SEGS.filter((m) => hasAudio(MUSIC_FILES[m.key])).map((m) => (
      <Sequence key={`${m.key}-${m.from}`} from={m.from} durationInFrames={m.dur} layout="none">
        <Audio
          src={staticFile(MUSIC_FILES[m.key])}
          loop
          volume={(f) => MUSIC_VOL[m.key] * duck(m.from + f) * interpolate(f, [0, 45, m.dur - 45, m.dur], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        />
      </Sequence>
    ))}
  </>
);
