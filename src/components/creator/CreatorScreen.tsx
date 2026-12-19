import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useMarkPageReady } from "@/shared/ui/usePageReady";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Paths } from "@/routes/Paths";
import { CreatorHeader } from "@/components/creator/CreatorHeader";
import { CreatorProgressPanel } from "@/components/creator/CreatorProgressPanel";
import {
  buildProfileThemeMotionSlides,
  profileDeckThemesFromCatalog,
  sceneMediaForGirl,
  themeMoviePostersFromCatalog,
  themeMoviesFromCatalog,
  themeStickersFromCatalog,
} from "@/components/creator/creatorThemeMotionSlides";
import { InfluencerCarsousel02 } from "@/components/creator/InfluencerCarsousel02";
import {
  ScratchModeToggle,
  type ScratchMode,
} from "@/components/creator/ScratchModeToggle";
import { VideoInfluencer } from "@/components/creator/VideoInfluencer";
import { ReadyToReveal } from "@/components/collection/ReadyToReveal";
import { useAuth } from "@/contexts/useAuth";
import { CatalogProvider } from "@/shared/catalog/CatalogContext";
import { type BackendModel } from "@/shared/backend/collection";
import { fetchThemes } from "@/features/game/shared/themes";
import {
  deckScopeForSeason,
  fetchThemeSessions,
  pickInitialSeasonId,
  seasonThumbFromSession,
  sortSessionsForThumbs,
  type ThemeSessionInfo,
} from "@/features/game/shared/themeSessions";
import { normalizeMediaUrl } from "@/lib/mediaUrl";
import { modelDisplayName } from "@/shared/backend/modelProfile";
import { formatSocialHandle } from "@/shared/catalog/characters";
import { useCreatorCollection } from "@/features/collection/useCreatorCollection";
import { resolveModelIdForCreator } from "@/features/collection/lib/resolveCreatorModel";
import {
  canonicalThemeKey,
  matchLiveThemeId,
  resolveCollectionThemeLabel,
  type ScratchReadyGroup,
  type ThemeCardData,
  type UnopenedPack,
} from "@/services/collection";
import {
  followCreator,
  followedCreatorFromModel,
  isFollowing,
  unfollowCreator,
} from "@/services/following";
import { modelAvatarUrl } from "@/services/models";
import { loadPackCatalog } from "@/services/purchase";
import { trackScratchEvent } from "@/services/readyToScratch";
import { resolveUnopenedOpenTarget } from "@/services/scratchResume";
import {
  collectionProgressFromBoard,
  fetchCreatorBoard,
  type CreatorBoard,
} from "@/services/creatorBoard";
import {
  fetchPhotoScratchSlots,
} from "@/shared/backend/collection";
import type { CardConfig } from "@/features/collection/lib/cards";
import {
  fetchCatalogMotionCards,
  type CatalogMotionCard,
} from "@/features/game/shared/catalog";
import { useRegisterCardPlayOutcome } from "@/hooks/useRegisterCardPlay";
import type { Iteration } from "@/features/packs/types";
import "@/components/collection/CollectionPage.css";
import "./creator-collection.css";
import "./creator-influencer.css";

function pickRandom<T>(items: T[]): T | null {
  if (items.length === 0) return null;
  return items[Math.floor(Math.random() * items.length)] ?? null;
}

function shuffled<T>(items: T[]): T[] {
  const next = items.slice();
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = next[i]!;
    next[i] = next[j]!;
    next[j] = tmp;
  }
  return next;
}

function isPlayableMotionCard(card: CardConfig): boolean {
  return !card.id.includes("-placeholder-");
}

/** Resolve carousel theme id → collection motion cards (for photo-slot lookup). */
function collectionMotionCardsForTheme(
  themeId: string,
  themes: ThemeCardData[],
  cardsByThemeId: Record<string, CardConfig[]>,
  allCards: CardConfig[],
): { liveThemeId: string; cards: CardConfig[] } {
  const liveThemeId = matchLiveThemeId(themeId, themes) ?? themeId;
  const direct = (cardsByThemeId[liveThemeId] ?? []).filter(isPlayableMotionCard);
  if (direct.length > 0) return { liveThemeId, cards: direct };

  const wanted =
    canonicalThemeKey(themeId) || canonicalThemeKey(liveThemeId);
  if (wanted) {
    for (const theme of themes) {
      if (
        canonicalThemeKey(theme.id) !== wanted &&
        canonicalThemeKey(theme.name) !== wanted
      ) {
        continue;
      }
      const list = (cardsByThemeId[theme.id] ?? []).filter(isPlayableMotionCard);
      if (list.length > 0) return { liveThemeId: theme.id, cards: list };
    }
    const loose = allCards.filter((card) => {
      if (!isPlayableMotionCard(card)) return false;
      return (
        canonicalThemeKey(card.groupId) === wanted ||
        canonicalThemeKey(card.groupTheme) === wanted
      );
    });
    if (loose.length > 0) return { liveThemeId, cards: loose };
  }
  return { liveThemeId, cards: [] };
}

/** Demo EuroGirl police photo — Play 1× (turbo) launches this freeplay card. */
const DEMO_POLICE_PHOTO_ID = "demo_wg2_police_slot_01";

/** Scratch catalog cards for this model + theme — never another model's cards. */
function catalogMotionCardsForTheme(
  catalog: CatalogMotionCard[],
  themeId: string,
  modelId?: string | null,
): CatalogMotionCard[] {
  const wanted = canonicalThemeKey(themeId);
  if (!wanted) return [];
  const model = modelId?.trim() ?? "";
  // teach ↔ teacher (demo_wg2_teach_001)
  const stems = new Set<string>([wanted]);
  if (wanted === "teacher") stems.add("teach");
  if (wanted === "fire") stems.add("firegirl");

  return catalog.filter((card) => {
    if (model) {
      const cardModel = card.model_id?.trim() ?? "";
      if (cardModel) {
        if (cardModel !== model) return false;
      } else if (
        card.id !== model &&
        !card.id.startsWith(`${model}_`)
      ) {
        return false;
      }
    }
    if (canonicalThemeKey(card.theme_id) === wanted) return true;
    if (canonicalThemeKey(card.label) === wanted) return true;
    const idTokens = card.id.toLowerCase().split(/[_-]+/);
    const labelKey = canonicalThemeKey(card.label);
    const labelTokens = labelKey ? labelKey.split(/[_-]+/) : [];
    for (const stem of stems) {
      if (
        idTokens.includes(stem) ||
        labelKey === stem ||
        labelTokens.includes(stem)
      ) {
        return true;
      }
    }
    return false;
  });
}

/**
 * Creator profile — collapsed header (progress when expanded), theme motion coverflow.
 */
export function CreatorScreen({
  creatorId,
  onBack,
}: {
  creatorId: string;
  onBack: () => void;
}) {
  const [resolution, setResolution] = useState<{
    creatorId: string;
    model: BackendModel | null;
  } | null>(null);
  const [packsReady, setPacksReady] = useState(false);

  // Model first so `/api/collection` starts without waiting on `/api/packs`.
  useEffect(() => {
    let cancelled = false;
    void resolveModelIdForCreator(creatorId).then(({ model }) => {
      if (!cancelled) setResolution({ creatorId, model });
    });
    return () => {
      cancelled = true;
    };
  }, [creatorId]);

  // `packUnitCost()` reads the pack catalog synchronously; hold the page
  // skeleton until it is loaded so prices never render from demo fallback.
  useEffect(() => {
    let cancelled = false;
    void loadPackCatalog().finally(() => {
      if (!cancelled) setPacksReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const modelResolved = resolution?.creatorId === creatorId;
  const resolvedModel = modelResolved ? resolution.model : null;
  const preferredModelId = resolvedModel?.id ?? null;

  return (
    <CatalogProvider preferredModelId={preferredModelId}>
      <CreatorScreenInner
        creatorId={creatorId}
        model={resolvedModel}
        modelResolved={modelResolved}
        packsReady={packsReady}
        onBack={onBack}
      />
    </CatalogProvider>
  );
}

function titleCaseSlug(value: string): string {
  const slug = value.trim();
  if (!slug || !/^[a-z][a-z0-9_-]{0,63}$/i.test(slug)) return "";
  return slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/** Exit/enter lengths match ProgressAvatar / profile-avatar CSS. */
const HANDOFF_EXIT_MS = 320;
/** Pane slide — matches --cpv2-profile-expand. */
const HANDOFF_PANE_MS = 260;
const HANDOFF_ENTER_MS = 420;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function CreatorScreenInner({
  creatorId,
  model,
  modelResolved,
  packsReady,
  onBack,
}: {
  creatorId: string;
  model: BackendModel | null;
  modelResolved: boolean;
  packsReady: boolean;
  onBack: () => void;
}) {
  const modelId = model?.id ?? null;
  const collection = useCreatorCollection(modelId, {
    enabled: modelResolved && modelId != null,
  });
  const pageLoading = !model || collection.loading;
  useMarkPageReady(
    packsReady &&
      (!pageLoading ||
        collection.themes.length > 0 ||
        collection.cards.length > 0),
  );
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { authed, requireAuth, openPurchase, inventoryRevision } = useAuth();
  const registerPlay = useRegisterCardPlayOutcome();
  const playLaunchRef = useRef(false);
  const pageRef = useRef<HTMLElement | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone?: "error";
  } | null>(null);
  const [board, setBoard] = useState<CreatorBoard | null>(null);
  const followId = (model?.id ?? creatorId).trim();
  const [following, setFollowing] = useState(() => isFollowing(followId));
  /** Left = profile/progress, right = carousel (default). */
  const [pane, setPane] = useState<"profile" | "carousel">("carousel");
  const [progressPlayId, setProgressPlayId] = useState(0);
  /** Shared ProgressAvatar ↔ profile ring handoff. */
  const [dockAvatarMotion, setDockAvatarMotion] = useState<
    "exit" | "enter" | "awaiting" | null
  >(null);
  const [profileAvatarMotion, setProfileAvatarMotion] = useState<
    "exit" | "enter" | "awaiting" | null
  >(null);
  const handoffTimersRef = useRef<number[]>([]);
  const handoffLockRef = useRef(false);
  const paneSwipeRef = useRef<{ x: number; y: number } | null>(null);
  /** Game exit can ask for VideoScratch or TurboScratch + a theme (`?scratch=&theme=`). */
  const returnThemeRef = useRef(searchParams.get("theme")?.trim() || "");
  const returnScratchRef = useRef(searchParams.get("scratch")?.trim() || "");
  const [scratchMode, setScratchMode] = useState<ScratchMode>(() =>
    returnScratchRef.current === "video" ? "video" : "turbo",
  );
  /** Mounted carousel mode — lags scratchMode so we can fade out before swap. */
  const [shownMode, setShownMode] = useState<ScratchMode>(() =>
    returnScratchRef.current === "video" ? "video" : "turbo",
  );
  const [carouselVisible, setCarouselVisible] = useState(true);

  function clearHandoffTimers() {
    for (const id of handoffTimersRef.current) window.clearTimeout(id);
    handoffTimersRef.current = [];
  }

  function scheduleHandoff(fn: () => void, ms: number) {
    const id = window.setTimeout(fn, ms);
    handoffTimersRef.current.push(id);
  }

  useEffect(() => {
    return () => clearHandoffTimers();
  }, []);

  function openProfilePane() {
    if (pane === "profile" || handoffLockRef.current) return;
    clearHandoffTimers();
    setProgressPlayId((id) => id + 1);

    if (prefersReducedMotion()) {
      setDockAvatarMotion(null);
      setProfileAvatarMotion(null);
      setPane("profile");
      return;
    }

    handoffLockRef.current = true;
    setDockAvatarMotion("exit");
    // Keep profile ring invisible until the pane has finished sliding in.
    setProfileAvatarMotion("awaiting");

    scheduleHandoff(() => {
      // Stay scaled-away (don't snap back to full size mid-slide).
      setDockAvatarMotion("awaiting");
      setPane("profile");
    }, HANDOFF_EXIT_MS);

    scheduleHandoff(() => {
      setProfileAvatarMotion("enter");
    }, HANDOFF_EXIT_MS + HANDOFF_PANE_MS);

    scheduleHandoff(() => {
      setProfileAvatarMotion(null);
      setDockAvatarMotion(null);
      handoffLockRef.current = false;
    }, HANDOFF_EXIT_MS + HANDOFF_PANE_MS + HANDOFF_ENTER_MS);
  }

  function openCarouselPane() {
    if (pane === "carousel" || handoffLockRef.current) return;
    clearHandoffTimers();

    if (prefersReducedMotion()) {
      setDockAvatarMotion(null);
      setProfileAvatarMotion(null);
      setPane("carousel");
      return;
    }

    handoffLockRef.current = true;
    // Scale the profile avatar away first; only then slide back to carousel.
    setProfileAvatarMotion("exit");
    setDockAvatarMotion("awaiting");

    scheduleHandoff(() => {
      // Hold scale(0) through the pane slide — clearing exit would snap it back.
      setProfileAvatarMotion("awaiting");
      setPane("carousel");
    }, HANDOFF_EXIT_MS);

    scheduleHandoff(() => {
      setDockAvatarMotion("enter");
    }, HANDOFF_EXIT_MS + HANDOFF_PANE_MS);

    scheduleHandoff(() => {
      setDockAvatarMotion(null);
      setProfileAvatarMotion(null);
      handoffLockRef.current = false;
    }, HANDOFF_EXIT_MS + HANDOFF_PANE_MS + HANDOFF_ENTER_MS);
  }

  function onPanePointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    paneSwipeRef.current = { x: event.clientX, y: event.clientY };
  }

  /** Profile pane only — swipe left back to carousel. Progress opens via avatar. */
  function onPanePointerUp(event: ReactPointerEvent<HTMLElement>) {
    const start = paneSwipeRef.current;
    paneSwipeRef.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    if (dx < 0) openCarouselPane();
  }

  function onPanePointerCancel() {
    paneSwipeRef.current = null;
  }
  /** canonicalThemeKey → photo_sticker (models-theme-sticker) from /api/themes. */
  const [themeStickers, setThemeStickers] = useState<Record<string, string>>(
    {},
  );
  /** canonicalThemeKey → movie_sticker MP4 from /api/themes. */
  const [themeMovies, setThemeMovies] = useState<Record<string, string>>({});
  /** canonicalThemeKey → movie_sticker_poster still. */
  const [themeMoviePosters, setThemeMoviePosters] = useState<
    Record<string, string>
  >({});
  /** Global theme catalog rows — deck membership (not collection progress). */
  const [catalogThemes, setCatalogThemes] = useState<
    Array<{ id: string; name: string }>
  >([]);
  /** Parent seasons from `/api/theme-sessions` (thumbs + deck scope). */
  const [themeSessions, setThemeSessions] = useState<ThemeSessionInfo[]>([]);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string | null>(null);

  useEffect(() => {
    // After the swap, shownMode catching up re-runs this effect and would
    // cancel any pending rAF fade-in — restore visibility on the sync pass.
    if (scratchMode === shownMode) {
      setCarouselVisible(true);
      return;
    }
    let cancelled = false;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      setShownMode(scratchMode);
      setCarouselVisible(true);
      return;
    }

    setCarouselVisible(false);
    const swapAt = window.setTimeout(() => {
      if (cancelled) return;
      setShownMode(scratchMode);
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(swapAt);
    };
  }, [scratchMode, shownMode]);

  useEffect(() => {
    let cancelled = false;
    void fetchThemes().then((list) => {
      if (cancelled) return;
      setThemeStickers(themeStickersFromCatalog(list));
      setThemeMovies(themeMoviesFromCatalog(list));
      setThemeMoviePosters(themeMoviePostersFromCatalog(list));
      setCatalogThemes(
        list.map((theme) => ({
          id: theme.id,
          name: theme.label?.trim() || theme.id,
        })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchThemeSessions().then((sessions) => {
      if (cancelled) return;
      setThemeSessions(sessions);
      setSelectedSeasonId((current) => {
        if (current && sessions.some((session) => session.id === current)) {
          return current;
        }
        return pickInitialSeasonId(sessions);
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setFollowing(isFollowing(followId));
  }, [followId, authed]);

  useEffect(() => {
    if (!authed) {
      setBoard(null);
      return;
    }
    let cancelled = false;
    void fetchCreatorBoard(creatorId).then((next) => {
      if (!cancelled) setBoard(next);
    });
    return () => {
      cancelled = true;
    };
  }, [authed, creatorId]);

  const themes: ThemeCardData[] = useMemo(
    () =>
      collection.themes.map((theme) => ({
        id: theme.id,
        name: theme.name,
        thumbnailUrl: theme.coverUrl,
        // Guests browse catalog only — personal progress is API/session owned.
        collected: authed ? theme.collected : 0,
        total: theme.total,
        progressColor: "pink" as const,
      })),
    [collection.themes, authed],
  );

  const creatorName =
    (model ? modelDisplayName(model) : "") ||
    titleCaseSlug(creatorId) ||
    creatorId;
  const username =
    formatSocialHandle(model?.label) ||
    formatSocialHandle(creatorId) ||
    "";
  const publishedThemeIds = useMemo(() => {
    const avatars = model?.theme_avatars;
    if (!avatars) return null;
    const keys = Object.keys(avatars);
    return keys.length > 0 ? keys : null;
  }, [model?.theme_avatars]);

  const selectedSeason = useMemo(
    () =>
      themeSessions.find((session) => session.id === selectedSeasonId) ?? null,
    [themeSessions, selectedSeasonId],
  );
  const seasonThumbs = useMemo(
    () => sortSessionsForThumbs(themeSessions).map(seasonThumbFromSession),
    [themeSessions],
  );
  const themeMotionSlides = useMemo(() => {
    const deck = profileDeckThemesFromCatalog(
      catalogThemes,
      deckScopeForSeason(selectedSeason, publishedThemeIds),
    );
    return buildProfileThemeMotionSlides(deck, themeStickers);
  }, [catalogThemes, publishedThemeIds, selectedSeason, themeStickers]);
  const themeMotionItems = useMemo(
    () => themeMotionSlides.map((slide) => slide.item),
    [themeMotionSlides],
  );
  const girlSceneMedia = useMemo(
    () =>
      sceneMediaForGirl(
        themeMovies,
        themeMoviePosters,
        model?.theme_movie_stickers,
        model?.theme_movie_sticker_posters,
      ),
    [
      themeMovies,
      themeMoviePosters,
      model?.theme_movie_stickers,
      model?.theme_movie_sticker_posters,
    ],
  );
  const girlSceneVideos = girlSceneMedia.videos;
  const girlScenePosters = girlSceneMedia.posters;
  const themeIdByCardId = useMemo(() => {
    const map = new Map<string, string>();
    for (const slide of themeMotionSlides) {
      map.set(slide.item.id, slide.themeId);
    }
    return map;
  }, [themeMotionSlides]);

  /** Slide to focus after returning from a motion card on that theme. */
  const focusCarouselItemId = useMemo(() => {
    const wanted = canonicalThemeKey(returnThemeRef.current);
    if (!wanted) return null;
    const slide = themeMotionSlides.find(
      (entry) => canonicalThemeKey(entry.themeId) === wanted,
    );
    return slide?.item.id ?? null;
  }, [themeMotionSlides]);

  // Drop one-shot return query once we've read it (keeps the URL clean).
  useEffect(() => {
    const scratch = returnScratchRef.current;
    if (
      !returnThemeRef.current &&
      scratch !== "video" &&
      scratch !== "turbo"
    ) {
      return;
    }
    if (
      !searchParams.get("theme") &&
      searchParams.get("scratch") !== "video" &&
      searchParams.get("scratch") !== "turbo" &&
      !searchParams.get("card")
    ) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete("theme");
    next.delete("scratch");
    next.delete("card");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const locationLabel = useMemo(() => {
    const city = model?.influencerCity?.trim() || "";
    const country = model?.influencerCountry?.trim() || "";
    if (city && country) return `${city}, ${country}`;
    return city || country || "";
  }, [model?.influencerCity, model?.influencerCountry]);

  // Profile avatar always comes from this model's `/api/models` avatar field
  // (extension varies: .jpg / .jpeg / .png / .webp) — never a hardcoded path.
  const avatarUrl = useMemo(() => modelAvatarUrl(model) ?? "", [model]);
  // Prefer uploaded landscape cover for the top hero; never swap in theme art.
  const coverUrl =
    (model?.coverUrl ? normalizeMediaUrl(model.coverUrl) : "") ||
    avatarUrl ||
    "/img/placeholder.webp";

  function notice(message: string, tone?: "error") {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 1800);
  }

  function noticeNoCard() {
    notice("No card found", "error");
  }

  function openContinuePack(pack: UnopenedPack) {
    const target = resolveUnopenedOpenTarget(pack);
    const themeName =
      resolveCollectionThemeLabel({
        themeName: pack.name,
        packName: pack.name,
        catalogPackId: target.catalogPackId,
        creator: pack.creator,
      }) || pack.name;
    openPurchase(
      {
        packId: target.catalogPackId,
        packName: pack.name,
        themeName,
        price: "Free",
        creator: pack.creator,
        entry: "open",
        unopenedPacks: pack.count,
        instanceId: target.instanceId,
        purchaseId: target.purchaseId,
      },
      "open-pack",
    );
  }

  function openContinueScratch(group: ScratchReadyGroup) {
    trackScratchEvent("Ready To Scratch Opened", {
      packId: group.id,
    });
    if (group.kind === "photo") {
      const packId = group.id.startsWith("photo:")
        ? group.id.slice("photo:".length)
        : undefined;
      requireAuth({ type: "photo-scratch", packId });
      return;
    }
    requireAuth({
      type: "scratch",
      pack: {
        packId: group.id,
        packName: group.collectionName,
        price: "",
        creator: group.creatorName,
        entry: "scratch",
      },
    });
  }

  function openThemeFromCarousel(item: { id: string }) {
    const themeId = themeIdByCardId.get(item.id);
    if (!themeId) return;
    navigate(Paths.creatorTheme(creatorId, themeId));
  }

  /** Play 1× — random card from the focused carousel theme (no theme page hop). */
  async function openPlayTimes(item: Iteration, times: 1 | 6) {
    if (times !== 1) {
      openThemeFromCarousel(item);
      return;
    }
    if (playLaunchRef.current) return;
    const themeId = themeIdByCardId.get(item.id);
    if (!themeId) {
      noticeNoCard();
      return;
    }
    const { liveThemeId, cards: collectionCards } = collectionMotionCardsForTheme(
      themeId,
      themes,
      collection.cardsByThemeId,
      collection.cards,
    );
    if (!authed) {
      requireAuth({ type: "resume", path: Paths.creator(creatorId) });
      return;
    }

    playLaunchRef.current = true;
    try {
      if (shownMode === "video") {
        // Only launch ids that exist in /api/cards (same list /game loadCards uses).
        // Collection/board ids alone can 404 into "Can't play this card" when the
        // SPA memo still holds a stale static mirror without this model.
        const catalog = await fetchCatalogMotionCards({ refresh: true });
        const playModel = modelId?.trim() || "";
        // Theme + this model only — never fall through to julianaval / other models.
        const card =
          catalogMotionCardsForTheme(catalog, liveThemeId, playModel)[0] ??
          catalogMotionCardsForTheme(catalog, themeId, playModel)[0] ??
          null;
        const cardId = card?.id?.trim() || "";
        const launchModel = card?.model_id?.trim() || playModel;
        if (!cardId || !launchModel) {
          noticeNoCard();
          return;
        }
        const outcome = await registerPlay("motion", cardId, "offer");
        if (outcome !== "ok") {
          if (outcome === "failed") noticeNoCard();
          return;
        }
        navigate(
          Paths.gamePlay(launchModel, cardId, {
            creatorId,
            themeId: liveThemeId,
          }),
        );
        return;
      }

      // PhotoScratch — only real photo slots from the API (no invented ids).
      // Demo police: Play 1× always launches this slot (flash intro card) for now.
      const playModel = (modelId?.trim() || creatorId || "").trim();
      const isDemoPolice =
        playModel === "demo_wg2" &&
        canonicalThemeKey(liveThemeId || themeId) === "police";
      if (isDemoPolice) {
        const outcome = await registerPlay(
          "photo",
          DEMO_POLICE_PHOTO_ID,
          "offer",
        );
        if (outcome !== "ok") {
          if (outcome === "failed") noticeNoCard();
          return;
        }
        navigate(
          Paths.photoScratchPlay(DEMO_POLICE_PHOTO_ID, {
            modelId: playModel || undefined,
            creatorId,
            themeId: liveThemeId || "police",
          }),
        );
        return;
      }

      if (collectionCards.length === 0) {
        noticeNoCard();
        return;
      }
      for (const card of shuffled(collectionCards)) {
        const themeKey = (card.groupId || card.groupTheme || "").trim();
        const slots = await fetchPhotoScratchSlots(card.id, themeKey);
        const playable = slots.filter((slot) => Boolean(slot.id?.trim()));
        const photoId = pickRandom(playable)?.id?.trim();
        if (!photoId) continue;
        const playModelId =
          card.modelId?.trim() || modelId || creatorId || "";
        const outcome = await registerPlay("photo", photoId, "offer");
        if (outcome !== "ok") {
          if (outcome === "failed") noticeNoCard();
          return;
        }
        navigate(
          Paths.photoScratchPlay(photoId, {
            modelId: playModelId || undefined,
            creatorId,
            themeId: liveThemeId,
          }),
        );
        return;
      }
      noticeNoCard();
    } finally {
      playLaunchRef.current = false;
    }
  }

  function handleToggleFollow() {
    if (!authed) {
      requireAuth({
        type: "follow",
        creatorId: followId || creatorId,
        displayName: creatorName,
        avatarUrl: avatarUrl || "/img/placeholder.webp",
      });
      return;
    }

    if (following) {
      unfollowCreator(followId);
      setFollowing(false);
      notice(`Unfollowed ${creatorName}`);
      return;
    }

    const fromModel = model ? followedCreatorFromModel(model) : null;
    const entry =
      fromModel ??
      ({
        id: followId || creatorId,
        displayName: creatorName,
        username: "",
        avatarUrl: avatarUrl || "/img/placeholder.webp",
        followedAt: Date.now(),
        hasUnseenActivity: false,
      } as const);

    followCreator(entry);
    setFollowing(true);
    notice(`Following ${creatorName}`);
  }

  if (
    !packsReady ||
    !modelResolved ||
    (pageLoading && themes.length === 0)
  ) {
    return (
      <section
        ref={pageRef}
        data-page-scroll
        className="cpv2-page no-sticky-cta"
      >
        <CreatorPageSkeleton onBack={onBack} />
      </section>
    );
  }

  const avatarProgress = collectionProgressFromBoard(board).pct;

  const headerShared = {
    name: creatorName,
    username,
    avatarUrl,
    coverUrl,
    locationLabel,
    instagramUrl: board?.creator.instagramUrl,
    tiktokUrl: board?.creator.tiktokUrl,
    xUrl: board?.creator.xUrl,
    onlyfansUrl: board?.creator.onlyfansUrl,
    socialsPending: authed && board === null,
    following,
    onToggleFollow: handleToggleFollow,
  } as const;

  return (
    <section
      ref={pageRef}
      data-page-scroll
      className="cpv2-page cpv2-page--panes no-sticky-cta"
    >
      <div className="cpv2-panes-track" data-pane={pane}>
        <div
          className="cpv2-pane cpv2-pane--profile"
          aria-hidden={pane !== "profile"}
          {...(pane !== "profile" ? { inert: true } : {})}
          onPointerDown={onPanePointerDown}
          onPointerUp={onPanePointerUp}
          onPointerCancel={onPanePointerCancel}
        >
          <div className="cpv2-shell">
            <CreatorHeader
              {...headerShared}
              variant="profile"
              onBack={openCarouselPane}
              progressPlayId={progressPlayId}
              avatarProgress={avatarProgress}
              avatarMotion={profileAvatarMotion}
            >
              <CreatorProgressPanel
                themes={themes}
                board={board}
                showPersonalProgress={authed}
                loading={collection.loading || (authed && board === null)}
                onThemeClick={(themeId) =>
                  navigate(Paths.creatorTheme(creatorId, themeId))
                }
              />
            </CreatorHeader>
          </div>
        </div>

        <div
          className="cpv2-pane cpv2-pane--carousel"
          aria-hidden={pane !== "carousel"}
          {...(pane !== "carousel" ? { inert: true } : {})}
        >
          <div className="cpv2-shell cpv2-shell--scratch-mode">
            <div className="cpv2-pane-chrome">
              <ScratchModeToggle
                value={scratchMode}
                onChange={setScratchMode}
                onBack={onBack}
              />
            </div>

            <ReadyToReveal
              creatorId={modelId ?? creatorId}
              inventoryRevision={inventoryRevision}
              onOpenPack={openContinuePack}
              onScratch={openContinueScratch}
            />

            {themeMotionItems.length > 0 || seasonThumbs.length > 0 ? (
              <div
                className={[
                  "cpv2-scratch-carousel",
                  carouselVisible ? "is-visible" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {shownMode === "video" ? (
                  <VideoInfluencer
                    items={themeMotionItems}
                    seasons={seasonThumbs}
                    selectedSeasonId={selectedSeasonId}
                    onSeasonSelect={setSelectedSeasonId}
                    initialSelectedId={focusCarouselItemId}
                    sceneVideoByThemeKey={girlSceneVideos}
                    scenePosterByThemeKey={girlScenePosters}
                    stageBackdropLabel={creatorName}
                    avatarUrl={avatarUrl || undefined}
                    avatarProgress={avatarProgress}
                    avatarMotion={dockAvatarMotion}
                    onAvatarTap={openProfilePane}
                    viewportBleed
                    onView={openThemeFromCarousel}
                    onPlayTimes={openPlayTimes}
                  />
                ) : (
                  <InfluencerCarsousel02
                    items={themeMotionItems}
                    seasons={seasonThumbs}
                    selectedSeasonId={selectedSeasonId}
                    onSeasonSelect={setSelectedSeasonId}
                    initialSelectedId={focusCarouselItemId}
                    stageBackdropLabel={creatorName}
                    avatarUrl={avatarUrl || undefined}
                    avatarProgress={avatarProgress}
                    avatarMotion={dockAvatarMotion}
                    onAvatarTap={openProfilePane}
                    viewportBleed
                    onView={openThemeFromCarousel}
                    onPlayTimes={openPlayTimes}
                  />
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {toast ? (
        <div
          className={[
            "cpv2-toast",
            toast.tone === "error" ? "is-error" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          role={toast.tone === "error" ? "alert" : "status"}
        >
          {toast.message}
        </div>
      ) : null}
    </section>
  );
}

function CreatorPageSkeleton({ onBack }: { onBack: () => void }) {
  return (
    <div className="cpv2-shell cpv2-page-skeleton" aria-busy="true">
      <div className="cpv2-skeleton-profile">
        <button
          type="button"
          className="cpv2-skeleton-back"
          aria-label="Back"
          onClick={onBack}
        />
        <span className="cpv2-skeleton-avatar" aria-hidden="true" />
        <span className="cpv2-skeleton-meta" aria-hidden="true">
          <span className="cpv2-skeleton-bar is-name" />
          <span className="cpv2-skeleton-bar is-handle" />
          <span className="cpv2-skeleton-bar is-location" />
        </span>
      </div>
      <div className="cpv2-influencer" aria-hidden="true">
        <span className="cpv2-skeleton-block cpv2-skeleton-coverflow" />
        <span className="cpv2-skeleton-bar cpv2-skeleton-title" />
      </div>
    </div>
  );
}
