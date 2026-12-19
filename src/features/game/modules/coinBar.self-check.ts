/**
 * Self-check for Coin Bar defaults (approved HTML).
 * Run: npx tsx src/features/game/modules/coinBar.self-check.ts
 */
import {
  COIN_BAR_AWARD_PULSE,
  COIN_BAR_DEFAULTS,
  COIN_BAR_FEVER,
} from "./coinBar";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(COIN_BAR_DEFAULTS.speed === 1.75, "speed");
assert(COIN_BAR_DEFAULTS.bloom === 1.25, "bloom");
assert(COIN_BAR_DEFAULTS.thickness === 1.4, "thickness");
assert(COIN_BAR_DEFAULTS.highlight === 1.25, "highlight");
assert(COIN_BAR_DEFAULTS.sparks === 0.85, "sparks");
assert(COIN_BAR_DEFAULTS.sparkSize === 3.9, "sparkSize");
assert(COIN_BAR_DEFAULTS.sparkSpeed === 3, "sparkSpeed");
assert(COIN_BAR_DEFAULTS.roundness === 37, "roundness");
assert(COIN_BAR_DEFAULTS.darkness === 0.82, "darkness");
assert(COIN_BAR_DEFAULTS.interior === 0.32, "interior");
assert(COIN_BAR_DEFAULTS.resolution === 512, "resolution 512");
assert(COIN_BAR_DEFAULTS.fps === 30, "30 FPS cap");
assert(COIN_BAR_DEFAULTS.neonColor === "#ffb752", "neonColor");
assert(COIN_BAR_DEFAULTS.sparkColor === "#ffc058", "sparkColor");
assert(COIN_BAR_AWARD_PULSE.ms === 720, "award pulse ms");
assert(COIN_BAR_AWARD_PULSE.sparks > 1, "award pulse sparks bump");
assert(COIN_BAR_AWARD_PULSE.sparkSpeed > 1, "award pulse spark speed bump");
assert(COIN_BAR_AWARD_PULSE.interior > 1, "award pulse fill goes more gold");
assert(
  COIN_BAR_AWARD_PULSE.darkness > 1 &&
    COIN_BAR_DEFAULTS.darkness * COIN_BAR_AWARD_PULSE.darkness <= 1,
  "award pulse fill a little more opaque, never past 1",
);
assert(COIN_BAR_FEVER.bloom > 1, "fever bloom bump");
assert(COIN_BAR_FEVER.sparks > 1, "fever sparks bump");

console.log("coinBar.self-check: ok");
