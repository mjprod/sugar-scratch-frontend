import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { DotLottieReact, type DotLottie } from "@lottiefiles/dotlottie-react";
import CountUp from "@/pages/lp-build/CountUp.jsx";
import "@/lib/lottie/setupWasm";
import { lottieRenderConfig } from "@/utils/lottieRender";
import "./PhotoCountdown.css";

export const PHOTO_COUNTDOWN_LOOP_LOTTIE_SRC =
  "/lottie/lottieCircleCountdownLoop.lottie";
export const PHOTO_COUNTDOWN_TEXT_LOTTIE_SRC =
  "/lottie/lottieCircleCountdownText.lottie";

export type PhotoCountdownProps = {
  /** Square edge length in CSS px. Default 192. */
  size?: number;
  /** Starting countdown number. Default 999. */
  from?: number;
  /** Ending countdown number. Default 100. */
  to?: number;
  /** Digit countdown duration in seconds. Default 4. */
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
    const syncSize = () => player.resize();
    syncSize();
    player.addEventListener("load", syncSize);
    return () => {
      player.removeEventListener("load", syncSize);
    };
  }, [player, size]);
}

/**
 * Circular countdown for photo scratch flows:
 * looping ring Lottie + run-once text Lottie stacked with rolling digits.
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
  const renderConfig = useMemo(
    () => lottieRenderConfig({ autoResize: true, freezeOnOffscreen: false }),
    [],
  );

  useSyncLottieSize(loopPlayer, size);
  useSyncLottieSize(textPlayer, size);

  useEffect(() => {
    if (!textPlayer || !onComplete) return;
    textPlayer.addEventListener("complete", onComplete);
    return () => {
      textPlayer.removeEventListener("complete", onComplete);
    };
  }, [textPlayer, onComplete]);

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
      <div className="pointer-events-none absolute inset-0">
        <DotLottieReact
          src={PHOTO_COUNTDOWN_LOOP_LOTTIE_SRC}
          autoplay={autoplay}
          loop
          speed={speed}
          style={{ width: size, height: size }}
          renderConfig={renderConfig}
          dotLottieRefCallback={setLoopPlayer}
        />
      </div>
      <div className="pointer-events-none absolute inset-0">
        <DotLottieReact
          src={PHOTO_COUNTDOWN_TEXT_LOTTIE_SRC}
          autoplay={autoplay}
          loop={false}
          speed={speed}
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
