import React from "react";
import type { ItemId } from "../data/types";

const S = { fill: "none", stroke: "currentColor", strokeWidth: 3.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const ITEM_LABEL: Record<ItemId, string> = {
  fener: "FENER",
  cekic: "ÇEKİÇ",
  tel: "BAKIR TEL",
  eldiven: "ELDİVEN",
  cakmak: "ÇAKMAK",
  levye: "LEVYE",
};

export const ItemIcon: React.FC<{ id: ItemId; size?: number }> = ({ id, size = 50 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    {id === "fener" && (
      <g {...S}>
        <rect x="10" y="26" width="26" height="12" rx="3" />
        <path d="M36 24 L48 18 L48 46 L36 40 Z" />
        <path d="M52 22 L60 18 M53 32 L61 32 M52 42 L60 46" />
        <path d="M18 26 V22" />
      </g>
    )}
    {id === "cekic" && (
      <g {...S}>
        <path d="M14 16 H40 L44 22 H40 V28 H14 Z" />
        <path d="M26 28 V58" strokeWidth={6} />
      </g>
    )}
    {id === "tel" && (
      <g {...S}>
        <path d="M8 40 C 14 20, 22 20, 24 32 S 34 44, 36 32 S 46 20, 48 32 S 54 44, 58 26" stroke="#ff9e5e" />
        <circle cx="8" cy="40" r="2.5" fill="currentColor" />
      </g>
    )}
    {id === "eldiven" && (
      <g {...S}>
        <path d="M20 58 V36 L14 28 C12 24, 16 21, 19 24 L22 28 V12 C22 8, 27 8, 27 12 V26 V9 C27 5, 32 5, 32 9 V26 V11 C32 7, 37 7, 37 11 V27 V16 C37 12, 42 12, 42 16 V40 C42 48, 38 52, 38 58 Z" />
        <path d="M20 52 H38" />
      </g>
    )}
    {id === "cakmak" && (
      <g {...S}>
        <rect x="20" y="30" width="22" height="28" rx="4" />
        <path d="M24 30 V24 H36 V30" />
        <path d="M31 21 C 26 16, 32 10, 31 4 C 38 10, 38 17, 33 21 Z" stroke="#ffb020" />
      </g>
    )}
    {id === "levye" && (
      <g {...S}>
        <path d="M14 56 L46 12 C 49 8, 56 9, 56 14" strokeWidth={5} />
        <path d="M14 56 L8 52" strokeWidth={5} />
      </g>
    )}
  </svg>
);
