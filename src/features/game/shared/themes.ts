import { CATALOG_TTL_MS, cachedRequest } from '../../../lib/cachedRequest'
import { normalizeMediaUrl } from '../../../lib/mediaUrl'
import { api } from '../scratch/api'

export type BubbleSlotInfo = {
  slot: string
  label: string
  file: string
  src: string | null
  ready: boolean
}

export type ThemeInfo = {
  id: string
  label: string
  sort_order: number
  created_at?: number | null
  /** One-time in-game intro clip shared by every motion card in this theme. */
  intro?: string | null
  /** Background / card still for this theme (admin ThemePoster). */
  poster?: string | null
  /** Movie sticker clip. The poster is a still from its first frame. */
  movie_sticker?: string | null
  movie_sticker_poster?: string | null
  /** Photo-scratch sticker still. */
  photo_sticker?: string | null
  /** Optional loop that replaces the game-wide default for this theme. */
  bgm?: string | null
  /** reuse plays a symbol group. own plays files uploaded for this theme. */
  bubble_mode?: 'reuse' | 'own'
  bubble_group_id?: string | null
  bubbles?: BubbleSlotInfo[]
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
/** Bumps on every index so React subscribers re-read lookupThemePoster. */
let posterVersion = 0
const posterListeners = new Set<() => void>()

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
  posterVersion += 1
  for (const listener of posterListeners) listener()
}

/** useSyncExternalStore subscribe — fires after indexThemePosters. */
export function subscribeThemePosters(onStoreChange: () => void): () => void {
  posterListeners.add(onStoreChange)
  return () => {
    posterListeners.delete(onStoreChange)
  }
}

export function getThemePosterVersion(): number {
  return posterVersion
}

/**
 * Theme background from the last /api/themes fetch (normalized).
 * Null when catalog has not loaded or the theme has no poster yet.
 * React callers should also use `useThemePosters()` so covers refresh
 * when this map fills in after /api/themes.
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

const THEME_MEDIA_KEYS = [
  'bgm',
  'poster',
  'movie_sticker',
  'movie_sticker_poster',
  'photo_sticker',
] as const

function normalizeThemeMedia(theme: ThemeInfo): ThemeInfo {
  const next: ThemeInfo = { ...theme }
  for (const key of THEME_MEDIA_KEYS) {
    const raw = theme[key]
    if (typeof raw === 'string' && raw.trim()) next[key] = normalizeMediaUrl(raw.trim())
  }
  return next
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
      return {
        themes: Array.isArray(data.themes)
          ? data.themes.map((theme) => normalizeThemeMedia(theme))
          : [],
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
