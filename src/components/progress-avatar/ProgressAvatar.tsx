import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CollectionAvatarRing } from "@/components/collection/CollectionAvatarRing";
import "./ProgressAvatar.css";

gsap.registerPlugin(useGSAP);

export type ProgressAvatarMotion = "exit" | "enter" | "awaiting";

/** Idle hint — empty rings pulse 0 → 10% → 0 after this quiet stretch. */
const IDLE_TEASE_MS = 2000;
const IDLE_TEASE_PEAK = 10;
/** Matches CollectionAvatarRing radius 34. */
const RING_C = 2 * Math.PI * 34;

/** Dash offset for a percent; negatives allowed for anticipation wind-back. */
function ringOffset(percent: number): number {
  return RING_C * (1 - percent / 100);
}

type Props = {
  src: string;
  /** 0–100 collection progress for the neon ring. */
  progress?: number;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
  /** Shared handoff with the profile-pane avatar ring. */
  motionPhase?: ProgressAvatarMotion | null;
};

/**
 * Progress control — avatar thumbnail + CollectionAvatarRing.
 */
export function ProgressAvatar({
  src,
  progress = 0,
  onClick,
  ariaLabel = "Progress",
  className,
  motionPhase = null,
}: Props) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const armIdleRef = useRef<() => void>(() => undefined);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const canIdleTease =
    progress < 1 &&
    motionPhase !== "exit" &&
    motionPhase !== "awaiting";
  const [idleTeased, setIdleTeased] = useState(false);
  const [ringPercent, setRingPercent] = useState(progress);

  useEffect(() => {
    if (!idleTeased) setRingPercent(progress);
  }, [progress, idleTeased]);

  useEffect(() => {
    if (!canIdleTease) {
      setIdleTeased(false);
      armIdleRef.current = () => undefined;
      return;
    }

    let timer = 0;
    const arm = () => {
      setIdleTeased(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdleTeased(true), IDLE_TEASE_MS);
    };
    armIdleRef.current = arm;

    arm();
    window.addEventListener("pointerdown", arm, true);
    window.addEventListener("keydown", arm, true);
    window.addEventListener("wheel", arm, { capture: true, passive: true });
    return () => {
      window.clearTimeout(timer);
      armIdleRef.current = () => undefined;
      window.removeEventListener("pointerdown", arm, true);
      window.removeEventListener("keydown", arm, true);
      window.removeEventListener("wheel", arm, true);
    };
  }, [canIdleTease]);

  useGSAP(
    () => {
      const wrap = wrapRef.current;
      if (!wrap || !idleTeased) return;

      const ring = wrap.querySelector<HTMLElement>(".mc-model-avatar-ring");
      if (!ring) return;

      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const state = { p: 0 };
      const paint = () => {
        gsap.set(ring, { "--mc-ring-offset": ringOffset(state.p) });
      };
      const finish = () => {
        setRingPercent(progressRef.current);
        setIdleTeased(false);
        armIdleRef.current();
      };

      if (reduceMotion) {
        finish();
        return;
      }

      paint();
      const tl = gsap.timeline({ onComplete: finish });
      // Anticipation — wind slightly emptier before the fill.
      tl.to(state, {
        p: -1.2,
        duration: 0.12,
        ease: "power2.in",
        onUpdate: paint,
      });
      // Smooth fill to 10%.
      tl.to(state, {
        p: IDLE_TEASE_PEAK,
        duration: 0.55,
        ease: "power2.out",
        onUpdate: paint,
      });
      // Ease back to 0 — hint only, not real progress.
      tl.to(state, {
        p: 0,
        duration: 0.7,
        ease: "power2.inOut",
        onUpdate: paint,
      });

      return () => {
        tl.kill();
      };
    },
    { dependencies: [idleTeased], scope: wrapRef },
  );

  return (
    <button
      type="button"
      className={[
        "progress-avatar",
        motionPhase === "exit" ? "is-exiting" : "",
        motionPhase === "enter" ? "is-entering" : "",
        motionPhase === "awaiting" ? "is-awaiting" : "",
        idleTeased ? "is-idle-nudge" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={ariaLabel}
      onClick={onClick}
      disabled={motionPhase === "exit" || motionPhase === "awaiting"}
    >
      <span className="progress-avatar__face" aria-hidden="true">
        <span ref={wrapRef} className="progress-avatar__wrap">
          <CollectionAvatarRing percent={ringPercent} />
          <img src={src} alt="" decoding="async" draggable={false} />
        </span>
      </span>
    </button>
  );
}
