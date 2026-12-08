/**
 * CI gate for the frame-driven rule (SPEC §4).
 * Usage: tsx scripts/check-frame-driven.ts <dir> [<dir>...]
 * Exits 1 if any banned call appears in a .ts/.tsx/.js/.jsx file under the dirs.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const BANNED: { pattern: RegExp; fix: string }[] = [
  { pattern: /\buseFrame\s*\(/, fix: "useCurrentFrame() + interpolate()" },
  { pattern: /\bMath\.random\s*\(/, fix: "random(seed) from remotion" },
  { pattern: /\bDate\.now\s*\(/, fix: "derive time from useCurrentFrame()" },
  {
    pattern: /\bperformance\.now\s*\(/,
    fix: "derive time from useCurrentFrame()",
  },
  {
    pattern: /\brequestAnimationFrame\s*\(/,
    fix: "derive time from useCurrentFrame()",
  },
];

export type Violation = {
  file: string;
  line: number;
  text: string;
  fix: string;
};

const SOURCE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs)$/;

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === "node_modules" ? [] : walk(full);
    return SOURCE_EXT.test(entry.name) ? [full] : [];
  });

export const scan = (dir: string): Violation[] =>
  walk(dir).flatMap((file) =>
    fs
      .readFileSync(file, "utf8")
      .split("\n")
      .flatMap((text, i) =>
        BANNED.filter(({ pattern }) => pattern.test(text)).map(({ fix }) => ({
          file,
          line: i + 1,
          text: text.trim(),
          fix,
        })),
      ),
  );

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const dirs = process.argv.slice(2);
  if (dirs.length === 0) {
    console.error("usage: check-frame-driven.ts <dir> [<dir>...]");
    process.exit(2);
  }
  const violations = dirs.flatMap(scan);
  for (const v of violations) {
    console.error(`${v.file}:${v.line}  ${v.text}\n    → use ${v.fix}`);
  }
  if (violations.length > 0) {
    console.error(
      `\n✗ ${violations.length} frame-driven violation(s). See SPEC §4.`,
    );
    process.exit(1);
  }
  console.log(`✓ frame-driven check passed (${dirs.join(", ")})`);
}
