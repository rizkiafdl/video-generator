import assert from "node:assert/strict";
import { test } from "node:test";
import type { Storyboard } from "../remotion/src/schema/storyboard";
import { buildTimeline } from "../remotion/src/timing";
import { checkResearch, parseResearch } from "./lib/research";
import { checkRules } from "./lib/rules";
import { researchTemplate, slugify, titleCase } from "./new";

const md = `# X — research

## Facts

| id | Fact | Sources | Status |
| --- | --- | --- | --- |
| F1 | Two sites. | [A](https://www.a.org/x); [B](https://b.edu/y) | confirmed |
| F2 | One site. | [A](https://a.org/z) | single-source |
| F3 | Wiki only. | [W](https://en.wikipedia.org/wiki/X) | single-source |
| F4 | Computed. | F1, F2 | derived |
| F6 | Two papers, one repository. | [P1](https://pmc.ncbi.nlm.nih.gov/articles/PMC1/); [P2](https://pmc.ncbi.nlm.nih.gov/articles/PMC2/) | confirmed |
| f5 | Fake confirm. | [A](https://a.org/1) [A2](https://www.a.org/2) | **Confirmed** |

## Hook candidates

1. "Hook one" (F1)
- Hook two

## Cut

- Nothing.
`;

test("parseResearch reads facts, urls, derived refs and hooks", () => {
  const r = parseResearch(md);
  assert.deepEqual(
    r.facts.map((f) => [f.id, f.status, f.urls.length, f.from]),
    [
      ["F1", "confirmed", 2, []],
      ["F2", "single-source", 1, []],
      ["F3", "single-source", 1, []],
      ["F4", "derived", 0, ["F1", "F2"]],
      ["F6", "confirmed", 2, []],
      ["F5", "confirmed", 2, []],
    ],
  );
  assert.deepEqual(r.hooks, ['"Hook one" (F1)', "Hook two"]);
});

test("checkResearch: confirmed needs 2 sites, Wikipedia-only warns", () => {
  const issues = checkResearch(parseResearch(md), "r");
  assert.deepEqual(issues.errors.length, 1);
  assert.match(issues.errors[0], /F5: "confirmed" needs sources on ≥ 2/);
  assert.equal(issues.warnings.length, 1);
  assert.match(issues.warnings[0], /F3: Wikipedia only/);
});

test("checkResearch: empty template fails with too few facts", () => {
  const issues = checkResearch(
    parseResearch(researchTemplate("x", "2026-01-01")),
    "r",
  );
  assert.match(issues.errors[0], /0 fact\(s\)/);
  assert.match(issues.warnings[0], /Hook candidates/);
});

test("slugify and titleCase", () => {
  assert.equal(
    slugify("How the Funny Bone works?"),
    "how-the-funny-bone-works",
  );
  assert.equal(slugify("Why café crème foams"), "why-cafe-creme-foams");
  assert.equal(slugify("What's inside a drill"), "whats-inside-a-drill");
  assert.equal(
    titleCase("how the funny bone works"),
    "How the Funny Bone Works",
  );
});

const board = (narrations: string[]) =>
  ({
    fps: 30,
    voice: { voiceId: "", speed: 1.1 },
    scenes: narrations.map((narration, i) => ({ id: `s${i + 1}`, narration })),
  }) as unknown as Storyboard;

test("checkRules: flags words, scenes, hook, length and long scenes", () => {
  const sb = board([
    "A very long opening line that keeps going well past two seconds.",
    Array.from({ length: 30 }, () => "word").join(" "),
  ]);
  const rules = checkRules(sb, buildTimeline(sb), "estimated");
  assert.ok(rules.some((r) => /narration words/.test(r)));
  assert.ok(rules.some((r) => /2 scenes/.test(r)));
  assert.ok(rules.some((r) => /hook \(s1\)/.test(r)));
  assert.ok(rules.some((r) => /length/.test(r)));
  assert.ok(rules.some((r) => /s2: 30 words/.test(r)));
});

test("checkRules: a well-shaped storyboard passes", () => {
  const line = "Every nerve cell sends quick signals along its long thin wire.";
  const sb = board([
    "Your funny bone is not a bone.",
    ...Array.from({ length: 9 }, () => line),
  ]);
  assert.deepEqual(checkRules(sb, buildTimeline(sb), "estimated"), []);
});
