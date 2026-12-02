import type { CSSProperties } from "react";
import { LockStatusBanner } from "@/components/lock-status/LockStatusBanner";
import { McpPhotoPlayCta } from "@/components/creator/McpPhotoPlayCta";
import "./motion-card-page.css";
import "./McpPhotoCell.css";

/** Each state = the exact class/CTA combo the creator screens produce. */
export const MCP_PHOTO_CELL_STATES = {
  "is-locked": { cls: "is-locked", unlocked: false },
  "is-locked has-price-cta": {
    cls: "is-locked has-price-cta",
    unlocked: false,
    cta: {},
  },
  "is-unplayed has-price-cta": {
    cls: "is-unplayed has-price-cta",
    unlocked: false,
    cta: {},
  },
  "is-unplayed has-price-cta (free play)": {
    cls: "is-unplayed has-price-cta",
    unlocked: false,
    cta: { freePlay: true },
  },
  "is-unplayed is-tucking-cta": {
    cls: "is-unplayed is-tucking-cta",
    unlocked: false,
    cta: { tuckedAway: true },
  },
  "is-unlocked": { cls: "is-unlocked", unlocked: true },
  "is-unlocked has-price-cta": {
    cls: "is-unlocked has-price-cta",
    unlocked: true,
    cta: {},
  },
} as const;

export type McpPhotoCellState = keyof typeof MCP_PHOTO_CELL_STATES;

export type McpPhotoCellDesign = {
  code: string;
  name: string;
  tag: string;
};

type Props = {
  src: string;
  /** Transparent overlay layer (clothes / bikini) stacked over `src`. */
  topSrc?: string;
  /** CSS-drawn card art between `src` and `topSrc`. */
  design?: McpPhotoCellDesign;
  /** Lab: force a named class/CTA combo. Prefer flags below on live screens. */
  state?: McpPhotoCellState;
  unlocked?: boolean;
  /** false → empty locked slot (no photo art yet). */
  hasPhoto?: boolean;
  showCta?: boolean;
  freePlay?: boolean;
  tuckedAway?: boolean;
  playPrice?: number;
  coins?: boolean;
  ariaLabel?: string;
  onPlay?: () => void;
  style?: CSSProperties;
};

function resolveCell({
  state,
  unlocked = false,
  hasPhoto = true,
  showCta = false,
  freePlay = false,
  tuckedAway = false,
}: Pick<
  Props,
  "state" | "unlocked" | "hasPhoto" | "showCta" | "freePlay" | "tuckedAway"
>): {
  cls: string;
  unlocked: boolean;
  cta?: { freePlay?: boolean; tuckedAway?: boolean };
} {
  if (state) return MCP_PHOTO_CELL_STATES[state];
  return {
    cls: [
      unlocked ? "is-unlocked" : hasPhoto ? "is-unplayed" : "is-locked",
      showCta ? (tuckedAway ? "is-tucking-cta" : "has-price-cta") : "",
    ]
      .filter(Boolean)
      .join(" "),
    unlocked,
    cta: showCta ? { freePlay, tuckedAway } : undefined,
  };
}

/** One photo-grid cell (`.mcp-photo-cell`) — lab + creator theme screens. */
export function McpPhotoCell({
  state,
  src,
  topSrc,
  design,
  unlocked,
  hasPhoto,
  showCta,
  freePlay,
  tuckedAway,
  playPrice = 8,
  coins = false,
  ariaLabel,
  onPlay,
  style,
}: Props) {
  const cfg = resolveCell({
    state,
    unlocked,
    hasPhoto,
    showCta,
    freePlay,
    tuckedAway,
  });
  return (
    <div className={`mcp-photo-cell ${cfg.cls}`} style={style}>
      <img src={src} alt="" className="mcp-photo-img" />
      {design ? (
        <div className="mcp-photo-design" aria-hidden="true">
          <span className="mcp-photo-design__rule" style={{ top: "10%" }} />
          <p className="mcp-photo-design__code">{design.code}</p>
          <span className="mcp-photo-design__rule" style={{ top: "19%" }} />
          <p className="mcp-photo-design__name">
            {design.name.split(/\s+/).filter(Boolean).map((word) => (
              <span key={word}>{word}</span>
            ))}
          </p>
          <div className="mcp-photo-design__pills">
            <span className="mcp-photo-design__pill">{design.tag}</span>
          </div>
        </div>
      ) : null}
      {topSrc ? (
        <img
          src={topSrc}
          alt=""
          className="mcp-photo-img mcp-photo-img--top"
          style={{ position: "absolute", inset: 0, zIndex: 1 }}
        />
      ) : null}      <div className="mcp-photo-lock-banner">
        <LockStatusBanner status={cfg.unlocked ? "unlocked" : "locked"} />
      </div>
      {cfg.cta ? (
        <McpPhotoPlayCta
          playPrice={playPrice}
          coins={coins}
          freePlay={cfg.cta.freePlay}
          tuckedAway={cfg.cta.tuckedAway}
          ariaLabel={
            ariaLabel ??
            (cfg.cta.freePlay
              ? "Free Play photo"
              : `Play photo for ${playPrice} ${coins ? "coins" : "diamonds"}`)
          }
          onPlay={onPlay ?? (() => undefined)}
        />
      ) : null}
    </div>
  );
}
