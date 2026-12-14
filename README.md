# Su Yükseliyor: Dört Kişiden Biri Sensin

"Ya Olsaydı?" kanalı için POV kaçış simülasyonu (Remotion · 1920x1080 · 60 fps).

## Seslendirme ekleme
1. Kayıtları `assets/vo_raw/` klasörüne koy: `S01_1.mp3`, `S01_2.mp3` … (Seslendirme Senaryosu'ndaki adlar).
2. `npm run vo:build` → sesler temizlenir, SİSTEM robotik, telsiz efekti eklenir; sahneler gerçek sürelere göre yeniden zamanlanır.
3. `npm run validate` → kontrol.

## Komutlar
| Komut | Ne yapar |
|---|---|
| `npm run dev` | Remotion Studio |
| `npm run preview` | 540p önizleme (`out/onizleme_540p.mp4`) |
| `npm run final` | 1080p son video, kesintiye dayanıklı parça parça render |
| `npm run audio:synth` | Efekt ve müzikleri (telifsiz, matematiksel) yeniden üretir |

## Yapı
- `src/data/scenes.ts` — 19 sahnenin tarifi (replikler, kamera, işaretler, su seviyesi, güven, envanter, efektler)
- `src/data/build.ts` — tarifleri saniyeye çevirir ("L2+1.5" = 2. repliğin başından 1,5 sn sonra)
- `src/components/` — kafa kamerası, HUD, seçim ekranı, simülasyon, kontrol odası, son kart
