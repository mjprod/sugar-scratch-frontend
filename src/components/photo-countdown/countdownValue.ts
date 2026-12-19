import {
  POP_COINS_DURATION_S,
  POP_COINS_FROM,
  POP_COINS_TO,
  popCoinsDigits,
  popCoinsProgressFraction,
  popCoinsReelValue,
} from "./popCoins";

/** PopCoins defaults the collect HUD uses when from/to are omitted. */
export const PHOTO_COUNTDOWN_FROM = POP_COINS_FROM;
export const PHOTO_COUNTDOWN_TO = POP_COINS_TO;
export const PHOTO_COUNTDOWN_DURATION_S = POP_COINS_DURATION_S;

/**
 * Continuous reel value at `elapsedSec` (linear 999→100, matches PopCoins).
 * `from`/`to` kept for call-site compat; PopCoins art is fixed 999→100.
 */
export function countdownValue(
  elapsedSec: number,
  durationSec: number = POP_COINS_DURATION_S,
  _from = PHOTO_COUNTDOWN_FROM,
  _to = PHOTO_COUNTDOWN_TO,
): number {
  return popCoinsReelValue(popCoinsProgressFraction(elapsedSec, durationSec));
}

/** Whole-number countdown value for scoring (PopCoins ceil display). */
export function countdownDigits(
  elapsedSec: number,
  durationSec: number = POP_COINS_DURATION_S,
  _from = PHOTO_COUNTDOWN_FROM,
  _to = PHOTO_COUNTDOWN_TO,
): number {
  return popCoinsDigits(popCoinsProgressFraction(elapsedSec, durationSec));
}
