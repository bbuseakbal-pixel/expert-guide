import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { useScene } from "../lib/SceneContext";
import { C, FONT_DISPLAY, FONT_MONO } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const DoorCard: React.FC<{ letter: string; title: string; color: string; clues: string[]; t: number; delay: number; side: "left" | "right" }> = ({ letter, title, color, clues, t, delay, side }) => {
  const op = interpolate(t, [delay, delay + 0.4], [0, 1], clamp);
  const dx = interpolate(t, [delay, delay + 0.4], [side === "left" ? -60 : 60, 0], clamp);
  return (
    <div
      style={{
        width: 560,
        padding: "26px 34px",
        background: "rgba(0,0,0,0.78)",
        border: `4px solid ${color}`,
        borderRadius: 14,
        boxShadow: `0 0 40px ${color}55`,
        opacity: op,
        transform: `translateX(${dx}px)`,
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 22 }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 150, lineHeight: 1, color, textShadow: `0 0 30px ${color}` }}>{letter}</div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 40, color: C.white }}>{title}</div>
      </div>
      {clues.map((c, i) => (
        <div key={i} style={{ fontFamily: FONT_MONO, fontSize: 28, color: C.white, marginTop: 12, opacity: interpolate(t, [delay + 0.4 + i * 0.25, delay + 0.6 + i * 0.25], [0, 1], clamp) }}>
          <span style={{ color }}>▸ </span>
          {c}
        </div>
      ))}
    </div>
  );
};

/** S13: videoyu durdur + A/B kartları + 5 sn geri sayım. */
export const ChoiceScreen: React.FC = () => {
  const { scene, t } = useScene();
  const l = scene.lines[0];
  const cd0 = l.start + l.dur + 0.4;
  const n = Math.ceil(cd0 + 5 - t);
  const counting = t >= cd0 && n >= 1 && n <= 5;
  const frac = counting ? 1 - (cd0 + 5 - t - (n - 1)) : 0;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "rgba(0,0,0,0.55)" }} />
      <div style={{ position: "absolute", top: 70, left: 0, right: 0, textAlign: "center" }}>
        <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 76, letterSpacing: 6, color: C.white, textShadow: `0 0 30px ${C.red}` }}>
          ❚❚ VİDEOYU DURDUR
        </span>
      </div>
      <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: "0 90px" }}>
        <DoorCard side="left" letter="A" title="ACİL ÇIKIŞ" color={C.green} t={t} delay={0.4} clues={["Kerem'in anahtarı uyuyor", "Su altından içeri akıyor", "Tabela yepyeni"]} />
        <DoorCard side="right" letter="B" title="SERVİS KAPISI" color={C.amber} t={t} delay={0.9} clues={["Çakmağın alevi B'ye eğiliyor", "Paslı, sıkışmış", "Açmak için levye lazım"]} />
      </AbsoluteFill>
      {counting ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <svg width={260} height={260} style={{ position: "absolute" }}>
            <circle cx={130} cy={130} r={112} stroke="rgba(255,255,255,0.15)" strokeWidth={10} fill="rgba(0,0,0,0.7)" />
            <circle
              cx={130}
              cy={130}
              r={112}
              stroke={C.red}
              strokeWidth={10}
              fill="none"
              strokeDasharray={2 * Math.PI * 112}
              strokeDashoffset={2 * Math.PI * 112 * frac}
              transform="rotate(-90 130 130)"
            />
          </svg>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 150, color: C.white, transform: `scale(${1.25 - frac * 0.25})` }}>{n}</div>
        </AbsoluteFill>
      ) : null}
      {t >= cd0 + 5 ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", background: `rgba(0,0,0,${interpolate(t, [cd0 + 5, cd0 + 5.6], [0, 0.85], clamp)})` }}>
          <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 110, color: C.white }}>SEÇİMİN?</div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

/** S14: simülasyon renk tonu + çerçeve. */
export const SimOverlay: React.FC = () => {
  const { t, scene } = useScene();
  const end = interpolate(t, [scene.dur - 1.2, scene.dur], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "rgba(110,40,200,0.22)", mixBlendMode: "color" }} />
      <AbsoluteFill style={{ border: `8px solid ${C.violet}88`, boxShadow: `inset 0 0 120px ${C.violet}55` }} />
      <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0 2px, transparent 2px 5px)" }} />
      {end > 0 ? <AbsoluteFill style={{ background: "#000", opacity: end * 0.6 }} /> : null}
    </AbsoluteFill>
  );
};

/** S19: deneme sekiz + yorum çağrısı. */
export const EndCard: React.FC = () => {
  const { scene, t } = useScene();
  const [l0, l1] = scene.lines;
  const a = interpolate(t, [l0.start, l0.start + 0.4], [0, 1], clamp);
  const b = interpolate(t, [l1.start, l1.start + 0.5], [0, 1], clamp);
  const c = interpolate(t, [l1.start + l1.dur + 0.5, l1.start + l1.dur + 1.1], [0, 1], clamp);
  const blink = Math.floor(t * 2) % 2 === 0;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <AbsoluteFill style={{ background: `rgba(0,0,0,${0.4 + b * 0.35})` }} />
      <div style={{ position: "absolute", top: 120, opacity: a * (1 - b * 0.5), fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 96, letterSpacing: 10, color: C.red, textShadow: `0 0 30px ${C.red}` }}>
        <span style={{ opacity: blink ? 1 : 0.25 }}>●</span> DENEME 08
      </div>
      <div style={{ opacity: b, textAlign: "center", transform: `translateY(${(1 - b) * 30}px)` }}>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 82, color: C.white }}>SEN HANGİ KAPIYI SEÇTİN?</div>
        <div style={{ display: "flex", gap: 60, justifyContent: "center", margin: "34px 0" }}>
          {[
            ["A", C.green],
            ["B", C.amber],
          ].map(([k, col]) => (
            <div key={k} style={{ width: 150, height: 150, borderRadius: 16, border: `5px solid ${col}`, color: col, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 110, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: `0 0 40px ${col}66` }}>
              {k}
            </div>
          ))}
        </div>
        <div style={{ fontFamily: FONT_MONO, fontSize: 44, color: SPEAKER_KEREM }}>KEREM GERÇEKTE KİMDİ?</div>
      </div>
      <div style={{ position: "absolute", bottom: 120, opacity: c, fontFamily: FONT_MONO, fontSize: 40, letterSpacing: 4, color: C.white }}>
        ↓ CEVABINI YORUMLARA YAZ ↓
      </div>
    </AbsoluteFill>
  );
};
const SPEAKER_KEREM = "#ffb347";
