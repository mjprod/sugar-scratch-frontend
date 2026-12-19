import {
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "@/components/creator/mcp-photo-play-cta-css.css";
import { MeshGlowHost } from "@/components/mesh-glow";
import {
  clampScratchMarbleX,
  scratchModeFromMarbleX,
  type ScratchMode,
} from "./scratchModeToggleDrag";
import "./ScratchModeToggle.css";

export type { ScratchMode };

type Props = {
  value: ScratchMode;
  onChange: (mode: ScratchMode) => void;
  /** Shown left of the inner glass plate on the creator carousel pane. */
  onBack?: () => void;
};

const DRAG_THRESHOLD_PX = 4;
const MODES: ScratchMode[] = ["video", "turbo"];
const PHOTO_GLOW = {
  pink: "#7ec8ff",
  orange: "#ff3d9b",
  teal: "#ff3d9b",
} as const;

function travelPxForTrack(
  track: HTMLElement,
  marble: HTMLElement | null,
): number {
  const styles = getComputedStyle(track);
  const padL = Number.parseFloat(styles.paddingLeft) || 0;
  const padR = Number.parseFloat(styles.paddingRight) || 0;
  const marbleW = marble?.offsetWidth ?? 0;
  return Math.max(0, track.clientWidth - padL - padR - marbleW);
}

/**
 * Black-glass VideoScratch ↔ TurboScratch switch. Outer shell + inner glass
 * plate; handle reuses the pink orbit CTA stack from coverflow status dots.
 * CreatorScreen swaps VideoInfluencer ↔ InfluencerCarsousel02 from this value.
 * Track supports click and pointer-drag (same pattern as currency toggle).
 */
export function ScratchModeToggle({ value, onChange, onBack }: Props) {
  const marbleRef = useRef<HTMLSpanElement>(null);
  const videoRadioRef = useRef<HTMLButtonElement>(null);
  const turboRadioRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    originX: number;
    travelPx: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const snapBackTimerRef = useRef<number | null>(null);

  const flip = () => onChange(value === "turbo" ? "video" : "turbo");

  const selectMode = (mode: ScratchMode) => {
    onChange(mode);
    queueMicrotask(() => {
      (mode === "video" ? videoRadioRef : turboRadioRef).current?.focus();
    });
  };

  const onRadioKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "ArrowUp" &&
      event.key !== "ArrowDown"
    ) {
      return;
    }
    event.preventDefault();
    const rtl =
      typeof window !== "undefined" &&
      window.getComputedStyle(event.currentTarget).direction === "rtl";
    const idx = MODES.indexOf(value);
    const forward =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? !rtl
        : rtl;
    const next = MODES[(idx + (forward ? 1 : -1) + MODES.length) % MODES.length]!;
    selectMode(next);
  };

  const clearMarbleInline = () => {
    const marble = marbleRef.current;
    if (!marble) return;
    marble.style.transition = "";
    marble.style.transform = "";
  };

  const paintMarbleX = (x: number, animate: boolean) => {
    const marble = marbleRef.current;
    if (!marble) return;
    marble.style.transition = animate
      ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
      : "none";
    marble.style.transform = `translateX(${x}px)`;
  };

  // After a committed drag, drop inline transform so [data-mode] CSS owns it.
  useEffect(() => {
    clearMarbleInline();
  }, [value]);

  useEffect(() => {
    return () => {
      if (snapBackTimerRef.current != null) {
        window.clearTimeout(snapBackTimerRef.current);
      }
    };
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if (snapBackTimerRef.current != null) {
      window.clearTimeout(snapBackTimerRef.current);
      snapBackTimerRef.current = null;
    }
    const travelPx = travelPxForTrack(event.currentTarget, marbleRef.current);
    const originX = value === "turbo" ? travelPx : 0;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      originX,
      travelPx,
      moved: false,
    };
    event.currentTarget.classList.add("is-dragging");
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const delta = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(delta) < DRAG_THRESHOLD_PX) return;
    drag.moved = true;
    paintMarbleX(
      clampScratchMarbleX(drag.originX + delta, drag.travelPx),
      false,
    );
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const moved = drag.moved;
    const delta = event.clientX - drag.startX;
    const x = clampScratchMarbleX(drag.originX + delta, drag.travelPx);
    dragRef.current = null;
    event.currentTarget.classList.remove("is-dragging");
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }

    if (!moved) {
      clearMarbleInline();
      return;
    }

    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    const next = scratchModeFromMarbleX(x, drag.travelPx);
    if (next !== value) {
      // Keep inline at the snapped end until value updates (effect clears it).
      paintMarbleX(next === "turbo" ? drag.travelPx : 0, false);
      onChange(next);
      return;
    }

    paintMarbleX(drag.originX, true);
    snapBackTimerRef.current = window.setTimeout(() => {
      snapBackTimerRef.current = null;
      clearMarbleInline();
    }, 230);
  };

  const onPointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    event.currentTarget.classList.remove("is-dragging");
    clearMarbleInline();
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
  };

  return (
    <div
      className={[
        "scratch-mode-toggle",
        onBack ? "has-back" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-mode={value}
    >
      <span className="scratch-mode-toggle__rim" aria-hidden="true" />
      <span className="scratch-mode-toggle__shine" aria-hidden="true" />

      {onBack ? (
        <button
          type="button"
          aria-label="Back"
          className="scratch-mode-toggle__back"
          onClick={onBack}
        >
          <ChevronLeft className="size-5" strokeWidth={2.2} />
        </button>
      ) : null}

      <div
        className="scratch-mode-toggle__inner"
        role="radiogroup"
        aria-label="Scratch mode"
      >
        <button
          ref={videoRadioRef}
          type="button"
          role="radio"
          aria-checked={value === "video"}
          aria-label="VideoScratch"
          tabIndex={value === "video" ? 0 : -1}
          className={[
            "scratch-mode-toggle__opt",
            "is-video",
            value === "video" ? "is-active" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => selectMode("video")}
          onKeyDown={onRadioKeyDown}
        >
          {/* One WebGL context — only under the active option. */}
          {value === "video" ? (
            <MeshGlowHost className="scratch-mode-toggle__mesh" />
          ) : null}
          <img
            className="scratch-mode-toggle__logo"
            src="/svg/logoVideoScratch.svg"
            alt=""
            draggable={false}
          />
        </button>

        {/* Pointer-drag affordance only — radios cover keyboard / AT. */}
        <div
          className="scratch-mode-toggle__track"
          aria-hidden="true"
          onClick={() => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              return;
            }
            flip();
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={onPointerCancel}
        >
          <span ref={marbleRef} className="scratch-mode-toggle__marble">
            <span className="scratch-mode-toggle__marble-rim mcp-photo-play-cta-css-wrap">
              <span className="scratch-mode-toggle__marble-face mcp-photo-play-cta-css">
                <span className="scratch-mode-toggle__chevron-clip">
                  <ChevronRight
                    className="scratch-mode-toggle__chevron scratch-mode-toggle__chevron--trail"
                    strokeWidth={2.6}
                    aria-hidden
                  />
                  <ChevronRight
                    className="scratch-mode-toggle__chevron scratch-mode-toggle__chevron--trail"
                    strokeWidth={2.6}
                    aria-hidden
                  />
                  <ChevronRight
                    className="scratch-mode-toggle__chevron"
                    strokeWidth={2.6}
                  />
                </span>
              </span>
            </span>
          </span>
        </div>

        <button
          ref={turboRadioRef}
          type="button"
          role="radio"
          aria-checked={value === "turbo"}
          aria-label="TurboScratch"
          tabIndex={value === "turbo" ? 0 : -1}
          className={[
            "scratch-mode-toggle__opt",
            "is-turbo",
            value === "turbo" ? "is-active" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => selectMode("turbo")}
          onKeyDown={onRadioKeyDown}
        >
          {value === "turbo" ? (
            <MeshGlowHost
              className="scratch-mode-toggle__mesh"
              colors={PHOTO_GLOW}
            />
          ) : null}
          <img
            className="scratch-mode-toggle__logo"
            src="/svg/logoPhotoScratch.svg"
            alt=""
            draggable={false}
          />
        </button>
      </div>
    </div>
  );
}
