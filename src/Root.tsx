import React from "react";
import { Composition } from "remotion";
import { z } from "zod";
import { FPS, HEIGHT, WIDTH } from "./data/scenes";
import { TIMELINE, TOTAL_FRAMES } from "./data/build";
import { SceneBlock, SuYukseliyor } from "./compositions/SuYukseliyor";
import { Kapak, kapakSchema } from "./compositions/Kapak";
import { Fragman, FRAGMAN_DURATION, FRAGMAN_FPS } from "./compositions/Fragman";
import "./theme";

const sahneSchema = z.object({ sceneId: z.string() });
const Sahne: React.FC<z.infer<typeof sahneSchema>> = ({ sceneId }) => {
  const s = TIMELINE.find((x) => x.id === sceneId) ?? TIMELINE[0];
  return <SceneBlock scene={s} />;
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="SuYukseliyor" component={SuYukseliyor} durationInFrames={TOTAL_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
    <Composition
      id="Sahne"
      component={Sahne}
      schema={sahneSchema}
      defaultProps={{ sceneId: "S08" }}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      durationInFrames={60}
      calculateMetadata={({ props }) => ({ durationInFrames: TIMELINE.find((s) => s.id === props.sceneId)?.durationInFrames ?? 60 })}
    />
    {/* YouTube Shorts fragmanı (dikey): npm run shorts */}
    <Composition id="Fragman" component={Fragman} durationInFrames={FRAGMAN_DURATION} fps={FRAGMAN_FPS} width={1080} height={1920} />
    <Composition id="Kapak" component={Kapak} schema={kapakSchema} defaultProps={{ variant: "a" as const }} fps={FPS} width={1280} height={720} durationInFrames={1} />
  </>
);
