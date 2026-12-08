import { ChevronDown } from "lucide-react";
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
 * Progress control — glass pill with layered avatar + CollectionAvatarRing.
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
      <span className="progress-avatar__pill" aria-hidden="true">
        <ChevronDown className="size-5" strokeWidth={2.2} aria-hidden="true" />
        <span className="progress-avatar__label">
          <span className="progress-avatar__label-text">Progress</span>
        </span>
      </span>
    </button>
  );
}
