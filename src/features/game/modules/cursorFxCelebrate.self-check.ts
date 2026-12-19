/**
 * Offline invariants for cursor-FX celebrate milestones + mobile defaults.
 * Run: npx tsx src/features/game/modules/cursorFxCelebrate.self-check.ts
 */
import {
  celebrateBurstCount,
  stackedCelebrateBurstCounts,
  celebrateParticleBoost,
  crossedProgressMilestone,
  crossedProgressMilestones,
  CURSOR_FX_BURST_VELOCITY,
  cursorFxBurstVelocity,
  CURSOR_FX_BURST_SIZE_MUL,
  CURSOR_FX_EMIT_MODE,
  CURSOR_FX_MOBILE_BURST_SIZE_MUL,
  CURSOR_FX_FALL_GRAVITY,
  CURSOR_FX_FALL_VELOCITY,
  CURSOR_FX_RISE_GRAVITY,
  CURSOR_FX_RISE_VELOCITY,
  CURSOR_FX_VIDEO_RISE_SPEED_MUL,
  CURSOR_FX_MILESTONE,
  cursorFxRiseSteer,
  cursorFxSpawnVelocity,
  progressMilestoneIndex,
  resolveCursorFxDeviceProfile,
} from "./cursorFxCelebrate";

function assert(cond: boolean, message: string): void {
  if (!cond) throw new Error(message);
}

assert(CURSOR_FX_MILESTONE === 0.1, "10% milestone step");
assert(progressMilestoneIndex(0) === 0, "zero progress");
assert(progressMilestoneIndex(0.09) === 0, "under 10%");
assert(progressMilestoneIndex(0.1) === 1, "exactly 10%");
assert(progressMilestoneIndex(0.29) === 2, "29% → band 2");
assert(progressMilestoneIndex(1) === 10, "fully scratched");

assert(
  crossedProgressMilestone(0.05, 0.12) === 1,
  "crossing 10% celebrates",
);
assert(
  crossedProgressMilestone(0.12, 0.15) === null,
  "same band does not re-fire",
);
assert(
  crossedProgressMilestone(0.19, 0.25) === 2,
  "crossing 20% celebrates",
);
assert(
  crossedProgressMilestone(0.95, 1) === 10,
  "crossing 100% celebrates",
);
assert(
  crossedProgressMilestones(0.12, 0.15).length === 0,
  "same band crosses nothing",
);
assert(
  crossedProgressMilestones(0.05, 0.12).join() === "1",
  "single band crossing",
);
assert(
  crossedProgressMilestones(0.18, 0.41).join() === "2,3,4",
  "batched jump awards every band crossed",
);
assert(
  crossedProgressMilestones(0, 1).length === 10,
  "full reveal in one frame awards all ten bands",
);

{
  const desktop = resolveCursorFxDeviceProfile({
    reducedMotion: false,
    coarsePointer: false,
    narrowViewport: false,
  });
  assert(desktop.fairyDust && desktop.maxOverlayDpr >= 2, "desktop richer");
  assert(
    desktop.displaySizeMul < 1 &&
      desktop.particleSize * desktop.displaySizeMul * CURSOR_FX_BURST_SIZE_MUL <= 48,
    "desktop coins drawn smaller so they don't swamp the phone-sized stage",
  );

  const mobile = resolveCursorFxDeviceProfile({
    reducedMotion: false,
    coarsePointer: true,
    narrowViewport: true,
  });
  assert(mobile.maxOverlayDpr === 1, "mobile overlay DPR capped");
  assert(mobile.particleCount < desktop.particleCount, "mobile fewer particles");
  assert(mobile.particleSize === 84, "saved phone size stays 84 so storage is not reset");
  assert(
    CURSOR_FX_MOBILE_BURST_SIZE_MUL / CURSOR_FX_BURST_SIZE_MUL < 0.75,
    "phone max burst is clearly under the desktop pop",
  );
  assert(
    Math.round(mobile.particleSize * CURSOR_FX_MOBILE_BURST_SIZE_MUL) === 68,
    "biggest phone coin is 68px, another 10% under the last cap",
  );
  assert(mobile.particleSize <= 96, "mobile particles within settings slider max");
  assert(mobile.displaySizeMul === 1, "phone coin size unchanged");

  const reduced = resolveCursorFxDeviceProfile({
    reducedMotion: true,
    coarsePointer: false,
    narrowViewport: false,
  });
  assert(!reduced.fairyDust, "reduced-motion disables dust");
}

assert(celebrateParticleBoost(5) >= 5, "boost does not shrink");
assert(celebrateParticleBoost(5) <= 12, "desktop boost hard-capped");
assert(celebrateParticleBoost(1, true) <= 2, "coarse boost stays minimal");

assert(CURSOR_FX_EMIT_MODE === "rise", "product emit floats to the coin dock");
assert(CURSOR_FX_FALL_GRAVITY > 0.1, "fall gravity stronger than old fountain");
assert(CURSOR_FX_RISE_GRAVITY < -0.1, "rise gravity pulls toward the top dock");
assert(CURSOR_FX_FALL_VELOCITY.min > 0, "fall speed positive");
assert(
  CURSOR_FX_FALL_VELOCITY.max >= CURSOR_FX_FALL_VELOCITY.min,
  "fall velocity range ordered",
);
assert(
  CURSOR_FX_RISE_VELOCITY.min === CURSOR_FX_FALL_VELOCITY.min,
  "rise shares fall speed envelope",
);

{
  let fallDown = 0;
  let riseUp = 0;
  let fountainUp = 0;
  for (let i = 0; i < 40; i += 1) {
    const fall = cursorFxSpawnVelocity("fall", CURSOR_FX_FALL_VELOCITY, () =>
      (i % 10) / 10,
    );
    assert(fall.vy > 0, `fall spawn #${i} must go down`);
    fallDown += fall.vy;
    const rise = cursorFxSpawnVelocity("rise", CURSOR_FX_RISE_VELOCITY, () =>
      (i % 10) / 10,
    );
    assert(rise.vy < 0, `rise spawn #${i} must go up`);
    riseUp += rise.vy;
    const fountain = cursorFxSpawnVelocity(
      "fountain",
      { min: 0.5, max: 1.5 },
      () => (i % 10) / 10,
    );
    assert(fountain.vy <= 0, `fountain spawn #${i} must go up or stay`);
    fountainUp += fountain.vy;
  }
  const edge = () => 0.99;
  assert(
    Math.abs(cursorFxSpawnVelocity("rise", CURSOR_FX_RISE_VELOCITY, edge).vx) <
      Math.abs(cursorFxSpawnVelocity("fall", CURSOR_FX_FALL_VELOCITY, edge).vx) / 2,
    "rise trail scatters sideways much less than fall so coins stay bunched",
  );
  assert(fallDown > 0, "fall sample accumulates downward speed");
  assert(riseUp < 0, "rise sample accumulates upward speed");
  assert(fountainUp <= 0, "fountain sample never goes down initially");
}

for (const coarse of [true, false]) {
  const label = coarse ? "coarse" : "fine";
  const first = celebrateBurstCount(1, coarse);
  const last = celebrateBurstCount(10, coarse);
  assert(first >= 6, `${label}: first milestone pop is visible (not 1–2 coins)`);
  assert(last > first, `${label}: later milestones pop bigger`);
  assert(celebrateBurstCount(99, coarse) === last, `${label}: burst clamps at 100%`);
  assert(celebrateBurstCount(0, coarse) === first, `${label}: burst floor at band 1`);
}
assert(celebrateBurstCount(10, true) <= 16, "coarse burst stays phone-cheap");
assert(celebrateBurstCount(10, false) <= 30, "desktop burst hard-capped");

const oneBand = stackedCelebrateBurstCounts([4], false);
assert(oneBand.length === 1 && oneBand[0] === celebrateBurstCount(4, false), "one band is unchanged");
for (const coarse of [true, false]) {
  const bands = stackedCelebrateBurstCounts([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], coarse);
  assert(bands.length === 10, "one pop per banked band");
  const sum = bands.reduce((total, count) => total + count, 0);
  assert(sum > celebrateBurstCount(10, coarse) * 4, "banked bands shower more coins than one pop");
  assert(bands.every((count, index) => count >= bands[Math.max(0, index - 1)]), "later bands pop at least as big");
}

for (let i = 0; i < 40; i += 1) {
  const burst = cursorFxBurstVelocity(CURSOR_FX_BURST_VELOCITY, () => (i % 10) / 10);
  assert(burst.vy < 0, `burst #${i} pops upward first`);
}

{
  // Coin kicked sideways off the finger still flies straight into the bar.
  const target = { x: 200, y: 50 };
  const p = { x: 60, y: 600, vx: 3, vy: -1 };
  const accel = -CURSOR_FX_RISE_GRAVITY;
  let frames = 0;
  let maxOffLine = 0;
  for (; frames < 400; frames += 1) {
    p.x += p.vx;
    p.y += p.vy;
    const v = cursorFxRiseSteer(p, target, accel);
    if (!v) break;
    p.vx = v.vx;
    p.vy = v.vy;
    if (frames >= 15) {
      const heading = Math.atan2(p.vy, p.vx);
      const toTarget = Math.atan2(target.y - p.y, target.x - p.x);
      maxOffLine = Math.max(maxOffLine, Math.abs(heading - toTarget));
    }
  }
  assert(frames < 400, "rise coin reaches the coin bar");
  assert(maxOffLine < 0.05, `rise coin flies straight after the kick (off by ${maxOffLine} rad)`);
  assert(
    cursorFxRiseSteer({ x: 200, y: 40, vx: 0, vy: -3 }, target, accel) === null,
    "coin above the bar is culled",
  );

  // Mirrors FairyDustCursor: riseSpeedMul physics steps per drawn frame.
  const framesToBar = (stepsPerFrame: number) => {
    const c = { x: 60, y: 600, vx: 3, vy: -1 };
    for (let f = 1; f < 400; f += 1) {
      for (let s = 0; s < stepsPerFrame; s += 1) {
        c.x += c.vx;
        c.y += c.vy;
        const v = cursorFxRiseSteer(c, target, accel);
        if (!v) return f;
        c.vx = v.vx;
        c.vy = v.vy;
      }
    }
    return 400;
  };
  const base = framesToBar(1);
  const video = framesToBar(CURSOR_FX_VIDEO_RISE_SPEED_MUL);
  assert(
    Math.abs(video - base / CURSOR_FX_VIDEO_RISE_SPEED_MUL) <= 1,
    `video coins reach the bar ${CURSOR_FX_VIDEO_RISE_SPEED_MUL}× faster (${base} → ${video} frames)`,
  );
}

console.log(
  JSON.stringify(
    {
      ok: true,
      policy:
        "celebrate ~1.1s desktop / ~2.4s coarse each 10% with an upward pop that grows per milestone; trail coins rise to the top coin dock; reduced-motion off",
    },
    null,
    2,
  ),
);
