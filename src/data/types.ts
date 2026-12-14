// ─────────────────────────────────────────────────────────────
// SU YÜKSELİYOR · Veri modeli
// Sahneler "tarif" olarak yazılır (SceneDef); zamanlar repliklere bağlıdır
// ("L2+1.5" = 2. repliğin başından 1,5 sn sonra). build.ts tarifleri gerçek
// seslendirme sürelerine (ya da tahmini sürelere) göre saniyeye çevirir.
// ─────────────────────────────────────────────────────────────

export type Speaker = "ANLATICI" | "SİSTEM" | "KEREM" | "DENİZ" | "AYŞE";

export type PhotoName =
  | "ayse"
  | "deniz"
  | "ekip"
  | "elektrik_odasi"
  | "kerem"
  | "kilit_yakin"
  | "kontrol_odasi"
  | "koridor_iki_kapi"
  | "merdiven_saft"
  | "pompa_dairesi"
  | "pompa_kuyusu"
  | "yuzey_rogar";

export type ItemId = "fener" | "cekic" | "tel" | "eldiven" | "cakmak" | "levye";
export type Mate = "kerem" | "deniz" | "ayse";

/**
 * Zaman ifadesi:
 *  - sayı: sahne başından saniye
 *  - "L2" / "L2+1.5" / "L2-0.3": 2. repliğin (0'dan) başlangıcına göre
 *  - "E2+0.5": 2. repliğin bitişine göre
 *  - "END-2": sahne sonundan 2 sn önce
 */
export type At = number | string;

/** Görüntü içi konum: fotoğrafın normalleştirilmiş koordinatı (0–1). */
export interface View {
  x: number;
  y: number;
  /** Yakınlaştırma (1 = tam kare). */
  z: number;
}

export interface ShotDef {
  at: At;
  photo: PhotoName;
  from: View;
  to?: View;
  /** Ek karartma 0–1 (fener dışı alanlar). */
  dark?: number;
  /** Fener ışığı yarıçapı (ekran genişliğine oranla). Yoksa genel loş ışık. */
  beam?: number;
  /** Renk tonu (CSS filter ek). */
  css?: string;
}

export interface MarkerDef {
  at: At;
  until?: At;
  photo: PhotoName;
  x: number;
  y: number;
  label: string;
  color?: "red" | "amber" | "cyan" | "green";
  /** Halka yarıçapı (ekran px, 1920 genişlikte). */
  r?: number;
}

/** Görselde istenmeyen yazıyı (marka, tabela) bulanıklaştırır. */
export interface BlurBox {
  photo: PhotoName;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FxDef {
  at: At;
  kind: "shake" | "flash" | "spark" | "redflash" | "blackout";
  dur?: number;
  amount?: number;
  /** spark konumu (ekran oranı) */
  x?: number;
  y?: number;
}

export interface TextDef {
  at: At;
  until?: At;
  text: string;
  style: "chapter" | "big" | "warning" | "label" | "choice";
  /** big/label için dikey konum (0–1). */
  y?: number;
}

export interface SfxDef {
  at: At;
  file: string; // public/audio/sfx/<file>.wav
  vol?: number;
  loop?: boolean;
  /** Döngü/uzun efekt için çalma süresi (sn). */
  dur?: number;
}

export interface LineDef {
  speaker: Speaker;
  text: string;
  tone?: string;
  /** Bu replik bittikten sonraki sessizlik (sn). Varsayılan 0.45. */
  pause?: number;
}

export type Layout = "pov" | "choice" | "sim" | "control" | "end";
export type Transition = "cut" | "fade" | "blackout" | "glitch" | "rewind" | "flash";

export interface SceneDef {
  id: string;
  chapter: number;
  title: string;
  layout: Layout;
  transition: Transition;
  lines: LineDef[];
  shots: ShotDef[];
  markers?: MarkerDef[];
  blurs?: BlurBox[];
  fx?: FxDef[];
  texts?: TextDef[];
  sfx?: SfxDef[];
  /** Su seviyesi (%) anahtar kareleri. */
  water?: { at: At; value: number }[];
  /** Güven çubuğu değişimleri (0–100). */
  trust?: { at: At; who: Mate; value: number; reason?: string }[];
  /** Envantere eklenen eşyalar. */
  items?: { at: At; id: ItemId }[];
  /** Ekipten ayrılan (Kerem). */
  leaves?: { at: At; who: Mate }[];
  /** HUD gizli (kontrol odası, son kart). */
  hideHud?: boolean;
  music: "drip" | "tension" | "dread" | "hope" | null;
  /** Son replikten sonra en az kaç sn (varsayılan 1.6). */
  tail?: number;
  /** Görsel animasyonlar için en kısa süre. */
  minDur?: number;
  note?: string;
}

// ─── Çözümlenmiş (saniyeye çevrilmiş) sahne ────────────────

export interface Line extends LineDef {
  start: number;
  dur: number;
}

export interface Scene extends Omit<SceneDef, "lines" | "shots" | "markers" | "fx" | "texts" | "sfx" | "water" | "trust" | "items" | "leaves"> {
  dur: number;
  lines: Line[];
  shots: (Omit<ShotDef, "at"> & { at: number; end: number })[];
  markers: (Omit<MarkerDef, "at" | "until"> & { at: number; until: number })[];
  fx: (Omit<FxDef, "at"> & { at: number })[];
  texts: (Omit<TextDef, "at" | "until"> & { at: number; until: number })[];
  sfx: (Omit<SfxDef, "at"> & { at: number })[];
  water: { at: number; value: number }[];
  trust: { at: number; who: Mate; value: number; reason?: string }[];
  items: { at: number; id: ItemId }[];
  leaves: { at: number; who: Mate }[];
  /** Birleşik seslendirme dosyası (public/ altına göre). */
  voFile: string;
}

export interface TimedScene extends Scene {
  index: number;
  startFrame: number;
  durationInFrames: number;
  startSecond: number;
}
