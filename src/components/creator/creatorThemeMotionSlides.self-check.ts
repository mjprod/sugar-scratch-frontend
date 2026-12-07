/**
 * Profile theme slides — API theme posters only.
 * Run: npx tsx src/components/creator/creatorThemeMotionSlides.self-check.ts
 */
import { indexThemePosters } from "@/features/game/shared/themes.ts";
import {
  PROFILE_THEME_MOTION_KEYS,
  PROFILE_THEME_POSTER_STEM,
  buildProfileThemeMotionSlides,
  themePostersFromCatalog,
} from "./creatorThemeMotionSlides.ts";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

assert(PROFILE_THEME_MOTION_KEYS.includes("police"), "police in order");
assert(PROFILE_THEME_POSTER_STEM.fire === "firegirl", "fire poster stem");

indexThemePosters([]);
const fallbackSlides = buildProfileThemeMotionSlides([
  { id: "police", name: "Police" },
  { id: "nurse", name: "Nurse" },
  { id: "firegirl", name: "Firegirl" },
  { id: "summer", name: "Summer Nights" },
]);
assert(fallbackSlides.length === 3, "known themes get conventional posters");
assert(
  fallbackSlides[0]?.item.posterUrl === "/themes/nurse/poster.webp",
  "nurse conventional poster when /api/themes is empty",
);
assert(fallbackSlides[0]?.item.posterArtBase == null, "no clothes art");
assert(
  fallbackSlides[2]?.item.posterUrl === "/themes/firegirl/poster.webp",
  "fire → firegirl conventional poster",
);

const posters = themePostersFromCatalog([
  {
    id: "nurse",
    label: "Nurse",
    poster: "/themes/nurse/poster.webp?v=1",
  },
  {
    id: "police",
    label: "Police",
    poster: "/themes/police/poster.webp?v=1",
  },
]);
const apiSlides = buildProfileThemeMotionSlides(
  [
    { id: "police", name: "Police" },
    { id: "nurse", name: "Nurse" },
  ],
  posters,
);
assert(
  apiSlides[0]?.item.posterUrl === "/themes/nurse/poster.webp?v=1",
  "catalog map wins over conventional path",
);

indexThemePosters([]);
console.log("creatorThemeMotionSlides.self-check: ok");
