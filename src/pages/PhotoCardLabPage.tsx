import { useEffect, useLayoutEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PhotoScratch } from "@/features/game/scratch/PhotoScratch";
import { StageSoundsDebug } from "@/features/game/StageSoundsDebug";
import scratchCss from "@/features/game/scratch/styles.css?inline";
import { Paths } from "@/routes/Paths";
import "@/features/game/game.css";

/**
 * Juliana motion id → first published photo slot (`juliana_1_slot_01`).
 * Same resolve path production uses for theme → photo play.
 */
const LAB_CARD = "juliana_1";

/**
 * /photo-card-lab — real photo scratch for front-end work. Stays on the result
 * until Restart game is tapped (no auto-loop).
 */
export function PhotoCardLabPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const card = searchParams.get("card")?.trim() || "";
  const freePlay = searchParams.get("freeplay") === "1";
  const [forceFeverMode, setForceFeverMode] = useState(
    () => searchParams.get("fever") === "1",
  );
  const [hueManual, setHueManual] = useState(true);
  const [hueDeg, setHueDeg] = useState(() => {
    const raw = Number(searchParams.get("hue"));
    return Number.isFinite(raw) ? Math.min(360, Math.max(0, raw)) : 0;
  });

  useEffect(() => {
    if (card && freePlay) return;
    const next = new URLSearchParams(searchParams);
    if (!card) next.set("card", LAB_CARD);
    if (!freePlay) next.set("freeplay", "1");
    setSearchParams(next, { replace: true });
  }, [card, freePlay, searchParams, setSearchParams]);

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (forceFeverMode) next.set("fever", "1");
    else next.delete("fever");
    if (hueManual) next.set("hue", String(Math.round(hueDeg)));
    else next.delete("hue");
    if (next.toString() === searchParams.toString()) return;
    setSearchParams(next, { replace: true });
  }, [forceFeverMode, hueDeg, hueManual, searchParams, setSearchParams]);

  useLayoutEffect(() => {
    document.documentElement.dataset.scratchGame = "1";
  }, []);

  useEffect(() => {
    const style = document.createElement("style");
    style.setAttribute("data-scratch-game", "1");
    style.textContent = scratchCss;
    document.head.appendChild(style);
    document.documentElement.dataset.scratchGame = "1";
    return () => {
      style.remove();
      delete document.documentElement.dataset.scratchGame;
    };
  }, [scratchCss]);

  if (!card || !freePlay) return null;

  return (
    <div className="app-shell app-shell--game">
      <div className="stage-game">
        <PhotoScratch
          key={card}
          loopFromIntro
          forceFeverMode={forceFeverMode}
          feverHueDeg={hueDeg}
          feverHueManual={hueManual}
          onLeave={() => navigate(Paths.home)}
        />
        <div className="photo-card-lab-debug">
          <label className="photo-card-lab-fever-toggle">
            <input
              type="checkbox"
              checked={forceFeverMode}
              onChange={(event) => setForceFeverMode(event.target.checked)}
            />
            Fever mode
          </label>
          <label className="photo-card-lab-fever-toggle">
            <input
              type="checkbox"
              checked={hueManual}
              onChange={(event) => setHueManual(event.target.checked)}
            />
            Hue lock
          </label>
          <label className="photo-card-lab-hue">
            <span className="photo-card-lab-hue__label">
              Hue {Math.round(hueDeg)}°
            </span>
            <input
              type="range"
              className="photo-card-lab-hue__range"
              min={0}
              max={360}
              step={1}
              value={hueDeg}
              disabled={!hueManual}
              onChange={(event) => setHueDeg(Number(event.target.value))}
            />
          </label>
        </div>
        <StageSoundsDebug />
      </div>
    </div>
  );
}

export default PhotoCardLabPage;
