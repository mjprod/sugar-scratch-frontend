import type { AnimationEvent, PointerEvent, Ref } from "react";

/** Circular seasons control — same CSS glass as MobileCssCarousel Play plate. */
export function SeasonsCircleButton({
  expanded,
  controlsId,
  onClick,
  buttonRef,
}: {
  expanded: boolean;
  controlsId: string;
  onClick: () => void;
  buttonRef?: Ref<HTMLElement | null>;
}) {
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = e.currentTarget;
    el.classList.remove("is-glow-flash", "is-glass-press", "is-glass-release");
    // Restart keyframes even on rapid re-taps.
    void el.offsetWidth;
    el.classList.add("is-glow-flash", "is-glass-press");
  };

  const onPointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    const el = e.currentTarget;
    if (!el.classList.contains("is-glass-press")) return;
    el.classList.remove("is-glass-press");
    void el.offsetWidth;
    el.classList.add("is-glass-release");
  };

  const onAnimationEnd = (e: AnimationEvent<HTMLButtonElement>) => {
    const name = e.animationName;
    if (name === "seasons-circle-glow-flash") {
      e.currentTarget.classList.remove("is-glow-flash");
    }
    if (name === "seasons-circle-glass-release") {
      e.currentTarget.classList.remove("is-glass-release");
    }
  };

  return (
    <button
      ref={buttonRef as Ref<HTMLButtonElement>}
      type="button"
      className="influencer-carsousel-02__seasons-circle swiper-no-swiping"
      aria-expanded={expanded}
      aria-controls={controlsId}
      aria-label={expanded ? "Hide seasons" : "Show seasons"}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={onPointerUp}
      onAnimationEnd={onAnimationEnd}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          fill="currentColor"
          d="M17 5.834c0-.644-.522-1.166-1.167-1.166H4.167C3.522 4.668 3 5.19 3 5.834v10c0 .645.522 1.167 1.167 1.167h11.666c.645 0 1.167-.522 1.167-1.167zm1 10c0 1.197-.97 2.167-2.167 2.167H4.167A2.167 2.167 0 0 1 2 15.834v-10c0-1.196.97-2.166 2.167-2.166h11.666c1.197 0 2.167.97 2.167 2.166z"
        />
        <path
          fill="currentColor"
          d="M17.5 7v1h-15V7zM6.167 2.082a.5.5 0 0 1 1 0v2.084h-1zm6.666 0a.5.5 0 0 1 1 0v2.084h-1z"
        />
        {/* Filled star — ~2px smaller on each axis (~6.6 → ~4.6), scaled from center. */}
        <g transform="translate(10 12.37) scale(0.7) translate(-10 -12.37)">
          <path
            fill="currentColor"
            d="M10 9.082a.5.5 0 0 1 .46.306l.715 1.7l1.84.155a.5.5 0 0 1 .284.876l-1.396 1.206l.42 1.797a.5.5 0 0 1-.745.542L10 14.708l-1.578.956a.5.5 0 0 1-.746-.542l.42-1.797L6.7 12.12a.5.5 0 0 1 .285-.876l1.838-.155l.715-1.7A.5.5 0 0 1 10 9.082z"
          />
        </g>
      </svg>
    </button>
  );
}
