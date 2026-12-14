// Gerekli tüm ses dosyalarını listeler ve public/ altında eksik olanları işaretler.
// Çalıştır: npm run audio:list
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SCENES, lineId } from "../src/data/build";
import { MUSIC_FILES } from "../src/data/music";

const files = new Set<string>();
for (const s of SCENES) {
  files.add(s.voFile);
  s.lines.forEach((_, i) => files.add(`../assets/vo_raw/${lineId(s.id, i)}.mp3`));
  if (s.music) files.add(MUSIC_FILES[s.music]);
  s.sfx.forEach((f) => files.add(`audio/sfx/${f.file}.wav`));
}
let missing = 0;
for (const f of [...files].sort()) {
  const ok = existsSync(join("public", f));
  if (!ok) missing++;
  console.log(`${ok ? "✔" : "·"} public/${f}`);
}
console.log(`\n${files.size} dosya, ${missing} eksik.`);
