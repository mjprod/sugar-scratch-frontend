import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  createPopCoins,
  POP_COINS_DURATION_S,
  POP_COINS_FROM,
  POP_COINS_TO,
} from "./popCoins";
import "./PhotoCountdown.css";

export type PhotoCountdownProps = {
  /** Square edge length in CSS px. Default 230 (fever / POP COINS slot). */
  size?: number;
  /** Starting countdown number. Fixed at 999 by PopCoins art. */
  from?: number;
  /** Ending countdown number. Fixed at 100 by PopCoins art. */
  to?: number;
  /** Countdown duration in seconds. Default 8 (PopCoins). */
  duration?: number;
  /** When false, mounts idle until remount. Default true. */
  autoplay?: boolean;
  /** Unused — PopCoins runs at authored pace. Kept for call-site compat. */
  speed?: number;
  onComplete?: () => void;
  className?: string;
  style?: CSSProperties;
};

/**
 * POP COINS circular countdown (WebGL ring + SVG lettering/reels).
 * Mount → PopCoins.start(); popcoins:complete → onComplete; unmount → destroy().
 */
export function PhotoCountdown({
  size = 230,
  duration = POP_COINS_DURATION_S,
  autoplay = true,
  onComplete,
  className,
  style,
}: PhotoCountdownProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const finishedRef = useRef(false);
  const [label, setLabel] = useState(`Countdown ${POP_COINS_FROM}`);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    finishedRef.current = false;
    setLabel(`Countdown ${POP_COINS_FROM}`);
    let fallbackTimer = 0;

    const finish = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setLabel(`Countdown ${POP_COINS_TO}`);
      onCompleteRef.current?.();
    };

    const finishFromError = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setLabel("Countdown unavailable");
      fallbackTimer = window.setTimeout(
        () => onCompleteRef.current?.(),
        Math.max(0, duration) * 1000,
      );
    };

    const onStart = () => setLabel(`Countdown ${POP_COINS_FROM}`);
    const onCompleteEvent = () => finish();

    window.addEventListener("popcoins:start", onStart);
    window.addEventListener("popcoins:complete", onCompleteEvent);
    window.addEventListener("popcoins:error", finishFromError);

    const api = createPopCoins(host, { duration });

    if (finishedRef.current) {
      // Setup already emitted error.
    } else if (autoplay) {
      api.start();
    }

    return () => {
      window.removeEventListener("popcoins:start", onStart);
      window.removeEventListener("popcoins:complete", onCompleteEvent);
      window.removeEventListener("popcoins:error", finishFromError);
      window.clearTimeout(fallbackTimer);
      api.destroy();
    };
  }, [autoplay, duration]);

  return (
    <div
      ref={hostRef}
      className={["photo-countdown", className].filter(Boolean).join(" ")}
      style={{ width: size, height: size, ...style }}
      aria-live="polite"
      aria-label={label}
    />
  );
}
