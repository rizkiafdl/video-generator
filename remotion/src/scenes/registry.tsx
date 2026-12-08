import type { Scene } from "../schema/storyboard";
import type { SceneTiming } from "../timing";
import { CrossSection } from "./2d/CrossSection";
import { Exploded2d } from "./2d/Exploded2d";
import { LabelCallout } from "./2d/LabelCallout";
import { Outro } from "./2d/Outro";
import { Particles } from "./2d/Particles";
import { TitleHook } from "./2d/TitleHook";
import { ZoomIn } from "./2d/ZoomIn";
import { Cutaway3d } from "./3d/Cutaway3d";
import { Exploded3d } from "./3d/Exploded3d";
import { OrbitReveal } from "./3d/OrbitReveal";
import { PhysicsDrop } from "./3d/PhysicsDrop";

/** Renders a scene with its template (SPEC §8). */
export const SceneRenderer: React.FC<{ scene: Scene; timing: SceneTiming }> = ({
  scene,
  timing,
}) => {
  switch (scene.template) {
    case "titleHook":
      return <TitleHook scene={scene} timing={timing} />;
    case "crossSection":
      return <CrossSection scene={scene} timing={timing} />;
    case "zoomIn":
      return <ZoomIn scene={scene} timing={timing} />;
    case "labelCallout":
      return <LabelCallout scene={scene} timing={timing} />;
    case "exploded2d":
      return <Exploded2d scene={scene} timing={timing} />;
    case "particles":
      return <Particles scene={scene} timing={timing} />;
    case "outro":
      return <Outro scene={scene} timing={timing} />;
    case "cutaway3d":
      return <Cutaway3d scene={scene} timing={timing} />;
    case "exploded3d":
      return <Exploded3d scene={scene} timing={timing} />;
    case "orbitReveal":
      return <OrbitReveal scene={scene} timing={timing} />;
    case "physicsDrop":
      return <PhysicsDrop scene={scene} timing={timing} />;
  }
};
