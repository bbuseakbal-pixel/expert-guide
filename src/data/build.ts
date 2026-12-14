import { SCENE_DEFS, FPS } from "./scenes";
import { VO_DURATIONS } from "./voDurations";
import type { At, Scene, SceneDef, Speaker, TimedScene } from "./types";

const CPS: Record<Speaker, number> = {
  ANLATICI: 11.5,
  SİSTEM: 10,
  KEREM: 12.5,
  DENİZ: 12.5,
  AYŞE: 12.5,
};

export const lineId = (sceneId: string, i: number) => `${sceneId}_${i + 1}`;

export const estimateDur = (speaker: Speaker, text: string) => {
  const chars = text.replace(/[^\p{L}\p{N}]/gu, "").length;
  const pauses = (text.match(/[.!?…,:;]/g) ?? []).length * 0.18;
  return Math.max(1.2, chars / CPS[speaker] + pauses + 0.3);
};

export const lineDur = (sceneId: string, i: number, speaker: Speaker, text: string) =>
  VO_DURATIONS[lineId(sceneId, i)] ?? estimateDur(speaker, text);

export const DEFAULT_PAUSE = 0.45;
export const FIRST_LEAD = 0.6;
export const DEFAULT_TAIL = 1.6;

const resolver = (starts: number[], ends: number[], getDur: () => number) => (at: At): number => {
  if (typeof at === "number") return at;
  const m = /^(L|E|END)(\d*)([+-][\d.]+)?$/.exec(at.trim());
  if (!m) throw new Error(`Geçersiz zaman: ${at}`);
  const off = m[3] ? parseFloat(m[3]) : 0;
  if (m[1] === "END") return getDur() + off;
  const i = parseInt(m[2], 10);
  const base = m[1] === "L" ? starts[i] : ends[i];
  if (base === undefined) throw new Error(`Replik yok: ${at}`);
  return base + off;
};

export function buildScene(def: SceneDef): Scene {
  const starts: number[] = [];
  const ends: number[] = [];
  let t = FIRST_LEAD;
  const lines = def.lines.map((l, i) => {
    const dur = lineDur(def.id, i, l.speaker, l.text);
    const start = t;
    starts.push(start);
    ends.push(start + dur);
    t = start + dur + (l.pause ?? DEFAULT_PAUSE);
    return { ...l, start, dur };
  });
  const lastEnd = ends.length ? ends[ends.length - 1] : 0;
  let dur = Math.max(lastEnd + (def.tail ?? DEFAULT_TAIL), def.minDur ?? 0);
  const R = resolver(starts, ends, () => dur);

  // Olayların END'i aşmasına izin verme: sahneyi gerekirse uzat (END dışındaki).
  const stretch = (x: number) => {
    if (x > dur) dur = x + 0.3;
    return x;
  };

  const shots = def.shots
    .map((s) => ({ ...s, at: stretch(R(s.at)) }))
    .sort((a, b) => a.at - b.at)
    .map((s, i, arr) => ({ ...s, end: 0, _i: i, _arr: arr }));
  const markers = (def.markers ?? []).map((m) => ({ ...m, at: stretch(R(m.at)), until: m.until === undefined ? Infinity : R(m.until) }));
  const fx = (def.fx ?? []).map((f) => ({ ...f, at: stretch(R(f.at)) }));
  const texts = (def.texts ?? []).map((x) => ({ ...x, at: stretch(R(x.at)), until: x.until === undefined ? Infinity : R(x.until) }));
  const sfx = (def.sfx ?? []).map((s) => ({ ...s, at: Math.max(0, R(s.at)) }));
  const water = (def.water ?? []).map((w) => ({ ...w, at: R(w.at) }));
  const trust = (def.trust ?? []).map((w) => ({ ...w, at: R(w.at) }));
  const items = (def.items ?? []).map((w) => ({ ...w, at: R(w.at) }));
  const leaves = (def.leaves ?? []).map((w) => ({ ...w, at: R(w.at) }));

  const fin = (x: number) => (x === Infinity ? dur : Math.min(x, dur));
  return {
    ...def,
    dur,
    lines,
    shots: shots.map(({ _i, _arr, ...s }) => ({ ...s, end: _i + 1 < _arr.length ? _arr[_i + 1].at : dur })),
    markers: markers.map((m) => ({ ...m, until: fin(m.until) })),
    fx,
    texts: texts.map((x) => ({ ...x, until: fin(x.until) })),
    sfx,
    water: water.map((w) => ({ ...w, at: Math.min(w.at, dur) })),
    trust,
    items,
    leaves,
    voFile: `audio/vo/${def.id}.mp3`,
  };
}

export const SCENES: Scene[] = SCENE_DEFS.map(buildScene);

let acc = 0;
export const TIMELINE: TimedScene[] = SCENES.map((s, index) => {
  const durationInFrames = Math.round(s.dur * FPS);
  const ts = { ...s, index, startFrame: acc, durationInFrames, startSecond: acc / FPS };
  acc += durationInFrames;
  return ts;
});
export const TOTAL_FRAMES = acc;

// ─── Küresel HUD durumu (sahneler arası birikimli) ─────────
type Ev<T> = { t: number; v: T };
const glob = <T,>(pick: (s: TimedScene) => { at: number; v: T }[]) =>
  TIMELINE.flatMap((s) => pick(s).map((e) => ({ t: s.startSecond + e.at, v: e.v }))).sort((a, b) => a.t - b.t);

export const WATER_KEYS: Ev<number>[] = glob((s) => s.water.map((w) => ({ at: w.at, v: w.value })));
export const TRUST_EVENTS = glob((s) => s.trust.map((w) => ({ at: w.at, v: { who: w.who, value: w.value, reason: w.reason } })));
export const ITEM_EVENTS = glob((s) => s.items.map((w) => ({ at: w.at, v: w.id })));
export const LEAVE_EVENTS = glob((s) => s.leaves.map((w) => ({ at: w.at, v: w.who })));
/** S14 simülasyon: sonra Kerem geri gelir (S15'te gerçekten ayrılana kadar). */
export const SIM_RANGE = (() => {
  const s = TIMELINE.find((x) => x.layout === "sim")!;
  return [s.startSecond, s.startSecond + s.dur] as const;
})();
