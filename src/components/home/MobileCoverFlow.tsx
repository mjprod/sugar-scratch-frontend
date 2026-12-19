import type { ReactNode } from "react";
import type { HomeCoverFlowViewProps } from "@/components/home/DesktopCoverFlow";
import { MobileCssCarousel } from "@/features/packs/MobileCssCarousel";
import type { Iteration } from "@/features/packs/types";

export function MobileCoverFlow({
  items,
  selectedId,
  buying,
  influencerBackdrop = false,
  slideCta = "buy",
  viewCssTone = "black",
  flat = false,
  stageBackdropBase,
  stageBackdropSrc,
  stageBackdropSrc2x,
  stageBackdropLabel,
  dockLeading = null,
  dockTrailing = null,
  seasonsOpen = false,
  onPlayMenuOpen,
  onSelect,
  onDeselect,
  onFocusChange,
  onBuy,
  onAddToPocket,
  onView,
  onPlayTimes,
  onReady,
}: HomeCoverFlowViewProps & {
  onReady?: () => void;
  dockLeading?: ReactNode;
  dockTrailing?: ReactNode;
  seasonsOpen?: boolean;
  onPlayMenuOpen?: () => void;
  onPlayTimes?: (item: Iteration, times: 1 | 6) => void;
}) {
  return (
    <div
      className={[
        "home-featured-coverflow",
        influencerBackdrop ? "has-influencer-backdrop" : "",
        flat ? "is-flat" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-coverflow={flat ? "mobile-flat" : "mobile-swiper"}
    >
      <MobileCssCarousel
        items={items}
        selectedId={selectedId}
        buyDisabled={buying}
        influencerBackdrop={influencerBackdrop}
        slideCta={slideCta}
        viewCssTone={viewCssTone}
        flat={flat}
        stageBackdropBase={stageBackdropBase}
        stageBackdropSrc={stageBackdropSrc}
        stageBackdropSrc2x={stageBackdropSrc2x}
        stageBackdropLabel={stageBackdropLabel}
        dockLeading={dockLeading}
        dockTrailing={dockTrailing}
        seasonsOpen={seasonsOpen}
        onPlayMenuOpen={onPlayMenuOpen}
        onReady={onReady}
        onBuy={onBuy}
        onAddToPocket={onAddToPocket}
        onView={onView}
        onPlayTimes={onPlayTimes}
        onFocusChange={(item) => {
          if (item) onSelect(item.id);
          else onDeselect();
          onFocusChange(item);
        }}
      />
    </div>
  );
}
