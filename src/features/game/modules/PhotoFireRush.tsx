import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { DotLottieReact, type DotLottie } from "@lottiefiles/dotlottie-react";
import "@/lib/lottie/setupWasm";
import { lottieRenderConfig } from "@/utils/lottieRender";

export const PHOTO_FIRE_RUSH_S = 8;

export const PHOTO_FIRE_RUSH_LOTTIE_SRC = "/lottie/lottieFeverCountdown.lottie";

/** Authored timeline of `lottieFeverCountdown.lottie` (480 frames @ 60fps = 8s). */
const FEVER_LOTTIE_FPS = 60;
const FEVER_LOTTIE_TOTAL_FRAMES = 480;

/** Top-center fever countdown — 20% of the prior 350px stage mark. */
const FIRE_RUSH_SIZE_PX = 70;

type PhotoFireRushProps = {
  /** Seconds to count down (timer owns expire; Lottie is visual-only). */
  seconds?: number;
  /**
   * Hue-rotate in degrees for the fever Lottie.
   * When `hueManual` is set, drives `filter` directly (lab slider).
   */
  hueDeg?: number;
  /** Lab: stop the auto hue cycle and use `hueDeg` from the debug slider. */
  hueManual?: boolean;
  onExpire: () => void;
};

/**
 * After Ready→Go: top-center fever countdown Lottie while the player scratches.
 * pointer-events none — does not block scratching. Completion is timer-owned.
 *
 * Plays at authored 60fps (speed 1). When the window ends the last frame stays
 * mounted; the parent kicks autoscratch from onExpire.
 */
export function PhotoFireRush({
  seconds = PHOTO_FIRE_RUSH_S,
  hueDeg = 0,
  hueManual = false,
  onExpire,
}: PhotoFireRushProps) {
  const start = Math.max(1, Math.ceil(seconds));
  const [left, setLeft] = useState(start);
  const [frozen, setFrozen] = useState(false);
  const [dotLottie, setDotLottie] = useState<DotLottie | null>(null);
  const [lottieFailed, setLottieFailed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;
  const finishedRef = useRef(false);
  const dotLottieRef = useRef<DotLottie | null>(null);
  dotLottieRef.current = dotLottie;
  const lottieSrc = useMemo(
    () =>
      typeof window === "undefined"
        ? PHOTO_FIRE_RUSH_LOTTIE_SRC
        : new URL(PHOTO_FIRE_RUSH_LOTTIE_SRC, window.location.href).href,
    [],
  );
  /** Match the fire window to the authored 8s / 60fps clip (full pass at speed 1). */
  const segment = useMemo((): [number, number] => {
    const end = Math.min(
      FEVER_LOTTIE_TOTAL_FRAMES - 1,
      Math.max(1, Math.round(start * FEVER_LOTTIE_FPS) - 1),
    );
    return [0, end];
  }, [start]);
  const segmentEndRef = useRef(segment[1]);
  segmentEndRef.current = segment[1];
  const renderConfig = useMemo(
    () =>
      lottieRenderConfig({
        // Explicit width/height props size the buffer — autoResize thrash
        // against CSS fights the 60fps clock while WebGL scratch is running.
        autoResize: false,
        freezeOnOffscreen: false,
      }),
    [],
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    finishedRef.current = false;
    setFrozen(false);
    setLeft(start);
    const startedAt = performance.now();
    const totalMs = start * 1000;

    const parkLastFrame = () => {
      const player = dotLottieRef.current;
      if (!player) return;
      try {
        player.setFrame(segmentEndRef.current);
        player.pause();
      } catch {
        /* torn down */
      }
    };

    const finish = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setLeft(0);
      setFrozen(true);
      parkLastFrame();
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

  useEffect(() => {
    if (!dotLottie || reduceMotion) return;
    const kick = () => {
      try {
        // Keep speed at 1 — stretching the clip was the choppiness.
        dotLottie.setSpeed(1);
        dotLottie.setUseFrameInterpolation(true);
        if (!dotLottie.isPlaying && !finishedRef.current) void dotLottie.play();
      } catch {
        /* torn down */
      }
    };
    const onLoadError = () => setLottieFailed(true);
    const onComplete = () => {
      // Lottie finished a hair early — hold the end pose until the timer parks.
      try {
        dotLottie.setFrame(segmentEndRef.current);
        dotLottie.pause();
      } catch {
        /* torn down */
      }
    };
    dotLottie.addEventListener("load", kick);
    dotLottie.addEventListener("loadError", onLoadError);
    dotLottie.addEventListener("complete", onComplete);
    if (dotLottie.isLoaded) kick();
    return () => {
      dotLottie.removeEventListener("load", kick);
      dotLottie.removeEventListener("loadError", onLoadError);
      dotLottie.removeEventListener("complete", onComplete);
    };
  }, [dotLottie, reduceMotion]);

  // Timer already parked us — re-apply last frame if the player mounts late.
  useEffect(() => {
    if (!frozen || !dotLottie) return;
    try {
      dotLottie.setFrame(segmentEndRef.current);
      dotLottie.pause();
    } catch {
      /* torn down */
    }
  }, [frozen, dotLottie]);

  const showFallback = reduceMotion || lottieFailed;

  const hue = ((hueDeg % 360) + 360) % 360;

  return (
    <div
      className={[
        "photo-fire-rush",
        frozen ? "is-frozen" : "",
        hueManual ? "is-hue-manual" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={
        hueManual
          ? ({ ["--fever-hue"]: `${hue}deg` } as CSSProperties)
          : undefined
      }
      aria-live="polite"
      aria-label={
        frozen
          ? "Fever countdown finished"
          : `${left} seconds to clear the scratch for fire mode`
      }
    >
      {showFallback ? (
        <span key={left || "done"} className="photo-fire-rush__count" aria-hidden="true">
          {frozen ? "0" : left}
        </span>
      ) : (
        <DotLottieReact
          src={lottieSrc}
          autoplay
          loop={false}
          speed={1}
          segment={segment}
          useFrameInterpolation
          width={FIRE_RUSH_SIZE_PX}
          height={FIRE_RUSH_SIZE_PX}
          className="photo-fire-rush__lottie"
          style={{ width: FIRE_RUSH_SIZE_PX, height: FIRE_RUSH_SIZE_PX }}
          renderConfig={renderConfig}
          dotLottieRefCallback={setDotLottie}
        />
      )}
    </div>
  );
}
