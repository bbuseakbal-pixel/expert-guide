import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile } from "remotion";
import { noise2D } from "@remotion/noise";
import { H, IH, IW, W, layoutFor, prevShot, shotAt, toScreen, viewAt, type Shot } from "../lib/camera";
import { useScene } from "../lib/SceneContext";
import type { PhotoName } from "../data/types";
import { C, FONT_MONO, MARK_COLOR } from "../theme";

const src = (p: PhotoName) => staticFile(`images/${p}.jpg`);

// Kontrol odasındaki 6 ekran (görsel koordinatı) ve içlerinde oynayan "kamera" görüntüleri.
const SCREENS = [0.12, 0.36].flatMap((y0) =>
  [
    [0.4, 0.49],
    [0.5, 0.59],
    [0.61, 0.7],
  ].map(([x0, x1]) => ({ x: x0, y: y0, w: x1 - x0, h: 0.13 })),
);
const FEEDS: PhotoName[] = ["ekip", "pompa_dairesi", "koridor_iki_kapi", "elektrik_odasi", "merdiven_saft", "pompa_kuyusu"];

const Monitors: React.FC<{ t: number }> = ({ t }) => (
  <>
    {SCREENS.map((s, i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          left: `${s.x * 100}%`,
          top: `${s.y * 100}%`,
          width: `${s.w * 100}%`,
          height: `${s.h * 100}%`,
          overflow: "hidden",
          background: "#000",
          boxShadow: "0 0 30px rgba(120,255,170,0.25)",
        }}
      >
        <Img
          src={src(FEEDS[i])}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            filter: `grayscale(1) contrast(1.3) brightness(${0.75 + 0.08 * Math.sin(t * 7 + i)}) sepia(0.4) hue-rotate(70deg)`,
            transform: `scale(${1.15 + 0.03 * Math.sin(t * 0.4 + i)})`,
          }}
        />
        <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.35) 0 2px, transparent 2px 5px)" }} />
        <div style={{ position: "absolute", left: "6%", top: "6%", fontFamily: FONT_MONO, fontSize: 13, color: i === 0 ? C.red : C.green }}>
          {i === 0 ? "● DENEME 08" : `CAM ${i + 1}`}
        </div>
      </div>
    ))}
  </>
);

const PhotoLayer: React.FC<{ shot: Shot; t: number; opacity: number }> = ({ shot, t, opacity }) => {
  const { scene } = useScene();
  const l = layoutFor(viewAt(shot, t));
  const blurs = (scene.blurs ?? []).filter((b) => b.photo === shot.photo);
  return (
    <div style={{ position: "absolute", left: l.left, top: l.top, width: l.w, height: l.h, opacity }}>
      <Img src={src(shot.photo)} style={{ width: "100%", height: "100%", filter: `contrast(1.08) saturate(0.85) ${shot.css ?? ""}` }} />
      {blurs.map((b, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${(b.x - b.w / 2) * 100}%`,
            top: `${(b.y - b.h / 2) * 100}%`,
            width: `${b.w * 100}%`,
            height: `${b.h * 100}%`,
            overflow: "hidden",
            borderRadius: 8,
          }}
        >
          <Img
            src={src(shot.photo)}
            style={{
              position: "absolute",
              width: l.w,
              height: l.h,
              left: -(b.x - b.w / 2) * l.w,
              top: -(b.y - b.h / 2) * l.h,
              filter: "blur(14px) contrast(1.08) saturate(0.85)",
            }}
          />
        </div>
      ))}
      {shot.photo === "kontrol_odasi" ? <Monitors t={t} /> : null}
    </div>
  );
};

const Markers: React.FC<{ shot: Shot; t: number }> = ({ shot, t }) => {
  const { scene } = useScene();
  const l = layoutFor(viewAt(shot, t));
  return (
    <>
      {scene.markers
        .filter((m) => m.photo === shot.photo && t >= m.at && t < m.until)
        .map((m, i) => {
          const p = toScreen(l, m.x, m.y);
          const col = MARK_COLOR[m.color ?? "amber"];
          const r = m.r ?? 80;
          const age = t - m.at;
          const pop = interpolate(age, [0, 0.25], [1.8, 1], { extrapolateRight: "clamp" });
          const op = interpolate(t, [m.at, m.at + 0.2, m.until - 0.25, m.until], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const pulse = 1 + 0.06 * Math.sin(age * 6);
          const right = p.x < W - 520;
          const tagX = right ? p.x + r * 0.8 + 30 : p.x - r * 0.8 - 30;
          const tagY = Math.max(130, Math.min(H - 230, p.y - r * 0.8 - 10));
          return (
            <div key={i} style={{ position: "absolute", inset: 0, opacity: op }}>
              <div
                style={{
                  position: "absolute",
                  left: p.x - r,
                  top: p.y - r,
                  width: r * 2,
                  height: r * 2,
                  borderRadius: "50%",
                  border: `4px solid ${col}`,
                  boxShadow: `0 0 24px ${col}, inset 0 0 18px ${col}55`,
                  transform: `scale(${pop * pulse})`,
                }}
              />
              <svg style={{ position: "absolute", left: 0, top: 0 }} width={W} height={H}>
                <line x1={p.x + (right ? r * 0.7 : -r * 0.7)} y1={p.y - r * 0.7} x2={tagX} y2={tagY + 24} stroke={col} strokeWidth={3} />
              </svg>
              <div
                style={{
                  position: "absolute",
                  top: tagY,
                  ...(right ? { left: tagX } : { right: W - tagX }),
                  padding: "8px 16px",
                  background: "rgba(0,0,0,0.82)",
                  border: `2px solid ${col}`,
                  color: col,
                  fontFamily: FONT_MONO,
                  fontWeight: 700,
                  fontSize: 30,
                  letterSpacing: 2,
                  whiteSpace: "nowrap",
                }}
              >
                {m.label}
              </div>
            </div>
          );
        })}
    </>
  );
};

/** Kafa kamerası: fotoğraf + kamera hareketi + sarsıntı + fener ışığı + işaretler. */
export const Plate: React.FC = () => {
  const { scene, t, g } = useScene();
  const shot = shotAt(scene, t);
  const prev = prevShot(scene, shot);
  const xf = interpolate(t, [shot.at, shot.at + 0.3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // Baş hareketi (yavaş) + sarsıntı efektleri
  let sx = noise2D("hx", g * 0.25, 0) * 10;
  let sy = noise2D("hy", g * 0.25, 1) * 8;
  let rot = noise2D("hr", g * 0.2, 2) * 0.5;
  for (const f of scene.fx) {
    if (f.kind !== "shake") continue;
    const d = f.dur ?? 0.4;
    if (t < f.at || t > f.at + d) continue;
    const a = (f.amount ?? 12) * (1 - (t - f.at) / d);
    sx += noise2D("sx", t * 30, 0) * a;
    sy += noise2D("sy", t * 30, 1) * a;
    rot += noise2D("sr", t * 25, 2) * a * 0.05;
  }

  const dark = shot.dark ?? 0.3;
  const prevDark = prev?.dark ?? dark;
  const dk = prevDark + (dark - prevDark) * xf;
  const beam = shot.beam;
  const flick = 1 - Math.max(0, noise2D("fl", g * 3, 5)) * 0.12;
  const bx = W / 2 - sx * 3;
  const by = H * 0.52 - sy * 3;

  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${sx}px, ${sy}px) rotate(${rot}deg) scale(1.04)` }}>
        {prev && xf < 1 ? <PhotoLayer shot={prev} t={t} opacity={1} /> : null}
        <PhotoLayer shot={shot} t={t} opacity={xf} />
        {/* Işık */}
        {beam ? (
          <AbsoluteFill
            style={{
              background: `radial-gradient(circle at ${bx}px ${by}px, rgba(255,240,200,0.06) 0px, rgba(0,0,0,0) ${beam * W * 0.45}px, rgba(0,0,0,${Math.min(0.97, dk + 0.1) * flick}) ${beam * W * 1.25}px)`,
            }}
          />
        ) : (
          <AbsoluteFill style={{ background: `rgba(0,0,0,${dk * 0.75})` }} />
        )}
        {prev && xf < 1 ? <Markers shot={prev} t={t} /> : null}
        <Markers shot={shot} t={t} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export { IW, IH };
