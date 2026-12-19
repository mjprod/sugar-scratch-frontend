import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { useSeasonsMorph } from "@/components/creator/useSeasonsMorph";
import { EffectCoverflow } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperClass } from "swiper/types";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import {
  CtaButton,
  ctaButtonPropsFromTemplate,
} from "@/shared/ui/cta";
import { CoinLottie } from "@/components/ui/CoinLottie";
import { GlassBadge } from "@/components/liquid-glass/glass-badge";
import {
  BADGE_FX_DEFAULTS,
  useBadgeDebug,
} from "@/features/packs/GlassBadgeDebugPanel";
import { DiamondLottie } from "@/components/ui/DiamondLottie";
import { LockStatusBanner } from "@/components/lock-status/LockStatusBanner";
import {
  MotionTeaseBanner,
  type MotionCardTheme,
} from "@/components/motion-card/MotionCard";
import "@/components/motion-card/MotionCard.css";
import {
  addPackToCart,
  isPackInCart,
  subscribeCart,
} from "@/services/cart";
import { CoverflowBuyConfirm } from "@/features/packs/CoverflowBuyConfirm";
import { PlayConfirm } from "@/components/static-card/PlayConfirm";
import { type Iteration } from "@/features/packs/types";
import {
  claimMediaDecoder,
  releaseClaimedDecoder,
} from "@/lib/memory/exclusiveMedia";
import { useHoldRepeat } from "@/hooks/useHoldRepeat";
import "swiper/css";
import "swiper/css/effect-coverflow";
import "@/features/packs/packs.css";
import "@/features/packs/packs-entry.css";
import "@/components/creator/mcp-photo-play-cta-css.css";
import { useMcpCtaGradMotion } from "@/components/creator/useMcpCtaGradMotion";
import { useMotionOptional } from "@/features/collection/hooks/useMotion";
import { shouldApplyFocusRect } from "@/features/packs/mobileCssCarouselFocusRect";
import "./MobileCssCarousel.css";

const MOBILE_CTA_QUERY = "(max-width: 980px)";
/** Match user ask / CoverFlow feel — yaw only on active pack art + live video. */
const PACK_TILT_MAX_YAW_DEG = 25;
/** Lower = more sensitive (smaller phone tilt → full yaw). Was 42 → 28. */
const PACK_TILT_GAMMA_RANGE = 16;
const PACK_TILT_LERP = 0.05;
/** Influencer stage backdrop — yaw → X, pitch → Y. */
const BACKDROP_TILT_MAX_X_PX = 36;
const BACKDROP_TILT_MAX_Y_PX = 28;
const BACKDROP_TILT_GAMMA_RANGE = 28;
const BACKDROP_TILT_BETA_RANGE = 36;

const BUY_PACK_CTA_SIZE_MOBILE = {
  width: 159,
  height: 60,
  strokeWidth: 2,
};

/** Match theme card shrink (~20%); keep CSS --play-cta-scale in sync. */
const PLAY_MOTION_CTA_SCALE = 0.8;

/** Matches MobileCssCarousel.css dual-stack opacity transition. */
const GLOW_FADE_MS = 640;
const DEFAULT_GLOW = "oklch(0.798 0.104 207.84)";

type GlowPhase = "idle" | "prep" | "fading";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function glowColorForItem(item: Iteration | undefined) {
  return (
    item?.backgroundColor ||
    item?.overlayColorEnd ||
    item?.overlayColorStart ||
    DEFAULT_GLOW
  );
}

function indexForSelectedId(
  list: Iteration[],
  selectedId: string | null | undefined,
) {
  if (!selectedId) return 0;
  const index = list.findIndex((item) => item.id === selectedId);
  return index >= 0 ? index : 0;
}

function PackGlowStacks({
  baseColor,
  nextColor,
}: {
  baseColor: string;
  nextColor: string;
}) {
  return (
    <>
      <div
        className="packs-glow-stack packs-glow-stack--base"
        aria-hidden="true"
        style={{ ["--overlay-gradient-color-end" as string]: baseColor }}
      >
        <div className="packs-circle packs-circle--bloom" />
        <div className="packs-circle packs-circle--core" />
      </div>
      <div
        className="packs-glow-stack packs-glow-stack--next"
        aria-hidden="true"
        style={{ ["--overlay-gradient-color-end" as string]: nextColor }}
      >
        <div className="packs-circle packs-circle--bloom" />
        <div className="packs-circle packs-circle--core" />
      </div>
    </>
  );
}

function PackSlideHud({
  item,
  active,
  pocketed,
  buyConfirmOpen,
  buyConfirmLeaving,
  buyQuantity,
  confirmingAdd,
  slideCta = "buy",
  freePlayMode = false,
  lockStatus = null,
  notForSale = false,
  onToggleBuyConfirm,
  onCloseBuyConfirm,
  onConfirmBuy,
  onBuyQuantityChange,
  onAddToPocket,
  onBuyConfirmLeaveEnd,
  onConfirmingAddEnd,
  onView,
  onUnlock,
}: {
  item: Iteration;
  active: boolean;
  pocketed: boolean;
  buyConfirmOpen: boolean;
  buyConfirmLeaving: boolean;
  buyQuantity: number;
  confirmingAdd: boolean;
  slideCta?: "buy" | "view" | "play";
  /** Theme Free Play toggle on — CTA says Free Play (no ◆ price) for every motion. */
  freePlayMode?: boolean;
  /** Board lock for this motion; null skips banner + Unlock. */
  lockStatus?: "locked" | "unlocked" | null;
  /** Locked, and a first play is no longer sold. Hide Unlock; do not show a price. */
  notForSale?: boolean;
  onToggleBuyConfirm: () => void;
  onCloseBuyConfirm: () => void;
  onConfirmBuy: (quantity: number) => void;
  onBuyQuantityChange: (quantity: number) => void;
  onAddToPocket: () => void;
  onBuyConfirmLeaveEnd: () => void;
  onConfirmingAddEnd: () => void;
  onView?: (item: Iteration) => void;
  onUnlock?: (item: Iteration) => void;
}) {
  const locked = lockStatus === "locked";
  // Mount hidden, then flip is-visible after paint so CSS entrance transitions run.
  const [revealed, setRevealed] = useState(false);
  const [playCtaEl, setPlayCtaEl] = useState<HTMLDivElement | null>(null);
  const [playConfirm, setPlayConfirm] = useState(false);
  const [playConfirmLeaving, setPlayConfirmLeaving] = useState(false);
  const pendingPlayRef = useRef(false);
  const playOpenedAtRef = useRef(0);
  const playCost = Math.round(item.price ?? 0);
  const [cssPlayCta, setCssPlayCta] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia(MOBILE_CTA_QUERY).matches
      : false,
  );
  const gradWrapRef = useMcpCtaGradMotion(cssPlayCta);
  const motionIcon = 14; /* match --text-body Play Motion type */

  useEffect(() => {
    const media = window.matchMedia(MOBILE_CTA_QUERY);
    const sync = () => setCssPlayCta(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!active) {
      setRevealed(false);
      setPlayConfirm(false);
      setPlayConfirmLeaving(false);
      pendingPlayRef.current = false;
      return;
    }
    if (prefersReducedMotion()) {
      setRevealed(true);
      return;
    }
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setRevealed(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [active, item.id]);

  return (
    <div
      className={`coverflow-active-stack coverflow-active-stack--html mobile-css-carousel__hud swiper-no-swiping${
        revealed ? " is-visible" : ""
      }`}
      aria-hidden={!revealed}
    >
      <div
        className={`coverflow-buy-pack-cta${
          confirmingAdd ? " is-confirming" : ""
        }${buyConfirmOpen || buyConfirmLeaving ? " is-buy-confirm-open" : ""}`}
        onAnimationEnd={(event) => {
          if (event.animationName !== "coverflow-buy-cta-confirm") return;
          onConfirmingAddEnd();
        }}
      >
        <div className="coverflow-buy-pack-cta__primary">
          {slideCta === "play" && locked && notForSale ? null : slideCta === "play" && locked ? (
            <div className="coverflow-compact-play-cta">
              <CtaButton
                {...ctaButtonPropsFromTemplate("squircleCTA")}
                width={Math.round(210 * PLAY_MOTION_CTA_SCALE)}
                height={Math.round(56 * PLAY_MOTION_CTA_SCALE)}
                strokeWidth={1}
                label="Unlock"
                costAmount={null}
                cornerRadius={999}
                tabIndex={revealed ? 0 : -1}
                aria-label={`Unlock ${item.packName || item.name}`}
                className="coverflow-buy-pack-cta__button"
                onClick={(event) => {
                  event.stopPropagation();
                  onUnlock?.(item);
                }}
              />
            </div>
          ) : slideCta === "play" ? (
            <div
              ref={setPlayCtaEl}
              className={[
                "coverflow-compact-play-cta",
                freePlayMode ? "is-free-play-owned" : "",
                cssPlayCta ? "is-css" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {cssPlayCta ? (
                <div ref={gradWrapRef} className="mcp-photo-play-cta-css-wrap">
                  <button
                    type="button"
                    className="mcp-photo-play-cta-css mcp-photo-play-cta-css--motion coverflow-buy-pack-cta__button"
                    tabIndex={revealed ? 0 : -1}
                    aria-label={
                      freePlayMode
                        ? `Free Play ${item.packName || item.name}`
                        : `Play Motion ${item.packName || item.name} for ${playCost} diamonds`
                    }
                    aria-expanded={
                      freePlayMode
                        ? undefined
                        : playConfirm || playConfirmLeaving
                    }
                    onClick={(event) => {
                      event.stopPropagation();
                      if (freePlayMode) {
                        onView?.(item);
                        return;
                      }
                      if (playConfirmLeaving) return;
                      if (playConfirm) {
                        if (Date.now() - playOpenedAtRef.current < 450) return;
                        pendingPlayRef.current = false;
                        setPlayConfirmLeaving(true);
                        return;
                      }
                      playOpenedAtRef.current = Date.now();
                      setPlayConfirm(true);
                    }}
                  >
                    {freePlayMode ? (
                      <>
                        <span className="mcp-photo-play-cta-css__label">
                          Free Play
                        </span>
                        <Play
                          className="mcp-photo-play-cta-css__play"
                          size={motionIcon}
                          strokeWidth={2.4}
                          fill="currentColor"
                          aria-hidden
                        />
                      </>
                    ) : (
                      <>
                        <DiamondLottie
                          className="mcp-photo-play-cta-css__diamond"
                          size={motionIcon}
                          aria-hidden
                        />
                        <span className="mcp-photo-play-cta-css__price">
                          {playCost}
                        </span>
                        <span className="mcp-photo-play-cta-css__label">
                          Play Motion
                        </span>
                        <Play
                          className="mcp-photo-play-cta-css__play"
                          size={motionIcon}
                          strokeWidth={2.4}
                          fill="currentColor"
                          aria-hidden
                        />
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <CtaButton
                  {...ctaButtonPropsFromTemplate("squircleCTA")}
                  width={Math.round(210 * PLAY_MOTION_CTA_SCALE)}
                  height={Math.round(56 * PLAY_MOTION_CTA_SCALE)}
                  strokeWidth={1}
                  label=""
                  leadingIcon={
                    freePlayMode ? (
                      <>
                        <span className="coverflow-compact-play-cta__label">
                          Free Play
                        </span>
                        <Play
                          className="coverflow-compact-play-cta__triangle"
                          size={motionIcon}
                          strokeWidth={2.4}
                          fill="currentColor"
                          aria-hidden
                        />
                      </>
                    ) : (
                      <>
                        <DiamondLottie
                          className="coverflow-compact-play-cta__diamond"
                          size={motionIcon}
                          aria-hidden
                        />
                        <span className="coverflow-compact-play-cta__price">
                          {playCost}
                        </span>
                        <span className="coverflow-compact-play-cta__label">
                          Play Motion
                        </span>
                        <Play
                          className="coverflow-compact-play-cta__triangle"
                          size={motionIcon}
                          strokeWidth={2.4}
                          fill="currentColor"
                          aria-hidden
                        />
                      </>
                    )
                  }
                  costAmount={null}
                  cornerRadius={999}
                  tabIndex={revealed ? 0 : -1}
                  aria-label={
                    freePlayMode
                      ? `Free Play ${item.packName || item.name}`
                      : `Play Motion ${item.packName || item.name} for ${playCost} diamonds`
                  }
                  aria-expanded={
                    freePlayMode
                      ? undefined
                      : playConfirm || playConfirmLeaving
                  }
                  className="coverflow-buy-pack-cta__button"
                  onClick={(event) => {
                    event.stopPropagation();
                    if (freePlayMode) {
                      onView?.(item);
                      return;
                    }
                    if (playConfirmLeaving) return;
                    if (playConfirm) {
                      if (Date.now() - playOpenedAtRef.current < 450) return;
                      pendingPlayRef.current = false;
                      setPlayConfirmLeaving(true);
                      return;
                    }
                    playOpenedAtRef.current = Date.now();
                    setPlayConfirm(true);
                  }}
                />
              )}
              {!freePlayMode &&
              (playConfirm || playConfirmLeaving) &&
              playCtaEl ? (
                <PlayConfirm
                  anchor={playCtaEl}
                  playCost={playCost}
                  label="Play Motion Card?"
                  leaving={playConfirmLeaving}
                  onCancel={() => {
                    pendingPlayRef.current = false;
                    setPlayConfirmLeaving(true);
                  }}
                  onConfirm={() => {
                    pendingPlayRef.current = true;
                    setPlayConfirmLeaving(true);
                  }}
                  onLeaveEnd={() => {
                    const play = pendingPlayRef.current;
                    pendingPlayRef.current = false;
                    setPlayConfirm(false);
                    setPlayConfirmLeaving(false);
                    if (play) onView?.(item);
                  }}
                />
              ) : null}
            </div>
          ) : cssPlayCta ? (
            <div
              ref={gradWrapRef}
              className="mcp-photo-play-cta-css-wrap mcp-photo-play-cta-css-wrap--slider"
            >
              <button
                type="button"
                className="mcp-photo-play-cta-css mcp-photo-play-cta-css--slider coverflow-buy-pack-cta__button"
                tabIndex={revealed ? 0 : -1}
                aria-label={
                  slideCta === "view"
                    ? `View Theme ${item.packName || item.name}`
                    : `Buy Pack ${item.packName || item.name} for ${Math.round(
                        (item.price ?? 0) *
                          (buyConfirmOpen || buyConfirmLeaving
                            ? buyQuantity
                            : 1),
                      )} diamonds`
                }
                aria-expanded={
                  slideCta === "buy"
                    ? buyConfirmOpen || buyConfirmLeaving
                    : undefined
                }
                aria-controls={
                  slideCta === "buy"
                    ? `coverflow-buy-confirm-${item.id}`
                    : undefined
                }
                onClick={(event) => {
                  event.stopPropagation();
                  if (slideCta === "view") {
                    onView?.(item);
                    return;
                  }
                  onToggleBuyConfirm();
                }}
              >
                <span className="mcp-photo-play-cta-css__label">
                  {slideCta === "view" ? "View Theme" : "Buy Pack"}
                </span>
                {slideCta === "buy" ? (
                  <span className="mcp-photo-play-cta-css__cost">
                    <span className="mcp-photo-play-cta-css__price">
                      {Math.round(
                        (item.price ?? 0) *
                          (buyConfirmOpen || buyConfirmLeaving
                            ? buyQuantity
                            : 1),
                      )}
                    </span>
                    <DiamondLottie
                      className="mcp-photo-play-cta-css__diamond"
                      size={16}
                      aria-hidden
                    />
                  </span>
                ) : null}
              </button>
            </div>
          ) : (
            <CtaButton
              {...ctaButtonPropsFromTemplate("squircleCTA")}
              {...BUY_PACK_CTA_SIZE_MOBILE}
              cornerRadius={12} /* 0.75rem */
              // Force red squircle plate (coverflow used to pin gold hex chrome).
              auroraBaseColor="#42001b"
              auroraColorStops={["#aa3c6b", "#ea2e89", "#42001b", "#933e4c"]}
              auroraRotation={45}
              glowColors={["#aa085f", "#e00083", "#eb6a00"]}
              glowColor="326 90 30"
              strokeColor="rgba(170, 8, 95, 0.42)"
              labelColor="#ffe0e8"
              auroraPaused
              glowAlwaysOn={false}
              glowOuterBloom="off"
              costIconAnimated={false}
              label={slideCta === "view" ? "View Theme" : "Buy Pack"}
              costAmount={
                slideCta === "buy"
                  ? String(
                      Math.round(
                        (item.price ?? 0) *
                          (buyConfirmOpen || buyConfirmLeaving
                            ? buyQuantity
                            : 1),
                      ),
                    )
                  : null
              }
              style={{ ["--cta-aurora-angle" as string]: "45deg" }}
              className="coverflow-buy-pack-cta__button"
              tabIndex={revealed ? 0 : -1}
              aria-expanded={
                slideCta === "buy"
                  ? buyConfirmOpen || buyConfirmLeaving
                  : undefined
              }
              aria-controls={
                slideCta === "buy"
                  ? `coverflow-buy-confirm-${item.id}`
                  : undefined
              }
              onClick={(event) => {
                event.stopPropagation();
                if (slideCta === "view") {
                  onView?.(item);
                  return;
                }
                onToggleBuyConfirm();
              }}
            />
          )}
          {slideCta === "buy" && (buyConfirmOpen || buyConfirmLeaving) ? (
            <CoverflowBuyConfirm
              id={`coverflow-buy-confirm-${item.id}`}
              leaving={buyConfirmLeaving}
              quantity={buyQuantity}
              onQuantityChange={onBuyQuantityChange}
              onCancel={onCloseBuyConfirm}
              onConfirm={onConfirmBuy}
              onLeaveEnd={onBuyConfirmLeaveEnd}
              onAddToPocket={onAddToPocket}
              pocketDisabled={pocketed}
              pocketLabel={pocketed ? "In Pocket" : "Add to Pocket"}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CompactPlayButton({
  item,
  onPlay,
}: {
  item: Iteration;
  onPlay: (item: Iteration) => void;
}) {
  const [cssCta, setCssCta] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia(MOBILE_CTA_QUERY).matches
      : false,
  );
  const gradWrapRef = useMcpCtaGradMotion(cssCta);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_CTA_QUERY);
    const sync = () => setCssCta(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return (
    <div
      className={[
        "mobile-css-carousel__play",
        "coverflow-play-only-cta",
        cssCta ? "is-css" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {cssCta ? (
        <div ref={gradWrapRef} className="mcp-photo-play-cta-css-wrap">
          <button
            type="button"
            className="mcp-photo-play-cta-css mcp-photo-play-cta-css--play-only"
            aria-label={`Play ${item.packName || item.name}`}
            onClick={(event) => {
              event.stopPropagation();
              onPlay(item);
            }}
          >
            <Play
              className="mcp-photo-play-cta-css__play"
              size={11}
              strokeWidth={2.4}
              fill="currentColor"
              aria-hidden
            />
            <span className="mcp-photo-play-cta-css__label">Play</span>
          </button>
        </div>
      ) : (
        <CtaButton
          {...ctaButtonPropsFromTemplate("squircleCTA")}
          fillParent
          strokeWidth={1}
          cornerRadius={999}
          auroraBaseColor="#42001b"
          auroraColorStops={["#aa3c6b", "#ea2e89", "#42001b", "#933e4c"]}
          glowColors={["#aa085f", "#e00083", "#eb6a00"]}
          glowColor="326 90 30"
          strokeColor="rgba(170, 8, 95, 0.42)"
          labelColor="#ffe0e8"
          glowOuterBloom="off"
          auroraPaused
          label="Play"
          leadingIcon={
            <Play
              className="motion-card-play-cta__triangle"
              size={11}
              strokeWidth={2.4}
              fill="currentColor"
              aria-hidden
            />
          }
          costAmount={null}
          aria-label={`Play ${item.packName || item.name}`}
          onClick={(event) => {
            event.stopPropagation();
            onPlay(item);
          }}
        />
      )}
    </div>
  );
}

export function MobileCssCarousel({
  items,
  onReady,
  onBuy,
  onAddToPocket,
  onFocusChange,
  onSelect,
  onView,
  onPlayTimes,
  buyDisabled = false,
  influencerBackdrop = false,
  selectedId = null,
  compact = false,
  flat = false,
  stageBackdropBase,
  stageBackdropSrc,
  stageBackdropSrc2x,
  stageBackdropLabel,
  slideCta = "buy",
  viewCssTone = "black",
  freePlayMode = false,
  ownedFreePlayIds = null,
  lockedMotionIds = null,
  notForSaleMotionIds = null,
  motionTheme = "police",
  onUnlock,
  dockLeading = null,
  dockTrailing = null,
  seasonsOpen = false,
  onPlayMenuOpen,
}: {
  items: Iteration[];
  onReady?: () => void;
  /** Home / purchase buy path. When omitted, confirm only closes (playground). */
  onBuy?: (item: Iteration, quantity?: number) => void;
  /** Home pocket path. When omitted, adds directly to the pack cart. */
  onAddToPocket?: (item: Iteration) => void;
  onFocusChange?: (item: Iteration | null) => void;
  /** Flat View Theme / Play plate tone. Default black (profile). */
  viewCssTone?: "default" | "black" | "red" | "gold" | "purple";
  /** Profile coverflow: View Now instead of Buy Pack. */
  onView?: (item: Iteration) => void;
  /** Flat Play Now chooser — 1× / 6×. Falls back to onView when omitted. */
  onPlayTimes?: (item: Iteration, times: 1 | 6) => void;
  /** Compact resume strip: tap active pack (or play) instead of Buy Pack. */
  onSelect?: (item: Iteration) => void;
  buyDisabled?: boolean;
  /** Stage backdrop from influencer API cover/swipe poster. */
  influencerBackdrop?: boolean;
  /** Jump swiper to this pack id when set from outside (status pager). */
  selectedId?: string | null;
  /** Fit a parent panel: no buy HUD, no dim overlay, scaled coverflow. */
  compact?: boolean;
  /** Flat slide carousel (no coverflow 3D) — profile glass cards. */
  flat?: boolean;
  /** Profile charcoal art base (no extension) — fixed behind the slider, not in the track. */
  stageBackdropBase?: string;
  /** API charcoal bust URL (1x). Wins over stageBackdropBase when set. */
  stageBackdropSrc?: string;
  /** API charcoal bust URL (2x). */
  stageBackdropSrc2x?: string;
  /** Influencer name under the charcoal bust. */
  stageBackdropLabel?: string;
  /** Profile / theme: View Now or Play on the active slide instead of Buy Pack. */
  slideCta?: "buy" | "view" | "play";
  /** Optional control left of the shared Play / View glass plate (e.g. ProgressAvatar). */
  dockLeading?: ReactNode;
  /** Optional control right of the shared Play / View glass plate. */
  dockTrailing?: ReactNode;
  /** Parent seasons drawer open — closes the play chooser so only one menu shows. */
  seasonsOpen?: boolean;
  /** Fired when Play Now opens the 1×/6× chooser — parent should collapse seasons. */
  onPlayMenuOpen?: () => void;
  /**
   * Theme Free Play toggle — CTA says Free Play for every motion while on.
   * Pink owned ring still uses ownedFreePlayIds (unlocked only).
   */
  freePlayMode?: boolean;
  /** Unlocked motions — pink ring while Free Play is on. */
  ownedFreePlayIds?: ReadonlySet<string> | null;
  /**
   * Theme board lock set. `null` = no board yet (skip lock UI).
   * Ids in the set render Locked + Unlock; others get Unlocked.
   */
  lockedMotionIds?: ReadonlySet<string> | null;
  /** Locked motions that are not a first-play purchase. Unlock stays hidden. */
  notForSaleMotionIds?: ReadonlySet<string> | null;
  /** Theme tease copy/tint for locked slides (nurse → HANDLE WITH CARE, …). */
  motionTheme?: MotionCardTheme;
  /** Locked motion Unlock CTA — usually Buy Packs. */
  onUnlock?: (item: Iteration) => void;
}) {
  const useCoverflow = !compact && !flat;
  const swiperRef = useRef<SwiperClass | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const stageNameRef = useRef<HTMLParagraphElement | null>(null);
  const onReadyRef = useRef(onReady);
  const onBuyRef = useRef(onBuy);
  const onAddToPocketRef = useRef(onAddToPocket);
  const onFocusChangeRef = useRef(onFocusChange);
  const onSelectRef = useRef(onSelect);
  const onViewRef = useRef(onView);
  const onPlayTimesRef = useRef(onPlayTimes);
  const onPlayMenuOpenRef = useRef(onPlayMenuOpen);
  const onUnlockRef = useRef(onUnlock);
  const lockedMotionIdsRef = useRef(lockedMotionIds);
  const buyDisabledRef = useRef(buyDisabled);
  const readySent = useRef(false);
  const [activeIndex, setActiveIndex] = useState(() =>
    indexForSelectedId(items, selectedId),
  );
  const activeIndexRef = useRef(indexForSelectedId(items, selectedId));
  const holdingRef = useRef(false);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const focusRef = useRef<HTMLDivElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const parkedRef = useRef(true);
  const [hudActive, setHudActive] = useState(false);
  const pageVisibleRef = useRef(
    typeof document === "undefined" ? true : document.visibilityState === "visible",
  );
  const heroVisibleRef = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [pocketTick, setPocketTick] = useState(0);
  const [buyConfirmOpen, setBuyConfirmOpen] = useState(false);
  const [buyConfirmLeaving, setBuyConfirmLeaving] = useState(false);
  const [playMenuOpen, setPlayMenuOpen] = useState(false);
  /** Spring recess / restore on Play Now while the 1×/6× menu is up. */
  const [playCtaMotion, setPlayCtaMotion] = useState<
    "idle" | "recess" | "restore"
  >("idle");
  const badgeDebug = useBadgeDebug();
  const badgeFx = badgeDebug.enabled
    ? badgeDebug.fx
    : BADGE_FX_DEFAULTS;
  const playMenuId = "mobile-css-carousel-play-menu";
  const playMorph = useSeasonsMorph(playMenuOpen, {
    // Title first, then 1× / 6× — document order drives the stagger.
    itemSelector:
      ".mobile-css-carousel__play-menu-close, .mobile-css-carousel__play-menu-title, .mobile-css-carousel__play-menu-opt",
    labelSelector: null,
  });
  const [buyQuantity, setBuyQuantity] = useState(1);
  const [confirmingAdd, setConfirmingAdd] = useState(false);
  const buyConfirmOpenRef = useRef(false);
  const buyConfirmLeavingRef = useRef(false);
  const buyQuantityRef = useRef(1);
  const initialGlow = glowColorForItem(items[0]);
  const [baseGlow, setBaseGlow] = useState(initialGlow);
  const [nextGlow, setNextGlow] = useState(initialGlow);
  const [glowPhase, setGlowPhase] = useState<GlowPhase>("idle");
  const glowTargetRef = useRef(initialGlow);
  const glowPhaseRef = useRef<GlowPhase>("idle");
  const baseGlowRef = useRef(initialGlow);
  const nextGlowRef = useRef(initialGlow);
  const glowFadeTimerRef = useRef(0);
  const glowRafRef = useRef(0);
  onReadyRef.current = onReady;
  onBuyRef.current = onBuy;
  onAddToPocketRef.current = onAddToPocket;
  onFocusChangeRef.current = onFocusChange;
  onSelectRef.current = onSelect;
  onViewRef.current = onView;
  onPlayTimesRef.current = onPlayTimes;
  onPlayMenuOpenRef.current = onPlayMenuOpen;
  onUnlockRef.current = onUnlock;
  lockedMotionIdsRef.current = lockedMotionIds;
  buyDisabledRef.current = buyDisabled;
  activeIndexRef.current = activeIndex;
  buyConfirmOpenRef.current = buyConfirmOpen;
  buyConfirmLeavingRef.current = buyConfirmLeaving;
  buyQuantityRef.current = buyQuantity;
  glowPhaseRef.current = glowPhase;
  baseGlowRef.current = baseGlow;
  nextGlowRef.current = nextGlow;

  useEffect(() => {
    onFocusChangeRef.current?.(items[activeIndex] ?? null);
  }, [activeIndex, items]);

  // External selection (status-pager) → jump carousel without long easing.
  // Duration 0 avoids stacking transitions that freeze the main thread while scrubbing.
  useEffect(() => {
    if (!selectedId) return;
    // Arrow-hold owns the index; don't snap back mid-hold (coverflow end bounce).
    if (holdingRef.current) return;
    const index = items.findIndex((item) => item.id === selectedId);
    if (index < 0) return;
    if (index === activeIndexRef.current) return;
    const swiper = swiperRef.current;
    if (!swiper) return;
    swiper.slideTo(index, 0);
  }, [selectedId, items]);

  const clearGlowTimers = useCallback(() => {
    window.clearTimeout(glowFadeTimerRef.current);
    window.cancelAnimationFrame(glowRafRef.current);
    glowFadeTimerRef.current = 0;
    glowRafRef.current = 0;
  }, []);

  const snapGlow = useCallback(
    (color: string) => {
      clearGlowTimers();
      glowTargetRef.current = color;
      glowPhaseRef.current = "idle";
      baseGlowRef.current = color;
      nextGlowRef.current = color;
      setBaseGlow(color);
      setNextGlow(color);
      setGlowPhase("idle");
    },
    [clearGlowTimers],
  );

  const fadeGlowTo = useCallback(
    (color: string) => {
      if (compact) return;
      if (prefersReducedMotion()) {
        snapGlow(color);
        return;
      }

      const phase = glowPhaseRef.current;
      if (color === glowTargetRef.current && phase !== "idle") return;
      if (color === baseGlowRef.current && phase === "idle") return;

      clearGlowTimers();

      // Mid-crossfade: lock in the incoming color as the new base, then restart.
      if (phase === "fading") {
        const locked = nextGlowRef.current;
        baseGlowRef.current = locked;
        setBaseGlow(locked);
      }

      glowTargetRef.current = color;
      nextGlowRef.current = color;
      setNextGlow(color);
      glowPhaseRef.current = "prep";
      setGlowPhase("prep");

      // Double rAF so the next stack paints at opacity 0 before fading in.
      glowRafRef.current = window.requestAnimationFrame(() => {
        glowRafRef.current = window.requestAnimationFrame(() => {
          if (glowTargetRef.current !== color) return;
          glowPhaseRef.current = "fading";
          setGlowPhase("fading");
          glowFadeTimerRef.current = window.setTimeout(() => {
            if (glowTargetRef.current !== color) return;
            baseGlowRef.current = color;
            nextGlowRef.current = color;
            glowPhaseRef.current = "idle";
            setBaseGlow(color);
            setNextGlow(color);
            setGlowPhase("idle");
            glowFadeTimerRef.current = 0;
          }, GLOW_FADE_MS);
        });
      });
    },
    [clearGlowTimers, compact, snapGlow],
  );

  function closeBuyConfirm() {
    // Already closed or mid-leave — don't restart leave/enter.
    if (!buyConfirmOpenRef.current) return;
    buyConfirmOpenRef.current = false;
    setBuyConfirmOpen(false);
    const leaving = !prefersReducedMotion();
    buyConfirmLeavingRef.current = leaving;
    setBuyConfirmLeaving(leaving);
  }

  function openBuyConfirm() {
    if (buyDisabledRef.current) return;
    if (buyConfirmOpenRef.current || buyConfirmLeavingRef.current) return;
    buyConfirmLeavingRef.current = false;
    buyConfirmOpenRef.current = true;
    buyQuantityRef.current = 1;
    setBuyQuantity(1);
    setBuyConfirmLeaving(false);
    setBuyConfirmOpen(true);
  }

  function toggleBuyConfirm() {
    if (buyDisabledRef.current) return;
    if (buyConfirmOpenRef.current) closeBuyConfirm();
    else openBuyConfirm();
  }

  function confirmActiveBuy(quantity = buyQuantityRef.current) {
    if (buyDisabledRef.current) return;
    const item = items[activeIndexRef.current];
    closeBuyConfirm();
    if (item) onBuyRef.current?.(item, quantity);
  }

  function addActiveToPocket() {
    const item = items[activeIndexRef.current];
    if (!item) return;
    if (isPackInCart(item.id, item.characterId)) return;
    if (!prefersReducedMotion()) setConfirmingAdd(true);
    const external = onAddToPocketRef.current;
    if (external) {
      external(item);
      return;
    }
    addPackToCart({
      packId: item.id,
      packName: item.packName || item.name,
      creator: item.girlName,
      characterId: item.characterId,
      price: item.price,
      videoUrl: item.videoUrl,
      packNumber: item.packNumber,
      flagEmoji: item.flagEmoji,
      flagSvgUrl: item.flagSvgUrl,
      city: item.city,
      country: item.country,
      overlayColorStart: item.overlayColorStart,
      overlayColorEnd: item.overlayColorEnd,
      backgroundColor: item.backgroundColor,
    });
  }

  const activeSurfaceReady = useCallback(() => {
    const item = items[activeIndex];
    // Poster is enough for first paint — don't block the page on a decoder.
    if (item?.posterUrl) return true;
    if (!item?.videoUrl) return true;
    return false;
  }, [activeIndex, items]);

  const neighborOnScreen = useCallback((swiper: SwiperClass) => {
    const next = swiper.slides[swiper.activeIndex + 1] as HTMLElement | undefined;
    if (!next) return true;
    const rect = next.getBoundingClientRect();
    return rect.left < window.innerWidth - 8 && rect.right > 8;
  }, []);

  const markReady = useCallback(
    (swiper: SwiperClass) => {
      if (readySent.current) return;
      if (!neighborOnScreen(swiper) || !activeSurfaceReady()) return;
      readySent.current = true;
      onReadyRef.current?.();
    },
    [activeSurfaceReady, neighborOnScreen],
  );

  const applySlideDim = useCallback((swiper: SwiperClass) => {
    swiper.slides.forEach((slide) => {
      const t = Math.min(1, Math.abs(slide.progress ?? 0));
      const eased = t * t * (3 - 2 * t);
      // Compact fades pack art via opacity; coverflow uses a black overlay.
      // Play sits outside the pack so it stays fully opaque while sliding.
      slide.style.setProperty(
        "--slide-dim",
        String((compact ? 0.45 : 0.5) * eased),
      );
      // Flat profile: side peeks dim + scale; active centers at full.
      if (flat) {
        slide.style.setProperty(
          "--slide-scale",
          String(1 - 0.15 * eased),
        );
        slide.style.setProperty(
          "--slide-brightness",
          String(1 - 0.3 * eased),
        );
      }
    });
  }, [compact, flat]);

  /** Kill leftover coverflow rotate/scale if a prior effect left inline 3D styles. */
  const flattenSlideTransforms = useCallback(
    (swiper: SwiperClass) => {
      if (!flat) return;
      swiper.el.classList.remove("swiper-3d", "swiper-coverflow");
      swiper.wrapperEl?.classList.remove("swiper-3d");
      for (const slide of swiper.slides) {
        const el = slide as HTMLElement;
        const transform = el.style.transform || "";
        if (!transform || transform === "none") continue;
        if (!/rotate|scale\(|matrix3d/i.test(transform)) continue;
        el.style.transform = "none";
        el.style.zIndex = "";
      }
    },
    [flat],
  );

  const syncLiveClass = useCallback(() => {
    const live =
      !parkedRef.current &&
      Boolean(focusRef.current?.classList.contains("is-ready"));
    stageRef.current?.classList.toggle("is-live-video", live);
  }, []);

  const setPackTiltYaw = useCallback((deg: number) => {
    stageRef.current?.style.setProperty(
      "--mobile-pack-tilt-yaw",
      `${deg.toFixed(2)}deg`,
    );
  }, []);

  const setBackdropTilt = useCallback((xPx: number, yPx: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty("--influencer-backdrop-tilt-x", `${xPx.toFixed(2)}px`);
    stage.style.setProperty("--influencer-backdrop-tilt-y", `${yPx.toFixed(2)}px`);
  }, []);

  const setParked = useCallback((next: boolean) => {
    parkedRef.current = next;
    focusRef.current?.classList.toggle("is-parked", next);
    if (next) setPackTiltYaw(0);
    if (!compact) setHudActive(!next);
    syncLiveClass();
  }, [compact, setPackTiltYaw, syncLiveClass]);

  // Profile tilt → pack yaw + influencer backdrop X/Y (Buy Pack HUD stays flat).
  const motion = useMotionOptional();
  const packTiltOn = Boolean(
    motion?.enabled && motion.permission === "granted",
  );
  useEffect(() => {
    if (
      !packTiltOn ||
      !motion ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setPackTiltYaw(0);
      setBackdropTilt(0, 0);
      return;
    }
    let yaw = 0;
    let backdropX = 0;
    let backdropY = 0;
    return motion.subscribe((sample) => {
      if (!sample.hasSample) return;

      const yawNorm = Math.max(
        -1,
        Math.min(1, sample.gamma / BACKDROP_TILT_GAMMA_RANGE),
      );
      const pitchNorm = Math.max(
        -1,
        Math.min(1, (sample.beta - 55) / BACKDROP_TILT_BETA_RANGE),
      );
      backdropX += (-yawNorm * BACKDROP_TILT_MAX_X_PX - backdropX) * PACK_TILT_LERP;
      backdropY += (-pitchNorm * BACKDROP_TILT_MAX_Y_PX - backdropY) * PACK_TILT_LERP;
      setBackdropTilt(backdropX, backdropY);

      if (parkedRef.current) {
        if (yaw !== 0) {
          yaw = 0;
          setPackTiltYaw(0);
        }
        return;
      }
      const packNorm = Math.max(
        -1,
        Math.min(1, sample.gamma / PACK_TILT_GAMMA_RANGE),
      );
      const target = -packNorm * PACK_TILT_MAX_YAW_DEG;
      yaw += (target - yaw) * PACK_TILT_LERP;
      setPackTiltYaw(yaw);
    });
  }, [motion, packTiltOn, setBackdropTilt, setPackTiltYaw]);

  const layoutFocus = useCallback(() => {
    const shell = shellRef.current;
    const focus = focusRef.current;
    const swiper = swiperRef.current;
    if (!shell || !focus || !swiper) return;
    const slide = swiper.slides[swiper.activeIndex] as HTMLElement | undefined;
    const pack = slide?.querySelector<HTMLElement>(".mobile-css-carousel__pack");
    if (!pack) return;
    const shellRect = shell.getBoundingClientRect();
    const packRect = pack.getBoundingClientRect();
    // Skip mid-swipe transform snapshots (iOS ~40px / still-rotated AABB) — keep last good box.
    if (
      !shouldApplyFocusRect(
        packRect.height,
        pack.offsetHeight,
        0.55,
        packRect.width,
        pack.offsetWidth,
      )
    ) {
      return;
    }
    // Owned free-play ring is on the pack — inset so live video does not cover it.
    const inset = pack.classList.contains("is-owned-free-play") ? 2 : 0;
    focus.style.left = `${packRect.left - shellRect.left + inset}px`;
    focus.style.top = `${packRect.top - shellRect.top + inset}px`;
    focus.style.width = `${Math.max(0, packRect.width - inset * 2)}px`;
    focus.style.height = `${Math.max(0, packRect.height - inset * 2)}px`;
  }, []);

  const attachActiveVideo = useCallback(() => {
    const video = liveVideoRef.current;
    const focus = focusRef.current;
    if (!video) return;
    layoutFocus();
    if (!pageVisibleRef.current || !heroVisibleRef.current || parkedRef.current) {
      if (!pageVisibleRef.current || !heroVisibleRef.current) {
        releaseClaimedDecoder(video);
        focus?.classList.remove("is-ready");
        syncLiveClass();
      } else {
        try {
          video.pause();
        } catch {
          /* ignore */
        }
      }
      return;
    }
    const activeItem = itemsRef.current[activeIndexRef.current];
    const locked = Boolean(
      lockedMotionIdsRef.current?.has(activeItem?.id ?? ""),
    );
    // Locked motions stay on the desaturated still — no live trailer.
    if (locked) {
      releaseClaimedDecoder(video);
      focus?.classList.remove("is-ready");
      syncLiveClass();
      return;
    }
    const src = activeItem?.videoUrl?.trim() || "";
    if (!src) {
      releaseClaimedDecoder(video);
      focus?.classList.remove("is-ready");
      syncLiveClass();
      return;
    }
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    claimMediaDecoder(video, src);
    const focusH = focus?.offsetHeight ?? 0;
    // Keep hidden if layoutFocus skipped a mid-swipe tiny box (no size yet).
    if (video.readyState >= 2 && video.videoWidth > 1 && focusH >= 80) {
      focus?.classList.add("is-ready");
    } else {
      focus?.classList.remove("is-ready");
    }
    syncLiveClass();
    void video.play().catch(() => {});
  }, [layoutFocus, syncLiveClass]);

  // Board lock status can arrive after first paint — drop live trailer if locked.
  useEffect(() => {
    if (!pageVisibleRef.current || !heroVisibleRef.current) return;
    if (parkedRef.current) return;
    attachActiveVideo();
  }, [attachActiveVideo, lockedMotionIds]);

  // Seasons drawer wins — don't leave play chooser stacked on top.
  useEffect(() => {
    if (seasonsOpen) setPlayMenuOpen(false);
  }, [seasonsOpen]);

  // Play Now slot — keyed spring in both directions (open recess / close restore).
  useEffect(() => {
    if (playMenuOpen) {
      setPlayCtaMotion("recess");
      return;
    }
    setPlayCtaMotion((motion) => (motion === "recess" ? "restore" : motion));
  }, [playMenuOpen]);

  // Play 1× / 6× chooser — dismiss on outside tap or Escape.
  useEffect(() => {
    if (!playMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPlayMenuOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (playMorph.plateRef.current?.contains(target)) return;
      if (playMorph.buttonRef.current?.contains(target)) return;
      // Keep menu open while scrubbing badge FX debug sliders.
      if (
        target instanceof Element &&
        target.closest(".glass-badge-debug")
      ) {
        return;
      }
      setPlayMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, [playMenuOpen, playMorph.plateRef, playMorph.buttonRef]);

  const syncPlayback = useCallback(
    (next: number) => {
      activeIndexRef.current = next;
      setActiveIndex(next);
      buyConfirmOpenRef.current = false;
      buyConfirmLeavingRef.current = false;
      buyQuantityRef.current = 1;
      setBuyConfirmOpen(false);
      setBuyConfirmLeaving(false);
      setBuyQuantity(1);
      setPlayMenuOpen(false);
      fadeGlowTo(glowColorForItem(items[next]));
    },
    [fadeGlowTo, items],
  );

  useEffect(() => {
    return () => clearGlowTimers();
  }, [clearGlowTimers]);

  // Catalog swap / first paint — keep selected (or current) slide, not always 0.
  useEffect(() => {
    readySent.current = false;
    const preferredId =
      selectedIdRef.current ||
      itemsRef.current[activeIndexRef.current]?.id ||
      null;
    const next = indexForSelectedId(items, preferredId);
    activeIndexRef.current = next;
    setActiveIndex(next);
    if (!compact) snapGlow(glowColorForItem(items[next]));
    releaseClaimedDecoder(liveVideoRef.current);
    focusRef.current?.classList.remove("is-ready");
    syncLiveClass();
    const swiper = swiperRef.current;
    if (swiper && swiper.activeIndex !== next) {
      swiper.slideTo(next, 0);
    }
    if (swiper && pageVisibleRef.current && heroVisibleRef.current) {
      setParked(false);
      attachActiveVideo();
    }
  }, [attachActiveVideo, compact, items, setParked, snapGlow, syncLiveClass]);

  // Tab hide / bfcache: drop the decoder so iOS can reclaim page memory.
  useEffect(() => {
    function releaseDecoders() {
      pageVisibleRef.current = false;
      releaseClaimedDecoder(liveVideoRef.current);
      focusRef.current?.classList.remove("is-ready");
      syncLiveClass();
    }

    function restoreDecoders() {
      pageVisibleRef.current = true;
      if (!parkedRef.current) attachActiveVideo();
    }

    function onVisibility() {
      if (document.visibilityState === "hidden") releaseDecoders();
      else restoreDecoders();
    }

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", releaseDecoders);
    window.addEventListener("pageshow", restoreDecoders);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", releaseDecoders);
      window.removeEventListener("pageshow", restoreDecoders);
      releaseClaimedDecoder(liveVideoRef.current);
    };
  }, [attachActiveVideo, syncLiveClass]);

  // Drop the pack decoder when the page scroller hides the hero.
  useEffect(() => {
    const shell = shellRef.current;
    const scroller = shell?.closest<HTMLElement>("[data-page-scroll]");
    if (!shell || !scroller) return;
    let raf = 0;
    const sync = () => {
      raf = 0;
      const rect = shell.getBoundingClientRect();
      const root = scroller.getBoundingClientRect();
      const visibleH =
        Math.min(rect.bottom, root.bottom) - Math.max(rect.top, root.top);
      const visible = rect.height > 0 && visibleH / rect.height >= 0.35;
      if (heroVisibleRef.current === visible) return;
      heroVisibleRef.current = visible;
      if (visible) {
        // Swiper parks on init translate; unpark so the first pack plays on
        // scroll-in, not only after a swipe.
        if (pageVisibleRef.current) {
          setParked(false);
          attachActiveVideo();
        }
        return;
      }
      releaseClaimedDecoder(liveVideoRef.current);
      focusRef.current?.classList.remove("is-ready");
      syncLiveClass();
    };
    const queue = () => {
      if (!raf) raf = window.requestAnimationFrame(sync);
    };
    scroller.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue, { passive: true });
    sync();
    return () => {
      scroller.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [attachActiveVideo, setParked, syncLiveClass]);

  // Warm poster bitmaps before any pack video decoder starts.
  useEffect(() => {
    const warmers = items
      .map((item) => item.posterUrl)
      .filter((src): src is string => Boolean(src))
      .map((src) => {
        const img = new Image();
        img.decoding = "async";
        img.src = src;
        return img;
      });
    return () => {
      for (const img of warmers) img.src = "";
    };
  }, [items]);

  function onSwiper(swiper: SwiperClass) {
    swiperRef.current = swiper;
    const preferred = indexForSelectedId(
      itemsRef.current,
      selectedIdRef.current,
    );
    if (swiper.activeIndex !== preferred) {
      swiper.slideTo(preferred, 0);
    }
    syncPlayback(preferred);
    applySlideDim(swiper);
    flattenSlideTransforms(swiper);
    swiper.update();
    applySlideDim(swiper);
    flattenSlideTransforms(swiper);
    setParked(false);
    attachActiveVideo();
    markReady(swiper);
  }

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (readySent.current) return;
      readySent.current = true;
      onReadyRef.current?.();
    }, 2500);
    return () => window.clearTimeout(id);
  }, [items]);

  useEffect(() => {
    const swiper = swiperRef.current;
    if (swiper) markReady(swiper);
  }, [activeIndex, items, markReady]);

  /** Start at 26cqi, then shrink so long influencer names still fit one line. */
  const fitStageName = useCallback(() => {
    const el = stageNameRef.current;
    if (!el) return;
    el.style.fontSize = "";
    const maxPx = Number.parseFloat(getComputedStyle(el).fontSize) || 26;
    const minPx = Math.max(12, maxPx * 0.45);
    let size = maxPx;
    el.style.fontSize = `${size}px`;
    while (size > minPx && el.scrollWidth > el.clientWidth + 1) {
      size -= 0.5;
      el.style.fontSize = `${size}px`;
    }
  }, []);

  useLayoutEffect(() => {
    if (!flat || !stageBackdropLabel) return;
    fitStageName();
  }, [flat, stageBackdropLabel, fitStageName]);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      layoutFocus();
      fitStageName();
    });
    observer.observe(shell);
    const onResize = () => {
      layoutFocus();
      fitStageName();
    };
    window.addEventListener("resize", onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [layoutFocus, fitStageName]);

  // Free Play toggle adds/removes the pack ring without a slide change —
  // re-inset the live focus so video doesn't cover the stroke (or leave a gap).
  const activeOwnedFreePlay = Boolean(
    items[activeIndex] && ownedFreePlayIds?.has(items[activeIndex].id),
  );
  useLayoutEffect(() => {
    layoutFocus();
  }, [activeOwnedFreePlay, layoutFocus]);

  useEffect(() => {
    if (compact) return;
    return subscribeCart(() => setPocketTick((n) => n + 1));
  }, [compact]);

  useEffect(() => {
    if (!buyConfirmOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeBuyConfirm();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [buyConfirmOpen]);

  useEffect(() => {
    if (!buyConfirmLeaving) return;
    const timeout = window.setTimeout(() => {
      buyConfirmLeavingRef.current = false;
      setBuyConfirmLeaving(false);
    }, 400);
    return () => window.clearTimeout(timeout);
  }, [buyConfirmLeaving]);

  useEffect(() => {
    if (!confirmingAdd) return;
    const timeout = window.setTimeout(() => setConfirmingAdd(false), 300);
    return () => window.clearTimeout(timeout);
  }, [confirmingAdd]);

  // Coverflow 3D transforms break hit-testing; keep CTAs inside slides visually
  // and resolve taps by screen rect on the shell. Skip when the event already
  // landed on a real control — otherwise pointerup + click both toggle and the
  // confirm dialog open animation loops (open then immediate leave).
  function handleShellPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if (compact) return;
    const origin = event.target;
    if (
      origin instanceof Element &&
      origin.closest(
        ".cta-button, .coverflow-buy-pack-cta__button, .coverflow-buy-confirm, .coverflow-cart-remove-confirm, .coverflow-buy-confirm__pocket",
      )
    ) {
      return;
    }

    const swiper = swiperRef.current;
    if (!swiper) return;
    const active = swiper.slides[swiper.activeIndex] as HTMLElement | undefined;
    if (!active) return;
    const x = event.clientX;
    const y = event.clientY;
    const targets = active.querySelectorAll<HTMLElement>(
      ".coverflow-buy-confirm .is-confirm, .coverflow-buy-confirm .is-cancel, .coverflow-buy-pack-cta__button, .coverflow-buy-confirm__pocket",
    );
    for (const el of targets) {
      const r = el.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      event.preventDefault();
      event.stopPropagation();
      if (el.classList.contains("is-confirm")) {
        confirmActiveBuy();
        return;
      }
      if (el.classList.contains("is-cancel")) {
        closeBuyConfirm();
        return;
      }
      if (el.classList.contains("coverflow-buy-pack-cta__button")) {
        toggleBuyConfirm();
        return;
      }
      if (el.classList.contains("coverflow-buy-confirm__pocket")) {
        addActiveToPocket();
        return;
      }
    }
  }

  const holdStartedAt = useRef(0);
  const holdTarget = useRef(0);

  const holdSlideSpeed = () => {
    const t = Date.now() - holdStartedAt.current;
    // Coverflow needs a floor — speed 0 stacks 3D transitions and bounces at the ends.
    const min = useCoverflow ? 160 : 0;
    if (t < 80) return Math.max(min, 360);
    return Math.max(min, Math.round(300 - (t - 80) * 0.85));
  };

  const stepHold = (dir: -1 | 1) => {
    const swiper = swiperRef.current;
    if (!swiper) return;
    const last = itemsRef.current.length - 1;
    // Coverflow: one in-flight slide only, always from Swiper's real index.
    if (useCoverflow) {
      if (swiper.animating) return;
      const current = swiper.activeIndex;
      const dest = Math.max(0, Math.min(last, current + dir));
      if (dest === current) return;
      swiper.slideTo(dest, holdSlideSpeed());
      return;
    }
    const dest = Math.max(0, Math.min(last, holdTarget.current + dir));
    if (dest === holdTarget.current) return;
    holdTarget.current = dest;
    swiper.slideTo(dest, holdSlideSpeed());
  };

  const holdPrev = useHoldRepeat(() => stepHold(-1));
  const holdNext = useHoldRepeat(() => stepHold(1));

  const endArrowHold = (
    hold: ReturnType<typeof useHoldRepeat>,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => {
    holdingRef.current = false;
    hold.onPointerUp(event);
    // Don't unpark mid-coverflow — CTA would show on a tilted AABB then snap.
    // transitionEnd (or a settled pointerup) brings the HUD back.
    const swiper = swiperRef.current;
    if (swiper && !swiper.destroyed && swiper.animating) return;
    setParked(false);
    attachActiveVideo();
  };

  const bindArrowHold = (hold: ReturnType<typeof useHoldRepeat>) => ({
    ...hold,
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      holdStartedAt.current = Date.now();
      holdTarget.current =
        swiperRef.current?.activeIndex ?? activeIndexRef.current;
      holdingRef.current = true;
      setParked(true);
      hold.onPointerDown(event);
    },
    onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => {
      endArrowHold(hold, event);
    },
    onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => {
      endArrowHold(hold, event);
    },
  });

  /** Flat photo/video scratch: one tap = one slide. No hold-to-scroll. */
  const bindArrowStep = (dir: -1 | 1) => ({
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      const swiper = swiperRef.current;
      if (!swiper || swiper.destroyed) return;
      const last = itemsRef.current.length - 1;
      const current = swiper.activeIndex;
      const dest = Math.max(0, Math.min(last, current + dir));
      if (dest === current) return;
      swiper.slideTo(dest, 360);
    },
    onContextMenu: (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
    },
  });

  const arrowPrevBind = flat ? bindArrowStep(-1) : bindArrowHold(holdPrev);
  const arrowNextBind = flat ? bindArrowStep(1) : bindArrowHold(holdNext);

  const stageGlowClass = compact
    ? ""
    : glowPhase === "prep"
      ? " is-glow-prep"
      : glowPhase === "fading"
        ? " is-glow-fading"
        : "";

  const activeBackdropItem = items[activeIndex] ?? items[0];
  const activeBackdropUrl =
    activeBackdropItem?.backgroundImageUrl?.trim() ||
    activeBackdropItem?.posterUrl?.trim() ||
    "";

  return (
    <div
      ref={stageRef}
      className={`stage-packs mobile-css-carousel-stage${stageGlowClass}${
        influencerBackdrop ? " has-influencer-backdrop" : ""
      }${compact ? " is-compact" : ""}${flat ? " is-flat" : ""}${
        compact && items.length === 1 ? " is-single" : ""
      }${packTiltOn ? " is-motion-tilt" : ""}`}
    >
      {compact || flat ? null : influencerBackdrop ? (
        <div className="packs-influencer-backdrop" aria-hidden="true">
          {activeBackdropUrl ? (
            <img
              key={activeBackdropUrl}
              className="packs-influencer-backdrop__img"
              src={activeBackdropUrl}
              alt=""
              draggable={false}
            />
          ) : null}
          <div className="packs-influencer-backdrop__scrim" />
        </div>
      ) : (
        <PackGlowStacks baseColor={baseGlow} nextColor={nextGlow} />
      )}
      <div
        ref={shellRef}
        className={[
          "mobile-css-carousel-shell",
          items.length > 1 && activeIndex > 0 ? "has-fade-left" : "",
          items.length > 1 && activeIndex < items.length - 1
            ? "has-fade-right"
            : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onPointerUp={handleShellPointerUp}
      >
        {/* Fixed behind the track — does not scroll with slides. */}
        {flat && stageBackdropSrc ? (
          <picture
            className="mobile-css-carousel__stage-charcoal"
            aria-hidden="true"
          >
            <img
              src={stageBackdropSrc}
              srcSet={
                stageBackdropSrc2x
                  ? `${stageBackdropSrc} 1x, ${stageBackdropSrc2x} 2x`
                  : undefined
              }
              alt=""
              width={347}
              height={626}
              decoding="async"
              draggable={false}
            />
          </picture>
        ) : flat && stageBackdropBase ? (
          <picture
            className="mobile-css-carousel__stage-charcoal"
            aria-hidden="true"
          >
            <source
              type="image/jxl"
              srcSet={`${stageBackdropBase}@1x.jxl 1x, ${stageBackdropBase}@2x.jxl 2x`}
            />
            <source
              type="image/webp"
              srcSet={`${stageBackdropBase}@1x.webp 1x, ${stageBackdropBase}@2x.webp 2x`}
            />
            <img
              src={`${stageBackdropBase}@1x.webp`}
              srcSet={`${stageBackdropBase}@1x.webp 1x, ${stageBackdropBase}@2x.webp 2x`}
              alt=""
              width={347}
              height={626}
              decoding="async"
              draggable={false}
            />
          </picture>
        ) : null}
        {flat && stageBackdropLabel ? (
          <p ref={stageNameRef} className="mobile-css-carousel__stage-name">
            {stageBackdropLabel}
          </p>
        ) : null}
        <Swiper
          key={flat ? "flat" : compact ? "compact" : "coverflow"}
          className="mobile-css-carousel"
          modules={useCoverflow ? [EffectCoverflow] : []}
          effect={useCoverflow ? "coverflow" : "slide"}
          grabCursor
          centeredSlides={!compact}
          slidesPerView="auto"
          spaceBetween={compact ? 18 : flat ? 16 : -72}
          /* ~half (stage − slide) so ends clear the 84px chevrons and sit near center. */
          slidesOffsetBefore={compact && items.length > 1 ? 116 : 0}
          slidesOffsetAfter={compact && items.length > 1 ? 116 : 0}
          speed={720}
          resistanceRatio={0.85}
          /* Creator flat: only claim near-horizontal swipes (vertical = no-op). */
          {...(flat ? { touchAngle: 22 } : {})}
          watchSlidesProgress={useCoverflow || flat}
          {...(useCoverflow
            ? {
                coverflowEffect: {
                  rotate: 38,
                  stretch: -88,
                  depth: 80,
                  scale: 0.9,
                  modifier: 1,
                  slideShadows: false,
                },
              }
            : {})}
          initialSlide={indexForSelectedId(items, selectedId)}
          onSwiper={onSwiper}
          onProgress={(swiper) => {
            applySlideDim(swiper);
            flattenSlideTransforms(swiper);
          }}
          onSetTranslate={(swiper) => {
            applySlideDim(swiper);
            flattenSlideTransforms(swiper);
            markReady(swiper);
          }}
          onSlideChange={(swiper) => {
            if (swiper.activeIndex === activeIndexRef.current) return;
            // Drop the outgoing decoder before the next clip attaches.
            releaseClaimedDecoder(liveVideoRef.current);
            focusRef.current?.classList.remove("is-ready");
            setParked(true);
            syncPlayback(swiper.activeIndex);
          }}
          onTransitionStart={() => {
            setParked(true);
            try {
              liveVideoRef.current?.pause();
            } catch {
              /* ignore */
            }
          }}
          onSliderFirstMove={() => {
            // Mouse + touch: park as soon as the track moves (touchStart alone
            // can miss desktop grab drags / late starts).
            setParked(true);
            try {
              liveVideoRef.current?.pause();
            } catch {
              /* ignore */
            }
          }}
          onTouchStart={() => {
            setParked(true);
            try {
              liveVideoRef.current?.pause();
            } catch {
              /* ignore */
            }
          }}
          onTransitionEnd={() => {
            if (holdingRef.current) return;
            setParked(false);
            // Second frame: iOS can still report a mid-coverflow rect on the
            // first transitionEnd paint — layoutFocus ignores those, then
            // this retry applies the settled pack box before is-ready.
            layoutFocus();
            attachActiveVideo();
            window.requestAnimationFrame(() => {
              if (holdingRef.current || parkedRef.current) return;
              layoutFocus();
              attachActiveVideo();
            });
          }}
          onTouchEnd={(swiper) => {
            if (holdingRef.current) return;
            // Snap/momentum often starts after touchEnd; unparking here left the
            // focus HUD frozen while slides finished moving. Wait one frame —
            // if a transition began, transitionEnd will reattach instead.
            window.requestAnimationFrame(() => {
              if (holdingRef.current || swiper.animating || swiper.destroyed) {
                return;
              }
              setParked(false);
              layoutFocus();
              attachActiveVideo();
            });
          }}
          preventClicks={false}
          preventClicksPropagation={false}
          noSwipingSelector=".mobile-css-carousel__hud, .mobile-css-carousel__glass-dock, .mobile-css-carousel__glass-plate, .mobile-css-carousel__glass-plate-btn, .mobile-css-carousel__play-menu, .mcp-photo-play-cta-css-wrap, .coverflow-buy-pack-cta, .coverflow-buy-confirm, .coverflow-cart-remove-confirm, .cta-button, .mc-popular-arrow"
        >
          {items.map((item, index) => {
            void pocketTick;
            const near = Math.abs(index - activeIndex) <= 2;
            const ownedFreePlay = Boolean(ownedFreePlayIds?.has(item.id));
            const locked = Boolean(lockedMotionIds?.has(item.id));
            return (
              <SwiperSlide key={item.id}>
                <div
                  className={[
                    "mobile-css-carousel__pack",
                    ownedFreePlay ? "is-owned-free-play" : "",
                    locked ? "is-locked" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {item.posterArtBase ? (
                    <picture className="mobile-css-carousel__poster-art">
                      <source
                        type="image/jxl"
                        srcSet={`${item.posterArtBase}.jxl 1x, ${item.posterArtBase}@2x.jxl 2x`}
                      />
                      <source
                        type="image/webp"
                        srcSet={`${item.posterArtBase}.webp 1x, ${item.posterArtBase}@2x.webp 2x`}
                      />
                      <img
                        className="mobile-css-carousel__poster"
                        src={`${item.posterArtBase}.webp`}
                        srcSet={`${item.posterArtBase}.webp 1x, ${item.posterArtBase}@2x.webp 2x`}
                        alt=""
                        width={242}
                        height={300}
                        draggable={false}
                        decoding="async"
                        loading={near ? "eager" : "lazy"}
                        onLoad={() => {
                          const swiper = swiperRef.current;
                          if (swiper) markReady(swiper);
                        }}
                      />
                    </picture>
                  ) : item.posterUrl ? (
                    <img
                      className="mobile-css-carousel__poster"
                      src={item.posterUrl}
                      alt=""
                      draggable={false}
                      decoding="async"
                      loading={near ? "eager" : "lazy"}
                      onLoad={() => {
                        const swiper = swiperRef.current;
                        if (swiper) markReady(swiper);
                      }}
                    />
                  ) : null}
                  {locked ? (
                    <div
                      className="mobile-css-carousel__lock-shade"
                      aria-hidden="true"
                    />
                  ) : null}
                  {locked ? (
                    <MotionTeaseBanner
                      theme={motionTheme}
                      posterUrl={
                        item.posterUrl ||
                        (item.posterArtBase
                          ? `${item.posterArtBase}.webp`
                          : "")
                      }
                    />
                  ) : null}
                  {compact ? null : (
                    <div className="mobile-css-carousel__dim" aria-hidden="true" />
                  )}
                </div>
                {compact ? (
                  <CompactPlayButton
                    item={item}
                    onPlay={(pack) => onSelectRef.current?.(pack)}
                  />
                ) : null}
              </SwiperSlide>
            );
          })}
        </Swiper>
        {/* Shared prices — dock stays put while theme cards/backgrounds change. */}
        {flat &&
        (slideCta === "view" || slideCta === "play") &&
        items[activeIndex] ? (
          <div className="mobile-css-carousel__glass-dock swiper-no-swiping">
            {dockLeading}
            <div className="mobile-css-carousel__glass-plate swiper-no-swiping">
              <div
                ref={playMorph.plateRef}
                id={playMenuId}
                className={[
                  "mobile-css-carousel__play-menu",
                  playMenuOpen ? "" : "is-collapsed",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div
                  ref={playMorph.glassRef}
                  className="mobile-css-carousel__play-menu-glass influencer-carsousel-02__thumbs-glass"
                  aria-hidden="true"
                />
                <div
                  ref={playMorph.contentRef}
                  className="mobile-css-carousel__play-menu-drawer"
                  {...(playMenuOpen ? {} : { inert: true })}
                >
                  <div className="mobile-css-carousel__play-menu-inner">
                    <button
                      type="button"
                      className="mobile-css-carousel__play-menu-close swiper-no-swiping"
                      aria-label="Close"
                      onClick={(event) => {
                        event.stopPropagation();
                        setPlayMenuOpen(false);
                      }}
                    >
                      <X aria-hidden="true" strokeWidth={2.5} />
                    </button>
                    <p className="mobile-css-carousel__play-menu-title">
                      Ready to Play?
                    </p>
                    {([1, 6] as const).map((times) => (
                      <div
                        key={times}
                        className={[
                          "mobile-css-carousel__play-menu-opt",
                          times === 1
                            ? "mobile-css-carousel__play-menu-opt--compact"
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        <CtaButton
                          forceCss
                          cssTone={times === 1 ? "black" : viewCssTone}
                          fillParent
                          type="button"
                          label={`Play ${times}×`}
                          costAmount={
                            viewCssTone === "purple"
                              ? times === 1
                                ? "2"
                                : "10"
                              : times === 1
                                ? "10K"
                                : "50K"
                          }
                          costIcon={
                            viewCssTone === "purple" ? (
                              <DiamondLottie
                                className="mcp-photo-play-cta-css__diamond"
                                size={16}
                                animated
                                eager
                                aria-hidden
                              />
                            ) : (
                              <CoinLottie
                                className="mcp-photo-play-cta-css__coin"
                                size={18}
                                eager
                                aria-hidden
                              />
                            )
                          }
                          labelColor={
                            times === 1
                              ? "#f0f0f0"
                              : viewCssTone === "purple"
                                ? "#f0e4ff"
                                : viewCssTone === "gold"
                                  ? "#fff4d6"
                                  : viewCssTone === "red"
                                    ? "#ffe8e4"
                                    : viewCssTone === "default"
                                      ? "#ffe0e8"
                                      : "#f0f0f0"
                          }
                          strokeWidth={1}
                          cornerRadius={12}
                          className="mobile-css-carousel__play-menu-opt-btn swiper-no-swiping"
                          aria-label={
                            viewCssTone === "purple"
                              ? times === 1
                                ? "Play 1 time for 2 diamonds"
                                : "Play 6 times for 10 diamonds"
                              : times === 1
                                ? "Play 1 time for 10K coins"
                                : "Play 6 times for 50K coins"
                          }
                          onClick={(event) => {
                            event.stopPropagation();
                            const active = items[activeIndex];
                            setPlayMenuOpen(false);
                            if (!active) return;
                            if (onPlayTimesRef.current) {
                              onPlayTimesRef.current(active, times);
                              return;
                            }
                            onViewRef.current?.(active);
                          }}
                        />
                        {/* WebGL glass — mount only while open so the engine
                            isn't drawing a hidden badge. */}
                        {times === 6 && playMenuOpen ? (
                          <GlassBadge
                            className={[
                              "mobile-css-carousel__play-menu-badge",
                              viewCssTone === "gold"
                                ? "is-gold"
                                : viewCssTone === "purple"
                                  ? "is-purple"
                                  : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            style={{ width: `${badgeFx.widthRem}rem` }}
                            dotColor={
                              viewCssTone === "gold" ? "#ffffff" : "#c9a0ff"
                            }
                            speed={badgeFx.speed}
                            tint={badgeFx.tint}
                            refract={badgeFx.refract}
                            magnify={badgeFx.magnify}
                            dispersion={badgeFx.dispersion}
                            blurCenter={badgeFx.blurCenter}
                            blurEdge={badgeFx.blurEdge}
                            frost={badgeFx.frost}
                            padX={badgeFx.padX}
                          >
                            UNLOCKS FREE PLAY
                          </GlassBadge>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div
                ref={playMorph.buttonRef as Ref<HTMLDivElement>}
                className="mobile-css-carousel__glass-plate-cta"
              >
                <div
                  className={[
                    "mobile-css-carousel__glass-plate-cta-motion",
                    playCtaMotion === "recess" ? "is-play-cta-recess" : "",
                    playCtaMotion === "restore" ? "is-play-cta-restore" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onAnimationEnd={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (
                      event.animationName !==
                      "mobile-css-carousel-play-now-restore"
                    ) {
                      return;
                    }
                    setPlayCtaMotion("idle");
                  }}
                >
                  <CtaButton
                    forceCss
                    cssTone={viewCssTone}
                    fillParent
                    type="button"
                    label="Play Now"
                    leadingIcon={
                      viewCssTone === "purple" ? (
                        <DiamondLottie size={13} animated eager aria-hidden />
                      ) : (
                        /* eager: skip still WebP — it fills the box and reads huge
                           vs the padded Diamond Coin Lottie. */
                        <CoinLottie size={18} eager aria-hidden />
                      )
                    }
                    costAmount={null}
                    labelColor={
                      viewCssTone === "purple"
                        ? "#f0e4ff"
                        : viewCssTone === "gold"
                          ? "#fff4d6"
                          : viewCssTone === "red"
                            ? "#ffe8e4"
                            : viewCssTone === "default"
                              ? "#ffe0e8"
                              : "#f0f0f0"
                    }
                    strokeWidth={1}
                    cornerRadius={999}
                    className="mobile-css-carousel__glass-plate-btn swiper-no-swiping"
                    aria-label="Play Now"
                    aria-expanded={playMenuOpen}
                    aria-controls={playMenuId}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (slideCta === "play") {
                        const active = items[activeIndex];
                        if (active) onSelect?.(active);
                        return;
                      }
                      if (playMenuOpen) {
                        setPlayMenuOpen(false);
                        return;
                      }
                      onPlayMenuOpenRef.current?.();
                      setPlayMenuOpen(true);
                    }}
                  />
                </div>
              </div>
            </div>
            {dockTrailing}
          </div>
        ) : null}
        <div ref={focusRef} className="mobile-css-carousel__focus is-parked">
          <div className="mobile-css-carousel__focus-media">
            <video
              ref={liveVideoRef}
              className="mobile-css-carousel__video"
              muted
              loop
              playsInline
              preload="none"
              aria-hidden
              onLoadedData={() => {
                if (parkedRef.current) return;
                layoutFocus();
                const focus = focusRef.current;
                // Don't reveal until the focus box is a real pack size (iOS).
                if (focus && focus.offsetHeight > 0 && focus.offsetHeight < 80) {
                  return;
                }
                focus?.classList.add("is-ready");
                syncLiveClass();
                const swiper = swiperRef.current;
                if (swiper) markReady(swiper);
              }}
            />
          </div>
          {/* Top of focus rect — fades with HUD is-visible (same CTA entrance). */}
          {lockedMotionIds != null &&
          slideCta === "play" &&
          items[activeIndex] ? (
            <div
              key={`lock-${items[activeIndex].id}`}
              className="mobile-css-carousel__lock-banner is-focus"
            >
              <LockStatusBanner
                status={
                  lockedMotionIds.has(items[activeIndex].id)
                    ? "locked"
                    : "unlocked"
                }
              />
            </div>
          ) : null}
          {/* Flat profile: shared glass plate sits on the shell, not the focus HUD. */}
          {compact || flat ? null : items[activeIndex] ? (
            <PackSlideHud
              key={items[activeIndex].id}
              item={items[activeIndex]}
              active={hudActive}
              pocketed={isPackInCart(
                items[activeIndex].id,
                items[activeIndex].characterId,
              )}
              buyConfirmOpen={buyConfirmOpen}
              buyConfirmLeaving={buyConfirmLeaving}
              buyQuantity={buyQuantity}
              confirmingAdd={confirmingAdd}
              slideCta={slideCta}
              freePlayMode={freePlayMode}
              lockStatus={
                lockedMotionIds != null && slideCta === "play"
                  ? lockedMotionIds.has(items[activeIndex].id)
                    ? "locked"
                    : "unlocked"
                  : null
              }
              notForSale={notForSaleMotionIds?.has(items[activeIndex].id) ?? false}
              onToggleBuyConfirm={toggleBuyConfirm}
              onCloseBuyConfirm={closeBuyConfirm}
              onConfirmBuy={confirmActiveBuy}
              onBuyQuantityChange={setBuyQuantity}
              onAddToPocket={addActiveToPocket}
              onView={(pack) => onViewRef.current?.(pack)}
              onUnlock={(pack) => onUnlockRef.current?.(pack)}
              onBuyConfirmLeaveEnd={() => {
                buyConfirmLeavingRef.current = false;
                setBuyConfirmLeaving(false);
              }}
              onConfirmingAddEnd={() => setConfirmingAdd(false)}
            />
          ) : null}
        </div>
        {/* After the track so chevrons paint above packs / live video. */}
        {items.length > 1 ? (
          <>
            <button
              type="button"
              className="mc-popular-arrow is-prev glass glass-strength-50 glass-chromatic-50 glass-blur-1 glass-saturation-150 glass-brightness-35 glass-surface"
              aria-label={
                slideCta === "view" ? "Previous themes" : "Previous packs"
              }
              disabled={activeIndex <= 0}
              {...arrowPrevBind}
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              className="mc-popular-arrow is-next glass glass-strength-50 glass-chromatic-50 glass-blur-1 glass-saturation-150 glass-brightness-35 glass-surface"
              aria-label={slideCta === "view" ? "Next themes" : "Next packs"}
              disabled={activeIndex >= items.length - 1}
              {...arrowNextBind}
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </>
        ) : null}
      </div>
      {badgeDebug.panel}
    </div>
  );
}
