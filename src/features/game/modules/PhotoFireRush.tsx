import { useEffect, useRef, useState } from "react";

export const PHOTO_FIRE_RUSH_S = 5;

type PhotoFireRushProps = {
  /** Seconds to count down (shows 5 → 4 → 3 → 2 → 1). */
  seconds?: number;
  onExpire: () => void;
};

/**
 * Top HUD after Ready→Go: 5 → 4 → 3 → 2 → 1.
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
    let current = start;

    const intervalId = window.setInterval(() => {
      current -= 1;
      if (current <= 0) {
        window.clearInterval(intervalId);
        if (!finishedRef.current) {
          finishedRef.current = true;
          setLeft(0);
          onExpireRef.current();
        }
        return;
      }
      setLeft(current);
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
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
