import type { TemplateProps } from "../SceneShell";
import { Scene3dShell } from "./Scene3d";

/** Orbit reveal (SPEC §8): the camera circles the subject. */
export const OrbitReveal: React.FC<TemplateProps<"orbitReveal">> = (props) => (
  <Scene3dShell {...props} />
);
