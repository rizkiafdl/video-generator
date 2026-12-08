import type { TemplateProps } from "../SceneShell";
import { Scene3dShell } from "./Scene3d";

/** Exploded view (SPEC §8): parts slide apart along their own axes (`env.explode`). */
export const Exploded3d: React.FC<TemplateProps<"exploded3d">> = (props) => (
  <Scene3dShell {...props} />
);
