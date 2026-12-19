import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ChevronDown } from "lucide-react";
import { MobileCoverFlow } from "@/components/home/MobileCoverFlow";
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
  onAvatarTap?: () => void;
  /** Break past padded shell to the viewport edges (creator profile). */
  viewportBleed?: boolean;
  onView?: (item: Iteration) => void;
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
  sceneVideoByThemeKey = null,
  scenePosterByThemeKey = null,
  stageBackdropSrc,
  stageBackdropSrc2x,
  stageBackdropLabel,
  avatarUrl,
  avatarProgress,
  onAvatarTap,
  viewportBleed = false,
  onView,
}: Props) {
  const useSeasonThumbs = seasons.length > 0;
  const [focused, setFocused] = useState<Iteration | null>(items[0] ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(
    items[0]?.id ?? null,
  );
  const [posterTick, setPosterTick] = useState(0);
  const [seasonsCollapsed, setSeasonsCollapsed] = useState(false);
  const seasonsDrawerId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const scenesRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const deckIdKey = itemsIdKey(items);

  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === (focused ?? items[0])?.id),
  );
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const kickRef = useRef<() => void>(() => undefined);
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

  // Reset focus only when the deck's ids change (season swap) — not when the
  // same themes come back with new sticker/poster object references.
  useEffect(() => {
    setFocused((current) => {
      if (current && items.some((item) => item.id === current.id)) return current;
      return items[0] ?? null;
    });
    setSelectedId((current) =>
      current && items.some((item) => item.id === current)
        ? current
        : (items[0]?.id ?? null),
    );
  }, [deckIdKey, items]);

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

  useEffect(() => {
    const scroller = thumbsRef.current;
    if (!scroller) return;
    if (scroller.classList.contains("is-dragging")) return;
    const active = scroller.querySelector<HTMLElement>(
      ".influencer-carsousel-02__thumb.is-active",
    );
    if (!active) return;
    const left =
      active.offsetLeft - (scroller.clientWidth - active.clientWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [activeIndex]);

  useEffect(() => {
    const scroller = thumbsRef.current;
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
  }, []);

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
            return (
              <div key={item.id} className="influencer-carsousel-02__scene">
                <div className="influencer-carsousel-02__scene-clip">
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
                      onLoadedData={(event) => {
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
                    />
                  ) : clip.mode === "still" ? (
                    <img
                      src={clip.stillSrc}
                      alt=""
                      decoding="async"
                      draggable={false}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="home-featured-coverflow-frame">
        {items.length === 0 ? (
          <p className="influencer-carsousel-02__empty" role="status">
            No themes in this season yet
          </p>
        ) : (
          <MobileCoverFlow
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
            onSelect={setSelectedId}
            onDeselect={() => undefined}
            onFocusChange={(item) => {
              setFocused(item);
              if (item) setSelectedId(item.id);
            }}
            onBuy={() => undefined}
            onView={onView}
          />
        )}
      </div>
      <div
        className={[
          "influencer-carsousel-02__thumbs",
          seasonsCollapsed ? "is-collapsed" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <ProgressAvatar
          className="influencer-carsousel-02__progress-avatar"
          src={avatarUrl || "/img/placeholder.webp"}
          progress={avatarProgress ?? 0}
          onClick={onAvatarTap}
        />
        <button
          type="button"
          className="influencer-carsousel-02__thumbs-toggle is-seasons"
          aria-expanded={!seasonsCollapsed}
          aria-controls={seasonsDrawerId}
          aria-label={seasonsCollapsed ? "Show seasons" : "Hide seasons"}
          onClick={() => setSeasonsCollapsed((collapsed) => !collapsed)}
        >
          <ChevronDown className="size-5" strokeWidth={2.2} aria-hidden="true" />
          <span
            className="influencer-carsousel-02__thumbs-handle-label"
            aria-hidden="true"
          >
            <span className="influencer-carsousel-02__thumbs-handle-label-text">
              Seasons
            </span>
          </span>
        </button>
        <div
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
              ref={thumbsRef}
              className="influencer-carsousel-02__thumbs-row"
              role="tablist"
              aria-label={useSeasonThumbs ? "Seasons" : "Themes"}
            >
              {useSeasonThumbs
                ? seasons.map((season) => {
                    const active = season.id === selectedSeasonId;
                    return (
                      <button
                        key={season.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={season.label}
                        className={[
                          "influencer-carsousel-02__thumb",
                          active ? "is-active" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => {
                          if (thumbsRef.current?.dataset.dragMoved === "1") {
                            return;
                          }
                          onSeasonSelect?.(season.id);
                        }}
                      >
                        <img
                          src={season.posterUrl || "/img/placeholder.webp"}
                          alt=""
                          decoding="async"
                          draggable={false}
                        />
                      </button>
                    );
                  })
                : items.map((item, i) => {
                    const active = item.id === (focused ?? items[0])?.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={item.name}
                        className={[
                          "influencer-carsousel-02__thumb",
                          active ? "is-active" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => {
                          if (thumbsRef.current?.dataset.dragMoved === "1") {
                            return;
                          }
                          setSelectedId(item.id);
                          setFocused(item);
                        }}
                      >
                        <img
                          src={thumbPosters[i] ?? "/img/placeholder.webp"}
                          alt=""
                          decoding="async"
                          draggable={false}
                        />
                      </button>
                    );
                  })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
