import type { AnimationMixer } from "three";

/**
 * Frame-driven adapters for libraries that normally keep their own clock
 * (SPEC §4). Each one sets the library's time from the frame; none advances
 * by a delta, so frame N looks the same whatever was rendered before it.
 */

/** Seconds since the start of a scene/sequence. Use as shader `uTime`. */
export const timeAt = (frame: number, fps: number) => frame / fps;

/**
 * Any tween timeline with `seek()` (GSAP, anime.js …). Build it paused once
 * (useMemo), then call this on every render. Never call `play()`.
 */
export const seekTimeline = (
  tl: { seek: (seconds: number, suppressEvents?: boolean) => unknown },
  frame: number,
  fps: number,
) => {
  tl.seek(timeAt(frame, fps), true);
};

/** glTF animations: `mixer.setTime()`, never `mixer.update(delta)`. */
export const seekMixer = (
  mixer: AnimationMixer,
  frame: number,
  fps: number,
) => {
  mixer.setTime(timeAt(frame, fps));
};
