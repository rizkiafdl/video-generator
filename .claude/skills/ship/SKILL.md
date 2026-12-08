---
name: ship
description: Run the full Bitreel chain for one idea — new project, research, storyboard, assets, audio, visual QA — and stop in Remotion Studio for the user's approval before rendering. Use when the user runs /ship "<idea>" or asks to make a whole video from an idea.
---

# /ship `"<idea>"`

SPEC §11–§12: new → research → storyboard → audio → scenes → visual-qa → open Studio.
**Stop in Studio. Never render the final MP4 without the user's OK.**

Work through the steps in order. Each step has its own skill with the details; follow it.
Do not ask the user questions between steps unless a step is truly blocked.

## 1. New project

```bash
npm run new "<idea>"
```

If the folder already exists and has no storyboard.json, continue with it. If it has a
storyboard, ask the user whether to continue that project or pick a new slug (`-- --slug`).

## 2. Research → `/research <slug>` (`.claude/skills/research/SKILL.md`)

Exit check: `npm run validate <slug>` shows no `✗` for research.md and ≥ 5 facts.

## 3. Storyboard + assets → `/storyboard <slug>` (`.claude/skills/storyboard/SKILL.md`)

Create missing assets there. Exit check: `npm run storyboard <slug>` prints ✓.

## 4. Audio → `/audio <slug>` (`.claude/skills/audio/SKILL.md`)

```bash
npm run audio <slug>
npm run storyboard <slug>   # re-check hook and length on the real voice
```

If the hook ends after 2 s or the length is out of range on the real voice: shorten the
narration, then run both commands again (only the changed scenes are regenerated).

## 5. Visual QA → `/visual-qa <slug>` (`.claude/skills/visual-qa/SKILL.md`)

Max 3 rounds of fix → re-check. Look at every contact sheet.

## 6. Final checks and Studio

```bash
npm run check
npm run studio      # opens the browser; the project is under "projects" → <slug>
```

Run Studio in the background. Tell the user the URL (`http://localhost:3000/<slug>`).

## 7. Report and stop

Short bullets:
- Title, slug, length, words, scenes (from `npm run storyboard` output).
- The hook line.
- Facts used and which are single-source.
- New assets created.
- QA result and anything you could not fix. Say that you cannot hear the audio.
- Next: "Watch it in Studio. Edit props there if needed. Say **render** for the final MP4."

When the user approves: `npm run render <slug>` and report its checks (length, clipping,
loudness, sync).
