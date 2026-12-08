import { makeConfig } from "@remotion/eslint-config-flat";

// Frame-driven rule (SPEC §4): every pixel of frame N must be a pure function of N.
// `scripts/check-frame-driven.ts` is the hard CI gate; these rules give the same
// feedback inside the editor.
const frameDrivenRules = {
  "no-restricted-imports": [
    "error",
    {
      paths: [
        {
          name: "@react-three/fiber",
          importNames: ["useFrame"],
          message:
            "useFrame() is not frame-driven. Use useCurrentFrame() + interpolate() (SPEC §4).",
        },
        {
          name: "@react-three/rapier",
          message:
            "Live physics is banned at render time. Bake with `npm run bake` (SPEC §4).",
        },
      ],
    },
  ],
  // Math.random() is already covered by @remotion/deterministic-randomness.
  "no-restricted-syntax": [
    "error",
    {
      selector:
        "CallExpression[callee.object.name='Date'][callee.property.name='now']",
      message:
        "Date.now() is banned in render code. Derive time from useCurrentFrame().",
    },
    {
      selector:
        "CallExpression[callee.object.name='performance'][callee.property.name='now']",
      message:
        "performance.now() is banned in render code. Derive time from useCurrentFrame().",
    },
    {
      selector: "CallExpression[callee.name='requestAnimationFrame']",
      message:
        "requestAnimationFrame is banned in render code. Derive time from useCurrentFrame().",
    },
  ],
};

export default [
  { ignores: ["node_modules/**", "out/**", "projects/**", "build/**"] },
  ...makeConfig({ remotionDir: "remotion/src/**" }),
  {
    files: ["remotion/src/**/*.{ts,tsx}"],
    rules: frameDrivenRules,
  },
];
