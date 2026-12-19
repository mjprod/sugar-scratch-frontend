/**
 * Self-check for Fever Mode timings / burnout curve.
 * Run: npx tsx src/features/game/modules/feverMode.self-check.ts
 */
import {
  dyingNeon,
  FEVER_DEFAULTS,
  FEVER_DURATION_S,
  FEVER_OFF_AT_S,
} from "./feverMode";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(FEVER_DURATION_S === 8, "sequence is 8s");
assert(FEVER_OFF_AT_S === 5, "burn-out / miss at 5s");
assert(FEVER_DEFAULTS.flickerStart === 3, "flicker starts at 3s");
assert(FEVER_DEFAULTS.strobeStart === 4, "strobe starts at 4s");

assert(dyingNeon(0) === 0, "fully on at t=0");
assert(dyingNeon(2.9) === 0, "fully on before flicker");
assert(dyingNeon(3) === 0, "flicker edge starts at 0");

const midFlicker = dyingNeon(3.25);
assert(midFlicker >= 0 && midFlicker <= 1, "flicker mix in range");
assert(dyingNeon(3.5) >= 0, "flicker continues");

assert(dyingNeon(4) === 0 || dyingNeon(4) === 1, "strobe is binary");
assert(dyingNeon(4.1) === 0 || dyingNeon(4.1) === 1, "strobe stays binary");
assert(dyingNeon(FEVER_OFF_AT_S) === 1, "hard off at burn-out");
assert(dyingNeon(7) === 1, "stays off after burn-out");
assert(dyingNeon(FEVER_DURATION_S) === 1, "off through complete");

console.log("feverMode.self-check: ok");
