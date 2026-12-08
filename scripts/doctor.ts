/**
 * npm run doctor — checks the local toolchain. Required items exit 1; optional items warn.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadEnv, ROOT } from "./lib/remotion";

loadEnv();

type Check = {
  name: string;
  ok: boolean;
  detail: string;
  hint: string;
  required: boolean;
};

const firstLine = (cmd: string, args: string[]) => {
  const res = spawnSync(cmd, args, { encoding: "utf8" });
  return res.status === 0 ? res.stdout.split("\n")[0] : "";
};

const [major, minor] = process.versions.node.split(".").map(Number);
const ffmpeg = firstLine("ffmpeg", ["-version"]);
const ffprobe = firstLine("ffprobe", ["-version"]);

const checks: Check[] = [
  {
    name: "node",
    ok:
      major >= 24 ||
      (major === 22 && minor >= 13) ||
      (major === 20 && minor >= 19),
    detail: process.version,
    hint: `${process.version} is too old; use the version in .nvmrc`,
    required: true,
  },
  {
    name: "node_modules",
    ok: fs.existsSync(path.join(ROOT, "node_modules/remotion")),
    detail: "installed",
    hint: "run `npm ci`",
    required: true,
  },
  {
    name: "ffmpeg",
    ok: !!ffmpeg,
    detail: ffmpeg,
    hint: "not on PATH (brew install ffmpeg)",
    required: true,
  },
  {
    name: "ffprobe",
    ok: !!ffprobe,
    detail: ffprobe,
    hint: "not on PATH (ships with ffmpeg)",
    required: true,
  },
  {
    name: ".env",
    ok: fs.existsSync(path.join(ROOT, ".env")),
    detail: "present",
    hint: "cp .env.example .env (needed for npm run audio)",
    required: false,
  },
  {
    name: "ELEVENLABS_API_KEY",
    ok: !!process.env.ELEVENLABS_API_KEY,
    detail: "set",
    hint: "set it in .env (needed for npm run audio)",
    required: false,
  },
];

for (const c of checks) {
  const mark = c.ok ? "✓" : c.required ? "✗" : "!";
  console.log(`${mark} ${c.name.padEnd(20)} ${c.ok ? c.detail : c.hint}`);
}
process.exit(checks.some((c) => c.required && !c.ok) ? 1 : 0);
