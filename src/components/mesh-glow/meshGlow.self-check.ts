/**
 * Guardrail: mesh-glow-integration.html approved defaults stay locked.
 * Run: npx tsx src/components/mesh-glow/meshGlow.self-check.ts
 */
import { readFileSync } from "node:fs";
import { MESH_GLOW_DEFAULTS } from "./meshGlow.ts";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(MESH_GLOW_DEFAULTS.resolution === 64, "resolution must be 64");
assert(
  MESH_GLOW_DEFAULTS.resolution / 4 === 16,
  "internal height must be 16 (resolution/4)",
);
assert(MESH_GLOW_DEFAULTS.fps === 60, "fps must be 60");
assert(MESH_GLOW_DEFAULTS.pink === "#ff2868", "pink");
assert(MESH_GLOW_DEFAULTS.orange === "#ff7024", "orange");
assert(MESH_GLOW_DEFAULTS.teal === "#ff00d0", "teal");
assert(MESH_GLOW_DEFAULTS.intensity === 1.05, "intensity");
assert(MESH_GLOW_DEFAULTS.pinkHeight === 1.61, "pinkHeight");
assert(MESH_GLOW_DEFAULTS.orangeHeight === 1.65, "orangeHeight");
assert(MESH_GLOW_DEFAULTS.tealHeight === 0.48, "tealHeight");
assert(MESH_GLOW_DEFAULTS.spread === 1.15, "spread");
assert(MESH_GLOW_DEFAULTS.speed === 1, "speed");
assert(MESH_GLOW_DEFAULTS.drift === 0.2, "drift");
assert(MESH_GLOW_DEFAULTS.edge === 0.95, "edge");
assert(MESH_GLOW_DEFAULTS.tealMix === 0.18, "tealMix");
assert(MESH_GLOW_DEFAULTS.opacity === 0.35, "opacity");
assert(MESH_GLOW_DEFAULTS.coreIntensity === 1.7, "coreIntensity");
assert(MESH_GLOW_DEFAULTS.coreHeight === 0.1, "coreHeight");
assert(MESH_GLOW_DEFAULTS.coreWidth === 0.475, "coreWidth");
assert(MESH_GLOW_DEFAULTS.coreOffset === 0.02, "coreOffset");
assert(MESH_GLOW_DEFAULTS.angle === 0, "angle");

const src = readFileSync("src/components/mesh-glow/meshGlow.ts", "utf8");
assert(
  /premultipliedAlpha:\s*true/.test(src),
  "WebKit composites WebGL as premultiplied — keep premultipliedAlpha: true",
);
assert(
  !/\/\s*max\(\s*\.0001\s*,\s*outAlpha\s*\)/.test(src),
  "shader must output premultiplied RGB (no un-premultiplying divide by outAlpha)",
);

console.log("meshGlow.self-check: ok");
