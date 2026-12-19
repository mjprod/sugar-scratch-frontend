import { CATALOG_TTL_MS, cachedRequest } from "../../../lib/cachedRequest";
import { normalizeMediaUrl } from "../../../lib/mediaUrl";
import { canonicalThemeKey } from "@/services/collection";
import { api } from "../scratch/api";

export type ThemeSessionStatus =
  | "fallback"
  | "draft"
  | "scheduled"
  | "running"
  | "ended";

/**
 * Parent season from public `GET /api/theme-sessions`.
 * Use `id` (e.g. `christmas`), never the acronym, when selecting or linking media.
 * Operator upload/delete (`POST|DELETE …/poster`) needs `sugar_dashboard`; list is public.
 */
export type ThemeSessionInfo = {
  id: string;
  label: string;
  acronym?: string | null;
  is_default: boolean;
  theme_ids: string[];
  symbol_group_id?: string | null;
  effective_symbol_group_id?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  status: ThemeSessionStatus;
  is_running: boolean;
  sort_order: number;
  /**
   * Season square still, e.g. `/seasons/christmas/poster.webp?v=…`.
   * Null when empty — upload stores ≤512px WebP under `public/seasons/{id}/`.
   */
  poster?: string | null;
};

/** Thumb strip row for the creator seasons selector. */
export type SeasonThumb = {
  id: string;
  label: string;
  posterUrl: string;
};

function normalizeSession(raw: ThemeSessionInfo): ThemeSessionInfo {
  const poster =
    typeof raw.poster === "string" && raw.poster.trim()
      ? normalizeMediaUrl(raw.poster.trim())
      : null;
  return {
    ...raw,
    theme_ids: Array.isArray(raw.theme_ids) ? raw.theme_ids : [],
    poster,
  };
}

/** Seasons catalog (cached). Empty list on failure. */
export function fetchThemeSessions(): Promise<ThemeSessionInfo[]> {
  return cachedRequest("/api/theme-sessions", CATALOG_TTL_MS, async () => {
    try {
      const data = await api<{ sessions: ThemeSessionInfo[] }>(
        "/api/theme-sessions",
      );
      const sessions = Array.isArray(data.sessions) ? data.sessions : [];
      return sessions.map(normalizeSession);
    } catch {
      return [];
    }
  });
}

/** Prefer the live season, else first custom with themes, else first row. */
export function pickInitialSeasonId(
  sessions: ThemeSessionInfo[],
): string | null {
  if (!sessions.length) return null;
  const running = sessions.find((session) => session.is_running);
  if (running) return running.id;
  const custom = sessions.find(
    (session) => !session.is_default && session.theme_ids.length > 0,
  );
  if (custom) return custom.id;
  return sessions[0]?.id ?? null;
}

/** Live (running) season first on the left; otherwise keep API sort_order. */
export function sortSessionsForThumbs(
  sessions: ThemeSessionInfo[],
): ThemeSessionInfo[] {
  return [...sessions].sort((a, b) => {
    if (a.is_running !== b.is_running) return a.is_running ? -1 : 1;
    return (a.sort_order ?? 0) - (b.sort_order ?? 0);
  });
}

export function seasonThumbFromSession(session: ThemeSessionInfo): SeasonThumb {
  return {
    id: session.id,
    label: session.label?.trim() || session.id,
    posterUrl: session.poster?.trim() || "/img/placeholder.webp",
  };
}

/**
 * Scope the profile theme deck to a season.
 * Empty `theme_ids` (default season) = every catalog theme; then optionally
 * intersect with the model's published theme ids.
 */
export function deckScopeForSeason(
  season: ThemeSessionInfo | null | undefined,
  publishedIds: Iterable<string> | null,
): Iterable<string> | null {
  const seasonKeys = (season?.theme_ids ?? [])
    .map((id) => canonicalThemeKey(id))
    .filter(Boolean);
  let pubKeys: string[] | null = null;
  if (publishedIds != null) {
    pubKeys = [];
    for (const raw of publishedIds) {
      const key = canonicalThemeKey(raw);
      if (key) pubKeys.push(key);
    }
  }

  if (seasonKeys.length === 0 && !pubKeys) return null;
  if (seasonKeys.length === 0) return pubKeys;
  if (!pubKeys) return seasonKeys;
  const allowed = new Set(pubKeys);
  return seasonKeys.filter((key) => allowed.has(key));
}
