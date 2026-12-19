import { useCallback, useRef, useState } from "react";
import "./PhotoPopNumber.css";

export const PHOTO_POP_NUMBER_MIN = 100;
export const PHOTO_POP_NUMBER_MAX = 100_000;

type PopEntry = {
  id: number;
  value: number;
};

export type PhotoPopNumberProps = {
  label?: string;
  min?: number;
  max?: number;
  /** Pin a static sample number above the button for inspection/styling. */
  previewValue?: number | null;
  onPop?: (value: number) => void;
  className?: string;
};

export function randomPopNumber(
  min = PHOTO_POP_NUMBER_MIN,
  max = PHOTO_POP_NUMBER_MAX,
): number {
  const low = Math.ceil(Math.min(min, max));
  const high = Math.floor(Math.max(min, max));
  return Math.floor(Math.random() * (high - low + 1)) + low;
}

/**
 * Push button that pops a random number between 100 and 100,000 above it.
 */
export function PhotoPopNumber({
  label = "Push",
  min = PHOTO_POP_NUMBER_MIN,
  max = PHOTO_POP_NUMBER_MAX,
  previewValue = null,
  onPop,
  className,
}: PhotoPopNumberProps) {
  const nextIdRef = useRef(1);
  const [pops, setPops] = useState<PopEntry[]>([]);

  const handlePush = useCallback(() => {
    const value = randomPopNumber(min, max);
    const id = nextIdRef.current++;
    setPops((current) => [...current.slice(-7), { id, value }]);
    onPop?.(value);
  }, [min, max, onPop]);

  const removePop = useCallback((id: number) => {
    setPops((current) => current.filter((entry) => entry.id !== id));
  }, []);

  return (
    <div
      className={["photo-pop-number", className].filter(Boolean).join(" ")}
    >
      <div className="photo-pop-number__stage" aria-live="polite" aria-atomic="true">
        {previewValue !== null && pops.length === 0 ? (
          <span
            className="photo-pop-number__value photo-pop-number__value--pinned"
            data-text={`+${previewValue.toLocaleString()}`}
          >
            {`+${previewValue.toLocaleString()}`}
          </span>
        ) : null}
        {pops.map((entry) => {
          const text = `+${entry.value.toLocaleString()}`;
          return (
            <span
              key={entry.id}
              className="photo-pop-number__value"
              data-text={text}
              onAnimationEnd={() => removePop(entry.id)}
            >
              {text}
            </span>
          );
        })}
      </div>

      <button
        type="button"
        className="photo-pop-number__button"
        onClick={handlePush}
      >
        {label}
      </button>
    </div>
  );
}
