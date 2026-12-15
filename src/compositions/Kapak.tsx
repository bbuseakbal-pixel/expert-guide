import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { z } from "zod";
import { C, FONT_DISPLAY, FONT_MONO } from "../theme";

// YouTube kapak görseli (1280x720). Bkz. npm run kapak
export const kapakSchema = z.object({ variant: z.enum(["a", "b"]) });

const stroke = (c = "#000", w = 6): React.CSSProperties => ({
  WebkitTextStroke: `${w}px ${c}`,
  paintOrder: "stroke fill",
  textShadow: `0 6px 0 ${c}, 0 0 40px rgba(0,0,0,0.9)`,
});

const Photo: React.FC<{ name: string; z?: number; ox?: string; oy?: string; filter?: string }> = ({ name, z = 1, ox = "50%", oy = "50%", filter }) => (
  <Img
    src={staticFile(`images/${name}.jpg`)}
    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: `scale(${z})`, transformOrigin: `${ox} ${oy}`, filter }}
  />
);

const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.7 }) => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,${strength}) 100%)` }} />
);

/** Sol kenarda dikey su göstergesi. */
const Gauge: React.FC<{ value: number }> = ({ value }) => (
  <div style={{ position: "absolute", left: 34, top: 120, width: 46, height: 420, border: `3px solid ${C.cyan}`, borderRadius: 8, background: "rgba(0,0,0,0.55)", overflow: "hidden" }}>
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${value}%`, background: `linear-gradient(${C.water}, #0b4f9c)`, boxShadow: `0 0 24px ${C.water}` }} />
    <div style={{ position: "absolute", left: 0, right: 0, bottom: `calc(${value}% + 6px)`, textAlign: "center", fontFamily: FONT_MONO, fontWeight: 700, fontSize: 18, color: C.cyan }}>%{value}</div>
  </div>
);

const DoorLetter: React.FC<{ x: number; y: number; letter: string; color: string }> = ({ x, y, letter, color }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      transform: "translate(-50%, -50%)",
      width: 150,
      height: 150,
      borderRadius: 80,
      border: `8px solid ${color}`,
      background: "rgba(0,0,0,0.55)",
      boxShadow: `0 0 40px ${color}, inset 0 0 30px ${color}66`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: FONT_DISPLAY,
      fontWeight: 700,
      fontSize: 118,
      color,
      lineHeight: 1,
      paddingBottom: 6,
      boxSizing: "border-box",
    }}
  >
    {letter}
  </div>
);

/** A: iki kapı, su yükseliyor. */
const VariantA: React.FC = () => (
  <AbsoluteFill style={{ background: "#020504" }}>
    {/* Kapılar fotoğrafta x≈.42/.58; hafif yaklaştır. */}
    <Photo name="koridor_iki_kapi" z={1.32} ox="50%" oy="40%" filter="brightness(1.12) contrast(1.1) saturate(1.1)" />
    {/* Altta mavi su tonu */}
    <AbsoluteFill style={{ background: "linear-gradient(transparent 58%, rgba(30,120,220,0.38) 72%, rgba(5,30,70,0.85) 100%)" }} />
    <Vignette strength={0.75} />
    <DoorLetter x={482} y={290} letter="A" color={C.green} />
    <DoorLetter x={830} y={290} letter="B" color={C.amber} />
    <Gauge value={52} />
    <div style={{ position: "absolute", left: 110, top: 34, padding: "4px 18px", background: C.red, color: "#fff", fontFamily: FONT_MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3 }}>
      ● SU YÜKSELİYOR
    </div>
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 22, textAlign: "center", fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 132, lineHeight: 1, color: "#fff", ...stroke("#000", 10) }}>
      <div style={{ fontSize: 74, marginBottom: 6, ...stroke("#000", 8) }}>HANGİ ÇIKIŞI TERCİH EDERSİN?</div>
      <span style={{ color: C.green }}>A</span> MI, <span style={{ color: C.amber }}>B</span> Mİ?
    </div>
  </AbsoluteFill>
);

/** B: Kerem — bileklik yok, anahtarlık elinde. */
const VariantB: React.FC = () => (
  <AbsoluteFill style={{ background: "#020504" }}>
    <Photo name="kerem" z={1.12} ox="30%" oy="30%" filter="brightness(1.08) contrast(1.12)" />
    <AbsoluteFill style={{ background: "linear-gradient(270deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.75) 36%, transparent 60%)" }} />
    <Vignette strength={0.55} />
    {/* Anahtarlık işareti */}
    <div style={{ position: "absolute", left: 712, top: 585, width: 170, height: 170, transform: "translate(-50%,-50%)", borderRadius: 100, border: `6px solid ${C.red}`, boxShadow: `0 0 26px ${C.red}` }} />
    <div style={{ position: "absolute", left: 450, top: 640, padding: "2px 12px", background: C.red, color: "#fff", fontFamily: FONT_MONO, fontWeight: 700, fontSize: 26 }}>ANAHTARLIK?</div>
    <div style={{ position: "absolute", right: 40, top: 40, padding: "4px 18px", background: C.red, color: "#fff", fontFamily: FONT_MONO, fontWeight: 700, fontSize: 30, letterSpacing: 3 }}>
      ● BİLEKLİK: YOK
    </div>
    <div style={{ position: "absolute", right: 40, top: 150, textAlign: "right", fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 132, lineHeight: 0.98, color: "#fff", ...stroke("#000", 10) }}>
      ONA
      <br />
      <span style={{ color: C.red }}>GÜVENME</span>
    </div>
    <div style={{ position: "absolute", right: 44, top: 430, textAlign: "right", fontFamily: FONT_MONO, fontWeight: 700, fontSize: 34, color: C.cyan, textShadow: "0 0 12px #000" }}>
      4 KİŞİ · 1 YALANCI · SU %52
    </div>
  </AbsoluteFill>
);

export const Kapak: React.FC<z.infer<typeof kapakSchema>> = ({ variant }) => (variant === "a" ? <VariantA /> : <VariantB />);
