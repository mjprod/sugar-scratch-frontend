import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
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
import "@/components/creator/creator-influencer.css";
import "./InfluencerCarsousel02.css";

const DEMO_ART_DIR = "/images/component-lab/influencer-carsousel-02";

/** Background spring — underdamped so it overshoots a touch (inertia). */
const BG_STIFFNESS = 240;
const BG_DAMPING = 24;
/** Horizontal motion blur caps (px). */
const BG_BLUR_MAX = 3.5;
const CARD_BLUR_MAX = 2.5;

/** Lab deck order. Scene bg prefers /api/themes poster; local bg* is fallback. */
export const INFLUENCER_CARSOUSEL_02_DEMO = [
  { id: "fire", name: "Firefighter", file: "imageFire", bg: "bgFirefighter" },
  { id: "gym", name: "Gym", file: "imageGym", bg: "bgGym" },
  { id: "nurse", name: "Nurse", file: "imageNurse", bg: "bgNurse" },
  { id: "police", name: "Police", file: "imagePolice", bg: "bgPolice" },
  { id: "teacher", name: "Teacher", file: "imageTeacher", bg: "bgTeacher" },
] as const;

function demoThemeForKey(idOrName: string | null | undefined) {
  const key = (idOrName ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
  return (
    INFLUENCER_CARSOUSEL_02_DEMO.find((entry) => {
      const id = entry.id.replace(/[^a-z0-9]+/g, "");
      const name = entry.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
      return key === id || key === name || (key === "firegirl" && id === "fire");
    }) ?? null
  );
}

function scenePosterForItem(item: Iteration): {
  apiPoster: string | null;
  localBg: string | null;
} {
  const demo = demoThemeForKey(item.characterId) || demoThemeForKey(item.name);
  return {
    apiPoster:
      lookupThemePoster(item.characterId) ||
      lookupThemePoster(item.name) ||
      (demo ? lookupThemePoster(demo.id) || lookupThemePoster(demo.name) : null),
    localBg: demo ? `${DEMO_ART_DIR}/${demo.bg}` : null,
  };
}

/** Thumb strip uses admin ThemePoster / SeasonPoster (`theme.poster`). */
function seasonPosterForItem(item: Iteration): string {
  return (
    lookupThemePoster(item.characterId) ||
    lookupThemePoster(item.name) ||
    item.posterUrl ||
    "/img/placeholder.webp"
  );
}

export function buildInfluencerCarsousel02DemoItems(): Iteration[] {
  return INFLUENCER_CARSOUSEL_02_DEMO.map((theme, index) => {
    const artBase = `${DEMO_ART_DIR}/${theme.file}`;
    return packItemToIteration({
      id: `carsousel02-demo-${theme.id}`,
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
const DEMO_ITEMS = buildInfluencerCarsousel02DemoItems();

function itemsIdKey(items: Iteration[]): string {
  return items.map((item) => item.id).join("|");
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

type Props = {
  items?: Iteration[];
  /** `/api/theme-sessions` rows for the bottom season selector. */
  seasons?: SeasonThumb[];
  selectedSeasonId?: string | null;
  onSeasonSelect?: (seasonId: string) => void;
  /** Focus this slide on mount / deck rebuild (e.g. return from motion play). */
  initialSelectedId?: string | null;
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
 * Creator-profile flat theme coverflow with cinematic scene strip.
 * Default items = 5-theme lab demo; production passes live theme slides.
 * Scene backgrounds prefer `/api/themes` posters, else local bg* art.
 * Scene strip springs ahead of the slower card ease on focus change.
 */
export function InfluencerCarsousel02({
  items = DEMO_ITEMS,
  seasons = [],
  selectedSeasonId = null,
  onSeasonSelect,
  initialSelectedId = null,
  stageBackdropSrc,
  stageBackdropSrc2x,
  stageBackdropLabel = "Demo",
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
  /** Drives MobileCssCarousel.slideTo when a thumb is tapped. */
  const [selectedId, setSelectedId] = useState<string | null>(
    () => pickInitialItem(items, initialSelectedId)?.id ?? null,
  );
  /** Bumps after /api/themes so scene posters re-resolve. */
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

  const scenes = useMemo(() => {
    void posterTick;
    return items.map((item) => ({
      id: item.id,
      ...scenePosterForItem(item),
    }));
  }, [items, posterTick]);

  const thumbPosters = useMemo(() => {
    void posterTick;
    return items.map((item) => seasonPosterForItem(item));
  }, [items, posterTick]);

  useEffect(() => {
    kickRef.current();
  }, [activeIndex]);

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

  // Mouse/pen drag-to-scroll (touch already pans via overflow-x + touch-action).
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
      // Don't fight native touch momentum scrolling.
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
        // Swallow the click that fires after a drag.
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
    // Card blur is too heavy for mobile GPUs; touch devices keep the bg blur only.
    const cardBlur = !window.matchMedia("(pointer: coarse)").matches;
    let pos = activeIndexRef.current;
    let vel = 0;
    let lastWrapX: number | null = null;
    let dragging = false;
    let idleFrames = 0;
    let raf = 0;
    let lastT = 0;

    // CSS blur() stays on the GPU in WebKit (SVG filters rasterise on CPU).
    // 0.5px steps so the layer only re-rasterises when the value really moves.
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

      // Card speed (px/frame) from the live swiper translate.
      let cardSpeed = 0;
      if (wrapper) {
        const wrapX = new DOMMatrixReadOnly(getComputedStyle(wrapper).transform)
          .m41;
        if (lastWrapX !== null) cardSpeed = Math.abs(wrapX - lastWrapX);
        lastWrapX = wrapX;
      }

      // Finger-follow while dragging; jump target to the new index on release
      // so the scene springs ahead of the slower card ease.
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
          {scenes.map((scene) => {
            const bgBase = scene.localBg;
            return (
              <div key={scene.id} className="influencer-carsousel-02__scene">
                {/*
                  Overflow clip: same 16:9 desktop plate on every viewport.
                  Portrait shells crop the sides instead of swapping art.
                */}
                <div className="influencer-carsousel-02__scene-clip">
                  {scene.apiPoster ? (
                    <img
                      src={scene.apiPoster}
                      alt=""
                      decoding="async"
                      draggable={false}
                    />
                  ) : bgBase ? (
                    <picture>
                      <source
                        type="image/webp"
                        srcSet={`${bgBase}.webp 1x, ${bgBase}@2x.webp 2x`}
                      />
                      <img
                        src={`${bgBase}.jpg`}
                        srcSet={`${bgBase}.jpg 1x, ${bgBase}@2x.jpg 2x`}
                        alt=""
                        decoding="async"
                        draggable={false}
                      />
                    </picture>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* Figma 432:1729 — thumb strip; CSS overflow-x scrolls any count. */}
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
                              thumbPosters[liveIndex] ??
                              seasonPosterForItem(live)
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
                                        seasonPosterForItem(item)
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
            seasonsOpen={!seasonsCollapsed}
            onPlayMenuOpen={() => setSeasonsCollapsed(true)}
            viewCssTone="gold"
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
