export type ScratchMode = "video" | "turbo";

/** Clamp the marble’s translateX while dragging. */
export function clampScratchMarbleX(x: number, travelPx: number) {
  if (travelPx <= 0) return 0;
  return Math.min(travelPx, Math.max(0, x));
}

/** Snap dragged marble position to a mode (midpoint). */
export function scratchModeFromMarbleX(
  x: number,
  travelPx: number,
): ScratchMode {
  if (travelPx <= 0) return "video";
  return x >= travelPx / 2 ? "turbo" : "video";
}
