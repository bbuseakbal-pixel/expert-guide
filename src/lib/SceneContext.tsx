import React, { createContext, useContext } from "react";
import { useCurrentFrame } from "remotion";
import { FPS } from "../data/scenes";
import type { TimedScene } from "../data/types";

interface Ctx {
  scene: TimedScene;
  /** sahne içi saniye */
  t: number;
  /** videonun başından saniye */
  g: number;
}
const SceneCtx = createContext<Ctx | null>(null);

export const SceneProvider: React.FC<{ scene: TimedScene; children: React.ReactNode }> = ({ scene, children }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  return <SceneCtx.Provider value={{ scene, t, g: scene.startSecond + t }}>{children}</SceneCtx.Provider>;
};

export const useScene = () => {
  const c = useContext(SceneCtx);
  if (!c) throw new Error("SceneProvider yok");
  return c;
};
