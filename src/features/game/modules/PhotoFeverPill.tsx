import { useEffect, useRef } from "react";
import { createFeverPill, type FeverPillApi } from "./feverPill";

type PhotoFeverPillProps = {
  /** Coin multiplier shown after × (e.g. 10 → ×10). */
  multiplier: number;
  /** When true, run the neon border RAF loop; pause otherwise. */
  active?: boolean;
};

/**
 * Fever Mode pill — WebGL neon border + metallic type from fever-pill-integration.html.
 * Mount only while Fever is earned; destroy releases the GL context.
 *
 * Named PhotoFeverPill (not FeverPill.tsx) so it does not case-collide with
 * feverPill.ts on macOS APFS.
 */
export function PhotoFeverPill({
  multiplier,
  active = true,
}: PhotoFeverPillProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<FeverPillApi | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let api: FeverPillApi | null = null;
    try {
      api = createFeverPill(root);
      apiRef.current = api;
      api.setMultiplier(multiplier);
      if (active) api.start();
      else api.pause();
    } catch {
      apiRef.current = null;
      root.classList.add("is-fallback");
    }
    return () => {
      api?.destroy();
      apiRef.current = null;
    };
    // Mount once; multiplier / active sync via separate effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional one-shot bind
  }, []);

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    if (active) api.start();
    else api.pause();
  }, [active]);

  useEffect(() => {
    apiRef.current?.setMultiplier(multiplier);
  }, [multiplier]);

  return (
    <div
      className="fever-pill"
      ref={rootRef}
      aria-live="polite"
      aria-label={`Fever Mode ×${multiplier}`}
    >
      <canvas width={320} height={80} aria-hidden="true" />
      <div className="fever-pill__art">
        <svg
          className="fever-pill__bolt"
          viewBox="0 0 100 100"
          aria-hidden="true"
        >
          <path d="M72 3L15 60H44L32 98 87 39H60Z" />
        </svg>
        <span className="fever-pill__silver">FEVER MODE</span>
        <span className="fever-pill__gold" data-fever-pill-mult>
          ×{multiplier}
        </span>
      </div>
    </div>
  );
}
