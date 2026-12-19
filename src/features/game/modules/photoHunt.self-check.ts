/**
 * Photo hunt: mesh counts, 1–3 repeats, color sets, tap rules, diamond table.
 * Run: npx tsx src/features/game/modules/photoHunt.self-check.ts
 */
import {
  buildBodySymbols,
  buildPhotoBodySymbols,
  clearInProgressSequence,
  clickColorSequence,
  COLOR_BUBBLE_SLOTS,
  EMPTY_COLOR_SEQUENCE,
  lostColorSets,
  outcomeForColorSets,
  PHOTO_SYMBOL_REPEAT_MAX,
  photoHuntSymbolCount,
  popEntireColorSet,
  prizeForMatches,
  shouldKeepBodySymbolIcon,
  tripleBubbleColors,
  unclickColorSet,
} from "./matchGame";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(photoHuntSymbolCount(16) === 16, "16-point photo mesh hunts 16");
assert(photoHuntSymbolCount(12) === 12, "legacy 12-point photo mesh hunts 12");
assert(photoHuntSymbolCount(14) === 14, "counts between 12 and 16 still hunt");
assert(photoHuntSymbolCount(0) === 0, "missing points stay off the hunt");
assert(photoHuntSymbolCount(11) === 0, "short meshes are not a hunt");
assert(photoHuntSymbolCount(17) === 0, "over-long meshes are not a hunt");
assert(buildBodySymbols("photo", 12).length === 12, "session deck matches a 12-point mesh");
assert(buildBodySymbols("photo").length === 16, "default photo deck stays 16");

for (let i = 0; i < 40; i += 1) {
  const body = buildPhotoBodySymbols(16, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert(body.length === 16, "photo body always fills the hunt");
  const counts = new Map<number, number>();
  for (const id of body) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const count of counts.values()) {
    assert(
      count >= 1 && count <= PHOTO_SYMBOL_REPEAT_MAX,
      `photo repeat must be 1–${PHOTO_SYMBOL_REPEAT_MAX}, got ${count}`,
    );
  }
  const colors = tripleBubbleColors(body);
  assert(
    colors.size <= COLOR_BUBBLE_SLOTS.length,
    "no more triples than bubble colors",
  );
  assert(
    new Set(colors.values()).size === colors.size,
    "each triple gets a unique color (no palette wrap)",
  );
}

{
  // First-seen order: type 7 first, then 1, then 3, then 2 — four unique colors.
  const body = [7, 7, 7, 1, 1, 1, 3, 3, 3, 2, 2, 2, 0, 4, 4, 5];
  const colors = tripleBubbleColors(body);
  assert(colors.size === 4, "four triples get four colors");
  assert(colors.get(7) === COLOR_BUBBLE_SLOTS[0], "first triple is blue");
  assert(colors.get(1) === COLOR_BUBBLE_SLOTS[1], "second triple is green");
  assert(colors.get(3) === COLOR_BUBBLE_SLOTS[2], "third triple is pink");
  assert(colors.get(2) === COLOR_BUBBLE_SLOTS[3], "fourth triple is orange");
  assert(!colors.has(0), "singles stay bare");
  assert(!colors.has(4), "pairs stay bare");
}

{
  // 16-point hunt: 5 triples + 1 leftover. Palette must not wrap — tap rules
  // key off typeId, so two blue sets would look like one color and a "correct"
  // tap on the other type would pop that whole set.
  const body = [7, 7, 7, 1, 1, 1, 3, 3, 3, 2, 2, 2, 0, 0, 0, 5];
  const colors = tripleBubbleColors(body);
  assert(colors.size === 5, "five triples get five colors");
  assert(colors.get(0) === COLOR_BUBBLE_SLOTS[4], "fifth triple is yellow");
  assert(
    new Set(colors.values()).size === colors.size,
    "no two triples share a color",
  );
}

{
  const body = [0, 0, 0, 1, 1, 1];
  const colors = tripleBubbleColors(body);
  let sequence = EMPTY_COLOR_SEQUENCE;
  const first = clickColorSequence(body, colors, sequence, 0);
  assert(first !== null && first.typeId === 0 && first.step === 1, "first tap starts a set");
  sequence = first!;
  const second = clickColorSequence(body, colors, sequence, 1);
  assert(second !== null && second.step === 2, "same type advances");
  sequence = second!;
  assert(clickColorSequence(body, colors, sequence, 3) === null, "other type does not count");
  const third = clickColorSequence(body, colors, sequence, 2);
  assert(
    third !== null && third.done.length === 1 && third.done[0] === 0,
    "third tap finishes the set",
  );
}

{
  const body = [0, 0, 0, 1, 1, 1];
  const colors = tripleBubbleColors(body);
  const popped = [false, false, false, true, false, false];
  const lost = lostColorSets(body, colors, popped, []);
  assert(lost.has(1) && !lost.has(0), "wrong tap loses only that set");
}

{
  const body = [0, 0, 0, 1, 1, 1];
  const colors = tripleBubbleColors(body);
  let sequence = EMPTY_COLOR_SEQUENCE;
  sequence = clickColorSequence(body, colors, sequence, 0)!;
  sequence = clickColorSequence(body, colors, sequence, 1)!;
  assert(sequence.typeId === 0 && sequence.step === 2, "two blues in play");
  assert(clickColorSequence(body, colors, sequence, 3) === null, "other color is wrong");

  const popped = popEntireColorSet(body, [false, false, false, false, false, false], 1);
  assert(popped[3] && popped[4] && popped[5], "wrong color removes the whole set");
  assert(!popped[0] && !popped[1] && !popped[2], "in-play color stays until restarted");

  const clicked = unclickColorSet(body, [true, true, false, false, false, false], 0);
  assert(!clicked[0] && !clicked[1], "interrupted color taps clear");
  const cleared = clearInProgressSequence(sequence);
  assert(cleared.typeId === null && cleared.step === 0, "sequence restarts after a miss");
}

{
  const body = [7, 1, 7, 1, 7, 1];
  const none = [false, false, false, false, false, false];
  assert(shouldKeepBodySymbolIcon(body, 0, none), "untouched keeps icon");
  const afterFirst = [true, false, false, false, false, false];
  assert(!shouldKeepBodySymbolIcon(body, 0, afterFirst), "popped copy hides");
  assert(shouldKeepBodySymbolIcon(body, 2, afterFirst), "uncleared sibling stays");
  const allCleared = [true, false, true, false, true, false];
  assert(!shouldKeepBodySymbolIcon(body, 4, allCleared), "final pop hides in place too");
}

assert(prizeForMatches(0) === 0, "0 sets pay 0");
assert(prizeForMatches(2) === 0, "2 sets pay 0");
assert(prizeForMatches(3) === 1, "3 sets pay 1");
assert(prizeForMatches(4) === 2, "4 sets pay 2");
assert(prizeForMatches(5) === 3, "5 sets pay 3");
assert(prizeForMatches(6) === 5, "6 sets pay 5");
assert(outcomeForColorSets(3).result === "win" && outcomeForColorSets(3).prize === 1, "3 sets win");
assert(outcomeForColorSets(2).result === "lose", "under 3 sets lose");

console.log("photoHunt.self-check ok");
