import { useEffect, useRef, useState } from "react";
import { MobileCoverFlow } from "@/components/home/MobileCoverFlow";
import {
  packItemToIteration,
  type Iteration,
} from "@/features/packs/types";
import "@/components/creator/creator-influencer.css";
import "./InfluencerCarousel03.css";

const DEMO_ART_DIR = "/images/component-lab/influencer-carsousel-02";

/** Background spring — underdamped so it overshoots a touch (inertia). */
const BG_STIFFNESS = 240;
const BG_DAMPING = 24;
/** Horizontal motion blur cap (px). Cards stay put — no card blur. */
const BG_BLUR_MAX = 3.5;

/** Offline lab deck — no API. Order matches the export set. */
export const INFLUENCER_CAROUSEL_03_DEMO = [
  { id: "fire", name: "Firefighter", file: "imageFire", bg: "bgFirefighter" },
  { id: "gym", name: "Gym", file: "imageGym", bg: "bgGym" },
  { id: "nurse", name: "Nurse", file: "imageNurse", bg: "bgNurse" },
  { id: "police", name: "Police", file: "imagePolice", bg: "bgPolice" },
  { id: "teacher", name: "Teacher", file: "imageTeacher", bg: "bgTeacher" },
] as const;

export function buildInfluencerCarousel03DemoItems(): Iteration[] {
  return INFLUENCER_CAROUSEL_03_DEMO.map((theme, index) => {
    const artBase = `${DEMO_ART_DIR}/${theme.file}`;
    return packItemToIteration({
      id: `carousel03-demo-${theme.id}`,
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

/** Stable default — avoid a fresh array identity on every lab render. */
const DEMO_ITEMS = buildInfluencerCarousel03DemoItems();

function demoThemeForItem(item: Iteration | null | undefined) {
  return (
    INFLUENCER_CAROUSEL_03_DEMO.find(
      (entry) =>
        entry.id === item?.characterId ||
        `carousel03-demo-${entry.id}` === item?.id,
    ) ?? INFLUENCER_CAROUSEL_03_DEMO[0]
  );
}

type Props = {
  items?: Iteration[];
  stageBackdropSrc?: string;
  stageBackdropSrc2x?: string;
  stageBackdropLabel?: string;
  onView?: (item: Iteration) => void;
};

/**
 * Lab A/B twin of influencerCarsousel02.
 * Cards stay put; the woman asset-swaps as soon as focus changes, then the
 * scene strip springs after her with inertia + blur.
 */
export function InfluencerCarousel03({
  items = DEMO_ITEMS,
  stageBackdropSrc,
  stageBackdropSrc2x,
  stageBackdropLabel = "Demo",
  onView,
}: Props) {
  const [focused, setFocused] = useState<Iteration | null>(items[0] ?? null);
  const [settledIndex, setSettledIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const scenesRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const activeIndex = Math.max(
    0,
    INFLUENCER_CAROUSEL_03_DEMO.findIndex(
      (theme) => theme.id === demoThemeForItem(focused ?? items[0]).id,
    ),
  );
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const kickRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    // Girl leads: swap as soon as focus changes; bg spring follows.
    setSettledIndex(activeIndex);
    kickRef.current();
  }, [activeIndex]);

  // Mark which stacked slide shows the woman + View Theme plate.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root
      .querySelectorAll<HTMLElement>(".swiper-slide")
      .forEach((slide, index) => {
        slide.classList.toggle("is-figure-settled", index === settledIndex);
      });
  }, [settledIndex, items]);

  useEffect(() => {
    const root = rootRef.current;
    const scenes = scenesRef.current;
    const strip = stripRef.current;
    if (!root || !scenes || !strip) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let pos = activeIndexRef.current;
    let vel = 0;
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
      const target = activeIndexRef.current;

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

      const settled =
        Math.abs(target - pos) < 0.0005 && Math.abs(vel) < 0.001;
      idleFrames = settled ? idleFrames + 1 : 0;
      if (idleFrames > 3) {
        pos = target;
        vel = 0;
        paint();
        setBlur(scenes, 0);
        raf = 0;
        lastT = 0;
        return;
      }
      raf = window.requestAnimationFrame(frame);
    };

    const kick = () => {
      idleFrames = 0;
      if (!raf) raf = window.requestAnimationFrame(frame);
    };
    kickRef.current = kick;

    // Arrows / taps change focus; spring starts from transitionstart too.
    root.addEventListener("transitionstart", kick, true);
    root.addEventListener("click", kick, true);

    return () => {
      root.removeEventListener("transitionstart", kick, true);
      root.removeEventListener("click", kick, true);
      if (raf) window.cancelAnimationFrame(raf);
      kickRef.current = () => undefined;
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div ref={rootRef} className="cpv2-profile-coverflow influencer-carousel-03">
      <div
        ref={scenesRef}
        className="influencer-carousel-03__scenes"
        aria-hidden="true"
      >
        <div ref={stripRef} className="influencer-carousel-03__strip">
          {INFLUENCER_CAROUSEL_03_DEMO.map((theme) => {
            const bgBase = `${DEMO_ART_DIR}/${theme.bg}`;
            return (
              <div key={theme.id} className="influencer-carousel-03__scene">
                {/*
                  Overflow clip: same 16:9 desktop plate on every viewport.
                  Portrait shells crop the sides instead of swapping art.
                */}
                <div className="influencer-carousel-03__scene-clip">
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
