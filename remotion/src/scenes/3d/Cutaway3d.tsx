import type { TemplateProps } from "../SceneShell";
import { Scene3dShell } from "./Scene3d";

/** Cutaway (SPEC §8): a clipping plane slides through the subject to show the inside. */
export const Cutaway3d: React.FC<TemplateProps<"cutaway3d">> = (props) => (
  <Scene3dShell {...props} />
);
