import React from "react";
import { AbsoluteFill, Audio, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { GlitchLayer } from "../components/Glitch";
import { C, FONT_DISPLAY, FONT_MONO, SPEAKER_COLOR } from "../theme";

/**
 * YouTube Shorts fragmanı (1080x1920, 60fps, ~43 sn).
 * Replikler ana videonun işlenmiş kayıtlarından kesildi: public/audio/shorts/.
 * Render: npm run shorts
 */
export const FRAGMAN_FPS = 60;
const W = 1080;
const H = 1920;
const IW = 1376;
const IH = 768;
const s = (sec: number) => Math.round(sec * FRAGMAN_FPS);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// ─── Zaman çizelgesi (sn) ──────────────────────────────────
const T = {
  hook: [0, 5.0],
  team: [5.0, 9.2],
  kerem: [9.2, 13.9],
  deniz: [13.9, 17.4],
  doors: [17.4, 24.8],
  key: [24.8, 29.3],
  ayse: [29.3, 35.2],
  choice: [35.2, 39.2],
  end: [39.2, 43.7],
} as const;
export const FRAGMAN_DURATION = s(T.end[1]);
const len = (k: keyof typeof T) => T[k][1] - T[k][0];

// ─── Ortak parçalar ───────────────────────────────────────
const stroke = (w = 8): React.CSSProperties => ({
  WebkitTextStroke: `${w}px #000`,
  paintOrder: "stroke fill",
  textShadow: "0 6px 0 #000, 0 0 30px rgba(0,0,0,0.9)",
});

const Vignette: React.FC<{ k?: number }> = ({ k = 0.8 }) => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,${k}) 100%)` }} />
);

type Cam = { x: number; y: number; z: number };

/** Fotoğrafı dikey kadrajda gösterir; (x,y) foto içinde normalize odak, z yakınlaştırma. */
const layout = (c: Cam) => {
  const sc = (H / IH) * c.z;
  const w = IW * sc;
  const h = IH * sc;
  const left = Math.min(0, Math.max(W - w, W / 2 - c.x * w));
  const top = Math.min(0, Math.max(H - h, H / 2 - c.y * h));
  return { w, h, left, top };
};
const toScreen = (c: Cam, px: number, py: number) => {
  const l = layout(c);
  return { x: l.left + px * l.w, y: l.top + py * l.h };
};
const lerpCam = (a: Cam, b: Cam, k: number): Cam => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });

const useCam = (from: Cam, to: Cam, dur: number) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [0, s(dur)], [0, 1], clamp);
  return lerpCam(from, to, 1 - Math.pow(1 - k, 2));
};

const Photo: React.FC<{ name: string; cam: Cam; dark?: number; css?: string }> = ({ name, cam, dark = 0.25, css = "" }) => {
  const l = layout(cam);
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      <Img src={staticFile(`images/${name}.jpg`)} style={{ position: "absolute", left: l.left, top: l.top, width: l.w, height: l.h, filter: `contrast(1.1) ${css}` }} />
      <AbsoluteFill style={{ background: `rgba(0,0,0,${dark})` }} />
    </AbsoluteFill>
  );
};

/** Hedef halkası + etiket. */
const Marker: React.FC<{ cam: Cam; px: number; py: number; label: string; color: string; delay?: number; r?: number; side?: "left" | "right" }> = ({ cam, px, py, label, color, delay = 0, r = 90, side = "right" }) => {
  const f = useCurrentFrame() - delay;
  if (f < 0) return null;
  const k = interpolate(f, [0, 14], [0, 1], clamp);
  const p = toScreen(cam, px, py);
  const rr = r * (1.6 - 0.6 * k);
  return (
    <>
      <div style={{ position: "absolute", left: p.x - rr, top: p.y - rr, width: rr * 2, height: rr * 2, borderRadius: rr, border: `7px solid ${color}`, boxShadow: `0 0 30px ${color}`, opacity: k }} />
      <div
        style={{
          position: "absolute",
          top: p.y + r + 16,
          ...(side === "right" ? { left: Math.max(30, Math.min(W - 520, p.x - 60)) } : { right: Math.max(30, W - p.x - 60) }),
          padding: "4px 16px",
          background: color,
          color: "#000",
          fontFamily: FONT_MONO,
          fontWeight: 700,
          fontSize: 44,
          opacity: k,
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </div>
    </>
  );
};

/** Ortada beliren büyük yazı (yay efektiyle). */
const Big: React.FC<{ children: React.ReactNode; y: number; size?: number; color?: string; delay?: number }> = ({ children, y, size = 120, color = "#fff", delay = 0 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = spring({ frame: f - delay, fps, config: { damping: 12, stiffness: 180 } });
  if (f < delay) return null;
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top: y, textAlign: "center", fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: size, lineHeight: 1.02, color, transform: `scale(${0.6 + 0.4 * k})`, opacity: k, ...stroke(size > 90 ? 10 : 7) }}>
      {children}
    </div>
  );
};

/** Altyazı (Shorts'ta çoğu kişi sessiz izler). */
const Caption: React.FC<{ text: string; speaker?: string; y?: number }> = ({ text, speaker, y = 1360 }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 6], [0, 1], clamp);
  const color = speaker ? SPEAKER_COLOR[speaker] ?? "#fff" : "#fff";
  return (
    <div style={{ position: "absolute", left: 60, right: 60, top: y, textAlign: "center", opacity: o }}>
      {speaker && speaker !== "ANLATICI" ? <div style={{ fontFamily: FONT_MONO, fontWeight: 700, fontSize: 34, color, marginBottom: 8, ...stroke(5) }}>{speaker}</div> : null}
      <span
        style={{
          display: "inline",
          fontFamily: FONT_DISPLAY,
          fontWeight: 700,
          fontSize: 58,
          lineHeight: 1.35,
          color: speaker === "ANLATICI" || !speaker ? "#fff" : color,
          background: "rgba(0,0,0,0.72)",
          padding: "4px 18px",
          boxDecorationBreak: "clone",
          WebkitBoxDecorationBreak: "clone",
        }}
      >
        {text}
      </span>
    </div>
  );
};

const Line: React.FC<{ at: number; file: string; text: string; dur: number; speaker?: string; y?: number; vol?: number }> = ({ at, file, text, dur, speaker, y, vol = 1 }) => (
  <Sequence from={s(at)} durationInFrames={s(dur + 0.2)} layout="none">
    <Audio src={staticFile(`audio/shorts/${file}.wav`)} volume={vol} />
    <Caption text={text} speaker={speaker} y={y} />
  </Sequence>
);

const Sfx: React.FC<{ at: number; name: string; vol?: number; dur?: number }> = ({ at, name, vol = 0.7, dur = 6 }) => (
  <Sequence from={s(at)} durationInFrames={s(dur)} layout="none">
    <Audio src={staticFile(`audio/sfx/${name}.wav`)} volume={vol} />
  </Sequence>
);

/** Üst bant: başlık + su yüzdesi (tüm fragman boyunca yükselir). */
const TopBar: React.FC<{ label: string; color?: string }> = ({ label, color = C.cyan }) => {
  const f = useCurrentFrame();
  const blink = Math.floor(f / 30) % 2 === 0;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 230, padding: "80px 50px 0", display: "flex", justifyContent: "space-between", fontFamily: FONT_MONO, fontWeight: 700, background: "linear-gradient(rgba(0,0,0,0.85), transparent)" }}>
      <div style={{ fontSize: 40, color, letterSpacing: 3 }}>
        <span style={{ color: C.red, opacity: blink ? 1 : 0.2 }}>● </span>
        {label}
      </div>
    </div>
  );
};

/** Sağ kenarda su göstergesi (global zamana göre). */
const WaterGauge: React.FC = () => {
  const f = useCurrentFrame();
  const v = Math.round(interpolate(f, [0, s(T.choice[1])], [18, 52], clamp));
  const hH = 620;
  return (
    <div style={{ position: "absolute", right: 40, top: 250, width: 64, height: hH, border: `4px solid ${C.cyan}`, borderRadius: 10, background: "rgba(0,0,0,0.55)", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${v}%`, background: `linear-gradient(${C.water}, #0b4f9c)`, boxShadow: `0 0 24px ${C.water}` }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: `calc(${v}% + 6px)`, textAlign: "center", fontFamily: FONT_MONO, fontWeight: 700, fontSize: 22, color: C.cyan }}>%{v}</div>
    </div>
  );
};

/** Alt kenardan yükselen su tonu. */
const WaterTint: React.FC<{ level?: number }> = ({ level = 0.25 }) => {
  const f = useCurrentFrame();
  const wob = Math.sin(f / 18) * 10;
  return <AbsoluteFill style={{ background: `linear-gradient(transparent ${100 - level * 100 - 8 + wob / 10}%, rgba(30,120,220,0.35) ${100 - level * 100}%, rgba(5,30,70,0.8) 100%)` }} />;
};

const Glitch: React.FC<{ len?: number; seed: string }> = ({ len: l = 0.2, seed }) => {
  const t = useCurrentFrame() / FRAGMAN_FPS;
  return <GlitchLayer amount={t < l ? 1 - t / l : 0} seed={seed} />;
};

// ─── Sahneler ─────────────────────────────────────────────
const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FRAGMAN_FPS;
  const cam = useCam({ x: 0.5, y: 0.5, z: 1.05 }, { x: 0.52, y: 0.55, z: 1.25 }, len("hook"));
  const red = 0.3 + 0.3 * Math.max(0, Math.sin(t * 8));
  return (
    <AbsoluteFill>
      <Photo name="pompa_dairesi" cam={cam} dark={0.45} />
      <AbsoluteFill style={{ background: C.red, mixBlendMode: "multiply", opacity: red }} />
      <WaterTint level={0.2} />
      <Vignette k={0.9} />
      <TopBar label="TAŞKIN PROTOKOLÜ" color={C.red} />
      <Big y={480} size={128} delay={6}>
        SU
        <br />
        <span style={{ color: C.cyan }}>YÜKSELİYOR</span>
      </Big>
      <Big y={880} size={110} color={C.amber} delay={s(2.6)}>
        40 DAKİKA
      </Big>
      <Glitch len={0.3} seed="fr-hook" />
    </AbsoluteFill>
  );
};

const Team: React.FC = () => {
  const cam = useCam({ x: 0.5, y: 0.45, z: 1.0 }, { x: 0.5, y: 0.42, z: 1.12 }, len("team"));
  return (
    <AbsoluteFill>
      <Photo name="ekip" cam={cam} dark={0.2} />
      <WaterTint level={0.22} />
      <Vignette k={0.7} />
      <TopBar label="BİLEKLİK · 4" />
      <Big y={300} size={120} delay={10}>
        4 KİŞİ
        <br />
        <span style={{ color: C.amber }}>1 SENSİN</span>
      </Big>
      <Glitch seed="fr-team" />
    </AbsoluteFill>
  );
};

const Kerem: React.FC = () => {
  const from = { x: 0.47, y: 0.45, z: 1.0 };
  const to = { x: 0.48, y: 0.6, z: 1.35 };
  const cam = useCam(from, to, len("kerem"));
  return (
    <AbsoluteFill>
      <Photo name="kerem" cam={cam} dark={0.15} />
      <Vignette k={0.7} />
      <TopBar label="KEREM · 45 · “ESKİ POLİS”" color={SPEAKER_COLOR.KEREM} />
      <Marker cam={cam} px={0.455} py={0.66} label="BİLEKLİK YOK" color={C.red} delay={s(2.3)} r={95} />
      <Glitch seed="fr-kerem" />
    </AbsoluteFill>
  );
};

const Deniz: React.FC = () => {
  const cam = useCam({ x: 0.55, y: 0.45, z: 1.0 }, { x: 0.57, y: 0.4, z: 1.15 }, len("deniz"));
  return (
    <AbsoluteFill>
      <Photo name="deniz" cam={cam} dark={0.15} />
      <Vignette k={0.7} />
      <TopBar label="DENİZ · 32 · TEKNİSYEN" color={SPEAKER_COLOR.DENİZ} />
      <Big y={330} size={100} delay={s(1.6)}>
        BURAYI
        <br />
        <span style={{ color: C.amber }}>NEREDEN BİLİYOR?</span>
      </Big>
      <Glitch seed="fr-deniz" />
    </AbsoluteFill>
  );
};

const DOOR_A = { px: 0.415, py: 0.47 };
const DOOR_B = { px: 0.578, py: 0.5 };

const Doors: React.FC = () => {
  const cam = useCam({ x: 0.5, y: 0.5, z: 1.0 }, { x: 0.5, y: 0.5, z: 1.12 }, len("doors"));
  return (
    <AbsoluteFill>
      <Photo name="koridor_iki_kapi" cam={cam} dark={0.05} css="brightness(1.15)" />
      <WaterTint level={0.3} />
      <Vignette k={0.65} />
      <TopBar label="BÖLÜM 3 · İKİ KAPI" color={C.amber} />
      <Marker cam={cam} {...DOOR_A} label="A" color={C.green} delay={s(0.8)} r={110} side="left" />
      <Marker cam={cam} {...DOOR_B} label="B" color={C.amber} delay={s(4.4)} r={110} />
      <Glitch seed="fr-doors" />
    </AbsoluteFill>
  );
};

const Key: React.FC = () => {
  const cam = useCam({ x: 0.43, y: 0.5, z: 1.3 }, { x: 0.43, y: 0.52, z: 1.7 }, len("key"));
  return (
    <AbsoluteFill>
      <Photo name="koridor_iki_kapi" cam={cam} dark={0.05} css="brightness(1.15)" />
      <WaterTint level={0.32} />
      <Vignette k={0.65} />
      <TopBar label="KAPI A · ACİL ÇIKIŞ" color={C.green} />
      <Marker cam={cam} px={0.457} py={0.53} label="ANAHTAR UYUYOR" color={C.red} delay={s(1.0)} r={70} side="left" />
      <Big y={330} size={86} delay={s(2.6)}>
        NEDEN ONDA
        <br />
        <span style={{ color: C.red }}>ANAHTAR VAR?</span>
      </Big>
      <Glitch seed="fr-key" />
    </AbsoluteFill>
  );
};

const Ayse: React.FC = () => {
  const f = useCurrentFrame();
  const swap = s(2.4);
  const camA = useCam({ x: 0.55, y: 0.5, z: 1.05 }, { x: 0.56, y: 0.55, z: 1.25 }, 2.4);
  const camB = { x: 0.58, y: 0.5, z: 1.3 + (f - swap) / s(10) };
  return (
    <AbsoluteFill>
      {f < swap ? (
        <>
          <Photo name="ayse" cam={camA} dark={0.15} />
          <Vignette k={0.7} />
          <TopBar label="AYŞE · 19 · ÖĞRENCİ" color={SPEAKER_COLOR.AYŞE} />
          <Marker cam={camA} px={0.57} py={0.59} label="ÇAKMAK" color={C.amber} delay={s(0.6)} r={70} />
        </>
      ) : (
        <Sequence from={swap} layout="none">
          <Photo name="koridor_iki_kapi" cam={camB} dark={0.05} css="brightness(1.15)" />
          <WaterTint level={0.34} />
          <Vignette k={0.65} />
          <TopBar label="HAVA AKIMI →" color={C.cyan} />
          <Marker cam={camB} {...DOOR_B} label="ALEV B'YE EĞİLİYOR" color={C.cyan} delay={s(0.3)} r={120} side="left" />
          <Glitch seed="fr-ayse2" len={0.15} />
        </Sequence>
      )}
      <Glitch seed="fr-ayse" />
    </AbsoluteFill>
  );
};

const Choice: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FRAGMAN_FPS;
  const left = Math.max(1, 3 - Math.floor(t * 0.9));
  const boxH = H / 2 - 10;
  const half = (name: string, letter: string, color: string, px: number, py: number, top: number) => {
    const sc = (boxH * 1.5) / IH;
    const w = IW * sc;
    const h = IH * sc;
    return (
      <div style={{ position: "absolute", left: 0, right: 0, top, height: boxH, overflow: "hidden", border: `5px solid ${color}`, boxSizing: "border-box" }}>
        <Img src={staticFile(`images/${name}.jpg`)} style={{ position: "absolute", left: W / 2 - px * w, top: boxH / 2 - py * h, width: w, height: h, filter: "contrast(1.1) brightness(1.15)", transform: `scale(${1 + t * 0.03})` }} />
        <AbsoluteFill style={{ background: "rgba(0,0,0,0.2)" }} />
        <div style={{ position: "absolute", left: 50, top: top === 0 ? 200 : 30, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 220, color, ...stroke(10) }}>{letter}</div>
      </div>
    );
  };
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {half("koridor_iki_kapi", "A", C.green, DOOR_A.px, DOOR_A.py, 0)}
      {half("koridor_iki_kapi", "B", C.amber, DOOR_B.px, DOOR_B.py, H / 2 + 10)}
      <Big y={770} size={150}>
        <span style={{ color: C.green }}>A</span> MI, <span style={{ color: C.amber }}>B</span> Mİ?
      </Big>
      <div style={{ position: "absolute", right: 70, top: 1120, fontFamily: FONT_MONO, fontWeight: 700, fontSize: 200, color: C.red, ...stroke(8) }}>{left}</div>
      <Glitch seed="fr-choice" len={0.25} />
    </AbsoluteFill>
  );
};

const EndCard: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FRAGMAN_FPS;
  const beat = 1 + 0.06 * Math.max(0, Math.sin(t * 6));
  const cam = { x: 0.5, y: 0.45, z: 1.0 };
  return (
    <AbsoluteFill style={{ background: "#020504" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 900, overflow: "hidden", opacity: 0.6 }}>
        <Photo name="ekip" cam={cam} dark={0.3} />
      </div>
      <AbsoluteFill style={{ background: "linear-gradient(transparent 25%, #020504 47%)" }} />
      <Big y={300} size={70} color={C.red}>
        ● DOĞRU KAPI HANGİSİ?
      </Big>
      <Big y={830} size={112} delay={4}>
        CEVAP
        <br />
        <span style={{ color: C.amber }}>TAM VİDEODA</span>
      </Big>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1170, textAlign: "center", fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 50, color: C.white, lineHeight: 1.25 }}>
        Su Yükseliyor:
        <br />
        Dört Kişiden Biri Sensin
      </div>
      <div style={{ position: "absolute", left: "50%", top: 1350, transform: `translateX(-50%) scale(${beat})`, padding: "14px 44px", background: C.red, color: "#fff", fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 60, whiteSpace: "nowrap", boxShadow: `0 0 40px ${C.red}88` }}>
        ▶ KANALDA İZLE
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1500, textAlign: "center", fontFamily: FONT_MONO, fontWeight: 700, fontSize: 40, color: C.green, letterSpacing: 2 }}>Ya Olsaydı?</div>
    </AbsoluteFill>
  );
};

// ─── Kurgu ────────────────────────────────────────────────
const Seq: React.FC<{ k: keyof typeof T; children: React.ReactNode }> = ({ k, children }) => (
  <Sequence from={s(T[k][0])} durationInFrames={s(len(k))}>
    {children}
  </Sequence>
);

export const Fragman: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <Seq k="hook"><Hook /></Seq>
    <Seq k="team"><Team /></Seq>
    <Seq k="kerem"><Kerem /></Seq>
    <Seq k="deniz"><Deniz /></Seq>
    <Seq k="doors"><Doors /></Seq>
    <Seq k="key"><Key /></Seq>
    <Seq k="ayse"><Ayse /></Seq>
    <Seq k="choice"><Choice /></Seq>
    <Seq k="end"><EndCard /></Seq>
    <Sequence from={0} durationInFrames={s(T.choice[0])} layout="none">
      <WaterGauge />
    </Sequence>

    {/* Müzik */}
    <Sequence from={0} durationInFrames={s(T.choice[0])} layout="none">
      <Audio src={staticFile("audio/music/pulse_tension.mp3")} volume={(f) => 0.4 * interpolate(f, [0, 20, s(T.choice[0]) - 15, s(T.choice[0])], [0, 1, 1, 0], clamp)} />
    </Sequence>
    <Sequence from={s(T.end[0])} durationInFrames={s(len("end"))} layout="none">
      <Audio src={staticFile("audio/music/sim_dread.mp3")} volume={(f) => 0.45 * interpolate(f, [0, 20, s(len("end")) - 40, s(len("end"))], [0, 1, 1, 0], clamp)} />
    </Sequence>

    {/* Efektler */}
    <Sfx at={0} name="glitch_hard" vol={0.6} />
    <Sfx at={0.05} name="alarm_two_tone" vol={0.35} dur={4.6} />
    <Sfx at={0.1} name="sub_hit" vol={0.8} />
    <Sfx at={2.7} name="sub_hit" vol={0.7} />
    <Sfx at={0} name="water_rise" vol={0.35} dur={T.choice[0]} />
    <Sfx at={T.team[0]} name="splash_steps" vol={0.5} />
    <Sfx at={T.kerem[0] + 2.3} name="trust_down" vol={0.6} />
    <Sfx at={T.deniz[0] + 1.6} name="trust_down" vol={0.5} />
    <Sfx at={T.doors[0] + 0.8} name="ui_blip" vol={0.6} />
    <Sfx at={T.doors[0] + 4.4} name="ui_blip" vol={0.6} />
    <Sfx at={T.key[0] + 0.6} name="keys_jingle" vol={0.7} />
    <Sfx at={T.key[0] + 1.0} name="key_turn" vol={0.8} />
    <Sfx at={T.ayse[0] - 0.15} name="lighter_flick" vol={0.9} />
    <Sfx at={T.ayse[0] + 2.4} name="wind_loop" vol={0.35} dur={3.4} />
    <Sfx at={T.choice[0]} name="heartbeat_fast" vol={0.6} dur={4} />
    {[0.4, 1.5, 2.6, 3.7].map((d) => (
      <Sfx key={d} at={T.choice[0] + d} name="clock_tick" vol={0.85} dur={0.5} />
    ))}
    <Sfx at={T.end[0]} name="sub_hit" vol={0.8} />
    <Sfx at={T.end[0]} name="glitch_hard" vol={0.4} />

    {/* Replikler */}
    <Line at={0.3} file="a_protokol" speaker="SİSTEM" text="Taşkın protokolü başlatıldı. Tahmini dolum süresi: kırk dakika." dur={4.43} />
    <Line at={T.team[0] + 0.2} file="b_uc_yabanci" speaker="ANLATICI" text="Ve karşında, senin gibi uyanmış üç yabancı." dur={3.86} />
    <Line at={T.kerem[0] + 0.1} file="c_takip" speaker="KEREM" text="Beni takip edin, hepimizi çıkaracağım." dur={2.05} />
    <Line at={T.kerem[0] + 2.3} file="d_bant_yok" speaker="ANLATICI" text="Bileğine bak: bant yok." dur={2.15} />
    <Line at={T.deniz[0] + 0.1} file="e_plan" speaker="ANLATICI" text="Burayı ilk kez görüyor ama sanki planını ezbere biliyor." dur={3.3} />
    <Line at={T.doors[0] + 0.1} file="f_iki_kapi" speaker="ANLATICI" text="Solda A: tertemiz, yeşil ışıklı bir acil çıkış. Sağda B: paslı, eski bir servis kapısı." dur={7.18} />
    <Line at={T.key[0] + 0.1} file="g_anahtar" speaker="KEREM" text="Bakın! Anahtarlıktaki anahtar A'ya uyuyor. Acil çıkış bu. Hadi!" dur={4.34} />
    <Line at={T.ayse[0] + 0.1} file="h_cakmak" speaker="AYŞE" text="Durun! Çakmağın alevine bakın… sağa, B'ye doğru eğiliyor. Hava oradan geliyor." dur={5.67} />
    <Line at={T.choice[0] + 0.2} file="i_durdur" speaker="ANLATICI" text="Videoyu şimdi durdur. A mı, B mi?" dur={3.3} y={1480} />
  </AbsoluteFill>
);
