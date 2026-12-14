import React from "react";
import { interpolate } from "remotion";
import { useScene } from "../lib/SceneContext";
import { itemsAt, leftAt, revealed, trustAt, waterAt } from "../lib/hud";
import { C, FONT_DISPLAY, FONT_MONO, MATES } from "../theme";
import { ITEM_LABEL, ItemIcon } from "./Icons";
import type { ItemId } from "../data/types";

const panel: React.CSSProperties = {
  position: "absolute",
  background: C.panel,
  border: `2px solid ${C.panelBorder}`,
  borderRadius: 10,
  fontFamily: FONT_MONO,
  color: C.white,
};

export const waterColor = (w: number) => (w < 40 ? C.cyan : w < 70 ? C.amber : C.red);

const WaterGauge: React.FC = () => {
  const { g } = useScene();
  const w = waterAt(g);
  const col = waterColor(w);
  const blink = w >= 70 && Math.floor(g * 2.5) % 2 === 0;
  return (
    <div style={{ ...panel, left: 36, top: 32, width: 300, height: 150, padding: "14px 18px", display: "flex", gap: 18, borderColor: w >= 70 ? `${C.red}aa` : C.panelBorder }}>
      <div style={{ position: "relative", width: 34, height: 118, border: `2px solid ${col}88`, borderRadius: 17, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${w}%`, background: `linear-gradient(180deg, ${col}, ${C.water}88)` }} />
        {[25, 50, 75].map((k) => (
          <div key={k} style={{ position: "absolute", left: 0, width: 10, bottom: `${k}%`, height: 2, background: "rgba(255,255,255,0.4)" }} />
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ fontSize: 20, letterSpacing: 3, color: C.dim }}>SU SEVİYESİ</div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 64, lineHeight: 1, color: col, textShadow: `0 0 18px ${col}66` }}>
          %{Math.round(w)}
        </div>
        <div style={{ fontSize: 18, letterSpacing: 2, color: blink ? C.red : C.dim }}>▲ YÜKSELİYOR</div>
      </div>
    </div>
  );
};

const TeamPanel: React.FC = () => {
  const { g } = useScene();
  return (
    <div style={{ ...panel, right: 36, top: 32, width: 350, padding: "14px 18px" }}>
      <div style={{ fontSize: 20, letterSpacing: 3, color: C.dim, display: "flex", justifyContent: "space-between" }}>
        <span>EKİP</span>
        <span>GÜVEN</span>
      </div>
      <Row name="SEN" band="4" color={C.green} you />
      {MATES.map((m) => {
        const shown = revealed(m.id, g);
        const tr = trustAt(m.id, g);
        const left = leftAt(m.id, g);
        const reasonOp = tr.reason?.text
          ? interpolate(g, [tr.reason.t, tr.reason.t + 0.2, tr.reason.t + 2.6, tr.reason.t + 3], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
          : 0;
        return (
          <Row
            key={m.id}
            name={shown ? m.name : "???"}
            band={shown ? m.band : "?"}
            color={m.color}
            trust={shown ? tr.value : null}
            status={left ? (left.sim ? "DIŞARIDA" : "AYRILDI") : null}
            reason={reasonOp > 0 && tr.reason ? { text: tr.reason.text, down: tr.reason.down, op: reasonOp } : null}
          />
        );
      })}
    </div>
  );
};

const Row: React.FC<{
  name: string;
  band: string;
  color: string;
  you?: boolean;
  trust?: number | null;
  status?: string | null;
  reason?: { text: string; down: boolean; op: number } | null;
}> = ({ name, band, color, you, trust, status, reason }) => {
  const tcol = trust == null ? C.dim : trust < 30 ? C.red : trust < 55 ? C.amber : C.green;
  return (
    <div style={{ position: "relative", marginTop: 12, opacity: status === "AYRILDI" ? 0.55 : 1 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div
          style={{
            width: 36,
            height: 28,
            borderRadius: 6,
            border: `2px solid ${band === "—" ? C.red : color}`,
            color: band === "—" ? C.red : color,
            fontSize: 18,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {band}
        </div>
        <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 26, color, width: 92, textDecoration: status === "AYRILDI" ? "line-through" : "none" }}>{name}</div>
        {you ? (
          <div style={{ fontSize: 16, color: C.dim, letterSpacing: 2 }}>KAFA KAMERASI</div>
        ) : status ? (
          <div style={{ fontSize: 18, fontWeight: 700, color: C.red, letterSpacing: 2 }}>{status}</div>
        ) : (
          <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ flex: 1, height: 12, borderRadius: 6, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
              <div style={{ width: `${trust ?? 0}%`, height: "100%", background: tcol, boxShadow: `0 0 10px ${tcol}` }} />
            </div>
            <div style={{ width: 40, textAlign: "right", fontSize: 18, color: tcol }}>{trust == null ? "--" : Math.round(trust)}</div>
          </div>
        )}
      </div>
      {reason ? (
        <div
          style={{
            position: "absolute",
            right: "100%",
            top: 0,
            marginRight: 28,
            whiteSpace: "nowrap",
            padding: "4px 12px",
            background: "rgba(0,0,0,0.85)",
            border: `2px solid ${reason.down ? C.red : C.green}`,
            color: reason.down ? C.red : C.green,
            fontSize: 20,
            fontWeight: 700,
            opacity: reason.op,
          }}
        >
          {reason.down ? "▼" : "▲"} {reason.text.toLocaleUpperCase("tr-TR")}
        </div>
      ) : null}
    </div>
  );
};

const SLOTS: ItemId[] = ["fener", "cekic", "tel", "eldiven", "cakmak", "levye"];

const Inventory: React.FC = () => {
  const { g } = useScene();
  const items = itemsAt(g);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 26, display: "flex", justifyContent: "center", gap: 12 }}>
      {SLOTS.map((_, i) => {
        const it = items[i];
        const age = it ? g - it.t : 0;
        const glow = it ? interpolate(age, [0, 0.2, 1.6], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
        const pop = it ? interpolate(age, [0, 0.15, 0.35], [0.4, 1.2, 1], { extrapolateRight: "clamp" }) : 1;
        return (
          <div
            key={i}
            style={{
              width: 96,
              height: 96,
              borderRadius: 10,
              background: "rgba(4,12,16,0.72)",
              border: it ? `2px solid ${glow > 0 ? C.amber : C.panelBorder}` : "2px dashed rgba(255,255,255,0.18)",
              boxShadow: glow > 0 ? `0 0 ${30 * glow}px ${C.amber}` : "none",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              color: it ? C.white : "transparent",
              transform: `scale(${pop})`,
            }}
          >
            {it ? (
              <>
                <ItemIcon id={it.id} size={52} />
                <div style={{ fontFamily: FONT_MONO, fontSize: 13, letterSpacing: 1, marginTop: 2, color: glow > 0.1 ? C.amber : C.dim }}>{ITEM_LABEL[it.id]}</div>
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

export const Hud: React.FC = () => (
  <>
    <WaterGauge />
    <TeamPanel />
    <Inventory />
  </>
);
