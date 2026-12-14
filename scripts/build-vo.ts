// Seslendirme hattı: assets/vo_raw/Sxx_n.(mp3|wav|m4a) → temizle + efekt → süreleri ölç →
// src/data/voDurations.ts yaz → her sahne için public/audio/vo/Sxx.mp3 birleştir.
// Çalıştır: npm run vo:build
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SCENE_DEFS } from "../src/data/scenes";
import { DEFAULT_PAUSE, FIRST_LEAD, estimateDur, lineId } from "../src/data/build";

const RAW = "assets/vo_raw";
const PROC = "assets/vo_proc";
const OUT = "public/audio/vo";
mkdirSync(PROC, { recursive: true });
mkdirSync(OUT, { recursive: true });

const ff = (args: string[]) => execFileSync("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...args]);
const dur = (f: string) => parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

// Baş/son sessizliği kırp, ses seviyesini eşitle.
const CLEAN = [
  "highpass=f=70",
  "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05",
  "areverse",
  "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12",
  "areverse",
];
// Not: ffmpeg 6.1'de areverse + loudnorm aynı zincirde takılıyor → iki ayrı geçiş.
const LEVEL = ["loudnorm=I=-16:TP=-1.5:LRA=11"];
const FX: Record<string, string[]> = {
  SİSTEM: ["highpass=f=180", "lowpass=f=6500", "flanger=delay=2:depth=2:speed=0.4", "aecho=0.8:0.5:35|70:0.35|0.2"],
  RADIO: ["highpass=f=450", "lowpass=f=3200", "acrusher=bits=10:mix=0.25", "volume=1.6"],
};

const durations: Record<string, number> = {};
const missing: string[] = [];
for (const s of SCENE_DEFS) {
  s.lines.forEach((l, i) => {
    const id = lineId(s.id, i);
    const src = ["mp3", "wav", "m4a", "ogg"].map((e) => join(RAW, `${id}.${e}`)).find(existsSync);
    if (!src) {
      missing.push(id);
      return;
    }
    const fx = l.speaker === "SİSTEM" ? FX.SİSTEM : s.id === "S18" && l.speaker === "KEREM" ? FX.RADIO : [];
    const out = join(PROC, `${id}.wav`);
    const tmp = join(PROC, `.${id}.trim.wav`);
    ff(["-i", src, "-af", CLEAN.join(","), "-ar", "48000", "-ac", "1", tmp]);
    ff(["-i", tmp, "-af", [...LEVEL, ...fx].join(","), "-ar", "48000", "-ac", "1", out]);
    rmSync(tmp);
    durations[id] = Math.round(dur(out) * 1000) / 1000;
  });
}

writeFileSync(
  "src/data/voDurations.ts",
  `// scripts/build-vo.ts tarafından üretilir. Boşsa süreler tahmin edilir.\nexport const VO_DURATIONS: Record<string, number> = ${JSON.stringify(durations, null, 2)};\n`,
);

// Sahne birleştirme: build.ts ile aynı zamanlama kuralı.
for (const s of SCENE_DEFS) {
  let t = FIRST_LEAD;
  const parts: { file: string; at: number }[] = [];
  s.lines.forEach((l, i) => {
    const id = lineId(s.id, i);
    const d = durations[id] ?? estimateDur(l.speaker, l.text);
    if (durations[id]) parts.push({ file: join(PROC, `${id}.wav`), at: t });
    t += d + (l.pause ?? DEFAULT_PAUSE);
  });
  const out = join(OUT, `${s.id}.mp3`);
  if (!parts.length) continue;
  const inputs = parts.flatMap((p) => ["-i", p.file]);
  const filt =
    parts.map((p, i) => `[${i}]adelay=${Math.round(p.at * 1000)}:all=1[a${i}]`).join(";") +
    ";" +
    parts.map((_, i) => `[a${i}]`).join("") +
    `amix=inputs=${parts.length}:normalize=0:dropout_transition=0[m]`;
  ff([...inputs, "-filter_complex", filt, "-map", "[m]", "-ar", "48000", "-b:a", "192k", out]);
}

console.log(`Ölçülen replik: ${Object.keys(durations).length}/64`);
if (missing.length) console.log(`Eksik (tahmini süre kullanıldı): ${missing.join(", ")}`);
