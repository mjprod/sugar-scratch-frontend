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
const LOTTIE_NATIVE_DURATION_S = 6;
/** CoreArc trim hits 100% at this frame — use as segment end so loading spans full duration. */
const TEXT_FILL_END_FRAME = 270;
const TEXT_FILL_NATIVE_DURATION_S = TEXT_FILL_END_FRAME / 60;

export type PhotoCountdownProps = {
  /** Square edge length in CSS px. Default 192. */
  size?: number;
  /** Starting countdown number. Default 999. */
  from?: number;
  /** Ending countdown number. Default 100. */
  to?: number;
  /** Digit + ring duration in seconds. Default 4. */
  duration?: number;
  autoplay?: boolean;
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
 * Stretch playback so one pass spans `duration` wall-clock seconds.
 * Digits already use CountUp `duration`. For the text/progress lottie, pin the
 * segment to the CoreArc fill (0→270) so the circle loads across the full window
 * instead of finishing at ~75% and holding.
 */
function useSyncLottieToDuration(
  player: DotLottie | null,
  duration: number,
  autoplay: boolean,
  speedOverride?: number,
  fillSegment?: boolean,
) {
  useEffect(() => {
    if (!player) return;

    const apply = () => {
      try {
        if (fillSegment) {
          player.setSegment(0, TEXT_FILL_END_FRAME);
        }
        const native = fillSegment
          ? TEXT_FILL_NATIVE_DURATION_S
          : player.duration > 0
            ? player.duration
            : LOTTIE_NATIVE_DURATION_S;
        const speed =
          speedOverride != null && speedOverride > 0
            ? speedOverride
            : duration > 0
              ? native / duration
              : 1;
        player.setSpeed(speed);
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
    if (player.isLoaded) apply();
    return () => {
      player.removeEventListener("load", apply);
    };
  }, [player, duration, autoplay, speedOverride, fillSegment]);
}

/**
 * Circular countdown for photo scratch flows:
 * looping ring Lottie + run-once text Lottie stacked with rolling digits.
 * Completion is timer-owned (Lottie complete is only a fast-path).
 */
export function PhotoCountdown({
  size = 192,
  from = 999,
  to = 100,
  duration = 4,
  autoplay = true,
  speed,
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
        autoResize: true,
        freezeOnOffscreen: false,
      }),
    [],
  );

  useSyncLottieSize(loopPlayer, size);
  useSyncLottieSize(textPlayer, size);
  useSyncLottieToDuration(loopPlayer, duration, autoplay, speed);
  useSyncLottieToDuration(textPlayer, duration, autoplay, speed, true);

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
          loop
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
