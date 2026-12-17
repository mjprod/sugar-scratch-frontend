import { CollectionAvatarRing } from "@/components/collection/CollectionAvatarRing";
import "./ProgressAvatar.css";

export type ProgressAvatarMotion = "exit" | "enter" | "awaiting";

type Props = {
  src: string;
  /** 0–100 collection progress for the neon ring. */
  progress?: number;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
  /** Shared handoff with the profile-pane avatar ring. */
  motionPhase?: ProgressAvatarMotion | null;
};

/**
 * Progress control — avatar thumbnail + CollectionAvatarRing.
 */
export function ProgressAvatar({
  src,
  progress = 0,
  onClick,
  ariaLabel = "Progress",
  className,
  motionPhase = null,
}: Props) {
  return (
    <button
      type="button"
      className={[
        "progress-avatar",
        motionPhase === "exit" ? "is-exiting" : "",
        motionPhase === "enter" ? "is-entering" : "",
        motionPhase === "awaiting" ? "is-awaiting" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={ariaLabel}
      onClick={onClick}
      disabled={motionPhase === "exit" || motionPhase === "awaiting"}
    >
      <span className="progress-avatar__face" aria-hidden="true">
        <span className="progress-avatar__wrap">
          <CollectionAvatarRing percent={progress} />
          <img src={src} alt="" decoding="async" draggable={false} />
        </span>
      </span>
    </button>
  );
}
