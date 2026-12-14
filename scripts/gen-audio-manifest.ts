// public/audio altındaki mevcut dosyaları src/data/audioManifest.ts'ye yazar.
// Bileşenler yalnızca listede olan dosyaları yükler → eksik ses render'ı bozmaz.
// dev/build/render komutlarından önce otomatik çalışır.
import { existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = "public";
const walk = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? walk(p) : [p];
      })
    : [];

const files = walk(join(root, "audio"))
  .map((p) => relative(root, p).split("\\").join("/"))
  .filter((p) => /\.(mp3|wav|ogg|m4a|aac)$/i.test(p))
  .sort();

writeFileSync(
  "src/data/audioManifest.ts",
  `// OTOMATİK ÜRETİLDİ — elle düzenleme. (npm run audio:manifest)\nexport const AVAILABLE_AUDIO: ReadonlySet<string> = new Set<string>(${JSON.stringify(files, null, 2)});\n`,
);
console.log(`audioManifest: ${files.length} ses dosyası bulundu.`);
