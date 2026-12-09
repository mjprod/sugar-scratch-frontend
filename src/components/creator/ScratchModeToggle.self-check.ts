/**
 * Guardrail: drag snap math for ScratchModeToggle marble.
 * Run: npx tsx src/components/creator/ScratchModeToggle.self-check.ts
 */
import {
  clampScratchMarbleX,
  scratchModeFromMarbleX,
} from "./scratchModeToggleDrag.ts";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(clampScratchMarbleX(-10, 20) === 0, "clamp low");
assert(clampScratchMarbleX(25, 20) === 20, "clamp high");
assert(clampScratchMarbleX(8, 20) === 8, "clamp mid");
assert(clampScratchMarbleX(5, 0) === 0, "clamp zero travel");

assert(scratchModeFromMarbleX(0, 20) === "video", "snap left");
assert(scratchModeFromMarbleX(9, 20) === "video", "snap before mid");
assert(scratchModeFromMarbleX(10, 20) === "turbo", "snap at mid");
assert(scratchModeFromMarbleX(20, 20) === "turbo", "snap right");
assert(scratchModeFromMarbleX(1, 0) === "video", "snap zero travel");

console.log("ScratchModeToggle.self-check: ok");
