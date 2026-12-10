/**
 * Self-check for Pop Coins timings / reel math.
 * Run: npx tsx src/components/photo-countdown/popCoins.self-check.ts
 */
import {
  POP_COINS_DEFAULTS,
  POP_COINS_DURATION_S,
  POP_COINS_FROM,
  POP_COINS_TO,
  popCoinsDigits,
  popCoinsProgressFraction,
  popCoinsReelValue,
} from "./popCoins";
import { countdownDigits, countdownValue } from "./countdownValue";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(POP_COINS_DURATION_S === 8, "duration is 8s");
assert(POP_COINS_FROM === 999, "starts at 999");
assert(POP_COINS_TO === 100, "ends at 100");
assert(POP_COINS_DEFAULTS.duration === 8, "default duration 8");
assert(POP_COINS_DEFAULTS.startAngle === 14, "startAngle default");
assert(POP_COINS_DEFAULTS.motionBlur === 0.4, "motion blur default");
assert(POP_COINS_DEFAULTS.trailCopies === 2, "trail copies default");

assert(popCoinsProgressFraction(0) === 1, "full progress at t=0");
assert(popCoinsProgressFraction(8) === 0, "zero progress at end");
assert(popCoinsProgressFraction(4) === 0.5, "midpoint linear");

assert(popCoinsReelValue(1) === 999, "reel start 999");
assert(popCoinsReelValue(0) === 100, "reel end 100");
assert(popCoinsDigits(1) === 999, "digits start 999");
assert(popCoinsDigits(0) === 100, "digits end 100");

// Anticlockwise trim: progress falls linearly with elapsed.
const mid = countdownValue(4, 8);
assert(Math.abs(mid - 549.5) < 0.01, `mid value ~549.5 got ${mid}`);
assert(countdownDigits(0, 8) === 999, "countdownDigits start");
assert(countdownDigits(8, 8) === 100, "countdownDigits end");

console.log("popCoins.self-check: ok");
