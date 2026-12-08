import { Audio } from "@remotion/media";
import {
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { duckGain, findSfx, musicPrompt } from "./audio";
import type { AudioManifest } from "./schema/audio";
import type { Storyboard } from "./schema/storyboard";
import type { Tokens } from "./schema/tokens";
import { wordFrame, type Timeline } from "./timing";

const MUSIC_FADE_IN = 6;
const MUSIC_FADE_OUT = 24;

/** Music bed: volume is a pure function of the frame (ducked under the voice). */
const MusicBed: React.FC<{
  src: string;
  volume: number;
  duck: number;
  speech: Timeline["speech"];
}> = ({ src, volume, duck, speech }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fade = interpolate(
    frame,
    [0, MUSIC_FADE_IN, durationInFrames - MUSIC_FADE_OUT, durationInFrames - 1],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return (
    <Audio
      src={src}
      loop
      volume={volume * fade * duckGain(frame, speech, duck)}
    />
  );
};

/**
 * All audio of a video (SPEC §1.4): one VO clip per scene, SFX on their
 * `atWord`, music ducked under the voice. Files are served from the public
 * dir (projects/), so paths are `<slug>/<file>`. Levels: stems are normalized
 * by `npm run audio`; the final mix is mastered by `npm run render`.
 */
export const Soundtrack: React.FC<{
  sb: Storyboard;
  audio: AudioManifest | null | undefined;
  tokens: Tokens;
  timeline: Timeline;
}> = ({ sb, audio, tokens, timeline }) => {
  if (!audio) return null;
  const src = (file: string) => staticFile(`${sb.slug}/${file}`);
  const music =
    audio.music?.prompt === musicPrompt(sb, tokens) ? audio.music : null;

  return (
    <>
      {sb.scenes.map((scene, i) => {
        const t = timeline.scenes[i];
        if (!t.vo) return null;
        return (
          <Sequence
            key={scene.id}
            name={`vo ${scene.id}`}
            from={t.from + t.vo.from}
            layout="none"
          >
            <Audio src={src(t.vo.file)} />
          </Sequence>
        );
      })}
      {/* SFX use absolute frames: a hit near a cut must not be cut off with its scene. */}
      {sb.scenes.flatMap((scene, i) => {
        const t = timeline.scenes[i];
        return scene.sfx.map((x, k) => {
          const clip = findSfx(audio, x.prompt, tokens.sfx.flavor);
          if (!clip || t.words.length === 0) return null;
          return (
            <Sequence
              key={`${scene.id}-${k}`}
              name={`sfx ${scene.id}: ${x.prompt}`}
              from={t.from + wordFrame(t, x.atWord)}
              layout="none"
            >
              <Audio src={src(clip.file)} volume={x.volume} />
            </Sequence>
          );
        });
      })}
      {music && (
        <Sequence name="music" layout="none">
          <MusicBed
            src={src(music.file)}
            volume={sb.music.volume}
            duck={sb.music.duck}
            speech={timeline.speech}
          />
        </Sequence>
      )}
    </>
  );
};
