/**
 * Currency-win / no-match are real routes so ScratchPrototype unmounts.
 * iOS keeps a hardware decoder per attached <video> — leaving the game
 * domain is what lets purgeRouteMemory blank src + load() and lose WebGL.
 */
import { Paths } from "../../../routes/Paths";
import { gameReturnHrefFromSearch } from "../../../shared/navigation/collectionReturn";
import {
  beginPhotoPhase,
  clearGameSession,
  clearPendingMotionResult,
  finishMotionHand,
  finishPhotoHand,
  gameSessionStorageKey,
  loadGameSession,
  photoPlayHref,
  settleDonePhotoHand,
  type GameSession,
} from "./gameSession";

export type MotionHandExitWallet = {
  addDiamonds: (amount: number) => void;
  addCoins?: (amount: number) => void;
};

export const MOTION_WIN_HOLD_MS = 7000;

export type MotionWinPayload = {
  coins: number;
  diamonds: number;
  current: number;
  total: number;
  resultId: string;
};

/** Same shape as win — coins may be 0 on no-match. */
export type MotionNowinPayload = MotionWinPayload;

export function isMotionWinPath(pathname: string): boolean {
  const path = pathname.split("?")[0]?.split("#")[0] || "/";
  return path === Paths.gameWin;
}

export function isMotionNowinPath(pathname: string): boolean {
  const path = pathname.split("?")[0]?.split("#")[0] || "/";
  return path === Paths.gameNowin;
}

export function motionWinHref(search: string): string {
  const raw = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(raw);
  const q = params.toString();
  return q ? `${Paths.gameWin}?${q}` : Paths.gameWin;
}

export function motionNowinHref(search: string): string {
  const raw = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(raw);
  const q = params.toString();
  return q ? `${Paths.gameNowin}?${q}` : Paths.gameNowin;
}

export function motionWinPayloadFromPending(
  pending: GameSession["pendingMotionResult"] | null | undefined,
): MotionWinPayload | null {
  if (!pending) return null;
  const coins = Math.max(0, pending.coins ?? 0);
  const diamonds = Math.max(0, pending.diamonds ?? 0);
  if (pending.prize <= 0 || (coins <= 0 && diamonds <= 0)) return null;
  return {
    coins,
    diamonds,
    current: pending.current,
    total: pending.total,
    resultId: `${pending.cardId}:${coins}:${diamonds}:${pending.current}`,
  };
}

/** Pending no-match (prize / currency empty) — not a win page. */
export function motionNowinPayloadFromPending(
  pending: GameSession["pendingMotionResult"] | null | undefined,
): MotionNowinPayload | null {
  if (!pending) return null;
  if (motionWinPayloadFromPending(pending)) return null;
  const coins = Math.max(0, pending.coins ?? 0);
  return {
    coins,
    diamonds: 0,
    current: pending.current,
    total: pending.total,
    resultId: `${pending.cardId}:${coins}:0:${pending.current}`,
  };
}

export function nextMotionCardId(session: GameSession): string | null {
  return (
    session.motionCardIds.find(
      (id) => !session.completedMotionIds.includes(id),
    ) ?? null
  );
}

/**
 * Last motion card is done. Photo wins open photo scratch; a finished hand
 * banks rewards and returns to the creator video carousel (theme in search)
 * or Collection when there is no creator return.
 */
export function hrefAfterFinishedMotionHand(
  session: GameSession | null,
  wallet: MotionHandExitWallet,
  search: string = "",
): string {
  if (session?.phase === "photo_reveal" && session.wonPhotoIds.length > 0) {
    const started = beginPhotoPhase() ?? session;
    return photoPlayHref(started);
  }
  // Empty photo_reveal is not "done", and settle no-ops unless it is.
  if (session?.phase === "photo_reveal") finishPhotoHand();
  const settled = settleDonePhotoHand(
    wallet.addDiamonds,
    wallet.addCoins ?? (() => undefined),
  );
  if (!settled && session) {
    clearGameSession(gameSessionStorageKey(session));
  }
  return gameReturnHrefFromSearch(search);
}

/** After the win / no-win hold: next motion card, or the hand exit above. */
export async function resolveMotionWinExitHref(
  search: string,
  wallet: MotionHandExitWallet,
): Promise<string> {
  clearPendingMotionResult();
  const session = loadGameSession();
  const nextId = session ? nextMotionCardId(session) : null;
  if (nextId) {
    const raw = search.startsWith("?") ? search.slice(1) : search;
    const params = new URLSearchParams(raw);
    params.set("card", nextId);
    if (!params.get("game")) params.set("game", "1");
    return `${Paths.game}?${params.toString()}`;
  }
  const finished = await finishMotionHand();
  return hrefAfterFinishedMotionHand(finished, wallet, search);
}
