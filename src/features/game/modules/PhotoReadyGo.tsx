import { useCallback, useEffect, useRef, useState } from "react";

/** Total ready/go beat length (READY then GO). */
export const PHOTO_READY_GO_MS = 1600;

const LABELS = ["READY", "GO"] as const;

type PhotoReadyGoProps = {
  onComplete: () => void;
};

/**
 * Photo scratch counterpart to motion’s 3-2-1-GO: READY → GO, then unlock scratch.
 * Visual only — stage BGM keeps playing; no intro/countdown SFX.
 */
export function PhotoReadyGo({ onComplete }: PhotoReadyGoProps) {
  const finishedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const [step, setStep] = useState(0);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCompleteRef.current();
  }, []);

  useEffect(() => {
    finishedRef.current = false;
    setStep(0);

    const stepMs = Math.floor(PHOTO_READY_GO_MS / LABELS.length);
    let current = 0;
    const id = window.setInterval(() => {
      current += 1;
      if (current >= LABELS.length) {
        window.clearInterval(id);
        finish();
        return;
      }
      setStep(current);
    }, stepMs);
    const safetyId = window.setTimeout(finish, PHOTO_READY_GO_MS + 200);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(safetyId);
    };
  }, [finish]);

  return (
    <div className="photo-ready-go" aria-live="polite" aria-label="Get ready">
      <div className="photo-ready-go__label" aria-hidden="true">
        {LABELS[step] ?? "GO"}
      </div>
    </div>
  );
}
