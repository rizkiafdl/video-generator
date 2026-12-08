/**
 * ffmpeg helpers for stems (npm run audio) and mastering (npm run render).
 * Loudness is EBU R128 via the `loudnorm` filter in two passes (measure, then
 * a linear gain), so speech dynamics are kept.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const run = (bin: "ffmpeg" | "ffprobe", args: string[]) => {
  const res = spawnSync(bin, args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (res.status !== 0)
    throw new Error(`${bin} ${args.join(" ")}\n${res.stderr}`);
  return res;
};

export const tmpFile = (ext: string) =>
  path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "bitreel-audio-")),
    `a.${ext}`,
  );

export const durationMs = (file: string) =>
  Math.round(
    parseFloat(
      run("ffprobe", [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        file,
      ]).stdout,
    ) * 1000,
  );

type Measured = {
  input_i: string;
  input_tp: string;
  input_lra: string;
  input_thresh: string;
  target_offset: string;
};

const loudnormMeasure = (
  file: string,
  pre: string,
  target: string,
): Measured => {
  const res = run("ffmpeg", [
    "-hide_banner",
    "-i",
    file,
    "-af",
    `${pre}loudnorm=${target}:print_format=json`,
    "-f",
    "null",
    "-",
  ]);
  const json = res.stderr.slice(
    res.stderr.lastIndexOf("{"),
    res.stderr.lastIndexOf("}") + 1,
  );
  return JSON.parse(json) as Measured;
};

const MP3 = ["-c:a", "libmp3lame", "-q:a", "2", "-ar", "44100"];

/**
 * Trim to [startS, endS] (optional), normalize to `I` LUFS with true peak ≤ `TP`,
 * write MP3. Used for voice and music stems.
 */
export const normalizeLoudness = (
  input: string,
  output: string,
  opts: { I: number; TP: number; LRA?: number; startS?: number; endS?: number },
) => {
  const trim =
    opts.startS !== undefined || opts.endS !== undefined
      ? `atrim=${opts.startS ?? 0}${opts.endS !== undefined ? `:${opts.endS}` : ""},asetpts=N/SR/TB,`
      : "";
  const target = `I=${opts.I}:TP=${opts.TP}:LRA=${opts.LRA ?? 11}`;
  const m = loudnormMeasure(input, trim, target);
  const apply =
    `${trim}loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}` +
    `:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  run("ffmpeg", [
    "-hide_banner",
    "-y",
    "-i",
    input,
    "-af",
    apply,
    ...MP3,
    output,
  ]);
};

const maxVolumeDb = (file: string) => {
  const res = run("ffmpeg", [
    "-hide_banner",
    "-i",
    file,
    "-af",
    "volumedetect",
    "-f",
    "null",
    "-",
  ]);
  return parseFloat(/max_volume:\s*(-?[\d.]+) dB/.exec(res.stderr)?.[1] ?? "0");
};

/**
 * SFX: cut leading silence (the hit must land on its word frame), cap the
 * length with a fade-out, then peak-normalize. Short sounds have no reliable
 * integrated loudness, so peak is used instead.
 */
export const prepareSfx = (
  input: string,
  output: string,
  opts: { peakDb: number; maxS: number; fadeS: number },
) => {
  const cut = tmpFile("wav");
  run("ffmpeg", [
    "-hide_banner",
    "-y",
    "-i",
    input,
    "-af",
    `silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.01,atrim=0:${opts.maxS}`,
    cut,
  ]);
  const lenS = durationMs(cut) / 1000;
  const fadeStart = Math.max(0, lenS - opts.fadeS);
  const gain = opts.peakDb - maxVolumeDb(cut);
  run("ffmpeg", [
    "-hide_banner",
    "-y",
    "-i",
    cut,
    "-af",
    `afade=t=out:st=${fadeStart.toFixed(3)}:d=${opts.fadeS},volume=${gain.toFixed(2)}dB`,
    ...MP3,
    output,
  ]);
};

export type LoudnessReport = {
  integratedLufs: number;
  truePeakDb: number;
  samplePeakDb: number;
};

/** Integrated loudness, true peak (dBTP) and sample peak (dBFS) of a file. */
export const measure = (file: string): LoudnessReport => {
  const res = run("ffmpeg", [
    "-hide_banner",
    "-nostats",
    "-i",
    file,
    "-af",
    "ebur128=peak=true+sample",
    "-f",
    "null",
    "-",
  ]);
  const summary = res.stderr.slice(res.stderr.lastIndexOf("Summary:"));
  const num = (re: RegExp) => parseFloat(re.exec(summary)?.[1] ?? "NaN");
  return {
    integratedLufs: num(/I:\s+(-?[\d.]+|-inf) LUFS/),
    truePeakDb: num(/True peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS/),
    samplePeakDb: num(/Sample peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS/),
  };
};

/**
 * Master the rendered mix to `I` LUFS / `TP` dBTP and mux it with the
 * (audio-less) video. The video stream is copied, not re-encoded.
 */
export const masterAndMux = (opts: {
  video: string;
  mix: string;
  output: string;
  I: number;
  TP: number;
}) => {
  const target = `I=${opts.I}:TP=${opts.TP}:LRA=11`;
  const m = loudnormMeasure(opts.mix, "", target);
  const apply =
    `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}` +
    `:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
  run("ffmpeg", [
    "-hide_banner",
    "-y",
    "-i",
    opts.video,
    "-i",
    opts.mix,
    "-map",
    "0:v",
    "-map",
    "1:a",
    "-c:v",
    "copy",
    "-af",
    apply,
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-movflags",
    "+faststart",
    opts.output,
  ]);
};
