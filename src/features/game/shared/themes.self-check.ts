/**
 * Theme catalog poster normalize + lookup.
 * Run: npx tsx src/features/game/shared/themes.self-check.ts
 */
import { normalizeMediaUrl } from "../../../lib/mediaUrl.ts";
import {
  indexThemePosters,
  lookupThemePoster,
  type ThemeInfo,
} from "./themes.ts";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const posterRaw = "/themes/firegirl/poster.webp?v=1";
assert(
  normalizeMediaUrl(posterRaw) === "/themes/firegirl/poster.webp?v=1",
  "poster stays same-origin",
);

indexThemePosters([
  {
    id: "firegirl",
    label: "Firegirl",
    sort_order: 0,
    poster: normalizeMediaUrl(posterRaw),
  },
  {
    id: "police",
    label: "Police",
    sort_order: 1,
    poster: null,
  },
] as ThemeInfo[]);

assert(
  lookupThemePoster("firegirl") === "/themes/firegirl/poster.webp?v=1",
  "lookup by theme id",
);
assert(
  lookupThemePoster("Firefighter") === "/themes/firegirl/poster.webp?v=1",
  "lookup by fire alias",
);
assert(lookupThemePoster("police") === null, "null poster stays null");
assert(lookupThemePoster(null) === null, "null id is null");

indexThemePosters([]);
assert(lookupThemePoster("firegirl") === null, "reindex clears stale posters");

console.log("themes.self-check: ok");
