import { useSyncExternalStore } from "react";
import {
  getThemePosterVersion,
  subscribeThemePosters,
} from "@/features/game/shared/themes";

/**
 * Subscribe to theme poster index updates.
 * Pair with `lookupThemePoster` / `resolveInventoryCoverUrl` during render so
 * covers refresh when `/api/themes` finishes indexing (avoids a stuck avatar
 * fallback until some unrelated re-render).
 */
export function useThemePosters(): number {
  return useSyncExternalStore(
    subscribeThemePosters,
    getThemePosterVersion,
    getThemePosterVersion,
  );
}
