import { useEffect, useRef, useState } from "react";
import { MobileCoverFlow } from "@/components/home/MobileCoverFlow";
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

/** Offline lab deck — no API. Order matches the export set. */
export const INFLUENCER_CARSOUSEL_02_DEMO = [
  { id: "fire", name: "Firefighter", file: "imageFire", bg: "bgFirefighter" },
  { id: "gym", name: "Gym", file: "imageGym", bg: "bgGym" },
  { id: "nurse", name: "Nurse", file: "imageNurse", bg: "bgNurse" },
  { id: "police", name: "Police", file: "imagePolice", bg: "bgPolice" },
  { id: "teacher", name: "Teacher", file: "imageTeacher", bg: "bgTeacher" },
] as const;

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

function demoThemeForItem(item: Iteration | null | undefined) {
  return (
    INFLUENCER_CARSOUSEL_02_DEMO.find(
      (entry) =>
        entry.id === item?.characterId ||
        `carsousel02-demo-${entry.id}` === item?.id,
    ) ?? INFLUENCER_CARSOUSEL_02_DEMO[0]
  );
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

type Props = {
  items?: Iteration[];
  stageBackdropSrc?: string;
  stageBackdropSrc2x?: string;
  stageBackdropLabel?: string;
  onView?: (item: Iteration) => void;
};

/**
 * Lab twin of the creator-profile flat theme coverflow
 * (`.cpv2-profile-coverflow` → MobileCoverFlow · slideCta="view").
 * Default items = offline 5-theme demo (no API).
 * Scene strip springs to the new theme as soon as focus changes, so it leads
 * the cards (which ease in slowly); both get speed-based horizontal blur.
 */
export function InfluencerCarsousel02({
  items = buildInfluencerCarsousel02DemoItems(),
  stageBackdropSrc,
  stageBackdropSrc2x,
  stageBackdropLabel = "Demo",
  onView,
}: Props) {
  const [focused, setFocused] = useState<Iteration | null>(items[0] ?? null);
  const rootRef = useRef<HTMLDivElement>(null);
  const scenesRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const activeIndex = Math.max(
    0,
    INFLUENCER_CARSOUSEL_02_DEMO.findIndex(
      (theme) => theme.id === demoThemeForItem(focused ?? items[0]).id,
    ),
  );
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const kickRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    kickRef.current();
  }, [activeIndex]);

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

  if (items.length === 0) return null;

  return (
    <div ref={rootRef} className="cpv2-profile-coverflow influencer-carsousel-02">
      <div
        ref={scenesRef}
        className="influencer-carsousel-02__scenes"
        aria-hidden="true"
      >
        <div ref={stripRef} className="influencer-carsousel-02__strip">
          {INFLUENCER_CARSOUSEL_02_DEMO.map((theme) => {
            const bgBase = `${DEMO_ART_DIR}/${theme.bg}`;
            return (
              <div key={theme.id} className="influencer-carsousel-02__scene">
                {/*
                  Overflow clip: same 16:9 desktop plate on every viewport.
                  Portrait shells crop the sides instead of swapping art.
                */}
                <div className="influencer-carsousel-02__scene-clip">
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
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="home-featured-coverflow-frame">
        <MobileCoverFlow
          items={items}
          selectedId={null}
          glow="oklch(0.798 0.104 207.84)"
          buying={false}
          addedToPocket={false}
          flat
          stageBackdropSrc={stageBackdropSrc}
          stageBackdropSrc2x={stageBackdropSrc2x}
          stageBackdropLabel={stageBackdropLabel}
          slideCta="view"
          viewCssTone="default"
          onSelect={() => undefined}
          onDeselect={() => undefined}
          onFocusChange={setFocused}
          onBuy={() => undefined}
          onView={onView}
        />
      </div>
    </div>
  );
}
