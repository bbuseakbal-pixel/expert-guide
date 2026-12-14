import { interpolate } from "remotion";
import { ITEM_EVENTS, LEAVE_EVENTS, SIM_RANGE, TIMELINE, TRUST_EVENTS, WATER_KEYS } from "../data/build";
import type { ItemId, Mate } from "../data/types";
import { MATES } from "../theme";

export const waterAt = (g: number) => {
  const k = WATER_KEYS;
  if (!k.length || g <= k[0].t) return k[0]?.v ?? 12;
  for (let i = 1; i < k.length; i++) {
    if (g < k[i].t) {
      const a = k[i - 1];
      const b = k[i];
      if (b.t - a.t < 1e-3) return b.v;
      return a.v + (b.v - a.v) * ((g - a.t) / (b.t - a.t));
    }
  }
  return k[k.length - 1].v;
};

const startOf = (id: string) => TIMELINE.find((s) => s.id === id)!.startSecond;
const REVEAL: Record<Mate, number> = { kerem: startOf("S04"), deniz: startOf("S05"), ayse: startOf("S06") };
export const revealed = (who: Mate, g: number) => g >= REVEAL[who];

export const trustAt = (who: Mate, g: number) => {
  let prev: number = MATES.find((m) => m.id === who)!.start;
  let val = prev;
  let reason: { text: string; t: number; down: boolean } | null = null;
  for (const e of TRUST_EVENTS) {
    if (e.v.who !== who || e.t > g) continue;
    const from = val;
    val = e.v.value;
    prev = from;
    reason = { text: e.v.reason ?? "", t: e.t, down: val < from };
    const k = interpolate(g, [e.t, e.t + 0.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    if (k < 1) return { value: from + (val - from) * k, reason };
  }
  return { value: val, reason };
};

export const leftAt = (who: Mate, g: number) => {
  for (const e of LEAVE_EVENTS) {
    if (e.v !== who || e.t > g) continue;
    const inSim = e.t >= SIM_RANGE[0] && e.t < SIM_RANGE[1];
    if (!inSim || g < SIM_RANGE[1]) return { since: e.t, sim: inSim };
  }
  return null;
};

export const itemsAt = (g: number): { id: ItemId; t: number }[] => ITEM_EVENTS.filter((e) => e.t <= g).map((e) => ({ id: e.v, t: e.t }));
