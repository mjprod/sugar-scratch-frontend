import "@/components/photo-pop-number/PhotoPopNumber.css";

export type PhotoScorePop = {
  id: number;
  value: number;
  /** Stage-local center of the tapped bubble, in CSS px. */
  x: number;
  y: number;
};

type PhotoScorePopsProps = {
  pops: readonly PhotoScorePop[];
  onDone: (id: number) => void;
};

/**
 * Floating +N pops (PhotoPopNumber rise) anchored over stage points.
 * Visual only — no button, no total.
 */
export function PhotoScorePops({ pops, onDone }: PhotoScorePopsProps) {
  if (pops.length === 0) return null;

  return (
    <div className="photo-score-pops" aria-live="off">
      {pops.map((pop) => {
        const text = `+${pop.value.toLocaleString()}`;
        return (
          <span
            key={pop.id}
            className="photo-pop-number__value photo-score-pop"
            data-text={text}
            style={{ left: pop.x, top: pop.y }}
            onAnimationEnd={() => onDone(pop.id)}
          >
            {text}
          </span>
        );
      })}
    </div>
  );
}
