/**
 * Profile theme slides — API photo stickers only.
 * Run: npx tsx src/components/creator/creatorThemeMotionSlides.self-check.ts
 */
import {
  PROFILE_THEME_MOTION_KEYS,
  PROFILE_THEME_STICKER_STEM,
  buildProfileThemeMotionSlides,
  profileDeckThemesFromCatalog,
  sceneMediaForGirl,
  themeKeyedMedia,
  themeMoviesFromCatalog,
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
  fallbackSlides[0]?.item.posterUrl === "/themes/police/photo-sticker.webp",
  "police first in profile order",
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
  apiSlides[0]?.item.posterUrl === "/themes/police/photo-sticker.webp?v=1",
  "catalog photo_sticker wins (police first)",
);
assert(
  PROFILE_THEME_MOTION_KEYS.slice(0, 5).join(",") ===
    "police,teacher,nurse,gym,fire",
  "core deck order",
);

const catalog = [
  { id: "police", label: "Police" },
  { id: "nurse", label: "Nurse" },
  { id: "teacher", label: "Teacher" },
  { id: "gym", label: "Gym" },
  { id: "firegirl", label: "Firegirl" },
  { id: "cowgirl", label: "Cowgirl" },
  { id: "mythos", label: "Greek Mythos" },
];
const allDeck = profileDeckThemesFromCatalog(catalog);
assert(allDeck.some((t) => t.id === "nurse"), "catalog includes nurse");
assert(allDeck.some((t) => t.id === "firegirl"), "catalog includes firegirl");
assert(allDeck.some((t) => t.id === "mythos"), "mythos → greekmythos slot");

const juliDeck = profileDeckThemesFromCatalog(catalog, [
  "firegirl",
  "gym",
  "nurse",
  "police",
  "teacher",
]);
assert(juliDeck.length === 5, "theme_avatars scopes deck to published");
assert(
  !juliDeck.some((t) => t.id === "cowgirl" || t.id === "mythos"),
  "unpublished catalog themes stay out",
);
assert(
  buildProfileThemeMotionSlides(juliDeck, stickers).length === 5,
  "juliana slides match published deck",
);

const publishedOnly = profileDeckThemesFromCatalog(
  [{ id: "police", label: "Police" }],
  ["police", "greekmythos", "firegirl"],
);
assert(
  publishedOnly.some((t) => t.id === "police"),
  "catalog row keeps catalog id",
);
assert(
  publishedOnly.find((t) => t.id === "greekmythos"),
  "missing catalog row uses model theme_avatars key, not mythos stem",
);
assert(
  publishedOnly.find((t) => t.id === "firegirl"),
  "missing catalog fire uses model key firegirl, not only stem",
);
assert(
  !publishedOnly.some((t) => t.id === "mythos"),
  "never synthesises art-folder stem as theme id",
);

assert(
  themeKeyedMedia({
    police: "public/models/juliana/themes/police/movie-sticker.mp4",
  }).police === "/models/juliana/themes/police/movie-sticker.mp4",
  "themeKeyedMedia normalizes girl sticker paths",
);
assert(
  themeKeyedMedia({ police: "   " }).police === undefined,
  "empty girl URL does not map",
);

const movies = themeMoviesFromCatalog([
  {
    id: "police",
    label: "Police",
    movie_sticker: "/themes/police/movie-sticker.mp4?v=1",
  },
  {
    id: "firegirl",
    label: "Firegirl",
    movie_sticker: "/themes/firegirl/movie-sticker.mp4?v=1",
  },
]);
assert(
  movies.police === "/themes/police/movie-sticker.mp4?v=1",
  "movie_sticker keyed by police",
);
assert(
  movies.fire === "/themes/firegirl/movie-sticker.mp4?v=1",
  "firegirl movie_sticker keyed as fire",
);
const themePosters = {
  police: "/themes/police/movie-sticker-poster.webp",
  fire: "/themes/firegirl/movie-sticker-poster.webp",
};
const pairedGirl = sceneMediaForGirl(
  movies,
  themePosters,
  {
    police: "/models/juliana/themes/police/movie-sticker.mp4",
    firegirl: "/models/juliana/themes/firegirl/movie-sticker.mp4",
  },
  {
    police: "/models/juliana/themes/police/movie-sticker-poster.webp",
  },
);
assert(
  pairedGirl.videos.police === "/models/juliana/themes/police/movie-sticker.mp4",
  "girl movie replaces the shared theme clip",
);
assert(
  pairedGirl.videos.fire === "/models/juliana/themes/firegirl/movie-sticker.mp4",
  "girl firegirl movie keyed as fire",
);
assert(
  pairedGirl.posters.police ===
    "/models/juliana/themes/police/movie-sticker-poster.webp",
  "girl poster pairs with girl movie",
);
assert(
  pairedGirl.posters.fire === undefined,
  "girl movie without poster omits shared movie_sticker_poster (VideoInfluencer uses video still)",
);
const themeOnly = sceneMediaForGirl(movies, themePosters, {}, {});
assert(
  themeOnly.videos.nurse === undefined && themeOnly.videos.police === movies.police,
  "theme movie remains when the girl has none",
);
assert(
  themeOnly.posters.police === themePosters.police,
  "theme poster remains when the girl has no movie",
);
const orphanPoster = sceneMediaForGirl(
  movies,
  themePosters,
  {},
  { nurse: "/models/juliana/themes/nurse/movie-sticker-poster.webp" },
);
assert(
  orphanPoster.posters.nurse === undefined,
  "girl poster without girl movie does not replace shared still",
);
const turboSlides = buildProfileThemeMotionSlides(juliDeck, stickers);
assert(
  turboSlides.every((s) => !s.item.videoUrl),
  "turbo deck items stay video-free",
);

console.log("creatorThemeMotionSlides.self-check: ok");
