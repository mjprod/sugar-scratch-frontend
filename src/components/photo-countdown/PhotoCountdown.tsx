import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { DotLottieReact, type DotLottie } from "@lottiefiles/dotlottie-react";
import CountUp from "@/pages/lp-build/CountUp.jsx";
import "@/lib/lottie/setupWasm";
import { lottieRenderConfig } from "@/utils/lottieRender";
import "./PhotoCountdown.css";

export const PHOTO_COUNTDOWN_LOOP_LOTTIE_SRC =
  "/lottie/lottieCircleCountdownLoop.lottie";
export const PHOTO_COUNTDOWN_TEXT_LOTTIE_SRC =
  "/lottie/lottieCircleCountdownText.lottie";

/** Extra ms after `duration` so a late Lottie complete cannot strand the gate. */
const COMPLETE_BUFFER_MS = 400;

/** Authored length of both circle lotties (360 frames @ 60fps). */
const LOTTIE_NATIVE_FRAMES = 360;

export type PhotoCountdownProps = {
  /** Square edge length in CSS px. Default 192. */
  size?: number;
  /** Starting countdown number. Default 999. */
  from?: number;
  /** Ending countdown number. Default 100. */
  to?: number;
  /** Digit countdown duration in seconds. Default 4. Lotties play at speed 1. */
  duration?: number;
  autoplay?: boolean;
  /** Playback speed. Default 1 (authored 60fps). */
  speed?: number;
  onComplete?: () => void;
  className?: string;
  style?: CSSProperties;
};

function useSyncLottieSize(player: DotLottie | null, size: number) {
  useEffect(() => {
    if (!player) return;
    const syncSize = () => {
      try {
        player.resize();
        // Buffer = CSS px × renderConfig.devicePixelRatio. Lock the CSS box to
        // `size` so a retina bitmap is never stretched soft by stage canvas rules.
        const surface = player.canvas;
        if (surface instanceof HTMLCanvasElement) {
          surface.style.setProperty("width", `${size}px`, "important");
          surface.style.setProperty("height", `${size}px`, "important");
        }
      } catch {
        /* torn down */
      }
    };
    syncSize();
    player.addEventListener("load", syncSize);
    return () => {
      player.removeEventListener("load", syncSize);
    };
  }, [player, size]);
}

/**
 * Play once at authored 60fps (speed 1). No time-stretch, no loop — park on
 * the last frame when the clip finishes.
 */
function usePlayOnceFreeze(
  player: DotLottie | null,
  autoplay: boolean,
  speed = 1,
) {
  useEffect(() => {
    if (!player) return;

    const parkLastFrame = () => {
      try {
        const total =
          player.totalFrames > 0 ? player.totalFrames : LOTTIE_NATIVE_FRAMES;
        player.setFrame(Math.max(0, total - 1));
        player.pause();
      } catch {
        /* torn down */
      }
    };

    const apply = () => {
      try {
        player.setSpeed(speed > 0 ? speed : 1);
        player.resize();
        if (autoplay) {
          player.setFrame(0);
          if (!player.isPlaying) player.play();
        }
      } catch {
        /* torn down */
      }
    };

    player.addEventListener("load", apply);
    player.addEventListener("complete", parkLastFrame);
    if (player.isLoaded) apply();
    return () => {
      player.removeEventListener("load", apply);
      player.removeEventListener("complete", parkLastFrame);
    };
  }, [player, autoplay, speed]);
}

/**
 * Circular countdown for photo scratch flows:
 * ring + text Lotties (play once @ speed 1, freeze last frame) + rolling digits.
 * Gate completion is still timer-owned (Lottie complete is only a fast-path).
 */
export function PhotoCountdown({
  size = 192,
  from = 999,
  to = 100,
  duration = 4,
  autoplay = true,
  speed = 1,
  onComplete,
  className,
  style,
}: PhotoCountdownProps) {
  const [loopPlayer, setLoopPlayer] = useState<DotLottie | null>(null);
  const [textPlayer, setTextPlayer] = useState<DotLottie | null>(null);
  const finishedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const renderConfig = useMemo(
    () =>
      lottieRenderConfig({
        // Explicit width/height + resize() own the buffer; autoResize thrash
        // against CSS left soft/choppy canvases at ~230 CSS px on retina.
        autoResize: false,
        freezeOnOffscreen: false,
      }),
    [],
  );

  useSyncLottieSize(loopPlayer, size);
  useSyncLottieSize(textPlayer, size);
  usePlayOnceFreeze(loopPlayer, autoplay, speed);
  usePlayOnceFreeze(textPlayer, autoplay, speed);

  const startedAtRef = useRef(0);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCompleteRef.current?.();
  };

  // Timer owns completion — DotLottie can emit a spurious early "complete".
  useEffect(() => {
    finishedRef.current = false;
    startedAtRef.current = performance.now();
    if (!onComplete) return;
    const ms = Math.max(0, duration) * 1000 + COMPLETE_BUFFER_MS;
    const timer = window.setTimeout(finish, ms);
    return () => window.clearTimeout(timer);
  }, [duration, onComplete, from, to, size]);

  useEffect(() => {
    if (!textPlayer || !onComplete) return;
    const minMs = Math.max(0, duration) * 1000 * 0.85;
    const onLottieComplete = () => {
      if (performance.now() - startedAtRef.current < minMs) return;
      finish();
    };
    textPlayer.addEventListener("complete", onLottieComplete);
    return () => {
      textPlayer.removeEventListener("complete", onLottieComplete);
    };
  }, [textPlayer, onComplete, duration]);

  return (
    <div
      className={[
        "photo-countdown relative inline-grid place-items-center",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{ width: size, height: size, ...style }}
      aria-label="Photo countdown"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <DotLottieReact
          src={PHOTO_COUNTDOWN_LOOP_LOTTIE_SRC}
          autoplay={autoplay}
          loop={false}
          useFrameInterpolation
          width={size}
          height={size}
          style={{ width: size, height: size }}
          renderConfig={renderConfig}
          dotLottieRefCallback={setLoopPlayer}
        />
      </div>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <DotLottieReact
          src={PHOTO_COUNTDOWN_TEXT_LOTTIE_SRC}
          autoplay={autoplay}
          loop={false}
          useFrameInterpolation
          width={size}
          height={size}
          style={{ width: size, height: size }}
          renderConfig={renderConfig}
          dotLottieRefCallback={setTextPlayer}
        />
      </div>
      <span
        className="pointer-events-none absolute select-none font-bold tracking-tight tabular-nums"
        style={{
          top: "54%",
          left: "calc(50% - 0.3rem)",
          transform: "translate(-50%, -50%)",
          color: "#FEEAE1",
          fontSize: "var(--text-page)",
          lineHeight: 1,
          textShadow:
            "0 0 12px rgb(234 46 137 / 0.55), 0 1px 2px rgb(0 0 0 / 0.75)",
        }}
        aria-live="off"
      >
        <CountUp
          className="photo-countdown__digits"
          from={from}
          to={to}
          mode="roll"
          easing="easeOut"
          format="standard"
          trigger="load"
          duration={duration}
        />
      </span>
    </div>
  );
}
