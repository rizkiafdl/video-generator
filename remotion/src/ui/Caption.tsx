import {
  createTikTokStyleCaptions,
  type Caption,
  type TikTokPage,
} from "@remotion/captions";
import { useMemo } from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useStyle } from "../style/context";
import { FONTS } from "../style/fonts";
import { captionRect } from "./layout";
import { applyCase, textOutline } from "./textStyle";

// Short pages (~3 words) keep captions to 1–2 lines inside the caption band.
const PAGE_MS = 900;
// A page stays this long after its last word, never into the next scene's head.
const HOLD_MS = 250;

const CaptionPage: React.FC<{ page: TikTokPage }> = ({ page }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { tokens, paint } = useStyle();
  const c = tokens.caption;
  const nowMs = page.startMs + (frame / fps) * 1000;
  const rect = captionRect(width, height);

  return (
    <div
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        fontFamily: FONTS[c.font].family,
        fontWeight: FONTS[c.font].weight,
        fontSize: c.size,
        lineHeight: tokens.ui.kit === "pixel" ? 1.5 : 1.2,
        whiteSpace: "pre-wrap",
        color: paint("label"),
        textShadow: textOutline(tokens.ui.kit, tokens.outline.color, 6),
      }}
    >
      <div>
        {page.tokens.map((token, i) => (
          <span
            key={`${token.fromMs}-${i}`}
            style={{
              color:
                token.fromMs <= nowMs && token.toMs > nowMs
                  ? paint(c.highlight)
                  : undefined,
            }}
          >
            {applyCase(token.text, c.case)}
          </span>
        ))}
      </div>
    </div>
  );
};

/** Word-by-word captions (SPEC §1.6), one page at a time, inside the caption band. */
export const Captions: React.FC<{ captions: Caption[] }> = ({ captions }) => {
  const { fps } = useVideoConfig();
  const { pages } = useMemo(
    () =>
      createTikTokStyleCaptions({
        captions,
        combineTokensWithinMilliseconds: PAGE_MS,
      }),
    [captions],
  );

  return (
    <AbsoluteFill>
      {pages.map((page, i) => {
        const from = Math.round((page.startMs / 1000) * fps);
        const next = pages[i + 1];
        const lastWordEnd = page.tokens[page.tokens.length - 1].toMs + HOLD_MS;
        const endMs = next ? Math.min(next.startMs, lastWordEnd) : lastWordEnd;
        const to = Math.round((endMs / 1000) * fps);
        if (to <= from) return null;
        return (
          <Sequence
            key={i}
            name={`caption ${i}`}
            from={from}
            durationInFrames={to - from}
            layout="none"
          >
            <CaptionPage page={page} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
