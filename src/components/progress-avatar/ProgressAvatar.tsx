import { CollectionAvatarRing } from "@/components/collection/CollectionAvatarRing";
import "./ProgressAvatar.css";

type Props = {
  src: string;
  /** 0–100 collection progress for the neon ring. */
  progress?: number;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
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
}: Props) {
  return (
    <button
      type="button"
      className={["progress-avatar", className].filter(Boolean).join(" ")}
      aria-label={ariaLabel}
      onClick={onClick}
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
