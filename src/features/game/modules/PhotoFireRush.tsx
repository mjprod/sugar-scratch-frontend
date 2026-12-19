import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createFeverMode, FEVER_DURATION_S } from "./feverMode";

/** Fever Mode sequence length (matches FeverMode DURATION / garment auto-scratch). */
export const PHOTO_FIRE_RUSH_S = FEVER_DURATION_S;

/** Shared fever ↔ POP COINS base slot (~10% under authored 256). */
export const PHOTO_POP_SLOT_SIZE_PX = 207;
/** Fever countdown draws 10% larger than the shared POP COINS slot. */
export const PHOTO_FEVER_SLOT_SIZE_PX = Math.round(PHOTO_POP_SLOT_SIZE_PX * 1.1);

/** CSS leave length — keep in sync with `.photo-fire-rush.is-leaving`. */
export const PHOTO_FEVER_LEAVE_MS = 420;

type PhotoFireRushProps = {
  /** Kept for callers; FeverMode uses its fixed 8s timeline. */
  seconds?: number;
  onExpire: () => void;
  /** Play anticipate-out before unmount (hand off to POP COINS). */
  leaving?: boolean;
  onLeaveEnd?: () => void;
};

/**
 * After Ready→Go: Fever Mode WebGL (same size/slot as POP COINS).
 * pointer-events none — does not block scratching.
 * Mount → FeverMode.start(); fever:complete → onExpire; unmount → destroy().
 */
export function PhotoFireRush({
  onExpire,
  leaving = false,
  onLeaveEnd,
}: PhotoFireRushProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const onLeaveEndRef = useRef(onLeaveEnd);
  onLeaveEndRef.current = onLeaveEnd;
  const leaveDoneRef = useRef(false);
  const finishedRef = useRef(false);
  const [label, setLabel] = useState("Fever mode");
  const [frozen, setFrozen] = useState(false);

  useEffect(() => {
    if (!leaving) {
      leaveDoneRef.current = false;
      return;
    }
    const finishLeave = () => {
      if (leaveDoneRef.current) return;
      leaveDoneRef.current = true;
      onLeaveEndRef.current?.();
    };
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finishLeave();
        return;
      }
    } catch {
      /* keep CSS leave */
    }
    const fallback = window.setTimeout(finishLeave, PHOTO_FEVER_LEAVE_MS + 40);
    return () => window.clearTimeout(fallback);
  }, [leaving]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    finishedRef.current = false;
    setFrozen(false);
    setLabel("Fever mode");
    let fallbackTimer = 0;

    const finishFromError = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setFrozen(true);
      setLabel("Fever mode unavailable");
      // WebGL failed — still advance so auto-scratch is not stuck.
      fallbackTimer = window.setTimeout(
        () => onExpireRef.current(),
        FEVER_DURATION_S * 1000,
      );
    };

    const onStart = () => setLabel("Fever mode");
    const onMissed = () => {
      setFrozen(true);
      setLabel("Fever missed");
    };
    const onComplete = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setFrozen(true);
      setLabel("Fever countdown finished");
      onExpireRef.current();
    };

    window.addEventListener("fever:start", onStart);
    window.addEventListener("fever:missed", onMissed);
    window.addEventListener("fever:complete", onComplete);
    window.addEventListener("fever:error", finishFromError);

    const api = createFeverMode(host);

    if (api.state === "unavailable") {
      finishFromError();
    } else {
      api.start();
    }

    return () => {
      window.removeEventListener("fever:start", onStart);
      window.removeEventListener("fever:missed", onMissed);
      window.removeEventListener("fever:complete", onComplete);
      window.removeEventListener("fever:error", finishFromError);
      window.clearTimeout(fallbackTimer);
      api.destroy();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={[
        "photo-fire-rush",
        frozen ? "is-frozen" : "",
        leaving ? "is-leaving" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={
        {
          ["--photo-pop-size" as string]: `${PHOTO_FEVER_SLOT_SIZE_PX}px`,
        } as CSSProperties
      }
      aria-live="polite"
      aria-label={label}
      onAnimationEnd={(event) => {
        if (!leaving) return;
        if (event.target !== event.currentTarget) return;
        if (event.animationName !== "photo-slot-leave") return;
        if (leaveDoneRef.current) return;
        leaveDoneRef.current = true;
        onLeaveEndRef.current?.();
      }}
    />
  );
}
