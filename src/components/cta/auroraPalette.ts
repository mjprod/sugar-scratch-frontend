import type { AuroraColorStops } from "./auroraShared";

/**
 * Single source of truth for the legacy hex pink family on the JS side.
 *
 * These values feed WebGL (ogl) shader uniforms, which cannot resolve CSS
 * `var()`, so they must stay literals here. They mirror the CSS custom
 * properties --color-rose-deep / --color-rose-dark / --color-rose-bright
 * defined in src/theme.css and src/index.css — keep the two in sync.
 *
 *   --color-rose-deep:   #d4145a  (oklch(0.562 0.217 8.97))
 *   --color-rose-dark:   #aa004f  (oklch(0.475 0.191 4.35))
 *   --color-rose-bright: #ea2e89  (oklch(0.627 0.230 357.46))
 */
export const ROSE_BRIGHT = "#ea2e89";

/** Four-stop squircle aurora shared by CtaButton defaults and pack carousels. */
export const SQUIRCLE_AURORA_STOPS: AuroraColorStops = [
  "#aa3c6b",
  ROSE_BRIGHT,
  "#42001b",
  "#933e4c",
];
