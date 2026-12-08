import assert from "node:assert/strict";
import { test } from "node:test";
import { PALETTE_KEYS } from "../remotion/src/schema/tokens";
import { FONTS, measureText } from "../remotion/src/style/fonts";
import { thumbnailFrame } from "../remotion/src/thumbnail";
import type { Timeline } from "../remotion/src/timing";
import { popIn } from "../remotion/src/ui/textStyle";
import { labelTypeFrames } from "../remotion/src/ui/layout";
import {
  loadStoryboard,
  loadStoryboardAs,
  loadStyles,
  parseCli,
} from "./lib/project";

test("every installed style parses and defines every palette key", () => {
  const styles = loadStyles();
  assert.ok(Object.keys(styles).length >= 2);
  for (const [dir, t] of Object.entries(styles)) {
    assert.equal(t.name, dir, `styles/${dir}: name must equal folder`);
    for (const k of PALETTE_KEYS) assert.match(t.palette[k], /^#[0-9A-F]{6}$/i);
    for (const f of [t.label.font, t.caption.font, t.title.font])
      assert.ok(FONTS[f], `${dir}: unknown font ${f}`);
  }
});

test("measureText: monospaced = advance × chars; proportional = glyph table", () => {
  assert.equal(measureText("ABC", "PressStart2P", 10), 30);
  const narrow = measureText("III", "Inter", 100);
  const wide = measureText("WWW", "Inter", 100);
  assert.ok(narrow < wide / 2, `${narrow} vs ${wide}`);
  // Unknown glyphs fall back to the font's advance (with the measuring margin).
  assert.ok(measureText("世", "Inter", 100) > 70);
});

test("parseCli: positionals, valued and bare flags", () => {
  const c = parseCli(["slug", "s01", "--style", "clean-3d", "--force"]);
  assert.deepEqual(c.pos, ["slug", "s01"]);
  assert.equal(c.str("style"), "clean-3d");
  assert.equal(c.has("force"), true);
  assert.equal(c.str("force"), undefined);
});

test("loadStoryboardAs: swaps only the style, rejects unknown styles", () => {
  const sb = loadStoryboard("whats-inside-a-cordless-drill");
  const other = Object.keys(loadStyles()).find((s) => s !== sb.style)!;
  const as = loadStoryboardAs(sb.slug, other);
  assert.equal(as.style, other);
  assert.deepEqual({ ...as, style: sb.style }, sb);
  assert.throws(() => loadStoryboardAs(sb.slug, "nope"), /Unknown style/);
});

test("thumbnailFrame: scene + position, first scene by default, clamped", () => {
  const timeline = {
    scenes: [
      { from: 0, durationInFrames: 60 },
      { from: 60, durationInFrames: 40 },
    ],
  } as unknown as Timeline;
  const scenes = [{ id: "a" }, { id: "b" }] as never;
  const at = (scene: string, pos: number) =>
    thumbnailFrame(
      { scenes, thumbnail: { scene, at: pos, title: "", y: 0.1 } },
      timeline,
    );
  assert.equal(at("", 0.5), 30);
  assert.equal(at("b", 0.5), 80);
  assert.equal(at("b", 1), 99);
  assert.equal(at("missing", 0), 0);
});

test("UI kits: clean fades in, pixel steps; labels are complete by labelTypeFrames", () => {
  assert.deepEqual(popIn("pixel", 0, { from: 0.6, overshoot: 1.08 }), {
    scale: 0.6,
    opacity: 1,
  });
  assert.equal(popIn("clean", 0, { from: 0.6, overshoot: 1.08 }).opacity, 0);
  const done = labelTypeFrames("MAGNETS", "ON THE ROTOR", "clean");
  assert.equal(popIn("clean", done, { from: 0.6, overshoot: 1.08 }).opacity, 1);
});
