import {
  packItemToIteration,
  type Iteration,
} from "@/features/packs/types";
import { normalizeMediaUrl } from "@/lib/mediaUrl";
import { canonicalThemeKey } from "@/services/collection";

/** Profile coverflow theme order. */
export const PROFILE_THEME_MOTION_KEYS = [
  "police",
  "teacher",
  "nurse",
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
  police: "police",
  teacher: "teacher",
  nurse: "nurse",
  gym: "gym",
  fire: "firegirl",
  cowgirl: "cowgirl",
  egypt: "egypt",
  greekmythos: "mythos",
};

/** @deprecated use PROFILE_THEME_STICKER_STEM */
export const PROFILE_THEME_POSTER_STEM = PROFILE_THEME_STICKER_STEM;

export const PROFILE_THEME_LABELS: Record<
  (typeof PROFILE_THEME_MOTION_KEYS)[number],
  string
> = {
  police: "Police",
  teacher: "Teacher",
  nurse: "Nurse",
  gym: "Gym",
  fire: "Firegirl",
  cowgirl: "Cowgirl",
  egypt: "Egypt",
  greekmythos: "Greek Mythos",
};

export type ProfileThemeMotionSlide = {
  item: Iteration;
  themeId: string;
  themeName: string;
};

type ThemeCatalogMediaRow = {
  id?: string | null;
  label?: string | null;
  photo_sticker?: string | null;
  movie_sticker?: string | null;
  movie_sticker_poster?: string | null;
};

/** canonicalThemeKey → media URL from a /api/themes field. */
function themeMediaFromCatalog(
  themes: ThemeCatalogMediaRow[],
  field: "photo_sticker" | "movie_sticker" | "movie_sticker_poster",
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const theme of themes) {
    const url = theme[field]?.trim() || "";
    if (!url) continue;
    for (const raw of [theme.id, theme.label]) {
      const key = canonicalThemeKey(raw);
      if (key) map[key] = url;
    }
  }
  return map;
}

/** canonicalThemeKey → photo_sticker URL (models-theme-sticker still). */
export function themeStickersFromCatalog(
  themes: ThemeCatalogMediaRow[],
): Record<string, string> {
  return themeMediaFromCatalog(themes, "photo_sticker");
}

/** canonicalThemeKey → movie_sticker MP4 (models-theme-sticker video). */
export function themeMoviesFromCatalog(
  themes: ThemeCatalogMediaRow[],
): Record<string, string> {
  return themeMediaFromCatalog(themes, "movie_sticker");
}

/** canonicalThemeKey → movie_sticker_poster still. */
export function themeMoviePostersFromCatalog(
  themes: ThemeCatalogMediaRow[],
): Record<string, string> {
  return themeMediaFromCatalog(themes, "movie_sticker_poster");
}

/** theme_id → URL, keyed by canonicalThemeKey. Later keys do not replace earlier ones. */
export function themeKeyedMedia(
  byThemeId: Record<string, string> | null | undefined,
): Record<string, string> {
  const map: Record<string, string> = {};
  if (!byThemeId) return map;
  for (const [themeId, url] of Object.entries(byThemeId)) {
    const trimmed = url?.trim() || "";
    if (!trimmed) continue;
    const normalized = normalizeMediaUrl(trimmed);
    if (!normalized) continue;
    const key = canonicalThemeKey(themeId);
    if (key && !map[key]) map[key] = normalized;
  }
  return map;
}

export type GirlSceneMediaMaps = {
  videos: Record<string, string>;
  posters: Record<string, string>;
};

/**
 * Shared theme movie_sticker + poster per key. When the girl has her own movie
 * for a theme, that clip and only her poster (if any) win — never a shared poster
 * from a different clip. Orphan girl posters without a girl movie are ignored.
 */
export function sceneMediaForGirl(
  themeVideos: Record<string, string>,
  themePosters: Record<string, string>,
  girlVideos: Record<string, string> | null | undefined,
  girlPosters: Record<string, string> | null | undefined,
): GirlSceneMediaMaps {
  const videos = { ...themeVideos };
  const posters = { ...themePosters };
  const girlMovieByKey = themeKeyedMedia(girlVideos);
  const girlPosterByKey = themeKeyedMedia(girlPosters);

  for (const [key, movie] of Object.entries(girlMovieByKey)) {
    videos[key] = movie;
    const poster = girlPosterByKey[key];
    if (poster) posters[key] = poster;
    else delete posters[key];
  }

  return { videos, posters };
}

/** @deprecated use themeStickersFromCatalog */
export const themePostersFromCatalog = themeStickersFromCatalog;

/**
 * Deck membership from `/api/themes`, optionally scoped to a model's
 * published theme ids (`theme_avatars` keys). Collection stays for progress.
 */
export function profileDeckThemesFromCatalog(
  catalog: Array<{ id?: string | null; label?: string | null }>,
  publishedIds?: Iterable<string> | null,
): Array<{ id: string; name: string }> {
  const byKey = new Map<string, { id: string; name: string }>();
  for (const theme of catalog) {
    const id = (theme.id ?? "").trim();
    if (!id) continue;
    const key = canonicalThemeKey(id) || canonicalThemeKey(theme.label);
    if (!key || byKey.has(key)) continue;
    byKey.set(key, {
      id,
      name: (theme.label ?? "").trim() || PROFILE_THEME_LABELS[key as keyof typeof PROFILE_THEME_LABELS] || id,
    });
  }

  /** canonical key → model's own published id (theme_avatars key). */
  let publishedByKey: Map<string, string> | null = null;
  if (publishedIds != null) {
    publishedByKey = new Map();
    for (const raw of publishedIds) {
      const trimmed = (raw ?? "").trim();
      const key = canonicalThemeKey(trimmed);
      if (key && !publishedByKey.has(key)) publishedByKey.set(key, trimmed);
    }
  }

  const out: Array<{ id: string; name: string }> = [];
  for (const wanted of PROFILE_THEME_MOTION_KEYS) {
    if (publishedByKey && !publishedByKey.has(wanted)) continue;
    const hit = byKey.get(wanted);
    if (hit) {
      out.push(hit);
      continue;
    }
    // Published on the model but missing from the global catalog — use the
    // model's theme_avatars key (backend id), never an art-folder stem
    // (firegirl / mythos), so creatorTheme routes stay resolvable.
    const modelId = publishedByKey?.get(wanted);
    if (modelId) {
      out.push({
        id: modelId,
        name: PROFILE_THEME_LABELS[wanted],
      });
    }
  }
  return out;
}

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
 * videoUrl stays empty — TurboScratch must not attach live video; VideoScratch
 * resolves movie_sticker MP4s via its own scene map.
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
