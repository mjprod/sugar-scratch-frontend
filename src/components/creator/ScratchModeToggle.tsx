import { Video, Zap } from "lucide-react";
import "@/components/creator/mcp-photo-play-cta-css.css";
import "./ScratchModeToggle.css";

export type ScratchMode = "video" | "turbo";

type Props = {
  value: ScratchMode;
  onChange: (mode: ScratchMode) => void;
};

/**
 * Black-glass VideoScratch ↔ TurboScratch switch. Outer shell + inner glass
 * plate; handle reuses the pink orbit CTA stack from coverflow status dots.
 * CreatorScreen swaps VideoInfluencer ↔ InfluencerCarsousel02 from this value.
 */
export function ScratchModeToggle({ value, onChange }: Props) {
  const flip = () => onChange(value === "turbo" ? "video" : "turbo");

  return (
    <div
      className="scratch-mode-toggle"
      role="radiogroup"
      aria-label="Scratch mode"
      data-mode={value}
    >
      <span className="scratch-mode-toggle__rim" aria-hidden="true" />
      <span className="scratch-mode-toggle__shine" aria-hidden="true" />

      <div className="scratch-mode-toggle__inner">
        <button
          type="button"
          role="radio"
          aria-checked={value === "video"}
          className={[
            "scratch-mode-toggle__opt",
            "is-video",
            value === "video" ? "is-active" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => onChange("video")}
        >
          <Video className="scratch-mode-toggle__icon" strokeWidth={1.75} />
          <span className="scratch-mode-toggle__label">VideoScratch</span>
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
          className={[
            "scratch-mode-toggle__opt",
            "is-turbo",
            value === "turbo" ? "is-active" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => onChange("turbo")}
        >
          <Zap className="scratch-mode-toggle__icon" strokeWidth={1.75} />
          <span className="scratch-mode-toggle__label">TurboScratch</span>
        </button>
      </div>
    </div>
  );
}
