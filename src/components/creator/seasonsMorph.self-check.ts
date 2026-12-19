import assert from "node:assert/strict";
import {
  morphInsets,
  springLinear,
  thumbStaggerMs,
} from "./useSeasonsMorph";

// Plate 400×120 above a 73px circle at its bottom-right, 9px below.
const plate = { top: 100, right: 400, bottom: 220, left: 0 };
const button = { top: 229, right: 400, bottom: 302, left: 327 };
assert.deepEqual(morphInsets(plate, button), {
  top: 129,
  right: 0,
  bottom: -82,
  left: 327,
  radius: 36.5,
});

const pts = springLinear(0.5, 15)
  .slice("linear(".length, -1)
  .split(", ")
  .map(Number);
assert.equal(pts[0], 0);
assert.equal(pts.at(-1), 1);
assert.ok(Math.max(...pts) > 1.05, "lead spring should overshoot");
assert.ok(Math.abs(pts.at(-2)! - 1) < 0.02, "spring should settle by t = 1");

assert.equal(thumbStaggerMs(0), 150);
assert.equal(thumbStaggerMs(2), 246);
assert.ok(thumbStaggerMs(1) > thumbStaggerMs(0), "later thumbs wait longer");

console.log("seasonsMorph self-check ok");
