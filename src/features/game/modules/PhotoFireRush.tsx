import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createFeverMode, FEVER_DURATION_S } from "./feverMode";

/** Fever Mode sequence length (matches FeverMode DURATION / garment auto-scratch). */
export const PHOTO_FIRE_RUSH_S = FEVER_DURATION_S;

/** Shared fever ↔ POP COINS slot size (~10% under authored 256). */
export const PHOTO_POP_SLOT_SIZE_PX = 230;

type PhotoFireRushProps = {
  /** Kept for callers; FeverMode uses its fixed 8s timeline. */
  seconds?: number;
  onExpire: () => void;
};

/**
 * After Ready→Go: Fever Mode WebGL (same size/slot as POP COINS).
 * pointer-events none — does not block scratching.
 * Mount → FeverMode.start(); fever:complete → onExpire; unmount → destroy().
 */
export function PhotoFireRush({ onExpire }: PhotoFireRushProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const finishedRef = useRef(false);
  const [label, setLabel] = useState("Fever mode");
  const [frozen, setFrozen] = useState(false);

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
      className={["photo-fire-rush", frozen ? "is-frozen" : ""]
        .filter(Boolean)
        .join(" ")}
      style={
        {
          ["--photo-pop-size" as string]: `${PHOTO_POP_SLOT_SIZE_PX}px`,
        } as CSSProperties
      }
      aria-live="polite"
      aria-label={label}
    />
  );
}
