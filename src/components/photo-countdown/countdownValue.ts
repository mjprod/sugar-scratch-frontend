import { cubicBezier } from "motion/react";

/** CountUp `easing="easeOut"` — cubicBezier(0.33, 1, 0.68, 1). */
const COUNTDOWN_EASE_OUT = cubicBezier(0.33, 1, 0.68, 1);

/** PhotoCountdown defaults the collect HUD uses when from/to are omitted. */
export const PHOTO_COUNTDOWN_FROM = 999;
export const PHOTO_COUNTDOWN_TO = 100;

/**
 * Value the rolling countdown digits track at `elapsedSec` into `durationSec`.
 * Same curve as CountUp easeOut: from + (to − from) × ease(t).
 */
export function countdownValue(
  elapsedSec: number,
  durationSec: number,
  from = PHOTO_COUNTDOWN_FROM,
  to = PHOTO_COUNTDOWN_TO,
): number {
  const t =
    durationSec > 0 ? Math.min(1, Math.max(0, elapsedSec / durationSec)) : 1;
  return from + (to - from) * COUNTDOWN_EASE_OUT(t);
}

/** Whole-number countdown value for scoring (may not exactly match CountUp roll-mode digits). */
export function countdownDigits(
  elapsedSec: number,
  durationSec: number,
  from = PHOTO_COUNTDOWN_FROM,
  to = PHOTO_COUNTDOWN_TO,
): number {
  return Math.round(countdownValue(elapsedSec, durationSec, from, to));
}
