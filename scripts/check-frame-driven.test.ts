import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { scan } from "./check-frame-driven";

const withTempSource = (code: string, fn: (dir: string) => void) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bitreel-frame-"));
  try {
    fs.writeFileSync(path.join(dir, "Scene.tsx"), code);
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

test("flags useFrame(", () => {
  withTempSource("useFrame((s) => { mesh.rotation.y += 0.01 });\n", (dir) => {
    const v = scan(dir);
    assert.equal(v.length, 1);
    assert.equal(v[0].line, 1);
  });
});

test("flags every banned call", () => {
  const code = [
    "const a = Math.random();",
    "const b = Date.now();",
    "const c = performance.now();",
    "requestAnimationFrame(tick);",
  ].join("\n");
  withTempSource(code, (dir) => assert.equal(scan(dir).length, 4));
});

test("passes frame-driven code", () => {
  const code =
    "const frame = useCurrentFrame();\nconst x = interpolate(frame, [0, 30], [0, 1]);\n";
  withTempSource(code, (dir) => assert.equal(scan(dir).length, 0));
});

test("CLI exits 1 on a violation", () => {
  withTempSource("useFrame(() => {});\n", (dir) => {
    const script = path.join(import.meta.dirname, "check-frame-driven.ts");
    const res = spawnSync(process.execPath, ["--import", "tsx", script, dir], {
      encoding: "utf8",
    });
    assert.equal(res.status, 1, res.stderr);
  });
});
