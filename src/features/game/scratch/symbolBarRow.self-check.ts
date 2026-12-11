/**
 * Self-check for the left-rail docked symbol bar under the pause button.
 * Mirrors features/game/game.css (--game-symbol-slot, --game-hud-edge,
 * --game-hud-btn) and features/game/scratch/styles.css
 * (.top-symbol-bar.is-phase-docked — vertical column under pause).
 *
 * Run: npx tsx src/features/game/scratch/symbolBarRow.self-check.ts
 */
function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const BUTTON = 48;
const FRAME_INSET_PHONE = 6;
const FRAME_INSET_DESKTOP = 4;
const PAST_GOLD = 18;
const HUD_EDGE_PHONE = FRAME_INSET_PHONE + PAST_GOLD;
const HUD_EDGE_DESKTOP = FRAME_INSET_DESKTOP + PAST_GOLD;
const SLOT_COUNT = 6;
const GAP = 3;
const PAD = 8;
const MAX_SLOT = 40;
const MIN_SLOT = 24;
const DOCK_BELOW_PAUSE_GAP = 8;
const TOP_HUD = 20;

/** Slot size still reserved as if the old top-center dock cleared both gutters. */
const reserved = (hudEdge: number) =>
  2 * hudEdge + 2 * BUTTON + 2 * 4 + (SLOT_COUNT - 1) * GAP + 2 * PAD;

const slotAt = (stageW: number, hudEdge: number) =>
  Math.min(MAX_SLOT, (stageW - reserved(hudEdge)) / SLOT_COUNT);

const colWidth = (slot: number) => slot + 2 * PAD;
const colHeight = (slot: number) =>
  SLOT_COUNT * slot + (SLOT_COUNT - 1) * GAP + 2 * PAD;

function assertLeftRail(stageW: number, hudEdge: number, label: string) {
  const slot = slotAt(stageW, hudEdge);
  const width = colWidth(slot);
  const height = colHeight(slot);
  const pauseLeft = hudEdge;
  const pauseRight = hudEdge + BUTTON;
  const pauseBottom = TOP_HUD + BUTTON;
  const dockLeft = hudEdge;
  const dockRight = dockLeft + width;
  const dockTop = pauseBottom + DOCK_BELOW_PAUSE_GAP;
  const dockBottom = dockTop + height;

  assert(
    slot >= MIN_SLOT,
    `${label}: slot ${slot} is smaller than ${MIN_SLOT}px at ${stageW}`,
  );
  assert(
    dockTop + 1e-6 >= pauseBottom + DOCK_BELOW_PAUSE_GAP - 1e-6,
    `${label}: dock overlaps pause vertically at ${stageW}`,
  );
  assert(
    Math.abs(dockLeft - pauseLeft) < 1e-6,
    `${label}: dock should share the pause left edge at ${stageW}`,
  );
  assert(
    dockRight - 1e-6 <= stageW,
    `${label}: dock clips the right edge at ${stageW}`,
  );
  assert(
    dockRight > pauseLeft && dockLeft < pauseRight + width,
    `${label}: dock should sit under the pause column at ${stageW}`,
  );
  assert(
    dockBottom < stageW * 2,
    `${label}: dock height ${height} looks unbounded at ${stageW}`,
  );
}

assert(reserved(HUD_EDGE_PHONE) === 183, `phone reserved is ${reserved(HUD_EDGE_PHONE)}, expected 183`);
assert(reserved(HUD_EDGE_DESKTOP) === 179, `desktop reserved is ${reserved(HUD_EDGE_DESKTOP)}, expected 179`);

for (const w of [360, 375, 390, 402, 412, 430]) {
  assertLeftRail(w, HUD_EDGE_PHONE, `phone ${w}`);
}

for (const w of [374, 398, 430]) {
  assertLeftRail(w, HUD_EDGE_DESKTOP, `desktop ${w}`);
}

assert(slotAt(390, HUD_EDGE_PHONE) < MAX_SLOT, "390px phone should shrink slots");
assert(slotAt(430, HUD_EDGE_DESKTOP) === MAX_SLOT, "430px desktop shell should keep 40px slots");

/* Showcase reverse-dock entrance (untip + unspin + hold + fly) must finish
   before TOP_BAR_SHOWCASE_MS so the pulse still has room. Keep in sync with
   SHOWCASE_REVERSE_ENTRANCE_MS in TopSymbolBar.tsx. */
const DOCK_SETTLE_ROTATE_MS = 280;
const DOCK_SYMBOL_PRE_ROTATE_MS = 180;
const DOCK_SYMBOL_PRE_ROTATE_STAGGER_MS = 40;
const DOCK_SETTLE_HOLD_MS = 220;
const DOCK_FLY_MS = 320;
const TOP_BAR_SHOWCASE_MS = 4000;
const SHOWCASE_REVERSE_ENTRANCE_MS =
  DOCK_SETTLE_ROTATE_MS +
  DOCK_SYMBOL_PRE_ROTATE_MS +
  DOCK_SYMBOL_PRE_ROTATE_STAGGER_MS * (SLOT_COUNT - 1) +
  DOCK_SETTLE_HOLD_MS +
  DOCK_FLY_MS;
assert(
  SHOWCASE_REVERSE_ENTRANCE_MS === 1200,
  `showcase reverse entrance is ${SHOWCASE_REVERSE_ENTRANCE_MS}, expected 1200`,
);
assert(
  SHOWCASE_REVERSE_ENTRANCE_MS < TOP_BAR_SHOWCASE_MS,
  "showcase reverse entrance must leave room for pulse",
);

console.log("symbolBarRow.self-check: ok");
