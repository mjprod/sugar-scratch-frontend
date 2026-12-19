import { useLayoutEffect, useRef } from "react";

type Box = { top: number; right: number; bottom: number; left: number };

/** Insets (px) that shrink the plate's box onto the button's box. */
export function morphInsets(plate: Box, button: Box) {
  return {
    top: button.top - plate.top,
    right: plate.right - button.right,
    bottom: plate.bottom - button.bottom,
    left: button.left - plate.left,
    radius: (button.bottom - button.top) / 2,
  };
}

/** Damped spring as a CSS `linear()` easing, settled by t = 1. */
export function springLinear(zeta: number, omega: number, samples = 40) {
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  const pts: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x =
      1 -
      Math.exp(-zeta * omega * t) *
        (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
    pts.push((i === samples ? 1 : x).toFixed(4));
  }
  return `linear(${pts.join(", ")})`;
}

const canLinear =
  typeof CSS !== "undefined" &&
  CSS.supports("animation-timing-function", "linear(0, 1)");
/** Leading edge: livelier spring that runs ahead and overshoots. */
const LEAD_EASE = canLinear
  ? springLinear(0.5, 15)
  : "cubic-bezier(0.34, 1.7, 0.64, 1)";
/** Body: softer spring that follows the leading edge. */
const BODY_EASE = canLinear
  ? springLinear(0.68, 11)
  : "cubic-bezier(0.34, 1.4, 0.64, 1)";
/** Thumb pop — light overshoot so tiles settle after the glass lands. */
const THUMB_EASE = canLinear
  ? springLinear(0.55, 14)
  : "cubic-bezier(0.34, 1.56, 0.64, 1)";
const CLOSE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const OPEN_MS = 620;
const CLOSE_MS = 340;
const THUMB_MS = 460;
const STAGGER_MS = 48;
const ITEMS_DELAY_MS = 150;
const PLATE_RADIUS = "16px";

/** Delay before thumb `i` starts its open spring. */
export function thumbStaggerMs(index: number, baseMs = ITEMS_DELAY_MS) {
  return baseMs + index * STAGGER_MS;
}

type MorphOpts = {
  /** Staggered items that pop in after the glass lands. */
  itemSelector?: string;
  /** Optional caption that fades with the open. */
  labelSelector?: string | null;
};

/**
 * Dock plate grows out of its anchor button (box to box) and shrinks back
 * into it. The plate's glass is its own layer, so only that layer resizes.
 * Used by seasons thumbs and the Play Now 1×/6× chooser.
 */
export function useSeasonsMorph(open: boolean, opts: MorphOpts = {}) {
  const itemSelector =
    opts.itemSelector ?? ".influencer-carsousel-02__thumb";
  const labelSelector =
    opts.labelSelector === undefined
      ? ".influencer-carsousel-02__thumbs-label"
      : opts.labelSelector;
  const plateRef = useRef<HTMLDivElement>(null);
  const glassRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLElement>(null);
  const mountedRef = useRef(false);
  const animsRef = useRef<Animation[]>([]);

  useLayoutEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const plate = plateRef.current;
    const glass = glassRef.current;
    const content = contentRef.current;
    const button = buttonRef.current;
    if (!plate || !glass || !content || !button || !glass.animate) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Pick up mid-flight so a reversed toggle carries on from where it is.
    const cs = getComputedStyle(glass);
    const midFlight = animsRef.current.length > 0;
    const now = {
      top: cs.top,
      right: cs.right,
      bottom: cs.bottom,
      left: cs.left,
      borderRadius: cs.borderTopLeftRadius,
      opacity: cs.opacity,
    };
    animsRef.current.forEach((a) => a.cancel());
    animsRef.current = [];

    const inset = morphInsets(
      plate.getBoundingClientRect(),
      button.getBoundingClientRect(),
    );
    const atButton = {
      top: `${inset.top}px`,
      right: `${inset.right}px`,
      bottom: `${inset.bottom}px`,
      left: `${inset.left}px`,
      borderRadius: `${inset.radius}px`,
    };
    const done = () => {
      animsRef.current = [];
      delete plate.dataset.morphing;
    };
    const thumbs = [
      ...content.querySelectorAll<HTMLElement>(itemSelector),
    ];
    const label = labelSelector
      ? content.querySelector<HTMLElement>(labelSelector)
      : null;

    if (open) {
      delete plate.dataset.morphing;
      const from = midFlight ? now : { ...atButton, opacity: "0" };
      const base = midFlight ? 0 : ITEMS_DELAY_MS;
      const lead = glass.animate(
        [{ top: from.top }, { top: "0px" }],
        { duration: OPEN_MS, easing: LEAD_EASE },
      );
      const body = glass.animate(
        [
          {
            right: from.right,
            bottom: from.bottom,
            left: from.left,
            borderRadius: from.borderRadius,
          },
          { right: "0px", bottom: "0px", left: "0px", borderRadius: PLATE_RADIUS },
        ],
        { duration: OPEN_MS, easing: BODY_EASE },
      );
      const fade = glass.animate(
        [{ opacity: from.opacity }, { opacity: 1 }],
        { duration: 120, easing: "ease-out" },
      );
      const anims: Animation[] = [lead, body, fade];
      if (label) {
        anims.push(
          label.animate(
            [{ opacity: 0 }, { opacity: 1 }],
            {
              duration: 220,
              delay: base,
              easing: "ease-out",
              fill: "backwards",
            },
          ),
        );
      }
      for (let i = 0; i < thumbs.length; i++) {
        anims.push(
          thumbs[i].animate(
            [
              { opacity: 0, transform: "translateY(10px) scale(0.72)" },
              { opacity: 1, transform: "translateY(0) scale(1)" },
            ],
            {
              duration: THUMB_MS,
              delay: thumbStaggerMs(i, base),
              easing: THUMB_EASE,
              fill: "backwards",
            },
          ),
        );
      }
      animsRef.current = anims;
      body.onfinish = done;
    } else {
      plate.dataset.morphing = "";
      const anims: Animation[] = [];
      if (label) {
        anims.push(
          label.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 100,
            easing: "ease-in",
            fill: "forwards",
          }),
        );
      }
      for (const thumb of thumbs) {
        anims.push(
          thumb.animate(
            [
              { opacity: 1, transform: "translateY(0) scale(1)" },
              { opacity: 0, transform: "translateY(6px) scale(0.9)" },
            ],
            { duration: 120, easing: "ease-in", fill: "forwards" },
          ),
        );
      }
      const box = glass.animate(
        [{ ...now }, { ...atButton, opacity: 1, offset: 0.7 }, { ...atButton, opacity: 0 }],
        { duration: CLOSE_MS, easing: CLOSE_EASE, fill: "forwards" },
      );
      anims.push(box);
      animsRef.current = anims;
      box.onfinish = () => {
        anims.forEach((a) => a.cancel());
        done();
      };
    }
  }, [open, itemSelector, labelSelector]);

  return { plateRef, glassRef, contentRef, buttonRef };
}
