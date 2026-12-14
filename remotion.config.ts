import { Config } from "@remotion/cli/config";

// 1920x1080 @ 60fps, yüksek kalite H.264 çıktı
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setCodec("h264");
Config.setCrf(18);
Config.setPixelFormat("yuv420p");
Config.setOverwriteOutput(true);
Config.setConcurrency(null); // CPU çekirdeklerine göre otomatik

// Bulut/CI ortamında hazır bir Chromium kullanmak için:
//   REMOTION_BROWSER_EXECUTABLE=/yol/chrome-headless-shell npm run build
// Yerel makinede boş bırak; Remotion kendi tarayıcısını indirir.
if (process.env.REMOTION_BROWSER_EXECUTABLE) {
  Config.setBrowserExecutable(process.env.REMOTION_BROWSER_EXECUTABLE);
}
