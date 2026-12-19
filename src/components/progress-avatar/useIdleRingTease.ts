import { useEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

/** Idle hint — empty rings pulse 0 → peak → hold → 0 after this quiet stretch. */
export const IDLE_TEASE_MS = 2000;
export const IDLE_TEASE_PEAK = 10;
/** How long the peak sits so the “can go up” hint reads before returning. */
export const IDLE_TEASE_HOLD_MS = 2000;
/** Matches CollectionAvatarRing radius 34. */
const RING_C = 2 * Math.PI * 34;

/** Dash offset for a percent; negatives allowed for anticipation wind-back. */
function ringOffset(percent: number): number {
  return RING_C * (1 - percent / 100);
}

/**
 * After `IDLE_TEASE_MS` with no input, pulse an empty CollectionAvatarRing
 * 0 → 10% → hold → 0 so the control reads as tappable. No-ops when progress ≥ 1.
 */
export function useIdleRingTease(
  progress: number,
  containerRef: RefObject<HTMLElement | null>,
  enabled = true,
): { ringPercent: number; idleTeased: boolean } {
  const armIdleRef = useRef<() => void>(() => undefined);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const canIdleTease = enabled && progress < 1;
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
      const wrap = containerRef.current;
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
      tl.to(state, {
        p: -1.2,
        duration: 0.12,
        ease: "power2.in",
        onUpdate: paint,
      });
      tl.to(state, {
        p: IDLE_TEASE_PEAK,
        duration: 0.55,
        ease: "power2.out",
        onUpdate: paint,
      });
      // Hold the peek so the ring reads as “can grow,” then ease back to 0.
      tl.to(state, {
        p: 0,
        duration: 0.7,
        delay: IDLE_TEASE_HOLD_MS / 1000,
        ease: "power2.inOut",
        onUpdate: paint,
      });

      return () => {
        tl.kill();
      };
    },
    { dependencies: [idleTeased], scope: containerRef },
  );

  return { ringPercent, idleTeased };
}
