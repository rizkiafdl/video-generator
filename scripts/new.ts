/**
 * npm run new "<idea>" [--slug <slug>]
 * Creates projects/<slug>/ with a research.md template (SPEC §11). The
 * /research skill fills it in; /storyboard then writes storyboard.json, which
 * makes the project appear in Studio.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { projectDir } from "./lib/project";
import { ROOT } from "./lib/remotion";

const MAX_SLUG = 48;

export const slugify = (idea: string) =>
  idea
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG)
    .replace(/-+$/, "");

const SMALL = new Set([
  "a",
  "an",
  "and",
  "the",
  "of",
  "in",
  "on",
  "to",
  "for",
  "or",
  "at",
  "by",
]);
export const titleCase = (idea: string) =>
  idea
    .trim()
    .split(/\s+/)
    .map((w, i) =>
      i > 0 && SMALL.has(w.toLowerCase())
        ? w.toLowerCase()
        : w[0].toUpperCase() + w.slice(1),
    )
    .join(" ");

export const researchTemplate = (
  idea: string,
  today: string,
) => `# ${titleCase(idea)} — research

> Idea: "${idea}"
> Checked: ${today}
> Written by /research. Format: .claude/skills/research/SKILL.md. Checked by \`npm run validate\`.

## Facts

| id | Fact | Sources | Status |
| --- | --- | --- | --- |

## Hook candidates

## Cut

## Notes
`;

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const args = process.argv.slice(2);
  const slugAt = args.indexOf("--slug");
  const slugArg = slugAt >= 0 ? args[slugAt + 1] : undefined;
  const idea = args
    .filter((a, i) => a !== "--slug" && (slugAt < 0 || i !== slugAt + 1))
    .join(" ")
    .trim();
  if (!idea) {
    console.error('Usage: npm run new "<idea>" [-- --slug <slug>]');
    process.exit(1);
  }
  const slug = slugArg ?? slugify(idea);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    console.error(`✗ "${slug}" is not a kebab-case slug`);
    process.exit(1);
  }
  const dir = projectDir(slug);
  if (fs.existsSync(dir)) {
    console.error(`✗ ${path.relative(ROOT, dir)} already exists`);
    process.exit(1);
  }
  fs.mkdirSync(dir, { recursive: true });
  const today = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(
    path.join(dir, "research.md"),
    researchTemplate(idea, today),
  );
  console.log(`✓ ${path.relative(ROOT, dir)}/research.md
Next: /research ${slug} → /storyboard ${slug} → /audio ${slug} (or /ship to run the chain)`);
}
