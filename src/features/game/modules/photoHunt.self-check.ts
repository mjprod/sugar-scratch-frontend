/**
 * Photo hunt keeps legacy 12-point meshes on the body hunt.
 * Run: npx tsx src/features/game/modules/photoHunt.self-check.ts
 */
import { buildBodySymbols, photoHuntSymbolCount } from "./matchGame";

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

console.log("photoHunt.self-check ok");
