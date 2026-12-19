import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useWallet } from "@/contexts/WalletContext";
import { formatBalance } from "@/lib/formatBalance";
import { coinCountMountState } from "./modules/useScratchCoinBadge";
import { GameCoinBar } from "./modules/GameCoinBar";

/** Static dust mark — still frame (no Lottie runtime / canvas). */
const COIN_WEBP_SRC = "/images/coin.webp";
const COUNT_BASE_MS = 720;
/** How long the +N chip stays up. A timer, not animationend: the chip is portaled
 *  to body, and animationend there is not reliable (HMR, reduced motion). */
const AWARD_CHIP_MS = 1400;
/** Rise coins take about this long from the finger to the bar — land the
 *  bounce, sparks and +N chip with them, not at launch. */
export const COIN_LAND_DELAY_MS = 350;

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function countDurationMs(from: number, to: number) {
  const delta = Math.abs(to - from);
  return Math.min(1200, COUNT_BASE_MS + delta * 2);
}

export type StageCoinCountProps = {
  /** Optional display offset above wallet coins (legacy / tests). */
  sessionDelta?: number;
  /**
   * When true, ignore wallet coins and show only sessionDelta (card starts at 0).
   */
  sessionOnly?: boolean;
  /**
   * Where the +N award chip floats relative to the badge.
   * Top-bar photo counter uses "below"; bottom motion badge stays "above".
   */
  awardFloat?: "above" | "below";
  /**
   * Bump on each 10% progress milestone so the coin mark CSS-pops in sync
   * with crossedProgressMilestone (not only when the count target changes).
   */
  popNonce?: number;
  /** Dust just awarded on this milestone — drives the floating +N chip. */
  awardAmount?: number;
  /** Fever Mode multiplier on the bar (0 = off). */
  feverMultiplier?: number;
};

/**
 * Coin HUD: approved WebGL gold CoinBar + live total with count-up.
 * Default floor = wallet coins; sessionDelta is an optional additive overlay.
 * sessionOnly=true → sessionDelta alone (photo card run).
 */
export function StageCoinCount({
  sessionDelta = 0,
  sessionOnly = false,
  awardFloat = "above",
  popNonce = 0,
  awardAmount = 0,
  feverMultiplier = 0,
}: StageCoinCountProps) {
  const { coins } = useWallet();
  const target =
    Math.max(0, sessionDelta) + (sessionOnly ? 0 : Math.max(0, coins));
  const [mount] = useState(() =>
    coinCountMountState(target, popNonce, awardAmount),
  );
  const [display, setDisplay] = useState(mount.display);
  const displayRef = useRef(mount.display);
  const animRef = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [awardBox, setAwardBox] = useState<{ x: number; y: number } | null>(
    null,
  );
  const prevPopNonceRef = useRef(mount.prevPopNonce);
  const [flashAward, setFlashAward] = useState(0);
  /** popNonce once the coins have reached the bar. */
  const [landedNonce, setLandedNonce] = useState(mount.prevPopNonce);
  const landTimersRef = useRef(new Set<number>());

  useEffect(() => {
    const timers = landTimersRef.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || flashAward <= 0) return;
    const place = () => {
      const pill = root.getBoundingClientRect();
      setAwardBox({
        x: pill.left + pill.width / 2,
        y: awardFloat === "below" ? pill.bottom : pill.top,
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [flashAward, awardFloat]);

  useEffect(() => {
    const prev = prevPopNonceRef.current;
    prevPopNonceRef.current = popNonce;
    if (popNonce === prev || popNonce <= 0) return;
    // Not cancelled on the next bump: stacked AutoScratch awards each land.
    const id = window.setTimeout(
      () => {
        landTimersRef.current.delete(id);
        setLandedNonce(popNonce);
        if (awardAmount > 0) setFlashAward(awardAmount);
      },
      prefersReducedMotion() ? 0 : COIN_LAND_DELAY_MS,
    );
    landTimersRef.current.add(id);
  }, [popNonce, awardAmount]);

  useEffect(() => {
    if (flashAward <= 0) return;
    const timer = window.setTimeout(() => setFlashAward(0), AWARD_CHIP_MS);
    return () => window.clearTimeout(timer);
  }, [flashAward, landedNonce]);

  // Restart CSS bounce each award (class toggle alone won't retrigger).
  useLayoutEffect(() => {
    if (flashAward <= 0) return;
    const bar = rootRef.current?.querySelector(".game-coin-bar");
    if (!(bar instanceof HTMLElement)) return;
    bar.classList.remove("is-awarding");
    void bar.offsetWidth;
    bar.classList.add("is-awarding");
    const clear = window.setTimeout(
      () => bar.classList.remove("is-awarding"),
      560,
    );
    return () => {
      window.clearTimeout(clear);
      bar.classList.remove("is-awarding");
    };
  }, [flashAward, landedNonce]);

  useEffect(() => {
    const from = displayRef.current;
    if (from === target) {
      setDisplay(target);
      return;
    }

    if (animRef.current != null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }

    if (prefersReducedMotion()) {
      displayRef.current = target;
      setDisplay(target);
      return;
    }

    const start = performance.now();
    const delta = target - from;
    const duration = countDurationMs(from, target);

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const next = Math.round(from + delta * easeOutCubic(t));
      displayRef.current = next;
      setDisplay(next);
      if (t < 1) {
        animRef.current = requestAnimationFrame(tick);
      } else {
        displayRef.current = target;
        setDisplay(target);
        animRef.current = null;
      }
    };

    animRef.current = requestAnimationFrame(tick);
    return () => {
      if (animRef.current != null) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
    };
  }, [target]);

  const awardChip =
    flashAward > 0 ? (
      <span
        key={`${landedNonce}-${flashAward}`}
        className={[
          "stage-game__coin-count-award",
          awardFloat === "below" ? "is-below" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={
          awardBox
            ? { left: awardBox.x, top: awardBox.y }
            : { visibility: "hidden" }
        }
        aria-hidden="true"
      >
        <span className="stage-game__coin-count-award-sign">+</span>
        <img
          className="stage-game__coin-count-award-img"
          src={COIN_WEBP_SRC}
          alt=""
          width={14}
          height={14}
          draggable={false}
          decoding="async"
        />
        <span className="stage-game__coin-count-award-amount tabular-nums">
          {flashAward}
        </span>
      </span>
    ) : null;

  return (
    <div ref={rootRef} className="stage-game__coin-bar-host">
      <span className="visually-hidden" aria-live="polite">
        {formatBalance(target)} coins
        {feverMultiplier > 1 ? `, fever ×${feverMultiplier}` : ""}
        {flashAward > 0 ? `, plus ${flashAward}` : ""}
      </span>
      <GameCoinBar
        balance={display}
        active
        awardPulse={landedNonce}
        feverMultiplier={feverMultiplier}
      />
      {awardChip ? createPortal(awardChip, document.body) : null}
    </div>
  );
}
