---
name: research
description: Research a Bitreel video idea on the web and write projects/<slug>/research.md — sourced facts with URLs, single-source flags, hook candidates, and a list of cut claims. Use after `npm run new`, when the user runs /research <slug>, or as step 2 of /ship.
---

# /research `<slug>`

SPEC §12: multiple sources, prefer primary/edu/gov; facts with URLs; hook candidates; flag
single-source facts; cut anything unverifiable. The storyboard may only state facts listed
here (scene `facts: ["F1", …]`), so this file is the honesty gate of the whole video.

## 1. Read the idea

`projects/<slug>/research.md` exists (from `npm run new`). Its header holds the idea. If the
folder does not exist, run `npm run new "<idea>"` first.

Decide what a 45-second answer needs: the one mechanism that explains the idea, 1–2
surprising numbers, one "wait, really?" fact for the hook, and one real-world payoff.

## 2. Search and read

- Use WebSearch with several phrasings. Then **WebFetch every page you cite** and find the
  sentence that supports the claim. Never cite a URL you did not open. Never invent a URL.
- Source preference: peer-reviewed papers (PMC, journals) and textbooks (NCBI Bookshelf,
  StatPearls) → government and medical bodies (.gov, NIH, MedlinePlus, NHS, CDC) →
  universities and museums (.edu) → reputable hospitals (Cleveland Clinic, Mayo) →
  encyclopedias (Britannica). **Wikipedia is a pointer, not a source**: follow its citations
  and cite those. Do not cite blogs, content farms, AI-written pages or social media.
- Two sources on the **same site** count as one source.
- Numbers: write down the exact figure and its range ("5–15 mL, up to 10× body weight").
  The narration later rounds and hedges; the research keeps the precise value.

## 3. Write research.md (exact shape: `scripts/lib/research.ts` parses it)

```markdown
## Facts

| id | Fact | Sources | Status |
| --- | --- | --- | --- |
| F1 | One claim, one sentence, plain words. | [Site: page](https://…); [Site: page](https://…) | confirmed |
| F2 | … | [Site: page](https://…) | single-source |
| F3 | About 300 teeth in total (3 × ~100). | F1 | derived |

## Hook candidates

1. "Your funny bone isn't a bone." (F1)

## Cut

- <claim> — <why: one weak source / sources disagree / a myth / not needed>

## Evidence

- F1 — [Site](https://…): "short supporting quote (≤ 25 words)"

## Notes
```

- **ids** `F1`, `F2`, … never reuse or renumber an id after the storyboard uses it.
- **Status:**
  - `confirmed` — sources on ≥ 2 different sites agree.
  - `single-source` — only one site. Allowed, but the narration must hedge it ("about",
    "up to", "can") and `npm run validate` warns wherever a scene uses it.
  - `derived` — arithmetic or a direct paraphrase of other facts; Sources lists their ids.
- At least **5** facts; aim for 8–12, so the storyboard can choose.
- **Hook candidates:** 3–5 lines, each ≤ 7 words (it must finish within 2 s), surprising and
  true, each with its fact id. A question or a contradiction works best.
- **Cut:** every claim you found but will not use, and why. Popular myths about the topic go
  here, so the storyboard does not repeat them.
- **Evidence:** one short quote per fact from the page you opened. It lets the user check you.
- Update the `Checked:` date in the header.

## 4. Check

```bash
npm run validate <slug>
```

Before a storyboard exists, this checks only research.md. Fix every `✗`. Fix the warnings
too: "Wikipedia only" → find the primary source; no hook candidates → add them.

## 5. Report (when run alone)

List the facts (id, status), the hook candidates and the cut claims in short bullets. Say
which facts are single-source.
