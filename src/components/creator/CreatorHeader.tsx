import { useRef, type ReactNode } from "react";
import { ChevronRight, Instagram } from "lucide-react";
import { CollectionAvatarRing } from "@/components/collection/CollectionAvatarRing";
import { useIdleRingTease } from "@/components/progress-avatar/useIdleRingTease";

const GLASS_PILL =
  "glass glass-strength-50 glass-chromatic-50 glass-blur-1 glass-saturation-150 glass-brightness-35 glass-surface";

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10.6 1.2c.5 1.5 1.6 2.6 3.1 3v2.1c-1.1.1-2.1-.2-3.1-.8v3.9c0 2.4-1.9 4.4-4.4 4.4S1.8 11.8 1.8 9.4 3.8 5 6.2 5c.3 0 .6 0 .9.1v2.2a2.2 2.2 0 0 0-2.6 2.1c0 1.2 1 2.2 2.2 2.2s2.2-1 2.2-2.2V1.2h1.7Z"
        fill="currentColor"
      />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.2 2.4h2.5l2.4 3.4 2.8-3.4h2.3L9.6 7.2l3.8 5.4h-2.5L8.4 9l-3 3.6H3.1l3.9-4.6L3.2 2.4Zm2 1.2 5.7 8.1h1.1L6.3 3.6H5.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

function ProfileCardBackground({ coverUrl }: { coverUrl: string }) {
  return (
    <div className="cpv2-profile-card-bg" aria-hidden="true">
      <img src={coverUrl} alt="" />
      <span className="cpv2-profile-card-veil" />
      <span className="cpv2-profile-card-glow" />
    </div>
  );
}

function socialHref(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function ProfileIdentity({
  name,
  username,
  location,
  avatarSrc,
  avatarProgress,
  onAvatarTap,
  avatarMotion,
}: {
  name: string;
  username: string;
  location: string;
  avatarSrc: string;
  /** When set, shows CollectionAvatarRing (same as carousel dock plate). */
  avatarProgress?: number;
  onAvatarTap?: () => void;
  /** Shared handoff with the carousel dock ProgressAvatar. */
  avatarMotion?: "exit" | "enter" | "awaiting" | null;
}) {
  const withRing = avatarProgress != null;
  const avatarRef = useRef<HTMLDivElement>(null);
  const { ringPercent, idleTeased } = useIdleRingTease(
    avatarProgress ?? 0,
    avatarRef,
    withRing && avatarMotion !== "exit" && avatarMotion !== "awaiting",
  );
  const avatar = (
    <div
      ref={avatarRef}
      className={[
        "cpv2-profile-identity__avatar",
        withRing ? "has-progress-ring" : "",
        avatarMotion === "exit" ? "is-exiting" : "",
        avatarMotion === "enter" ? "is-entering" : "",
        avatarMotion === "awaiting" ? "is-awaiting" : "",
        idleTeased ? "is-idle-nudge" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {withRing ? <CollectionAvatarRing percent={ringPercent} /> : null}
      <img src={avatarSrc} alt="" decoding="async" />
    </div>
  );

  return (
    <div className="cpv2-profile-identity">
      {onAvatarTap ? (
        <button
          type="button"
          className="cpv2-profile-identity__avatar-hit"
          aria-label="View profile"
          onClick={onAvatarTap}
        >
          {avatar}
        </button>
      ) : (
        avatar
      )}
      <div className="cpv2-profile-identity__text">
        <p className="cpv2-profile-identity__name">{name}</p>
        {username ? (
          <p className="cpv2-profile-identity__handle">{username}</p>
        ) : null}
        {location ? (
          <p className="cpv2-profile-identity__location">{location}</p>
        ) : null}
      </div>
    </div>
  );
}

function ProfileSocials({
  socialsPending,
  instagramUrl,
  tiktokUrl,
  xUrl,
  onlyfansUrl,
}: {
  socialsPending: boolean;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  xUrl?: string | null;
  onlyfansUrl?: string | null;
}) {
  return (
    <ul className="cpv2-profile-card-socials" aria-label="Social links">
      {socialsPending ? (
        <>
          <li aria-hidden="true">
            <span className="cpv2-profile-card-social is-skeleton" />
          </li>
          <li aria-hidden="true">
            <span className="cpv2-profile-card-social is-skeleton" />
          </li>
          <li aria-hidden="true">
            <span className="cpv2-profile-card-social is-skeleton" />
          </li>
        </>
      ) : (
        <>
          {instagramUrl ? (
            <li>
              <a
                className="cpv2-profile-card-social"
                href={socialHref(instagramUrl)}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
              >
                <Instagram className="size-5" strokeWidth={1.8} />
              </a>
            </li>
          ) : null}
          {tiktokUrl ? (
            <li>
              <a
                className="cpv2-profile-card-social"
                href={socialHref(tiktokUrl)}
                target="_blank"
                rel="noreferrer"
                aria-label="TikTok"
              >
                <TikTokIcon className="size-5" />
              </a>
            </li>
          ) : null}
          {xUrl ? (
            <li>
              <a
                className="cpv2-profile-card-social"
                href={socialHref(xUrl)}
                target="_blank"
                rel="noreferrer"
                aria-label="X"
              >
                <XIcon className="size-5" />
              </a>
            </li>
          ) : null}
          {onlyfansUrl ? (
            <li>
              <a
                className="cpv2-profile-card-social"
                href={socialHref(onlyfansUrl)}
                target="_blank"
                rel="noreferrer"
                aria-label="OnlyFans"
              >
                OF
              </a>
            </li>
          ) : null}
        </>
      )}
    </ul>
  );
}

type CreatorHeaderProps = {
  variant: "compact" | "profile";
  name: string;
  username: string;
  avatarUrl: string;
  coverUrl: string;
  locationLabel?: string;
  /** Compact: leave creator page. Profile: return to carousel pane. */
  onBack: () => void;
  /** Compact only — opens the profile pane. */
  onAvatarTap?: () => void;
  following?: boolean;
  onToggleFollow?: () => void;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  xUrl?: string | null;
  onlyfansUrl?: string | null;
  /** True while creator board (socials) is still loading. */
  socialsPending?: boolean;
  /** Profile pane progress (and any other open-card body). */
  children?: ReactNode;
  /** Bump to replay progress-fill CSS animations when entering profile. */
  progressPlayId?: number;
  /** Collection progress 0–100 for the profile avatar ring. */
  avatarProgress?: number;
  /** Shared handoff with the carousel dock ProgressAvatar. */
  avatarMotion?: "exit" | "enter" | "awaiting" | null;
};

export function CreatorHeader({
  variant,
  name,
  username,
  avatarUrl,
  coverUrl,
  locationLabel,
  onBack,
  onAvatarTap,
  following = false,
  onToggleFollow,
  instagramUrl,
  tiktokUrl,
  xUrl,
  onlyfansUrl,
  socialsPending = false,
  children,
  progressPlayId = 0,
  avatarProgress,
  avatarMotion = null,
}: CreatorHeaderProps) {
  const location = locationLabel?.trim() || "";
  const avatarSrc = avatarUrl || "/img/placeholder.webp";

  if (variant === "compact") {
    return (
      <div className="cpv2-profile-shell" data-variant="compact">
        <ProfileIdentity
          name={name}
          username={username}
          location={location}
          avatarSrc={avatarSrc}
          onAvatarTap={onAvatarTap}
        />

        <div className="cpv2-profile-bar-slot">
          <div className="cpv2-profile-bar-slot-inner">
            <div className="cpv2-profile-bar is-inline">
              <ProfileCardBackground coverUrl={coverUrl} />
              {/* Back lives beside ScratchModeToggle (carousel pane). */}
              <div className="cpv2-profile-bar-inner" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cpv2-profile-shell" data-variant="profile">
      <ProfileIdentity
        name={name}
        username={username}
        location={location}
        avatarSrc={avatarSrc}
        avatarProgress={avatarProgress}
        avatarMotion={avatarMotion}
      />

      <div className="cpv2-profile-panel">
        <div className="cpv2-profile-panel-inner">
          <header
            className={[
              "cpv2-profile-card is-open",
              children ? "has-progress" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <ProfileCardBackground coverUrl={coverUrl} />

            <div className="cpv2-profile-card-toolbar">
              <div className="cpv2-profile-card-actions">
                {onToggleFollow ? (
                  <button
                    type="button"
                    className={[
                      "cpv2-profile-card-follow",
                      following ? "is-following" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-pressed={following}
                    onClick={onToggleFollow}
                  >
                    {following ? "Following" : "Follow"}
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                aria-label="Back to themes"
                onClick={onBack}
                className={`cpv2-profile-card-back ${GLASS_PILL}`}
              >
                <ChevronRight className="size-5" strokeWidth={2.2} />
              </button>
            </div>

            <div className="cpv2-profile-card-body">
              <div className="cpv2-profile-card-row">
                <div
                  className="cpv2-profile-identity-spacer"
                  aria-hidden="true"
                />
                <ProfileSocials
                  socialsPending={socialsPending}
                  instagramUrl={instagramUrl}
                  tiktokUrl={tiktokUrl}
                  xUrl={xUrl}
                  onlyfansUrl={onlyfansUrl}
                />
              </div>
            </div>

            {children ? (
              <div key={progressPlayId} className="cpv2-profile-card-progress">
                {children}
              </div>
            ) : null}
          </header>
        </div>
      </div>
    </div>
  );
}
