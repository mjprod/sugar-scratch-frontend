import { useEffect, useRef } from "react";
import { createCoinBar, type CoinBarApi } from "./coinBar";

/** Same mark StageCoinCount used — replaces the HTML emoji. */
const COIN_WEBP_SRC = "/images/coin.webp";

type GameCoinBarProps = {
  /** Live balance shown with CoinBar commas + auto text resize. */
  balance: number;
  /** When false, pause the 30 FPS neon loop. */
  active?: boolean;
  /** Bump on each award to pulse WebGL sparks. */
  awardPulse?: number;
  /** Fever Mode multiplier (e.g. 10 → ×10). 0 hides the suffix + gold neon. */
  feverMultiplier?: number;
  className?: string;
};

/**
 * Gold Coin Bar from coin-bar-integration.html.
 * Named GameCoinBar so it does not case-collide with coinBar.ts on macOS.
 */
export function GameCoinBar({
  balance,
  active = true,
  awardPulse = 0,
  feverMultiplier = 0,
  className,
}: GameCoinBarProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<CoinBarApi | null>(null);
  const prevPulseRef = useRef(0);
  const feverOn = feverMultiplier > 1;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let api: CoinBarApi | null = null;
    try {
      api = createCoinBar(root);
      apiRef.current = api;
      api.setBalance(balance);
      api.setFever(feverOn);
      if (active) api.start();
      else api.pause();
    } catch {
      apiRef.current = null;
    }
    return () => {
      api?.destroy();
      apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot bind
  }, []);

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    if (active) api.start();
    else api.pause();
  }, [active]);

  useEffect(() => {
    apiRef.current?.setBalance(balance);
  }, [balance]);

  useEffect(() => {
    apiRef.current?.setFever(feverOn);
  }, [feverOn]);

  useEffect(() => {
    const prev = prevPulseRef.current;
    prevPulseRef.current = awardPulse;
    if (awardPulse === prev || awardPulse <= 0) return;
    apiRef.current?.pulseAward();
  }, [awardPulse]);

  return (
    <div
      ref={rootRef}
      className={[
        "game-coin-bar",
        feverOn ? "is-fever" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <canvas aria-hidden="true" />
      <span className="game-coin-bar__coin" aria-hidden="true">
        <img
          src={COIN_WEBP_SRC}
          alt=""
          width={32}
          height={32}
          draggable={false}
          decoding="async"
        />
      </span>
      <span className="game-coin-bar__readout" data-coin-bar-readout>
        <span
          className="game-coin-bar__amount"
          data-coin-bar-amount
          aria-label="Coin balance"
        >
          0
        </span>
      </span>
      {feverOn ? (
        <span className="game-coin-bar__mult" aria-hidden="true">
          ×{feverMultiplier}
        </span>
      ) : null}
    </div>
  );
}
