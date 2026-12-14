import React from "react";
import { AbsoluteFill, random, useCurrentFrame } from "remotion";

/** Yatay kayma bantları + RGB ayrışması + statik blokları. amount 0–1. */
export const GlitchLayer: React.FC<{ amount: number; seed?: string; staticNoise?: boolean }> = ({ amount, seed = "g", staticNoise = true }) => {
  const frame = useCurrentFrame();
  if (amount <= 0.01) return null;
  const bands = Math.ceil(4 + amount * 10);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      {staticNoise ? (
        <AbsoluteFill style={{ opacity: Math.min(0.9, amount * 0.9) }}>
          <svg width="100%" height="100%" viewBox="0 0 320 180" preserveAspectRatio="none">
            <filter id={`static-${seed}`}>
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={(frame * 7) % 211} />
              <feColorMatrix type="saturate" values="0" />
              <feComponentTransfer>
                <feFuncA type="discrete" tableValues="0 1 1" />
              </feComponentTransfer>
            </filter>
            <rect width="320" height="180" filter={`url(#static-${seed})`} />
          </svg>
        </AbsoluteFill>
      ) : null}
      {Array.from({ length: bands }).map((_, i) => {
        const r = (k: string) => random(`${seed}-${frame}-${i}-${k}`);
        const top = r("y") * 100;
        const h = 1 + r("h") * 7 * amount;
        const dx = (r("x") - 0.5) * 140 * amount;
        const color = r("c") > 0.5 ? "rgba(255,0,80,0.35)" : "rgba(0,255,230,0.35)";
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: dx,
              right: -dx,
              top: `${top}%`,
              height: `${h}%`,
              background: color,
              mixBlendMode: "screen",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
