/**
 * Profile theme slides — API photo stickers only.
 * Run: npx tsx src/components/creator/creatorThemeMotionSlides.self-check.ts
 */
import {
  PROFILE_THEME_MOTION_KEYS,
  PROFILE_THEME_STICKER_STEM,
  buildProfileThemeMotionSlides,
  themeStickersFromCatalog,
} from "./creatorThemeMotionSlides.ts";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

assert(PROFILE_THEME_MOTION_KEYS.includes("police"), "police in order");
assert(PROFILE_THEME_STICKER_STEM.fire === "firegirl", "fire sticker stem");

const fallbackSlides = buildProfileThemeMotionSlides([
  { id: "police", name: "Police" },
  { id: "nurse", name: "Nurse" },
  { id: "firegirl", name: "Firegirl" },
  { id: "summer", name: "Summer Nights" },
]);
assert(fallbackSlides.length === 3, "known themes get conventional stickers");
assert(
  fallbackSlides[0]?.item.posterUrl === "/themes/nurse/photo-sticker.webp",
  "nurse conventional photo-sticker",
);
assert(fallbackSlides[0]?.item.posterArtBase == null, "no clothes art");
assert(
  fallbackSlides[2]?.item.posterUrl === "/themes/firegirl/photo-sticker.webp",
  "fire → firegirl photo-sticker",
);

const stickers = themeStickersFromCatalog([
  {
    id: "nurse",
    label: "Nurse",
    photo_sticker: "/themes/nurse/photo-sticker.webp?v=1",
  },
  {
    id: "police",
    label: "Police",
    photo_sticker: "/themes/police/photo-sticker.webp?v=1",
  },
]);
const apiSlides = buildProfileThemeMotionSlides(
  [
    { id: "police", name: "Police" },
    { id: "nurse", name: "Nurse" },
  ],
  stickers,
);
assert(
  apiSlides[0]?.item.posterUrl === "/themes/nurse/photo-sticker.webp?v=1",
  "catalog photo_sticker wins",
);

console.log("creatorThemeMotionSlides.self-check: ok");
