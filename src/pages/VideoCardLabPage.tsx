import { useEffect, useLayoutEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ScratchPrototype } from "@/features/game/scratch/ScratchPrototype";
import { StageSoundsDebug } from "@/features/game/StageSoundsDebug";
import scratchCss from "@/features/game/scratch/styles.css?inline";
import { Paths } from "@/routes/Paths";
import "@/features/game/game.css";

/** EuroGirl nurse motion — locked pack on `/creator/demo_wg2/theme/nurse`. */
const LAB_MODEL = "demo_wg2";
const LAB_CARD = "demo_wg2_nurse001";

/**
 * /video-card-lab — real motion scratch for front-end work. Stays on the result
 * until Restart game is tapped (no auto-loop). Free-play by default.
 */
export function VideoCardLabPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const model = searchParams.get("model")?.trim() || "";
  const card = searchParams.get("card")?.trim() || "";
  const freePlay = searchParams.get("freeplay") === "1";

  useEffect(() => {
    // Always pin the lab card — leftover ?card= from an older pick must not stick.
    if (model === LAB_MODEL && card === LAB_CARD && freePlay) return;
    const next = new URLSearchParams(searchParams);
    next.set("model", LAB_MODEL);
    next.set("card", LAB_CARD);
    next.set("freeplay", "1");
    setSearchParams(next, { replace: true });
  }, [model, card, freePlay, searchParams, setSearchParams]);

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

  if (!model || !card || !freePlay) return null;

  return (
    <div className="app-shell app-shell--game">
      <div className="stage-game">
        <ScratchPrototype
          key={`${model}-${card}`}
          loopFromIntro
          onLeave={() => navigate(Paths.home)}
        />
        <StageSoundsDebug />
      </div>
    </div>
  );
}

export default VideoCardLabPage;
