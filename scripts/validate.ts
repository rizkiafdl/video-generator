/**
 * npm run validate [slug]
 * Validates style tokens, the asset manifest and storyboards (SPEC §5, §6, §7).
 * Errors exit 1. Warnings (layout, length) print but pass.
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
import {
  layoutLabel,
  rectsOverlap,
  type LabelLayout,
} from "../remotion/src/ui/layout";
import { applyCase } from "../remotion/src/ui/textStyle";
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
  storyboardSchema,
} from "./lib/project";
import { ROOT } from "./lib/remotion";

export type Report = { errors: string[]; warnings: string[] };

const LENGTH_S: [number, number] = [30, 60];

/** Label boxes of a scene at its last frame (all labels visible, camera at its end). */
export const sceneLabelLayouts = (
  sb: Storyboard,
  sceneIndex: number,
  tokens: Tokens,
): LabelLayout[] => {
  const scene = sb.scenes[sceneIndex];
  const timing = projectTimeline(sb, tokens).scenes[sceneIndex];
  const style = resolveStyle(mergeTokens(tokens, scene.styleOverride));
  const cam = camera2d(
    scene.camera,
    timing.durationInFrames - 1,
    timing.durationInFrames,
    {
      ease: style.ease,
      maxZoom: style.tokens.camera.maxZoom,
    },
  );
  const t = style.tokens.label;
  return scene.labels.map((label) => {
    const [x, y] = project(cam, label.anchor);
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
): Promise<Storyboard | null> => {
  const at = `projects/${slug}`;
  const parsed = storyboardSchema().safeParse(readStoryboardRaw(slug));
  if (!parsed.success) {
    for (const i of parsed.error.issues)
      r.errors.push(`${at}: ${i.path.join(".") || "(root)"}: ${i.message}`);
    return null;
  }
  const sb = parsed.data;
  if (sb.slug !== slug)
    r.errors.push(`${at}: slug "${sb.slug}" must equal folder name`);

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
      const props = def.schema.safeParse(a.props);
      if (!props.success)
        for (const i of props.error.issues)
          r.errors.push(
            `${s}: asset ${a.name} props.${i.path.join(".")}: ${i.message}`,
          );
    }

    const layouts = sceneLabelLayouts(sb, i, ctx.styles[sb.style]);
    layouts.forEach((lay, li) => {
      const name = scene.labels[li].text;
      if (lay.overflows)
        r.warnings.push(
          `${s}: label "${name}" is wider/taller than the safe area`,
        );
      else if (lay.clamped)
        r.warnings.push(
          `${s}: label "${name}" was pushed inside the safe area; check its anchor/dy`,
        );
      for (let lj = li + 1; lj < layouts.length; lj++)
        if (rectsOverlap(lay.box, layouts[lj].box))
          r.warnings.push(
            `${s}: labels "${name}" and "${scene.labels[lj].text}" overlap; change dy or side`,
          );
    });
    if (scene.labels.length > 2)
      r.warnings.push(
        `${s}: ${scene.labels.length} labels; STYLE.md allows 2 on screen`,
      );
  }

  const tokens = ctx.styles[sb.style];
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
  const seconds = buildTimeline(sb, vo).durationInFrames / sb.fps;
  const source = vo.size === sb.scenes.length ? "VO" : "estimated";
  if (seconds < LENGTH_S[0] || seconds > LENGTH_S[1])
    r.warnings.push(
      `${at}: length ${seconds.toFixed(1)}s (${source}) is outside ${LENGTH_S[0]}–${LENGTH_S[1]}s`,
    );
  return sb;
};

export const validateAll = async (slugs: string[]) => {
  const r: Report = { errors: [], warnings: [] };
  const styles = validateStyles(r);
  const manifest = await validateManifest(r, Object.keys(styles));
  for (const slug of slugs)
    await validateProject(slug, r, { styles, manifest });
  return r;
};

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const only = process.argv[2];
  const slugs = only ? [only] : projectSlugs();
  const r = await validateAll(slugs);
  for (const w of r.warnings) console.warn(`! ${w}`);
  for (const e of r.errors) console.error(`✗ ${e}`);
  if (r.errors.length) {
    console.error(`\n✗ ${r.errors.length} error(s)`);
    process.exit(1);
  }
  console.log(
    `✓ styles, manifest and ${slugs.length} storyboard(s) valid${r.warnings.length ? ` (${r.warnings.length} warning(s))` : ""}`,
  );
}
