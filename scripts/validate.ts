/**
 * npm run validate [slug] [--strict]
 * Validates style tokens, the asset manifest, research.md and storyboards
 * (SPEC §5, §6, §7, §12). Errors exit 1. Warnings (layout, rules) print but
 * pass. --strict: storyboard rules (lib/rules.ts) are errors and research.md
 * is required. A project folder without storyboard.json (right after
 * `npm run new`) only has its research.md checked.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { camera2d, project } from "../remotion/src/camera";
import {
  resolveManifestEntry,
  type ManifestEntry,
} from "../remotion/src/schema/manifest";
import type { Storyboard } from "../remotion/src/schema/storyboard";
import { TEMPLATE_RENDERER } from "../remotion/src/schema/templates";
import type { Tokens } from "../remotion/src/schema/tokens";
import { mergeTokens, resolveStyle } from "../remotion/src/style/resolve";
import { audioStatus, freshVo } from "../remotion/src/audio";
import type { AudioManifest } from "../remotion/src/schema/audio";
import { buildTimeline, splitWords } from "../remotion/src/timing";
import { checkResearch, loadResearch, type Research } from "./lib/research";
import { checkRules } from "./lib/rules";
import {
  layoutLabel,
  rectsOverlap,
  type LabelLayout,
} from "../remotion/src/ui/layout";
import { applyCase } from "../remotion/src/ui/textStyle";
import { is3d } from "../remotion/src/scenes/3d/motion";
import { bakeStatus } from "../remotion/src/three/adapters/physics";
import {
  labelScreens,
  loadBake,
  loadTheatreCams,
  type TheatreCams,
} from "./lib/scene3d";
import {
  importAsset,
  loadAudio,
  loadManifest,
  loadStyles,
  projectDir,
  projectSlugs,
  projectTimeline,
  readStoryboardRaw,
  STYLES_DIR,
  storyboardPath,
  storyboardSchema,
} from "./lib/project";
import { ROOT } from "./lib/remotion";

export type Report = { errors: string[]; warnings: string[] };
export type ValidateOptions = { strict?: boolean };
/** Words that soften a claim; a single-source fact needs one in the narration. */
const HEDGE =
  /\b(about|up to|around|nearly|roughly|almost|may|might|as (much|many|long) as|some)\b/i;

/** Label boxes of a scene at its last frame (all labels visible, camera at its end). */
export const sceneLabelLayouts = (
  sb: Storyboard,
  sceneIndex: number,
  tokens: Tokens,
  /** 3D scenes: Theatre.js cameras (loadTheatreCams); default = the last frame. */
  opts: { theatre?: TheatreCams; frame?: number } = {},
): (LabelLayout | null)[] => {
  const scene = sb.scenes[sceneIndex];
  const timing = projectTimeline(sb, tokens).scenes[sceneIndex];
  const style = resolveStyle(mergeTokens(tokens, scene.styleOverride));
  const frame = opts.frame ?? timing.durationInFrames - 1;
  const cam = camera2d(scene.camera, frame, timing.durationInFrames, {
    ease: style.ease,
    maxZoom: style.tokens.camera.maxZoom,
  });
  const screens = labelScreens(
    sb,
    scene,
    frame,
    timing.durationInFrames,
    style.ease,
    opts.theatre,
  );
  const t = style.tokens.label;
  return scene.labels.map((label, i) => {
    const screen = screens ? screens[i] : project(cam, label.anchor);
    if (!screen) return null;
    const [x, y] = screen;
    return layoutLabel({
      anchor: [x * sb.width, y * sb.height],
      text: applyCase(label.text, t.case),
      sub: t.lines > 1 ? applyCase(label.sub, t.case) : "",
      side: label.side,
      dy: label.dy,
      font: t.font,
      size: t.size,
      subSize: t.subSize,
      width: sb.width,
      height: sb.height,
    });
  });
};

export const validateStyles = (r: Report) => {
  for (const dir of fs.readdirSync(STYLES_DIR)) {
    if (
      dir.startsWith("_") ||
      !fs.statSync(path.join(STYLES_DIR, dir)).isDirectory()
    )
      continue;
    if (!fs.existsSync(path.join(STYLES_DIR, dir, "tokens.json"))) {
      r.errors.push(`styles/${dir}: missing tokens.json`);
      continue;
    }
    if (!fs.existsSync(path.join(STYLES_DIR, dir, "STYLE.md")))
      r.warnings.push(`styles/${dir}: missing STYLE.md`);
  }
  try {
    const styles = loadStyles();
    for (const [dir, tokens] of Object.entries(styles)) {
      if (tokens.name !== dir)
        r.errors.push(
          `styles/${dir}/tokens.json: name "${tokens.name}" must equal folder name`,
        );
    }
    return styles;
  } catch (err) {
    r.errors.push(`styles: ${(err as Error).message}`);
    return {};
  }
};

export const validateManifest = async (r: Report, styleNames: string[]) => {
  let manifest: ManifestEntry[] = [];
  try {
    manifest = loadManifest();
  } catch (err) {
    r.errors.push(`assets/manifest.json: ${(err as Error).message}`);
    return manifest;
  }
  const seen = new Set<string>();
  for (const e of manifest) {
    const where = `manifest ${e.name} (${e.style})`;
    const key = `${e.name}@${e.style}`;
    if (seen.has(key)) r.errors.push(`${where}: duplicate name for this style`);
    seen.add(key);
    if (e.style !== "shared" && !styleNames.includes(e.style))
      r.errors.push(`${where}: unknown style "${e.style}"`);
    const expectedDir = e.style === "shared" ? "_shared" : e.style;
    if (!e.path.startsWith(`styles/${expectedDir}/assets/`))
      r.errors.push(
        `${where}: path must be under styles/${expectedDir}/assets/`,
      );
    if (!fs.existsSync(path.join(ROOT, e.path))) {
      r.errors.push(`${where}: file ${e.path} not found`);
      continue;
    }
    try {
      const def = await importAsset(e);
      if (def.name !== e.name)
        r.errors.push(`${where}: module name "${def.name}" ≠ manifest name`);
      if (def.kind !== e.kind)
        r.errors.push(`${where}: module kind "${def.kind}" ≠ manifest kind`);
      const missing = Object.keys(def.schema.shape).filter(
        (k) => !(k in e.props),
      );
      if (missing.length)
        r.warnings.push(
          `${where}: props not documented in manifest: ${missing.join(", ")}`,
        );
    } catch (err) {
      r.errors.push(
        `${where}: cannot import ${e.path}: ${(err as Error).message}`,
      );
    }
  }
  return manifest;
};

export const validateProject = async (
  slug: string,
  r: Report,
  ctx: { styles: Record<string, Tokens>; manifest: ManifestEntry[] },
  opts: ValidateOptions = {},
): Promise<Storyboard | null> => {
  const at = `projects/${slug}`;
  if (!fs.existsSync(projectDir(slug))) {
    r.errors.push(`${at}: no such project (npm run new "<idea>")`);
    return null;
  }

  let research: Research | null = null;
  try {
    research = loadResearch(slug);
  } catch (err) {
    r.errors.push(`${at}/research.md: ${(err as Error).message}`);
  }
  if (research) {
    const issues = checkResearch(research, `${at}/research.md`);
    r.errors.push(...issues.errors);
    r.warnings.push(...issues.warnings);
  } else if (opts.strict)
    r.errors.push(`${at}: research.md missing (/research ${slug})`);

  if (!fs.existsSync(storyboardPath(slug))) return null;
  const parsed = storyboardSchema().safeParse(readStoryboardRaw(slug));
  if (!parsed.success) {
    for (const i of parsed.error.issues)
      r.errors.push(`${at}: ${i.path.join(".") || "(root)"}: ${i.message}`);
    return null;
  }
  const sb = parsed.data;
  if (sb.slug !== slug)
    r.errors.push(`${at}: slug "${sb.slug}" must equal folder name`);
  if (sb.thumbnail.scene && !sb.scenes.some((s) => s.id === sb.thumbnail.scene))
    r.warnings.push(
      `${at}: thumbnail.scene "${sb.thumbnail.scene}" is not a scene id; the cover uses the first scene`,
    );

  const tokens = ctx.styles[sb.style];
  let theatre: TheatreCams | undefined;
  try {
    theatre = await loadTheatreCams(sb, resolveStyle(tokens).ease);
  } catch (err) {
    r.errors.push(`${at}/theatre/state.json: ${(err as Error).message}`);
  }

  const ids = new Set<string>();
  for (const [i, scene] of sb.scenes.entries()) {
    const s = `${at} ${scene.id}`;
    if (ids.has(scene.id)) r.errors.push(`${s}: duplicate scene id`);
    ids.add(scene.id);
    if (TEMPLATE_RENDERER[scene.template] !== scene.renderer)
      r.errors.push(
        `${s}: template ${scene.template} needs renderer "${TEMPLATE_RENDERER[scene.template]}"`,
      );

    const words = splitWords(scene.narration);
    if (words.length === 0) r.errors.push(`${s}: empty narration`);

    if (is3d(scene)) {
      const z = scene.camera.zoom;
      if (z[0] !== 1 || z[1] !== 1)
        r.warnings.push(
          `${s}: camera.zoom has no effect in a 3D scene; use camera.path`,
        );
      for (const l of scene.labels)
        if (!l.anchor3d)
          r.warnings.push(
            `${s}: label "${l.text}" has no anchor3d; it stays at its 2D anchor`,
          );
    }
    if (scene.template === "physicsDrop") {
      const status = bakeStatus(loadBake(slug, scene.id), scene.props, sb.fps);
      if (status !== "fresh")
        (opts.strict ? r.errors : r.warnings).push(
          `${s}: physics bake ${status}; run npm run bake ${slug}`,
        );
    }

    if (research) {
      for (const id of scene.facts) {
        const fact = research.facts.find((f) => f.id === id);
        if (!fact) r.errors.push(`${s}: fact ${id} is not in research.md`);
        else if (
          fact.status === "single-source" &&
          !HEDGE.test(scene.narration)
        )
          r.warnings.push(
            `${s}: uses single-source fact ${id}; hedge the wording ("about", "up to") or find a second source`,
          );
      }
      if (scene.facts.length === 0 && scene.template !== "outro")
        r.warnings.push(
          `${s}: no facts; if the narration states a fact, list its research.md id in "facts"`,
        );
    } else if (scene.facts.length)
      r.errors.push(`${s}: lists facts but research.md is missing`);
    for (const l of scene.labels)
      if (l.atWord >= words.length)
        r.errors.push(
          `${s}: label "${l.text}" atWord ${l.atWord} ≥ ${words.length} words`,
        );
    for (const fx of scene.sfx)
      if (fx.atWord >= words.length)
        r.errors.push(
          `${s}: sfx "${fx.prompt}" atWord ${fx.atWord} ≥ ${words.length} words`,
        );

    try {
      mergeTokens(ctx.styles[sb.style], scene.styleOverride);
    } catch (err) {
      r.errors.push(`${s}: styleOverride: ${(err as Error).message}`);
    }

    for (const a of scene.assets) {
      const entry = resolveManifestEntry(ctx.manifest, a.name, sb.style);
      if (!entry) {
        r.errors.push(
          `${s}: asset "${a.name}" not in manifest for style ${sb.style} or shared`,
        );
        continue;
      }
      const def = await importAsset(entry);
      if (def.kind !== scene.renderer)
        r.errors.push(
          `${s}: asset ${a.name} is ${def.kind}; a ${scene.renderer} scene needs ${scene.renderer} assets`,
        );
      const props = def.schema.safeParse(a.props);
      if (!props.success)
        for (const i of props.error.issues)
          r.errors.push(
            `${s}: asset ${a.name} props.${i.path.join(".")}: ${i.message}`,
          );
    }

    const layouts = sceneLabelLayouts(sb, i, ctx.styles[sb.style], {
      theatre,
    });
    layouts.forEach((lay, li) => {
      const name = scene.labels[li].text;
      if (!lay) {
        r.warnings.push(
          `${s}: label "${name}" is behind the camera at the end of the scene`,
        );
        return;
      }
      if (lay.overflows)
        r.warnings.push(
          `${s}: label "${name}" is wider/taller than the safe area`,
        );
      else if (lay.clamped)
        r.warnings.push(
          `${s}: label "${name}" was pushed inside the safe area; check its anchor/dy`,
        );
      for (let lj = li + 1; lj < layouts.length; lj++) {
        const other = layouts[lj];
        if (other && rectsOverlap(lay.box, other.box))
          r.warnings.push(
            `${s}: labels "${name}" and "${scene.labels[lj].text}" overlap; change dy or side`,
          );
      }
    });
    if (scene.labels.length > 2)
      r.warnings.push(
        `${s}: ${scene.labels.length} labels; STYLE.md allows 2 on screen`,
      );
  }

  let audio: AudioManifest | null = null;
  try {
    audio = loadAudio(slug);
  } catch (err) {
    r.errors.push(`${at}: audio/audio.json: ${(err as Error).message}`);
  }
  if (audio) {
    for (const file of [
      ...audio.vo.map((c) => c.file),
      ...audio.sfx.map((c) => c.file),
      ...(audio.music ? [audio.music.file] : []),
      ...audio.musicAlt.map((c) => c.file),
    ])
      if (!fs.existsSync(path.join(projectDir(slug), file)))
        r.errors.push(`${at}: audio/audio.json lists missing file ${file}`);
    const status = audioStatus(sb, audio, tokens);
    const hint = `run npm run audio ${slug}`;
    if (status.staleVo.length)
      r.warnings.push(
        `${at}: VO stale for ${status.staleVo.join(", ")} (narration, voice or speed changed); ${hint}`,
      );
    for (const m of status.missingSfx)
      r.warnings.push(
        `${at} ${m.sceneId}: sfx "${m.prompt}" not generated; ${hint}`,
      );
    if (status.musicStale)
      r.warnings.push(`${at}: music prompt changed; ${hint}`);
  }

  const vo = freshVo(sb, audio, tokens);
  const source = vo.size === sb.scenes.length ? "VO" : "estimated";
  if (!sb.reference)
    for (const rule of checkRules(sb, buildTimeline(sb, vo), source))
      (opts.strict ? r.errors : r.warnings).push(`${at}: ${rule}`);
  return sb;
};

export const validateAll = async (
  slugs: string[],
  opts: ValidateOptions = {},
) => {
  const r: Report = { errors: [], warnings: [] };
  const styles = validateStyles(r);
  const manifest = await validateManifest(r, Object.keys(styles));
  for (const slug of slugs)
    await validateProject(slug, r, { styles, manifest }, opts);
  return r;
};

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const args = process.argv.slice(2);
  const only = args.find((a) => !a.startsWith("--"));
  const strict = args.includes("--strict");
  const slugs = only ? [only] : projectSlugs();
  const r = await validateAll(slugs, { strict });
  for (const w of r.warnings) console.warn(`! ${w}`);
  for (const e of r.errors) console.error(`✗ ${e}`);
  if (r.errors.length) {
    console.error(`\n✗ ${r.errors.length} error(s)`);
    process.exit(1);
  }
  console.log(
    `✓ styles, manifest and ${slugs.length} project(s) valid${strict ? " (strict)" : ""}${r.warnings.length ? ` (${r.warnings.length} warning(s))` : ""}`,
  );
}
