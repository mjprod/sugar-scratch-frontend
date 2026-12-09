import { useEffect, useRef, useState, type CSSProperties } from "react";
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

type EnterPhase = "loading" | "fade" | "design";

const FADE_MS = 420;
const STAGGER_MS = 90;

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

function waitForImg(img: HTMLImageElement | null): Promise<void> {
  if (!img) return Promise.resolve();
  const settle = async () => {
    if (typeof img.decode === "function") {
      try {
        await img.decode();
      } catch {
        /* broken / already decoded */
      }
    }
  };
  if (img.complete && img.naturalWidth > 0) return settle();
  return new Promise((resolve) => {
    const finish = () => {
      img.removeEventListener("load", finish);
      img.removeEventListener("error", finish);
      void settle().then(resolve);
    };
    img.addEventListener("load", finish);
    img.addEventListener("error", finish);
  });
}

function designIndexFromStyle(style?: CSSProperties): number {
  if (!style) return 0;
  const raw = (style as Record<string, unknown>)["--mcp-photo-design-i"];
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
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
  const bgRef = useRef<HTMLImageElement>(null);
  const topRef = useRef<HTMLImageElement>(null);
  const [phase, setPhase] = useState<EnterPhase>("loading");
  /** Survives Strict Mode remount — don't flash skeleton for the same assets. */
  const startedKeyRef = useRef<string | null>(null);
  const stagger = designIndexFromStyle(style);

  useEffect(() => {
    let cancelled = false;
    let designTimer = 0;
    const key = `${src}\0${topSrc ?? ""}\0${stagger}`;

    // Parent holds empty src until scratch layers settle — stay on skeleton.
    if (!src.trim()) {
      startedKeyRef.current = null;
      setPhase("loading");
      return () => {
        cancelled = true;
      };
    }

    // Same asset set already started (Strict Mode effect re-run) — resume
    // without resetting to loading, which is the visible blink.
    const resume = startedKeyRef.current === key;
    if (!resume) {
      startedKeyRef.current = key;
      setPhase("loading");
    }

    void (async () => {
      await waitForImg(bgRef.current);
      if (topSrc) await waitForImg(topRef.current);
      await new Promise<void>((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      );
      if (cancelled) return;
      setPhase("fade");
      designTimer = window.setTimeout(
        () => {
          if (!cancelled) setPhase("design");
        },
        stagger * STAGGER_MS + FADE_MS,
      );
    })();
    return () => {
      cancelled = true;
      window.clearTimeout(designTimer);
    };
  }, [src, topSrc, stagger]);

  return (
    <div
      className={[
        "mcp-photo-cell",
        cfg.cls,
        phase === "loading" ? "is-loading" : "",
        phase === "fade" || phase === "design" ? "is-fade" : "",
        phase === "design" ? "is-design" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
      aria-busy={phase === "loading" ? true : undefined}
    >
      <div className="mcp-photo-skeleton" aria-hidden="true" />
      {/*
        Inline opacity — unlocked/unplayed img rules can't flash a frame, and
        we don't depend on stylesheet order for the first paint.
      */}
      <div
        className="mcp-photo-reveal"
        style={{
          opacity: phase === "loading" ? 0 : 1,
          transition:
            phase === "loading"
              ? undefined
              : `opacity ${FADE_MS}ms ease ${stagger * STAGGER_MS}ms`,
          pointerEvents: phase === "loading" ? "none" : "auto",
        }}
      >
        {src ? (
          <img ref={bgRef} src={src} alt="" className="mcp-photo-img" />
        ) : null}
        {design && phase === "design" ? (
          <div className="mcp-photo-design" aria-hidden="true">
            <span className="mcp-photo-design__rule" style={{ top: "10%" }} />
            <p className="mcp-photo-design__code">{design.code}</p>
            <span className="mcp-photo-design__rule" style={{ top: "19%" }} />
            <p className="mcp-photo-design__name">
              {design.name.split(/\s+/).filter(Boolean).map((word, i) => (
                <span key={`${i}-${word}`}>{word}</span>
              ))}
            </p>
            <div className="mcp-photo-design__pills">
              <span className="mcp-photo-design__pill">{design.tag}</span>
            </div>
          </div>
        ) : null}
        {topSrc ? (
          <img
            ref={topRef}
            src={topSrc}
            alt=""
            className="mcp-photo-img mcp-photo-img--top"
          />
        ) : null}
        <div className="mcp-photo-lock-banner">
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
    </div>
  );
}
