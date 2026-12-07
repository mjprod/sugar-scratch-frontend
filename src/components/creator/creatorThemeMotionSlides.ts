import { lookupThemePoster } from "@/features/game/shared/themes";
import {
  packItemToIteration,
  type Iteration,
} from "@/features/packs/types";
import { canonicalThemeKey } from "@/services/collection";

/** Profile coverflow theme order. */
export const PROFILE_THEME_MOTION_KEYS = [
  "nurse",
  "police",
  "teacher",
  "gym",
  "fire",
  "cowgirl",
  "egypt",
  "greekmythos",
] as const;

/**
 * Catalog theme id used under `/themes/{id}/poster.webp`.
 * (fire → firegirl, greekmythos → mythos.)
 */
export const PROFILE_THEME_POSTER_STEM: Record<
  (typeof PROFILE_THEME_MOTION_KEYS)[number],
  string
> = {
  nurse: "nurse",
  police: "police",
  teacher: "teacher",
  gym: "gym",
  fire: "firegirl",
  cowgirl: "cowgirl",
  egypt: "egypt",
  greekmythos: "mythos",
};

export type ProfileThemeMotionSlide = {
  item: Iteration;
  themeId: string;
  themeName: string;
};

/** canonicalThemeKey → poster URL from a /api/themes payload. */
export function themePostersFromCatalog(
  themes: Array<{
    id?: string | null;
    label?: string | null;
    poster?: string | null;
  }>,
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const theme of themes) {
    const poster = theme.poster?.trim() || "";
    if (!poster) continue;
    for (const raw of [theme.id, theme.label]) {
      const key = canonicalThemeKey(raw);
      if (key) map[key] = poster;
    }
  }
  return map;
}

/**
 * Theme poster URL for a profile card.
 * Catalog map → sync lookup → conventional `/themes/{id}/poster.webp`
 * (so a down local /api/themes proxy does not blank the carousel).
 */
function themeCardPosterUrl(
  theme: { id: string; name: string },
  wantedKey: (typeof PROFILE_THEME_MOTION_KEYS)[number],
  posters?: Record<string, string> | null,
): string {
  const fromMap =
    (posters &&
      (posters[canonicalThemeKey(theme.id)] ||
        posters[canonicalThemeKey(theme.name)] ||
        posters[wantedKey])) ||
    "";
  if (fromMap) return fromMap;
  return (
    lookupThemePoster(theme.id) ||
    lookupThemePoster(theme.name) ||
    lookupThemePoster(wantedKey) ||
    `/themes/${PROFILE_THEME_POSTER_STEM[wantedKey]}/poster.webp`
  );
}

/**
 * One card per profile theme from API theme posters only (no clothes art).
 */
export function buildProfileThemeMotionSlides(
  themes: Array<{ id: string; name: string }>,
  posters?: Record<string, string> | null,
): ProfileThemeMotionSlide[] {
  const byKey = new Map<string, { id: string; name: string }>();
  for (const theme of themes) {
    const key =
      canonicalThemeKey(theme.id) || canonicalThemeKey(theme.name);
    if (!key || byKey.has(key)) continue;
    byKey.set(key, theme);
  }

  const slides: ProfileThemeMotionSlide[] = [];
  for (const wanted of PROFILE_THEME_MOTION_KEYS) {
    const theme = byKey.get(wanted);
    if (!theme) continue;
    const posterUrl = themeCardPosterUrl(theme, wanted, posters);
    if (!posterUrl) continue;
    slides.push({
      item: packItemToIteration({
        id: `profile-theme-${theme.id}`,
        characterId: theme.id,
        name: theme.name,
        modelUrl: "",
        modelName: theme.name,
        videoUrl: "",
        posterUrl,
        price: 0,
        girlName: theme.name,
        packNumber: slides.length + 1,
        packName: theme.name,
        flagEmoji: "",
        backgroundColor: "oklch(0.798 0.104 207.84)",
        backgroundImageUrl: posterUrl,
      }),
      themeId: theme.id,
      themeName: theme.name,
    });
  }
  return slides;
}
