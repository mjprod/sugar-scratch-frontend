/**
 * Self-check for Fever Wisps defaults (approved HTML).
 * Run: npx tsx src/features/game/modules/feverWisps.self-check.ts
 */
import { FEVER_WISPS_DEFAULTS } from "./feverWisps";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(FEVER_WISPS_DEFAULTS.color === "#ff0068", "base colour");
assert(FEVER_WISPS_DEFAULTS.opacity === 1, "opacity 1");
assert(FEVER_WISPS_DEFAULTS.brightness === 1.71, "brightness");
assert(FEVER_WISPS_DEFAULTS.glow === 1.51, "glow");
assert(FEVER_WISPS_DEFAULTS.thickness === 3, "thickness");
assert(FEVER_WISPS_DEFAULTS.amplitude === 1.07, "amplitude");
assert(FEVER_WISPS_DEFAULTS.speed === 4, "flow speed");
assert(FEVER_WISPS_DEFAULTS.frequency === 0.96, "frequency");
assert(FEVER_WISPS_DEFAULTS.secondary === 0.68, "secondary");
assert(FEVER_WISPS_DEFAULTS.highlight === 1.2, "highlight");
assert(FEVER_WISPS_DEFAULTS.highlightSpeed === 1.25, "highlightSpeed");
assert(FEVER_WISPS_DEFAULTS.highlightWidth === 0.18, "highlightWidth");
assert(FEVER_WISPS_DEFAULTS.height === 50, "CSS height 50dvh");
assert(FEVER_WISPS_DEFAULTS.resolution === 384, "internal width 384");
assert(FEVER_WISPS_DEFAULTS.fps === 60, "60 FPS cap");
assert(FEVER_WISPS_DEFAULTS.rainbow === true, "rainbow on");
assert(FEVER_WISPS_DEFAULTS.hueCycle === 2.5, "hue cycle 2.5s");

console.log("feverWisps.self-check: ok");
