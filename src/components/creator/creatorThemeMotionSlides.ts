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
 * Catalog theme id used under `/themes/{id}/photo-sticker.webp`
 * (admin models-theme-sticker / ThemeInfo.photo_sticker).
 * fire → firegirl, greekmythos → mythos.
 */
export const PROFILE_THEME_STICKER_STEM: Record<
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

/** @deprecated use PROFILE_THEME_STICKER_STEM */
export const PROFILE_THEME_POSTER_STEM = PROFILE_THEME_STICKER_STEM;

export type ProfileThemeMotionSlide = {
  item: Iteration;
  themeId: string;
  themeName: string;
};

/** canonicalThemeKey → photo_sticker URL from a /api/themes payload. */
export function themeStickersFromCatalog(
  themes: Array<{
    id?: string | null;
    label?: string | null;
    photo_sticker?: string | null;
  }>,
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const theme of themes) {
    const sticker = theme.photo_sticker?.trim() || "";
    if (!sticker) continue;
    for (const raw of [theme.id, theme.label]) {
      const key = canonicalThemeKey(raw);
      if (key) map[key] = sticker;
    }
  }
  return map;
}

/** @deprecated use themeStickersFromCatalog */
export const themePostersFromCatalog = themeStickersFromCatalog;

/**
 * Theme sticker URL for a profile pack card (woman + white outline).
 * Catalog map → conventional `/themes/{id}/photo-sticker.webp`.
 */
function themeCardStickerUrl(
  theme: { id: string; name: string },
  wantedKey: (typeof PROFILE_THEME_MOTION_KEYS)[number],
  stickers?: Record<string, string> | null,
): string {
  const fromMap =
    (stickers &&
      (stickers[canonicalThemeKey(theme.id)] ||
        stickers[canonicalThemeKey(theme.name)] ||
        stickers[wantedKey])) ||
    "";
  if (fromMap) return fromMap;
  return `/themes/${PROFILE_THEME_STICKER_STEM[wantedKey]}/photo-sticker.webp`;
}

/**
 * One card per profile theme from API photo stickers only (no clothes / scene posters).
 */
export function buildProfileThemeMotionSlides(
  themes: Array<{ id: string; name: string }>,
  stickers?: Record<string, string> | null,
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
    const posterUrl = themeCardStickerUrl(theme, wanted, stickers);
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
