import { ChevronLeft } from "lucide-react";
import "@/components/creator/mcp-photo-play-cta-css.css";
import "./ScratchModeToggle.css";

export type ScratchMode = "video" | "turbo";

type Props = {
  value: ScratchMode;
  onChange: (mode: ScratchMode) => void;
  /** Shown left of the inner glass plate on the creator carousel pane. */
  onBack?: () => void;
};

/**
 * Black-glass VideoScratch ↔ TurboScratch switch. Outer shell + inner glass
 * plate; handle reuses the pink orbit CTA stack from coverflow status dots.
 * CreatorScreen swaps VideoInfluencer ↔ InfluencerCarsousel02 from this value.
 */
export function ScratchModeToggle({ value, onChange, onBack }: Props) {
  const flip = () => onChange(value === "turbo" ? "video" : "turbo");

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
          type="button"
          role="radio"
          aria-checked={value === "video"}
          aria-label="VideoScratch"
          className={[
            "scratch-mode-toggle__opt",
            "is-video",
            value === "video" ? "is-active" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => onChange("video")}
        >
          <img
            className="scratch-mode-toggle__logo"
            src="/svg/logoVideoScratch.svg"
            alt=""
            draggable={false}
          />
        </button>

        <button
          type="button"
          className="scratch-mode-toggle__track"
          aria-label={
            value === "turbo"
              ? "Switch to VideoScratch"
              : "Switch to TurboScratch"
          }
          onClick={flip}
        >
          <span className="scratch-mode-toggle__marble" aria-hidden="true">
            <span className="scratch-mode-toggle__marble-rim mcp-photo-play-cta-css-wrap">
              <span className="scratch-mode-toggle__marble-face mcp-photo-play-cta-css" />
            </span>
          </span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={value === "turbo"}
          aria-label="TurboScratch"
          className={[
            "scratch-mode-toggle__opt",
            "is-turbo",
            value === "turbo" ? "is-active" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => onChange("turbo")}
        >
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
