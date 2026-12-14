import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

// Yerel fontlar (Türkçe karakterler latin + latin-ext alt kümelerinde).
const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

const load = (family: string, file: string, weight: string) => {
  loadFont({ family, url: staticFile(`fonts/${file}-latin-${weight}-normal.woff2`), weight, unicodeRange: LATIN });
  loadFont({ family, url: staticFile(`fonts/${file}-latin-ext-${weight}-normal.woff2`), weight, unicodeRange: LATIN_EXT });
};
load("SY Mono", "jetbrains-mono", "400");
load("SY Mono", "jetbrains-mono", "700");
load("SY Display", "chakra-petch", "500");
load("SY Display", "chakra-petch", "700");

export const FONT_MONO = `"SY Mono", "Courier New", monospace`;
export const FONT_DISPLAY = `"SY Display", "SY Mono", sans-serif`;

export const C = {
  bg: "#020504",
  panel: "rgba(4, 12, 16, 0.78)",
  panelBorder: "rgba(95, 214, 255, 0.3)",
  green: "#7dff9b",
  amber: "#ffb020",
  red: "#ff3b3b",
  cyan: "#5fd6ff",
  water: "#3aa8ff",
  white: "#e8fff0",
  violet: "#b48cff",
  dim: "rgba(232,255,240,0.45)",
} as const;

export const SPEAKER_COLOR: Record<string, string> = {
  ANLATICI: C.white,
  SİSTEM: "#ff6b6b",
  KEREM: "#ffb347",
  DENİZ: "#6fd3ff",
  AYŞE: "#ff9ad5",
};

export const MARK_COLOR = { red: C.red, amber: C.amber, cyan: C.cyan, green: C.green } as const;

export const MATES = [
  { id: "kerem", name: "KEREM", band: "—", color: SPEAKER_COLOR.KEREM, start: 60 },
  { id: "deniz", name: "DENİZ", band: "2", color: SPEAKER_COLOR.DENİZ, start: 50 },
  { id: "ayse", name: "AYŞE", band: "3", color: SPEAKER_COLOR.AYŞE, start: 50 },
] as const;
