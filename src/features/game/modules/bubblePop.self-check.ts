/**
 * Self-check for Bubble Pop defaults / colour mapping.
 * Run: npx tsx src/features/game/modules/bubblePop.self-check.ts
 */
import {
  BUBBLE_COLOR_TO_GROUP,
  BUBBLE_POP_COLORS,
  BUBBLE_POP_DURATION_S,
  BUBBLE_POP_IDLE_FPS,
  BUBBLE_POP_ACTIVE_FPS,
  BUBBLE_POP_MAX,
  BUBBLE_POP_PARTICLES,
  BUBBLE_POP_PIXEL_RATIO_MAX,
  BUBBLE_POP_RESOLUTION,
  BUBBLE_POP_RESOLUTION_MAX,
  bubbleGroupForColor,
  bubbleSlotHex,
} from "./bubblePop";
import { COLOR_BUBBLE_SLOTS } from "./matchGame";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(BUBBLE_POP_DURATION_S === 0.5, "pop duration 0.5s");
assert(BUBBLE_POP_PARTICLES === 25, "25 burst particles");
assert(BUBBLE_POP_MAX === 16, "max 16 bubbles");
assert(BUBBLE_POP_RESOLUTION === 256, "demo default res 256");
assert(BUBBLE_POP_RESOLUTION_MAX === 512, "demo hard cap 512");
assert(BUBBLE_POP_PIXEL_RATIO_MAX === 2, "stage DPR cap matches garment");
assert(BUBBLE_POP_IDLE_FPS === 45, "idle fps 45");
assert(BUBBLE_POP_ACTIVE_FPS === 60, "active fps 60");

assert(BUBBLE_POP_COLORS[0] === "#FF0068", "group 1 pink");
assert(BUBBLE_POP_COLORS[1] === "#39E879", "group 2 green");
assert(BUBBLE_POP_COLORS[2] === "#36A8FF", "group 3 blue");
assert(BUBBLE_POP_COLORS[3] === "#FF982D", "group 4 orange");

assert(bubbleGroupForColor("pink") === 1, "pink → 1");
assert(bubbleGroupForColor("green") === 2, "green → 2");
assert(bubbleGroupForColor("blue") === 3, "blue → 3");
assert(bubbleGroupForColor("orange") === 4, "orange → 4");
assert(bubbleGroupForColor("yellow") === 4, "yellow falls back to 4");

for (const slot of COLOR_BUBBLE_SLOTS) {
  assert(
    slot in BUBBLE_COLOR_TO_GROUP,
    `match-game slot ${slot} has a group mapping`,
  );
  assert(
    bubbleSlotHex(slot).startsWith("#"),
    `match-game slot ${slot} has a hex stroke`,
  );
}
assert(bubbleSlotHex("pink") === "#FF0068", "pink hex");
assert(bubbleSlotHex("unknown") === "#FF0068", "unknown hex falls back to pink");

console.log("bubblePop.self-check: ok");
