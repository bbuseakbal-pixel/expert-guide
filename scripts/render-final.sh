#!/usr/bin/env bash
# Son 1080p videoyu kesintiye dayanıklı render eder: parça parça (sessiz) video + tek ses dosyası → birleştirme.
# Yarıda kesilirse tekrar çalıştırın: biten parçalar atlanır.
set -euo pipefail
cd "$(dirname "$0")/.."
export REMOTION_BROWSER_EXECUTABLE=${REMOTION_BROWSER_EXECUTABLE:-/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell}
# Önizleme için: SCALE=0.5 CRF=26 OUT=out/onizleme_540p.mp4 D=out/preview_chunks bash scripts/render-final.sh
SCALE=${SCALE:-1}; CRF=${CRF:-18}; OUT=${OUT:-out/SuYukseliyor_final_1080p.mp4}
D=${D:-out/final_chunks}; mkdir -p "$D"
TOTAL=$(npx tsx -e 'import {TOTAL_FRAMES} from "./src/data/build"; console.log(TOTAL_FRAMES)')
CH=3000
i=0
for ((s=0; s<TOTAL; s+=CH)); do
  e=$((s+CH-1)); ((e>=TOTAL)) && e=$((TOTAL-1))
  f=$(printf "%s/v_%02d.mp4" "$D" "$i")
  if [[ ! -f $f ]]; then
    echo "parça $i: kare $s-$e"
    npx remotion render SuYukseliyor "$f.tmp.mp4" --frames=$s-$e --muted --codec=h264 --crf=$CRF --scale=$SCALE --concurrency=4 --log=error
    mv "$f.tmp.mp4" "$f"
  fi
  i=$((i+1))
done
if [[ ! -f $D/audio.wav ]]; then
  echo "ses"
  npx remotion render SuYukseliyor "$D/audio.tmp.wav" --codec=wav --concurrency=4 --log=error
  mv "$D/audio.tmp.wav" "$D/audio.wav"
fi
ls "$D"/v_*.mp4 | sed "s#^$D/#file '#; s#\$#'#" > "$D/list.txt"
ffmpeg -y -loglevel error -f concat -safe 0 -i "$D/list.txt" -i "$D/audio.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -shortest -movflags +faststart "$OUT"
echo "BİTTİ $OUT"
