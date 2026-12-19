import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { MobileCoverFlow } from "@/components/home/MobileCoverFlow";
import { SeasonsCircleButton } from "@/components/creator/SeasonsCircleButton";
import { useSeasonsMorph } from "@/components/creator/useSeasonsMorph";
import { ProgressAvatar } from "@/components/progress-avatar/ProgressAvatar";
import {
  fetchThemes,
  lookupThemePoster,
} from "@/features/game/shared/themes";
import type { SeasonThumb } from "@/features/game/shared/themeSessions";
import {
  packItemToIteration,
  type Iteration,
} from "@/features/packs/types";
import { canonicalThemeKey } from "@/services/collection";
import {
  paintPosterlessVideoFrame,
  planInfluencerSceneClip,
  sceneVideoElementSrc,
  sceneVideoPreloadAttr,
  shouldPaintPosterlessSceneOnLoad,
} from "@/components/creator/videoInfluencerSceneSlide";
import "@/components/creator/creator-influencer.css";
import "./InfluencerCarsousel02.css";
import "./VideoInfluencer.css";

/** Lab-only MP4s when demo themes have no movie_sticker map. Never use in prod. */
const PLACEHOLDER_VIDEOS = [
  "/assets/juliana/swipe.mp4",
  "/assets/juliana/pack-face.mp4",
  "/video/homepagevideo-min.mp4",
] as const;

const LAB_DEMO_ID_PREFIX = "video-influencer-demo-";

/** Background spring — underdamped so it overshoots a touch (inertia). */
const BG_STIFFNESS = 240;
const BG_DAMPING = 24;
/** Horizontal motion blur caps (px). */
const BG_BLUR_MAX = 3.5;
const CARD_BLUR_MAX = 2.5;

const DEMO_ART_DIR = "/images/component-lab/influencer-carsousel-02";

export const VIDEO_INFLUENCER_DEMO = [
  { id: "fire", name: "Firefighter", file: "imageFire" },
  { id: "gym", name: "Gym", file: "imageGym" },
  { id: "nurse", name: "Nurse", file: "imageNurse" },
  { id: "police", name: "Police", file: "imagePolice" },
  { id: "teacher", name: "Teacher", file: "imageTeacher" },
] as const;

export function buildVideoInfluencerDemoItems(): Iteration[] {
  return VIDEO_INFLUENCER_DEMO.map((theme, index) => {
    const artBase = `${DEMO_ART_DIR}/${theme.file}`;
    return packItemToIteration({
      id: `video-influencer-demo-${theme.id}`,
      characterId: theme.id,
      name: theme.name,
      modelUrl: "",
      modelName: theme.name,
      videoUrl: "",
      posterUrl: `${artBase}.webp`,
      posterArtBase: artBase,
      price: 0,
      girlName: theme.name,
      packNumber: index + 1,
      packName: theme.name,
      flagEmoji: "",
      backgroundColor: "oklch(0.798 0.104 207.84)",
      backgroundImageUrl: `${artBase}.webp`,
    });
  });
}

/** Stable default — a fresh array each render would loop the [items] focus reset. */
const DEMO_ITEMS = buildVideoInfluencerDemoItems();

function itemsIdKey(items: Iteration[]): string {
  return items.map((item) => item.id).join("|");
}

function placeholderVideoForIndex(index: number): string {
  return PLACEHOLDER_VIDEOS[index % PLACEHOLDER_VIDEOS.length]!;
}

function isLabDemoItem(item: Iteration): boolean {
  return item.id.startsWith(LAB_DEMO_ID_PREFIX);
}

function themeKeyForItem(item: Iteration): string {
  return (
    canonicalThemeKey(item.characterId) ||
    canonicalThemeKey(item.name) ||
    ""
  );
}

/** Real movie_sticker URL, or lab placeholder. Empty → render a still instead. */
function sceneVideoForItem(
  item: Iteration,
  index: number,
  videos?: Record<string, string> | null,
): string {
  const key = themeKeyForItem(item);
  const fromMap = (key && videos?.[key]?.trim()) || "";
  if (fromMap) return fromMap;
  return isLabDemoItem(item) ? placeholderVideoForIndex(index) : "";
}

/** movie_sticker_poster from the scene map only (never the profile photo sticker). */
function sceneMoviePosterForItem(
  item: Iteration,
  posters?: Record<string, string> | null,
): string | undefined {
  const key = themeKeyForItem(item);
  const fromMap = (key && posters?.[key]?.trim()) || "";
  return fromMap || undefined;
}

/** Fractional slide index currently centred in the swiper (follows drags). */
function swiperProgress(swiperEl: HTMLElement, wrapper: HTMLElement) {
  const slides = wrapper.children;
  const first = slides[0] as HTMLElement | undefined;
  if (!first) return 0;
  const second = slides[1] as HTMLElement | undefined;
  const step = second ? second.offsetLeft - first.offsetLeft : 1;
  const wrapX = new DOMMatrixReadOnly(getComputedStyle(wrapper).transform).m41;
  const firstCenter = first.offsetLeft + first.offsetWidth / 2 + wrapX;
  const p = (swiperEl.clientWidth / 2 - firstCenter) / (step || 1);
  return Math.min(Math.max(p, 0), slides.length - 1);
}

function pickInitialItem(
  list: Iteration[],
  initialSelectedId?: string | null,
): Iteration | null {
  if (initialSelectedId) {
    const hit = list.find((item) => item.id === initialSelectedId);
    if (hit) return hit;
  }
  return list[0] ?? null;
}

function subscribeReduceMotion(onStoreChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

function readReduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type Props = {
  items?: Iteration[];
  /** `/api/theme-sessions` rows for the bottom season selector. */
  seasons?: SeasonThumb[];
  selectedSeasonId?: string | null;
  onSeasonSelect?: (seasonId: string) => void;
  /** Focus this slide on mount / deck rebuild (e.g. return from motion play). */
  initialSelectedId?: string | null;
  /** canonicalThemeKey → movie_sticker MP4 (VideoScratch only; not on items). */
  sceneVideoByThemeKey?: Record<string, string> | null;
  /** canonicalThemeKey → movie_sticker_poster still for <video poster>. */
  scenePosterByThemeKey?: Record<string, string> | null;
  stageBackdropSrc?: string;
  stageBackdropSrc2x?: string;
  stageBackdropLabel?: string;
  /** Creator avatar for the glass-dock plate left of Play CTAs. */
  avatarUrl?: string;
  avatarProgress?: number;
  /** Shared handoff with the profile-pane avatar ring. */
  avatarMotion?: "exit" | "enter" | "awaiting" | null;
  onAvatarTap?: () => void;
  /** Break past padded shell to the viewport edges (creator profile). */
  viewportBleed?: boolean;
  onView?: (item: Iteration) => void;
  onPlayTimes?: (item: Iteration, times: 1 | 6) => void;
};

/**
 * VideoScratch twin of InfluencerCarsousel02.
 * Same shell / 84px chevrons / thumbs — scene strip is video, no pack cutout.
 * Scene MP4s come from sceneVideoByThemeKey so TurboScratch items stay video-free.
 */
export function VideoInfluencer({
  items = DEMO_ITEMS,
  seasons = [],
  selectedSeasonId = null,
  onSeasonSelect,
  initialSelectedId = null,
  sceneVideoByThemeKey = null,
  scenePosterByThemeKey = null,
  stageBackdropSrc,
  stageBackdropSrc2x,
  stageBackdropLabel,
  avatarUrl,
  avatarProgress,
  avatarMotion = null,
  onAvatarTap,
  viewportBleed = false,
  onView,
  onPlayTimes,
}: Props) {
  const useSeasonThumbs = seasons.length > 0;
  const [focused, setFocused] = useState<Iteration | null>(() =>
    pickInitialItem(items, initialSelectedId),
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    () => pickInitialItem(items, initialSelectedId)?.id ?? null,
  );
  const [posterTick, setPosterTick] = useState(0);
  const [seasonsCollapsed, setSeasonsCollapsed] = useState(true);
  const seasonsDrawerId = useId();
  const seasonsMorph = useSeasonsMorph(!seasonsCollapsed, {
    // Live thumb → separator → other thumbs (document order).
    itemSelector:
      ".influencer-carsousel-02__thumb, .influencer-carsousel-02__thumbs-sep",
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const scenesRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLDivElement | null>(null);
  const [thumbsScroller, setThumbsScroller] = useState<HTMLDivElement | null>(
    null,
  );
  const setThumbsRef = useCallback((node: HTMLDivElement | null) => {
    thumbsRef.current = node;
    setThumbsScroller(node);
  }, []);
  const deckIdKey = itemsIdKey(items);
  // Season swap: snap selection during render (before children effects) so
  // MobileCssCarousel can't promote a stale activeIndex into selectedId and
  // fight slideTo(0) ↔ slideTo(n) forever.
  const [deckGate, setDeckGate] = useState(deckIdKey);
  if (deckGate !== deckIdKey) {
    setDeckGate(deckIdKey);
    const next = pickInitialItem(items, initialSelectedId);
    setFocused(next);
    setSelectedId(next?.id ?? null);
  }

  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === (focused ?? items[0])?.id),
  );
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const kickRef = useRef<() => void>(() => undefined);
  const snapSceneRef = useRef<(index: number) => void>(() => undefined);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReduceMotion,
    readReduceMotion,
    () => false,
  );

  useEffect(() => {
    let cancelled = false;
    void fetchThemes().then(() => {
      if (!cancelled) setPosterTick((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Hard-snap the background strip — don't spring from the previous season's index.
  useEffect(() => {
    snapSceneRef.current(activeIndexRef.current);
  }, [deckIdKey]);

  const thumbPosters = useMemo(() => {
    void posterTick;
    return items.map(
      (item) =>
        lookupThemePoster(item.characterId) ||
        lookupThemePoster(item.name) ||
        item.posterUrl ||
        "/img/placeholder.webp",
    );
  }, [items, posterTick]);

  useEffect(() => {
    kickRef.current();
  }, [activeIndex]);

  // Only decode nearby scenes — sparse <video> mounts; play the focused one.
  // Re-run when sceneVideoByThemeKey fills in: a new src reloads paused.
  // Inactive clips drop `.is-ready` so the webp underlay stays visible while
  // seek/decode would otherwise paint black.
  useEffect(() => {
    const root = scenesRef.current;
    if (!root) return;
    let cancelled = false;
    const videos = root.querySelectorAll<HTMLVideoElement>(
      "video[data-scene-index]",
    );
    videos.forEach((video) => {
      const index = Number(video.dataset.sceneIndex);
      const posterless = video.dataset.posterless === "true";
      if (index === activeIndex) {
        if (prefersReducedMotion) {
          if (posterless) paintPosterlessVideoFrame(video);
          else video.pause();
          return;
        }
        void video.play().catch(() => {
          if (!cancelled && video.paused && posterless) {
            paintPosterlessVideoFrame(video);
          }
        });
        return;
      }
      video.pause();
      if (posterless) paintPosterlessVideoFrame(video);
      else {
        video.classList.remove("is-ready");
        try {
          video.currentTime = 0;
        } catch {
          /* ignore seek before metadata */
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeIndex, items.length, prefersReducedMotion, sceneVideoByThemeKey]);

  // Active season is pinned left — only the "others" strip scrolls.

  // Edge fade only when the other-seasons strip overflows.
  useEffect(() => {
    const scroller = thumbsScroller;
    if (!scroller) return;

    const syncFade = () => {
      const max = scroller.scrollWidth - scroller.clientWidth;
      const canScroll = max > 1;
      scroller.classList.toggle(
        "has-fade-left",
        canScroll && scroller.scrollLeft > 1,
      );
      scroller.classList.toggle(
        "has-fade-right",
        canScroll && scroller.scrollLeft < max - 1,
      );
    };

    syncFade();
    scroller.addEventListener("scroll", syncFade, { passive: true });
    const ro = new ResizeObserver(syncFade);
    ro.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", syncFade);
      ro.disconnect();
    };
  }, [
    thumbsScroller,
    useSeasonThumbs ? seasons.length : items.length,
    seasonsCollapsed,
  ]);

  useEffect(() => {
    const scroller = thumbsScroller;
    if (!scroller) return;

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startScroll = 0;
    let pointerId = -1;

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (event.pointerType === "touch") return;
      dragging = true;
      moved = false;
      pointerId = event.pointerId;
      startX = event.clientX;
      startScroll = scroller.scrollLeft;
      scroller.classList.add("is-dragging");
      scroller.setPointerCapture(event.pointerId);
      event.stopPropagation();
    };

    const onMove = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      const dx = event.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      scroller.scrollLeft = startScroll - dx;
      event.preventDefault();
      event.stopPropagation();
    };

    const onUp = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      dragging = false;
      pointerId = -1;
      scroller.classList.remove("is-dragging");
      if (moved) {
        scroller.dataset.dragMoved = "1";
        window.setTimeout(() => {
          delete scroller.dataset.dragMoved;
        }, 0);
      }
      event.stopPropagation();
    };

    scroller.addEventListener("pointerdown", onDown);
    scroller.addEventListener("pointermove", onMove);
    scroller.addEventListener("pointerup", onUp);
    scroller.addEventListener("pointercancel", onUp);
    return () => {
      scroller.removeEventListener("pointerdown", onDown);
      scroller.removeEventListener("pointermove", onMove);
      scroller.removeEventListener("pointerup", onUp);
      scroller.removeEventListener("pointercancel", onUp);
    };
  }, [thumbsScroller]);

  useEffect(() => {
    const root = rootRef.current;
    const scenes = scenesRef.current;
    const strip = stripRef.current;
    if (!root || !scenes || !strip) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const cardBlur = !window.matchMedia("(pointer: coarse)").matches;
    let pos = activeIndexRef.current;
    let vel = 0;
    let lastWrapX: number | null = null;
    let dragging = false;
    let idleFrames = 0;
    let raf = 0;
    let lastT = 0;

    const setBlur = (el: HTMLElement | null, amount: number) => {
      if (!el) return;
      const step = reduceMotion ? 0 : Math.round(amount * 2) / 2;
      const next = step >= 0.5 ? `blur(${step}px)` : "";
      if (el.style.filter !== next) el.style.filter = next;
    };

    const paint = () => {
      strip.style.transform = `translate3d(${(-pos * 100).toFixed(3)}%, 0, 0)`;
    };
    paint();

    const frame = (t: number) => {
      const dt = lastT ? Math.min((t - lastT) / 1000, 1 / 30) : 1 / 60;
      lastT = t;
      const swiperEl = root.querySelector<HTMLElement>(".mobile-css-carousel");
      const wrapper = root.querySelector<HTMLElement>(
        ".mobile-css-carousel .swiper-wrapper",
      );

      let cardSpeed = 0;
      if (wrapper) {
        const wrapX = new DOMMatrixReadOnly(getComputedStyle(wrapper).transform)
          .m41;
        if (lastWrapX !== null) cardSpeed = Math.abs(wrapX - lastWrapX);
        lastWrapX = wrapX;
      }

      const target =
        dragging && swiperEl && wrapper
          ? swiperProgress(swiperEl, wrapper)
          : activeIndexRef.current;

      if (reduceMotion) {
        pos = target;
        vel = 0;
      } else {
        const accel = BG_STIFFNESS * (target - pos) - BG_DAMPING * vel;
        vel += accel * dt;
        pos += vel * dt;
      }
      paint();

      setBlur(scenes, Math.min(Math.abs(vel) * 1.2, BG_BLUR_MAX));
      if (cardBlur) setBlur(wrapper, Math.min(cardSpeed * 0.08, CARD_BLUR_MAX));

      const settled =
        !dragging &&
        Math.abs(target - pos) < 0.0005 &&
        Math.abs(vel) < 0.001 &&
        cardSpeed < 0.05;
      idleFrames = settled ? idleFrames + 1 : 0;
      if (idleFrames > 8) {
        pos = target;
        vel = 0;
        paint();
        raf = 0;
        lastT = 0;
        lastWrapX = null;
        return;
      }
      raf = window.requestAnimationFrame(frame);
    };

    const kick = () => {
      idleFrames = 0;
      if (!raf) raf = window.requestAnimationFrame(frame);
    };
    kickRef.current = kick;
    snapSceneRef.current = (index: number) => {
      pos = index;
      vel = 0;
      lastWrapX = null;
      lastT = 0;
      idleFrames = 0;
      paint();
      setBlur(scenes, 0);
      const wrapper = root.querySelector<HTMLElement>(
        ".mobile-css-carousel .swiper-wrapper",
      );
      if (cardBlur) setBlur(wrapper, 0);
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const onDown = (event: PointerEvent) => {
      if (!(event.target as Element).closest?.(".mobile-css-carousel")) return;
      dragging = true;
      kick();
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      kick();
    };

    root.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
    root.addEventListener("transitionstart", kick, true);
    root.addEventListener("click", kick, true);

    return () => {
      root.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onUp, true);
      root.removeEventListener("transitionstart", kick, true);
      root.removeEventListener("click", kick, true);
      if (raf) window.cancelAnimationFrame(raf);
      kickRef.current = () => undefined;
      snapSceneRef.current = () => undefined;
    };
  }, []);

  // Keep the season strip mounted when the deck is empty so users can switch
  // back; coverflow alone would unmount and trap them on a blank season.
  if (items.length === 0 && seasons.length === 0) return null;

  return (
    <div
      ref={rootRef}
      className={[
        "cpv2-profile-coverflow",
        "influencer-carsousel-02",
        "video-influencer",
        viewportBleed ? "is-viewport-bleed" : "",
        seasonsCollapsed ? "is-seasons-collapsed" : "",
        items.length === 0 ? "is-empty-deck" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div
        ref={scenesRef}
        className="influencer-carsousel-02__scenes"
        aria-hidden="true"
      >
        <div ref={stripRef} className="influencer-carsousel-02__strip">
          {items.map((item, index) => {
            const videoSrc = sceneVideoForItem(
              item,
              index,
              sceneVideoByThemeKey,
            );
            const moviePoster = sceneMoviePosterForItem(
              item,
              scenePosterByThemeKey,
            );
            // Focused scene ±1 always mount <video>. Far slides use stills when a
            // movie_sticker_poster exists; video-only scenes keep <video> so we
            // never substitute the profile photo sticker for scene art.
            const near = Math.abs(index - activeIndex) <= 1;
            const clip = planInfluencerSceneClip({
              videoSrc,
              moviePosterUrl: moviePoster,
              cardPhotoStickerUrl: item.posterUrl,
              nearFocusedBand: near,
            });
            const underlay =
              clip.mode === "video"
                ? clip.videoPosterUrl
                : clip.mode === "still"
                  ? clip.stillSrc
                  : undefined;
            return (
              <div key={item.id} className="influencer-carsousel-02__scene">
                <div className="influencer-carsousel-02__scene-clip">
                  {/* Poster always under the video — covers black while decode/seek. */}
                  {underlay ? (
                    <img
                      src={underlay}
                      alt=""
                      decoding="async"
                      draggable={false}
                    />
                  ) : null}
                  {clip.mode === "video" ? (
                    <video
                      data-scene-index={index}
                      data-posterless={
                        clip.videoPosterUrl ? undefined : "true"
                      }
                      src={sceneVideoElementSrc(
                        clip.videoSrc,
                        Boolean(clip.videoPosterUrl),
                      )}
                      poster={clip.videoPosterUrl}
                      muted
                      loop
                      playsInline
                      preload={sceneVideoPreloadAttr(
                        Boolean(clip.videoPosterUrl),
                        index === activeIndex,
                      )}
                      onLoadedMetadata={(event) => {
                        if (
                          clip.videoPosterUrl ||
                          !shouldPaintPosterlessSceneOnLoad(
                            index === activeIndex,
                            prefersReducedMotion,
                          )
                        ) {
                          return;
                        }
                        paintPosterlessVideoFrame(event.currentTarget);
                      }}
                      onLoadStart={(event) => {
                        event.currentTarget.classList.remove("is-ready");
                      }}
                      onLoadedData={(event) => {
                        const video = event.currentTarget;
                        // Only the focused clip reveals over its poster —
                        // neighbors keep the webp up so seek-to-0 can't flash
                        // black. Posterless clips have no underlay, so they
                        // always reveal their painted frame.
                        if (
                          !clip.videoPosterUrl ||
                          Number(video.dataset.sceneIndex) ===
                            activeIndexRef.current
                        ) {
                          video.classList.add("is-ready");
                        }
                        if (
                          clip.videoPosterUrl ||
                          !shouldPaintPosterlessSceneOnLoad(
                            index === activeIndex,
                            prefersReducedMotion,
                          )
                        ) {
                          return;
                        }
                        paintPosterlessVideoFrame(video);
                      }}
                      onPlaying={(event) => {
                        event.currentTarget.classList.add("is-ready");
                      }}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div
        ref={seasonsMorph.plateRef}
        className={[
          "influencer-carsousel-02__thumbs",
          seasonsCollapsed ? "is-collapsed" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div
          ref={seasonsMorph.glassRef}
          className="influencer-carsousel-02__thumbs-glass"
          aria-hidden="true"
        />
        <div
          ref={seasonsMorph.contentRef}
          id={seasonsDrawerId}
          className="influencer-carsousel-02__thumbs-drawer"
          {...(seasonsCollapsed ? { inert: true } : {})}
        >
          <div className="influencer-carsousel-02__thumbs-drawer-inner">
            <span
              className="influencer-carsousel-02__thumbs-label"
              aria-hidden="true"
            >
              Seasons
            </span>
            <div
              className="influencer-carsousel-02__thumbs-row"
              role="tablist"
              aria-label={useSeasonThumbs ? "Seasons" : "Themes"}
            >
              {useSeasonThumbs
                ? (() => {
                    const live =
                      seasons.find((s) => s.id === selectedSeasonId) ??
                      seasons[0];
                    if (!live) return null;
                    const others = seasons.filter((s) => s.id !== live.id);
                    return (
                      <>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={true}
                          aria-label={live.label}
                          className="influencer-carsousel-02__thumb is-active"
                          onClick={() => onSeasonSelect?.(live.id)}
                        >
                          <img
                            src={live.posterUrl || "/img/placeholder.webp"}
                            alt=""
                            decoding="async"
                            draggable={false}
                          />
                        </button>
                        {others.length > 0 ? (
                          <>
                            <span
                              className="influencer-carsousel-02__thumbs-sep"
                              role="separator"
                              aria-hidden="true"
                            />
                            <div
                              ref={setThumbsRef}
                              className="influencer-carsousel-02__thumbs-others"
                            >
                              {others.map((season) => (
                                <button
                                  key={season.id}
                                  type="button"
                                  role="tab"
                                  aria-selected={false}
                                  aria-label={season.label}
                                  className="influencer-carsousel-02__thumb"
                                  onClick={() => {
                                    if (
                                      thumbsRef.current?.dataset.dragMoved ===
                                      "1"
                                    ) {
                                      return;
                                    }
                                    onSeasonSelect?.(season.id);
                                  }}
                                >
                                  <img
                                    src={
                                      season.posterUrl ||
                                      "/img/placeholder.webp"
                                    }
                                    alt=""
                                    decoding="async"
                                    draggable={false}
                                  />
                                </button>
                              ))}
                            </div>
                          </>
                        ) : null}
                      </>
                    );
                  })()
                : (() => {
                    const liveId = (focused ?? items[0])?.id;
                    const live = items.find((item) => item.id === liveId);
                    if (!live) return null;
                    const liveIndex = items.findIndex(
                      (item) => item.id === live.id,
                    );
                    const others = items.filter((item) => item.id !== live.id);
                    return (
                      <>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={true}
                          aria-label={live.name}
                          className="influencer-carsousel-02__thumb is-active"
                          onClick={() => {
                            setSelectedId(live.id);
                            setFocused(live);
                          }}
                        >
                          <img
                            src={
                              thumbPosters[liveIndex] ?? "/img/placeholder.webp"
                            }
                            alt=""
                            decoding="async"
                            draggable={false}
                          />
                        </button>
                        {others.length > 0 ? (
                          <>
                            <span
                              className="influencer-carsousel-02__thumbs-sep"
                              role="separator"
                              aria-hidden="true"
                            />
                            <div
                              ref={setThumbsRef}
                              className="influencer-carsousel-02__thumbs-others"
                            >
                              {others.map((item) => {
                                const i = items.findIndex(
                                  (entry) => entry.id === item.id,
                                );
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={false}
                                    aria-label={item.name}
                                    className="influencer-carsousel-02__thumb"
                                    onClick={() => {
                                      if (
                                        thumbsRef.current?.dataset
                                          .dragMoved === "1"
                                      ) {
                                        return;
                                      }
                                      setSelectedId(item.id);
                                      setFocused(item);
                                    }}
                                  >
                                    <img
                                      src={
                                        thumbPosters[i] ??
                                        "/img/placeholder.webp"
                                      }
                                      alt=""
                                      decoding="async"
                                      draggable={false}
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        ) : null}
                      </>
                    );
                  })()}
            </div>
          </div>
        </div>
      </div>
      <div className="home-featured-coverflow-frame">
        {items.length === 0 ? (
          <p className="influencer-carsousel-02__empty" role="status">
            No themes in this season yet
          </p>
        ) : (
          <MobileCoverFlow
            key={deckIdKey || "empty"}
            items={items}
            selectedId={selectedId}
            glow="oklch(0.798 0.104 207.84)"
            buying={false}
            addedToPocket={false}
            flat
            stageBackdropSrc={stageBackdropSrc}
            stageBackdropSrc2x={stageBackdropSrc2x}
            stageBackdropLabel={stageBackdropLabel}
            slideCta="view"
            viewCssTone="purple"
            seasonsOpen={!seasonsCollapsed}
            onPlayMenuOpen={() => setSeasonsCollapsed(true)}
            dockLeading={
              <ProgressAvatar
                className="influencer-carsousel-02__progress-avatar"
                src={avatarUrl || "/img/placeholder.webp"}
                progress={avatarProgress ?? 0}
                motionPhase={avatarMotion}
                onClick={onAvatarTap}
              />
            }
            dockTrailing={
              <SeasonsCircleButton
                expanded={!seasonsCollapsed}
                controlsId={seasonsDrawerId}
                buttonRef={seasonsMorph.buttonRef}
                onClick={() => setSeasonsCollapsed((collapsed) => !collapsed)}
              />
            }
            onSelect={setSelectedId}
            onDeselect={() => undefined}
            onFocusChange={(item) => {
              setFocused(item);
              if (item) setSelectedId(item.id);
            }}
            onBuy={() => undefined}
            onView={onView}
            onPlayTimes={onPlayTimes}
          />
        )}
      </div>
    </div>
  );
}
