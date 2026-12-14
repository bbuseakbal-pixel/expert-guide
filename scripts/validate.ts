import fs from "fs";
import path from "path";
import { TIMELINE, TOTAL_FRAMES, lineId } from "../src/data/build";
import { VO_DURATIONS } from "../src/data/voDurations";
import { FPS } from "../src/data/scenes";

let errors = 0;
let warns = 0;
const err = (m: string) => { errors++; console.log("  ✗ " + m); };
const warn = (m: string) => { warns++; console.log("  ! " + m); };
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const sfxMissing = new Set<string>();
let lineCount = 0;

for (const s of TIMELINE) {
  console.log(`${s.id} ${fmt(s.startSecond)} +${s.dur.toFixed(1)}s  ${s.title}`);
  s.lines.forEach((_l, i) => {
    lineCount++;
    if (!VO_DURATIONS[lineId(s.id, i)]) { /* tahmini */ }
  });
  const shotAt = (t: number) => [...s.shots].reverse().find((x) => x.at <= t + 1e-6);
  if (!s.shots.length || s.shots[0].at > 0.001) err(`${s.id}: ilk çekim 0'da başlamıyor`);
  for (const m of s.markers) {
    const sh = shotAt(m.at);
    if (!sh || sh.photo !== m.photo) err(`${s.id}: işaret "${m.label}" ${m.at.toFixed(1)}s'de ${m.photo} bekliyor, ekranda ${sh?.photo}`);
    const shEnd = shotAt(m.until - 0.05);
    if (shEnd && shEnd.photo !== m.photo) err(`${s.id}: işaret "${m.label}" bitmeden görüntü ${shEnd.photo}'ya geçiyor`);
    if (m.until <= m.at) err(`${s.id}: işaret "${m.label}" süresi ≤0`);
  }
  for (const x of s.texts) if (x.until <= x.at) err(`${s.id}: yazı "${x.text}" süresi ≤0`);
  for (const f of s.sfx) {
    if (!fs.existsSync(path.join("public/audio/sfx", f.file + ".wav"))) sfxMissing.add(f.file);
    if (f.at > s.dur) warn(`${s.id}: efekt ${f.file} sahne bittikten sonra`);
  }
  for (const sh of s.shots) if (sh.end - sh.at < 1.2) warn(`${s.id}: çok kısa çekim (${(sh.end - sh.at).toFixed(2)}s) ${sh.photo}`);
}
if (sfxMissing.size) warn(`eksik efektler: ${[...sfxMissing].join(", ")}`);
console.log(`\nReplik: ${lineCount} · VO ölçülen: ${Object.keys(VO_DURATIONS).length}`);
console.log(`Toplam: ${fmt(TOTAL_FRAMES / FPS)} (${TOTAL_FRAMES} kare) · hata ${errors} · uyarı ${warns}`);
process.exit(errors ? 1 : 0);
