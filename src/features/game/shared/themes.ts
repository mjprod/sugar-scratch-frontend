import { CATALOG_TTL_MS, cachedRequest } from '../../../lib/cachedRequest'
import { normalizeMediaUrl } from '../../../lib/mediaUrl'
import { api } from '../scratch/api'

export type ThemeInfo = {
  id: string
  label: string
  sort_order: number
  created_at?: number | null
  /** One-time in-game intro clip shared by every motion card in this theme. */
  intro?: string | null
  /** Background photo for this theme. Not a frame of the intro clip. */
  poster?: string | null
  /** Optional loop that replaces the game-wide default for this theme. */
  bgm?: string | null
  cardOverlayColorStart?: string | null
  cardOverlayColorEnd?: string | null
  cardLightColor1?: string | null
  cardLightColor2?: string | null
}

export type ThemeCatalog = {
  themes: ThemeInfo[]
  defaultBgm: string | null
}

/** Theme intro clips are off for performance; flip to re-enable. */
export const THEME_INTROS_ENABLED = false

/** Sync poster lookup filled by the latest successful fetchThemeCatalog. */
let posterByKey = new Map<string, string>()

function themeLookupKey(value: string | null | undefined): string {
  return (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

/** firegirl / firefighter share one art key with local MODEL_PACK fallbacks. */
const POSTER_ALIASES: Record<string, string[]> = {
  fire: ['fire', 'firegirl', 'firefighter'],
  firegirl: ['fire', 'firegirl', 'firefighter'],
  firefighter: ['fire', 'firegirl', 'firefighter'],
}

/** Rebuild sync poster lookup (also used by self-check). */
export function indexThemePosters(themes: ThemeInfo[]) {
  const next = new Map<string, string>()
  for (const theme of themes) {
    const poster = theme.poster?.trim()
    if (!poster) continue
    const keys = new Set<string>()
    for (const raw of [theme.id, theme.label]) {
      const key = themeLookupKey(raw)
      if (!key) continue
      keys.add(key)
      for (const alias of POSTER_ALIASES[key] ?? []) keys.add(alias)
    }
    for (const key of keys) next.set(key, poster)
  }
  posterByKey = next
}

/**
 * Theme background from the last /api/themes fetch (normalized).
 * Null when catalog has not loaded or the theme has no poster yet.
 */
export function lookupThemePoster(
  themeIdOrName?: string | null,
): string | null {
  const key = themeLookupKey(themeIdOrName)
  if (!key) return null
  return posterByKey.get(key) ?? null
}

function emptyCatalog(): ThemeCatalog {
  return { themes: [], defaultBgm: null }
}

function normalizeTheme(theme: ThemeInfo): ThemeInfo {
  const bgmRaw = typeof theme?.bgm === 'string' ? theme.bgm.trim() : ''
  const posterRaw =
    typeof theme?.poster === 'string' ? theme.poster.trim() : ''
  return {
    ...theme,
    ...(bgmRaw ? { bgm: normalizeMediaUrl(bgmRaw) } : {}),
    poster: posterRaw ? normalizeMediaUrl(posterRaw) : null,
  }
}

/** Themes plus the game-wide default music URL (read-only, shared across callers). */
export function fetchThemeCatalog(): Promise<ThemeCatalog> {
  return cachedRequest('/api/themes', CATALOG_TTL_MS, async () => {
    try {
      const data = await api<{ themes: ThemeInfo[]; default_bgm?: string | null }>(
        '/api/themes',
      )
      const defaultBgm =
        typeof data.default_bgm === 'string'
          ? normalizeMediaUrl(data.default_bgm.trim())
          : ''
      const themes = Array.isArray(data.themes)
        ? data.themes.map(normalizeTheme)
        : []
      return {
        themes,
        defaultBgm: defaultBgm || null,
      }
    } catch {
      return emptyCatalog()
    }
  }).then((catalog) => {
    // Re-index on cache hits too — HMR can clear posterByKey while the
    // request cache still returns the old promise without running the loader.
    indexThemePosters(catalog.themes)
    return catalog
  })
}

/** Themes list for motion intro clips (read-only, shared across callers). */
export function fetchThemes(): Promise<ThemeInfo[]> {
  return fetchThemeCatalog().then((catalog) => catalog.themes)
}
