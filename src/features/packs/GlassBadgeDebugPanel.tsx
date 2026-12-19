import { useEffect, useState, type ReactNode } from "react";
import "./GlassBadgeDebugPanel.css";

/** Tuned Free Play badge lens (from ?badgeDebug). */
export const BADGE_FX_DEFAULTS = {
  refract: 12.5,
  magnify: 0.09,
  dispersion: 0,
  blurCenter: 1.2,
  blurEdge: 3.8,
  frost: 0,
  padX: 1,
  tint: 0.82,
  speed: 0.2,
  widthRem: 8.5,
} as const;

export type BadgeFx = { [K in keyof typeof BADGE_FX_DEFAULTS]: number };

const SLIDERS: {
  key: keyof BadgeFx;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "refract", label: "refract", min: 0, max: 60, step: 0.5 },
  { key: "magnify", label: "magnify", min: 0, max: 0.5, step: 0.01 },
  { key: "dispersion", label: "dispersion", min: 0, max: 0.5, step: 0.01 },
  { key: "blurCenter", label: "blurCenter", min: 0, max: 4, step: 0.1 },
  { key: "blurEdge", label: "blurEdge", min: 0, max: 8, step: 0.1 },
  { key: "frost", label: "frost", min: 0, max: 1, step: 0.05 },
  { key: "padX", label: "padX", min: 0, max: 24, step: 1 },
  { key: "tint", label: "tint", min: 0, max: 1, step: 0.02 },
  { key: "speed", label: "speed", min: 0, max: 2, step: 0.05 },
  { key: "widthRem", label: "widthRem", min: 4, max: 14, step: 0.25 },
];

export function useBadgeDebug(): {
  enabled: boolean;
  fx: BadgeFx;
  panel: ReactNode;
} {
  const [enabled, setEnabled] = useState(false);
  const [fx, setFx] = useState<BadgeFx>({ ...BADGE_FX_DEFAULTS });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      setEnabled(new URLSearchParams(window.location.search).has("badgeDebug"));
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const set = (key: keyof BadgeFx, value: number) => {
    setFx((prev) => ({ ...prev, [key]: value }));
  };

  const panel = enabled ? (
    <aside
      className="glass-badge-debug"
      aria-label="Glass badge distortion debug"
    >
      <header className="glass-badge-debug__head">
        <strong>Badge FX</strong>
        <span>?badgeDebug</span>
      </header>
      <div className="glass-badge-debug__rows">
        {SLIDERS.map(({ key, label, min, max, step }) => (
          <label key={key} className="glass-badge-debug__row">
            <span>
              {label} <em>{fx[key]}</em>
            </span>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={fx[key]}
              onChange={(event) => set(key, Number(event.target.value))}
            />
          </label>
        ))}
      </div>
      <div className="glass-badge-debug__actions">
        <button
          type="button"
          onClick={() => setFx({ ...BADGE_FX_DEFAULTS })}
        >
          Reset
        </button>
        <button
          type="button"
          onClick={() => {
            const text = JSON.stringify(fx, null, 2);
            void navigator.clipboard?.writeText(text);
            console.info("[badgeDebug]", fx);
          }}
        >
          Copy JSON
        </button>
      </div>
    </aside>
  ) : null;

  return { enabled, fx, panel };
}
