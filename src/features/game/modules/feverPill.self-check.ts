/**
 * Self-check for Fever Pill defaults (approved HTML).
 * Run: npx tsx src/features/game/modules/feverPill.self-check.ts
 */
import { FEVER_PILL_DEFAULTS, FEVER_PILL_INTERNAL } from "./feverPill";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(FEVER_PILL_DEFAULTS.speed === 1.85, "speed");
assert(FEVER_PILL_DEFAULTS.glow === 1.8, "glow");
assert(FEVER_PILL_DEFAULTS.thick === 1.2, "thick");
assert(FEVER_PILL_DEFAULTS.spark === 2, "spark");
assert(FEVER_PILL_DEFAULTS.pulse === 0.8, "pulse");
assert(FEVER_PILL_DEFAULTS.center === 0.92, "center");
assert(FEVER_PILL_DEFAULTS.fill === 0.35, "fill");
assert(FEVER_PILL_DEFAULTS.warm === 0.2, "warm");
assert(FEVER_PILL_DEFAULTS.stretch === 1, "stretch");
assert(FEVER_PILL_DEFAULTS.roundness === 1, "roundness");
assert(FEVER_PILL_DEFAULTS.textSize === 7.3, "textSize");
assert(FEVER_PILL_INTERNAL.width === 320, "internal width 320");
assert(FEVER_PILL_INTERNAL.height === 80, "internal height 80");
assert(FEVER_PILL_INTERNAL.fps === 60, "60 FPS cap");

console.log("feverPill.self-check: ok");
