import { Easing, interpolate } from "remotion";
import type { Scene, View } from "../data/types";

export const W = 1920;
export const H = 1080;
// Görseller 1376x768: ekranı tam kaplayacak taban boyut.
const BASE = Math.max(W / 1376, H / 768);
export const IW = 1376 * BASE;
export const IH = 768 * BASE;

export type Shot = Scene["shots"][number];

export const viewAt = (shot: Shot, t: number): View => {
  const to = shot.to ?? shot.from;
  const k = interpolate(t, [shot.at, shot.end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.sin),
  });
  return {
    x: shot.from.x + (to.x - shot.from.x) * k,
    y: shot.from.y + (to.y - shot.from.y) * k,
    z: shot.from.z + (to.z - shot.from.z) * k,
  };
};

/** Görüntü yerleşimi: sol-üst köşe ve ölçek (görsel px → ekran px). */
export const layoutFor = (v: View) => {
  const z = Math.max(1, v.z);
  const w = IW * z;
  const h = IH * z;
  const left = Math.min(0, Math.max(W - w, W / 2 - v.x * w));
  const top = Math.min(0, Math.max(H - h, H / 2 - v.y * h));
  return { left, top, w, h };
};

export const toScreen = (l: ReturnType<typeof layoutFor>, x: number, y: number) => ({ x: l.left + x * l.w, y: l.top + y * l.h });

export const shotAt = (scene: Scene, t: number) => {
  let cur = scene.shots[0];
  for (const s of scene.shots) if (s.at <= t + 1e-6) cur = s;
  return cur;
};
export const prevShot = (scene: Scene, shot: Shot) => {
  const i = scene.shots.indexOf(shot);
  return i > 0 ? scene.shots[i - 1] : null;
};
