import { useEffect, useRef, useState } from "react";

export const PHOTO_FIRE_RUSH_S = 5;

type PhotoFireRushProps = {
  /** Seconds to count down (shows 5 → 4 → 3 → 2 → 1). */
  seconds?: number;
  onExpire: () => void;
};

/**
 * Top HUD after Ready→Go: 5 → 4 → 3 → 2 → 1, then unmounts via onExpire.
 * pointer-events none — does not block scratching.
 */
export function PhotoFireRush({
  seconds = PHOTO_FIRE_RUSH_S,
  onExpire,
}: PhotoFireRushProps) {
  const start = Math.max(1, Math.ceil(seconds));
  const [left, setLeft] = useState(start);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const finishedRef = useRef(false);

  useEffect(() => {
    finishedRef.current = false;
    setLeft(start);
    const startedAt = performance.now();
    const totalMs = start * 1000;

    const finish = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setLeft(0);
      onExpireRef.current();
    };

    const intervalId = window.setInterval(() => {
      const remainingMs = totalMs - (performance.now() - startedAt);
      if (remainingMs <= 0) {
        window.clearInterval(intervalId);
        finish();
        return;
      }
      setLeft(Math.max(1, Math.ceil(remainingMs / 1000)));
    }, 100);

    const expireId = window.setTimeout(finish, totalMs);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(expireId);
    };
  }, [start]);

  if (left <= 0) return null;

  return (
    <div
      className="photo-fire-rush"
      aria-live="polite"
      aria-label={`${left} seconds to clear the scratch for fire mode`}
    >
      <span key={left} className="photo-fire-rush__count" aria-hidden="true">
        {left}
      </span>
    </div>
  );
}
