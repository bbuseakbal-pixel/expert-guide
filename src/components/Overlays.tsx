import React from "react";
import { AbsoluteFill, interpolate, random } from "remotion";
import { useScene } from "../lib/SceneContext";
import { waterAt } from "../lib/hud";
import { C, FONT_DISPLAY, FONT_MONO, SPEAKER_COLOR } from "../theme";
import { GlitchLayer } from "./Glitch";
import { H, W } from "../lib/camera";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const hms = (s: number) => {
  const x = Math.floor(s);
  return `${String(Math.floor(x / 3600)).padStart(2, "0")}:${String(Math.floor(x / 60) % 60).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};

/** Kafa kamerası çerçevesi: vinyet, gren, REC, mercek damlaları. */
export const HeadCam: React.FC<{ cctv?: boolean }> = ({ cctv }) => {
  const { g } = useScene();
  const frame = Math.round(g * 60);
  const rec = Math.floor(g * 1.5) % 2 === 0;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.75) 100%)" }} />
      <AbsoluteFill style={{ opacity: 0.09, mixBlendMode: "screen" }}>
        <svg width="100%" height="100%" viewBox="0 0 480 270" preserveAspectRatio="none">
          <filter id="grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed={frame % 97} />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="480" height="270" filter="url(#grain)" />
        </svg>
      </AbsoluteFill>
      {cctv ? (
        <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 2px, transparent 2px 4px)" }} />
      ) : (
        // Mercekteki su damlaları
        <>
          {[0, 1, 2, 3, 4].map((i) => {
            const x = random(`dx${i}`) * W;
            const y = random(`dy${i}`) * H * 0.8;
            const r = 14 + random(`dr${i}`) * 26;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: x,
                  top: y + ((g * 6 * random(`ds${i}`)) % 40),
                  width: r,
                  height: r * 1.15,
                  borderRadius: "50%",
                  background: "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.22), rgba(160,200,255,0.05) 60%, transparent 70%)",
                  backdropFilter: "blur(2px)",
                }}
              />
            );
          })}
        </>
      )}
      <div
        style={{
          position: "absolute",
          top: 36,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          fontFamily: FONT_MONO,
          fontSize: 22,
          letterSpacing: 3,
          color: "rgba(255,255,255,0.8)",
          textShadow: "0 0 6px #000",
        }}
      >
        <span style={{ color: C.red, opacity: rec ? 1 : 0.2, marginRight: 12 }}>●</span>
        {cctv ? `CANLI · KONTROL · ${hms(g + 7 * 3600 + 22 * 60)}` : `REC · KAFA KAM 4 · ${hms(g + 2 * 3600 + 14 * 60)}`}
      </div>
      {/* Köşe çizgileri */}
      {[
        [30, 30, 1, 1],
        [W - 30, 30, -1, 1],
        [30, H - 30, 1, -1],
        [W - 30, H - 30, -1, -1],
      ].map(([x, y, dx, dy], i) => (
        <svg key={i} style={{ position: "absolute", left: 0, top: 0 }} width={W} height={H}>
          <path d={`M${x} ${y + dy * 50} L${x} ${y} L${x + dx * 50} ${y}`} stroke="rgba(255,255,255,0.35)" strokeWidth={3} fill="none" />
        </svg>
      ))}
    </AbsoluteFill>
  );
};

/** Su %60'ı geçince kadrajın altında dalgalanan su yüzeyi. */
export const WaterSurface: React.FC<{ boost?: number }> = ({ boost = 0 }) => {
  const { g } = useScene();
  const w = waterAt(g);
  const h = interpolate(w, [55, 90, 100], [0, 200, 300], clamp) + boost * H;
  if (h <= 1) return null;
  const pts = Array.from({ length: 49 }, (_, i) => {
    const x = (i / 48) * W;
    const y = 18 + Math.sin(i * 0.5 + g * 2.2) * 8 + Math.sin(i * 0.23 - g * 1.3) * 6;
    return `${x},${y}`;
  }).join(" ");
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: h + 40 }}>
      <svg width={W} height={h + 40} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6fc4ff" stopOpacity={0.55} />
            <stop offset="0.25" stopColor="#0d3b5c" stopOpacity={0.6} />
            <stop offset="1" stopColor="#02101c" stopOpacity={0.92} />
          </linearGradient>
        </defs>
        <polygon points={`0,${h + 40} ${pts} ${W},${h + 40}`} fill="url(#wg)" />
        <polyline points={pts} fill="none" stroke="rgba(200,235,255,0.7)" strokeWidth={3} />
      </svg>
    </div>
  );
};

// ─── Altyazı ───────────────────────────────────────────────
const chunks = (text: string) => {
  const parts = text.match(/[^.!?…]+[.!?…]+["”]?|[^.!?…]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
  const out: string[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && last.length + p.length < 62) out[out.length - 1] = `${last} ${p}`;
    else out.push(p);
  }
  return out;
};

export const Subtitles: React.FC<{ bottom?: number }> = ({ bottom = 150 }) => {
  const { scene, t } = useScene();
  const line = scene.lines.find((l) => t >= l.start && t < l.start + l.dur + 0.25);
  if (!line) return null;
  const cs = chunks(line.text);
  const total = cs.reduce((a, c) => a + c.length, 0);
  let acc = line.start;
  let cur = cs[cs.length - 1];
  let cs0 = acc;
  let ce0 = line.start + line.dur + 0.25;
  for (const c of cs) {
    const d = (c.length / total) * line.dur;
    if (t < acc + d) {
      cur = c;
      cs0 = acc;
      ce0 = acc + d;
      break;
    }
    acc += d;
  }
  const color = SPEAKER_COLOR[line.speaker] ?? C.white;
  const narr = line.speaker === "ANLATICI";
  const op = interpolate(t, [cs0, cs0 + 0.1, ce0 - 0.05, ce0 + 0.05], [0, 1, 1, cur === cs[cs.length - 1] ? 0 : 1], clamp);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom, display: "flex", justifyContent: "center", opacity: op }}>
      <div
        style={{
          maxWidth: 1400,
          padding: "12px 28px",
          background: "rgba(0,0,0,0.72)",
          borderLeft: `5px solid ${color}`,
          fontFamily: FONT_MONO,
          fontSize: 38,
          lineHeight: 1.3,
          color: narr ? C.white : color,
          fontStyle: narr ? "italic" : "normal",
          textAlign: "center",
        }}
      >
        {!narr ? <span style={{ fontWeight: 700, marginRight: 14, fontStyle: "normal" }}>{line.speaker === "KEREM" && scene.id === "S18" ? "[KEREM · TELSİZ]" : `[${line.speaker}]`}</span> : null}
        {cur}
      </div>
    </div>
  );
};

// ─── Ekran yazıları ───────────────────────────────────────
export const Texts: React.FC = () => {
  const { scene, t } = useScene();
  return (
    <>
      {scene.texts
        .filter((x) => t >= x.at && t < x.until)
        .map((x, i) => {
          const op = interpolate(t, [x.at, x.at + 0.25, x.until - 0.3, x.until], [0, 1, 1, 0], clamp);
          if (x.style === "chapter") {
            const sp = interpolate(t, [x.at, x.at + 0.6], [30, 10], clamp);
            return (
              <AbsoluteFill key={i} style={{ alignItems: "center", justifyContent: "center", opacity: op }}>
                <div style={{ width: 900, height: 3, background: `linear-gradient(90deg, transparent, ${C.cyan}, transparent)` }} />
                <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 84, letterSpacing: sp, color: C.white, textShadow: `0 0 30px ${C.cyan}`, margin: "22px 0" }}>
                  {x.text}
                </div>
                <div style={{ width: 900, height: 3, background: `linear-gradient(90deg, transparent, ${C.cyan}, transparent)` }} />
              </AbsoluteFill>
            );
          }
          const y = (x.y ?? 0.5) * H;
          if (x.style === "big") {
            const sc = interpolate(t, [x.at, x.at + 0.3], [1.3, 1], clamp);
            return (
              <div key={i} style={{ position: "absolute", left: 0, right: 0, top: y - 70, textAlign: "center", opacity: op, transform: `scale(${sc})` }}>
                <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 104, color: C.white, background: "rgba(0,0,0,0.6)", padding: "6px 36px", textShadow: `0 0 30px ${C.amber}` }}>
                  {x.text}
                </span>
              </div>
            );
          }
          if (x.style === "warning") {
            const blink = Math.floor(t * 3) % 2 === 0;
            return (
              <div key={i} style={{ position: "absolute", left: 0, right: 0, top: y - 30, textAlign: "center", opacity: op }}>
                <span style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 40, letterSpacing: 4, color: C.amber, background: "rgba(0,0,0,0.8)", padding: "10px 30px", border: `3px solid ${blink ? C.amber : "transparent"}` }}>
                  ⚠ {x.text}
                </span>
              </div>
            );
          }
          // label
          const pos: React.CSSProperties = x.text.startsWith("◀")
            ? { left: 360, top: y - 22 }
            : x.text.endsWith("▶")
              ? { right: 410, top: y - 22 }
              : { left: 0, right: 0, top: y - 22, textAlign: "center" };
          return (
            <div key={i} style={{ position: "absolute", ...pos, opacity: op }}>
              <span style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 32, letterSpacing: 3, color: C.green, background: "rgba(0,0,0,0.75)", padding: "8px 20px", border: `2px solid ${C.green}66` }}>
                {x.text}
              </span>
            </div>
          );
        })}
    </>
  );
};

// ─── Efektler ─────────────────────────────────────────────
export const Fx: React.FC = () => {
  const { scene, t } = useScene();
  return (
    <>
      {scene.fx.map((f, i) => {
        const d = f.dur ?? (f.kind === "spark" ? 0.7 : 0.3);
        if (t < f.at || t > f.at + d) return null;
        const k = (t - f.at) / d;
        if (f.kind === "flash") return <AbsoluteFill key={i} style={{ background: "#fff", opacity: (f.amount ?? 0.6) * (1 - k) }} />;
        if (f.kind === "redflash") return <AbsoluteFill key={i} style={{ background: C.red, opacity: 0.45 * (1 - k), mixBlendMode: "screen" }} />;
        if (f.kind === "blackout") return <AbsoluteFill key={i} style={{ background: "#000", opacity: interpolate(k, [0, 0.7, 1], [1, 1, 0]) }} />;
        if (f.kind === "spark") {
          const cx = (f.x ?? 0.5) * W;
          const cy = (f.y ?? 0.5) * H;
          return (
            <AbsoluteFill key={i}>
              <div style={{ position: "absolute", left: cx - 120, top: cy - 120, width: 240, height: 240, borderRadius: "50%", background: "radial-gradient(circle, rgba(200,230,255,0.9), rgba(80,160,255,0.3) 40%, transparent 70%)", opacity: 1 - k }} />
              {Array.from({ length: 22 }).map((_, j) => {
                const a = random(`sa${i}${j}`) * Math.PI * 2;
                const sp = 200 + random(`ss${i}${j}`) * 380;
                const x = cx + Math.cos(a) * sp * k;
                const y = cy + Math.sin(a) * sp * k + 300 * k * k;
                return <div key={j} style={{ position: "absolute", left: x, top: y, width: 6, height: 6, borderRadius: 3, background: "#fff6c8", boxShadow: "0 0 10px #ffd36e", opacity: 1 - k }} />;
              })}
            </AbsoluteFill>
          );
        }
        return null;
      })}
    </>
  );
};

/** Sahne girişi geçişleri. */
export const TransitionIn: React.FC = () => {
  const { scene, t } = useScene();
  switch (scene.transition) {
    case "blackout":
      return t < 0.8 ? <AbsoluteFill style={{ background: "#000", opacity: interpolate(t, [0, 0.8], [1, 0], clamp) }} /> : null;
    case "flash":
      return t < 0.6 ? <AbsoluteFill style={{ background: "#fff", opacity: interpolate(t, [0, 0.6], [1, 0], clamp) }} /> : null;
    case "glitch":
      return t < 0.4 ? <GlitchLayer amount={interpolate(t, [0, 0.4], [1, 0], clamp)} seed={scene.id} /> : null;
    case "fade":
      return t < 0.5 ? <AbsoluteFill style={{ background: "#000", opacity: interpolate(t, [0, 0.5], [1, 0], clamp) }} /> : null;
    case "rewind": {
      if (t > 1.7) return null;
      const op = interpolate(t, [0, 1.3, 1.7], [1, 1, 0], clamp);
      return (
        <AbsoluteFill style={{ opacity: op }}>
          <AbsoluteFill style={{ background: "rgba(40,0,70,0.5)" }} />
          <GlitchLayer amount={0.7} seed="rw" staticNoise={false} />
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: ((i * 190 + t * 1400) % (H + 100)) - 50, height: 14 + i * 3, background: "rgba(255,255,255,0.25)" }} />
          ))}
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
            <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 120, color: C.white, letterSpacing: 10, textShadow: `0 0 30px ${C.violet}` }}>◀◀ GERİ SAR</div>
          </AbsoluteFill>
        </AbsoluteFill>
      );
    }
    default:
      return null;
  }
};
