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
  state: McpPhotoCellState;
  src: string;
  /** Transparent overlay layer (clothes / bikini) stacked over `src`. */
  topSrc?: string;
  /** CSS-drawn card art between `src` and `topSrc`. */
  design?: McpPhotoCellDesign;
  playPrice?: number;
  onPlay?: () => void;
};

/** One photo-grid cell (`.mcp-photo-cell`) with a forced state, for the lab. */
export function McpPhotoCell({ state, src, topSrc, design, playPrice = 8, onPlay }: Props) {
  const cfg: {
    cls: string;
    unlocked: boolean;
    cta?: { freePlay?: boolean; tuckedAway?: boolean };
  } = MCP_PHOTO_CELL_STATES[state];
  return (
    <div className={`mcp-photo-cell ${cfg.cls}`}>
      <img src={src} alt="" className="mcp-photo-img" />
      {design ? (
        <div className="mcp-photo-design" aria-hidden="true">
          <span className="mcp-photo-design__rule" style={{ top: "10%" }} />
          <p className="mcp-photo-design__code">{design.code}</p>
          <span className="mcp-photo-design__rule" style={{ top: "19%" }} />
          <p className="mcp-photo-design__name">
            {design.name.split(" ").map((word) => (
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
          className="mcp-photo-img"
          style={{ position: "absolute", inset: 0 }}
        />
      ) : null}
      <div className="mcp-photo-lock-banner">
        <LockStatusBanner status={cfg.unlocked ? "unlocked" : "locked"} />
      </div>
      {cfg.cta ? (
        <McpPhotoPlayCta
          playPrice={playPrice}
          coins
          freePlay={cfg.cta.freePlay}
          tuckedAway={cfg.cta.tuckedAway}
          ariaLabel={`Play photo for ${playPrice} coins`}
          onPlay={onPlay ?? (() => undefined)}
        />
      ) : null}
    </div>
  );
}
