# Color Token Audit — hardcoded values vs. CSS variables

Scope: `src/` · **3,730 hardcoded color values** found · **77 color variables** defined (theme.css + index.css + component-local vars)

Each hardcoded value was converted to OKLab and matched against every defined variable by perceptual distance (ΔE).

## Verdict by class

| Class | Count | Meaning | Action |
|---|---|---|---|
| ✅ Exact match | 547 | Same color, same alpha as a variable | Replace with `var(--x)` — safe, mechanical |
| 🎨 Same color, different alpha | 1,537 | Base color matches a variable, opacity differs | Replace with `color-mix(in oklab, var(--x) N%, transparent)` |
| 🟡 Close match | 407 | ΔE < 0.02 but not identical | Review by hand — may be intentional variant |
| ❌ No token match | 1,197 | No variable within ΔE 0.02 | Either a new token candidate or one-off decorative color |
| ⬛ Mask usage | 42 | `#000`/`oklch(0 0 0)` inside mask gradients | Skip — functional, not design color |

**Mechanically replaceable right now: 2,084 of 3,730 (55%).**

## 1. Safe replacements — grouped by target variable

| Uses | Hardcoded value(s) | → Replace with | Variable value |
|---|---|---|---|
| 1,255 | `#fff`, `#fff8`, `#ffffff`, `#ffffff0d` +133 more | `var(--color-ink)` | `oklch(1 0 0)` |
| 509 | `#000`, `#000000`, `#00000000`, `#00000029` +82 more | `var(--bar-tint)` | `rgb(0 0 0 / 31%)` |
| 89 | `oklch(0.639 0.256 9.89 / 0.1)`, `oklch(0.639 0.256 9.89 / 0.12)`, `oklch(0.639 0.256 9.89 / 0.14)`, `oklch(0.639 0.256 9.89 / 0.16)` +13 more | `var(--color-accent)` | `oklch(0.639 0.256 9.89)` |
| 23 | `#ff3d7f`, `oklch(0.669 0.23 6.08 / 0.07)`, `oklch(0.669 0.23 6.08 / 0.18)`, `oklch(0.669 0.23 6.08 / 0.22)` +6 more | `var(--cc-badge-pink)` | `oklch(0.669 0.23 6.08)` |
| 20 | `#f07`, `#ff0077`, `oklch(0.66 0.3 5.67 / 0)`, `oklch(0.66 0.3 5.67 / 0.5)` +6 more | `var(--pack-added-toast-pink)` | `oklch(0.66 0.3 5.67)` |
| 19 | `#aa085f`, `rgba(170, 8, 95, 0.28)`, `rgba(170, 8, 95, 0.42)` | `var(--welcome-stroke-color)` | `rgba(170, 8, 95, 0.42)` |
| 18 | `#ffe0e8` | `var(--app-cta-label)` | `oklch(0.934 0.036 0.4)` |
| 15 | `#42001b` | `var(--app-cta-face-base)` | `oklch(0.244 0.098 3.75)` |
| 14 | `oklch(0.606 0.219 292.72 / 0.1)`, `oklch(0.606 0.219 292.72 / 0.14)`, `oklch(0.606 0.219 292.72 / 0.16)`, `oklch(0.606 0.219 292.72 / 0.18)` +2 more | `var(--color-brand)` | `oklch(0.606 0.219 292.72)` |
| 14 | `oklch(0.545 0.218 16.03 / 0.16)`, `oklch(0.545 0.218 16.03 / 0.35)`, `oklch(0.545 0.218 16.03 / 0.88)`, `oklch(0.545 0.218 16.03 / 0.92)` +1 more | `var(--brand)` | `oklch(0.545 0.218 16.03)` |
| 13 | `#1a1a1a`, `oklch(0.218_0_0)`, `oklch(0.22 0 0 / 0.12)`, `oklch(0.22 0 0 / 0.92)` | `var(--color-surface-raised)` | `oklch(0.218 0 0)` |
| 13 | `#e00083`, `rgba(224, 0, 131, 0.35)`, `rgba(224, 0, 131, 0.45)` | `var(--welcome-stroke-b)` | `#e00083` |
| 12 | `oklch(0.196 0 0)`, `oklch(0.196_0_0)`, `oklch(0.2 0 0 / 0.72)`, `oklch(0.2 0 0 / 0.92)` +1 more | `var(--color-canvas-elevated)` | `oklch(0.196 0 0)` |
| 12 | `#eb6a00`, `rgba(235, 106, 0, 0.55)` | `var(--welcome-stroke-c)` | `#eb6a00` |
| 11 | `oklch(0.14 0 0)`, `oklch(0.14_0_0)` | `var(--color-canvas)` | `oklch(0.14 0 0)` |
| 10 | `#FF0068`, `#ff0068`, `#ff006855` | `var(--park-stroke)` | `#ff0068` |
| 10 | `#ff0066a3`, `oklch(0.639 0.256 9.9)`, `oklch(0.639 0.256 9.90 / 0.28)`, `oklch(0.639 0.256 9.90)` +1 more | `var(--card-pink)` | `oklch(0.639 0.256 9.90)` |
| 7 | `oklch(0.767 0.139 91.06 / 0.16)`, `oklch(0.767 0.139 91.06 / 0.18)`, `oklch(0.767 0.139 91.06 / 0.28)`, `oklch(0.767_0.139_91.06)` | `var(--color-champagne)` | `oklch(0.767 0.139 91.06)` |
| 4 | `#0b0b12`, `rgb(11, 11, 18)` | `var(--cc-bg)` | `oklch(0.153 0.015 284.51)` |
| 3 | `oklch(0.627 0.233 303.9 / 0.1)`, `oklch(0.627 0.233 303.9 / 0.12)`, `oklch(0.627 0.233 303.9 / 0.22)` | `var(--color-accent-strong)` | `oklch(0.627 0.233 303.9)` |
| 3 | `oklch(0.773 0.153 163.22 / 0.12)`, `oklch(0.773 0.153 163.22)`, `oklch(0.773_0.153_163.22)` | `var(--color-success)` | `oklch(0.773 0.153 163.22)` |
| 2 | `#1f1f1f` | `var(--color-surface-muted)` | `oklch(0.239 0 0)` |
| 2 | `oklch(0.51 0.23 4.89 / 0.5)` | `var(--cpv2-theme-stop-start)` | `oklch(0.51 0.23 4.89 / 0.5)` |
| 2 | `oklch(0.65 0.3 28.96 / 0.2)` | `var(--cpv2-theme-stop-end)` | `oklch(0.65 0.3 28.96 / 0.2)` |
| 1 | `#77747d` | `var(--offtext)` | `#77747d` |
| 1 | `#57565e` | `var(--offbolt)` | `#57565e` |
| 1 | `oklch(0.249 0.034 246.14 / 0.18)` | `var(--ink-strong)` | `oklch(0.249 0.034 246.14)` |
| 1 | `oklch(0.17 0.018 300 / 0.96)` | `var(--coverflow-confirm-fill)` | `oklch(0.17 0.018 300 / 0.96)` |

> Note: `--color-ink` (= `oklch(1 0 0)`, white) absorbs most alpha-variant hits — e.g. `oklch(1 0 0 / 0.45)` → `color-mix(in oklab, var(--color-ink) 45%, transparent)`. Many of these are really *ink-secondary/tertiary* semantics; consider using those tokens instead where the intent matches.

## 2. Close matches (review)

Top near-misses — visually similar but not equal; decide if intentional:

| ΔE | Hardcoded | Nearest var |
|---|---|---|
| 0.0051 | `oklch(0.197 0.005 67.53)` ×23 | `--color-canvas-elevated` |
| 0.02 | `oklch(0.12_0_0)` ×17 | `--color-canvas` |
| 0.005 | `oklch(0.178 0 0)` ×12 | `--color-surface-dark` |
| 0.0164 | `oklch(0.971 0.003 286.35)` ×11 | `--panel` |
| 0.0051 | `oklch(0.197 0.005 67.53 / 0.14)` ×9 | `--color-canvas-elevated` |
| 0.0112 | `oklch(0.191_0.01_303.57)` ×7 | `--color-canvas-elevated` |
| 0.0045 | `oklch(0.157 0.013 284.85 / 0.9)` ×7 | `--cc-bg` |
| 0.0112 | `oklch(0.13 0.005 285.67)` ×6 | `--color-canvas` |
| 0.02 | `oklch(0.12 0 0 / 0.1)` ×6 | `--color-canvas` |
| 0.016 | `#ff0082` ×5 | `--pack-added-toast-pink` |
| 0.0048 | `#0a0a0a` ×5 | `--color-canvas` |
| 0.0046 | `#111` ×5 | `--color-surface-dark` |
| 0.0167 | `oklch(0.186 0.016 284.72)` ×5 | `--coverflow-confirm-fill` |
| 0.0177 | `oklch(0.987 0.012 79.79)` ×5 | `--color-ink` |
| 0.0051 | `oklch(0.197 0.005 67.53 / 0.06)` ×5 | `--color-canvas-elevated` |
| 0.0086 | `oklch(0.16 0.01 285)` ×4 | `--cc-bg` |
| 0.0157 | `#fff4d6` ×4 | `--bg-b` |
| 0.0147 | `#ff005d` ×4 | `--card-pink` |
| 0.02 | `oklch(0.12 0 0 / 0.94)` ×4 | `--color-canvas` |
| 0.0051 | `oklch(0.197 0.005 67.53 / 0.18)` ×4 | `--color-canvas-elevated` |
| 0.0051 | `oklch(0.197 0.005 67.53 / 0.12)` ×4 | `--color-canvas-elevated` |
| 0.013 | `oklch(0.16 0 0 / 0.16)` ×4 | `--color-surface-dark` |
| 0.0166 | `oklch(0.641 0.25 13.45)` ×4 | `--card-pink` |
| 0.0092 | `#121212` ×3 | `--color-surface-dark` |
| 0.0196 | `#f0f0f0` ×3 | `--bg-a` |

## 3. No token match — new-token candidates

**1,197 occurrences · 749 unique colors.** Most-used ones (candidates to promote into the design system):

| Uses | Files | Color |
|---|---|---|
| 22 | `components/collection/ReadyToReveal.tsx`, `components/creator/CreatorThemeScreen.tsx` +13 | `oklch(0.798 0.104 207.84)` |
| 16 | `components/collection/CollectionPage.css`, `components/creator/ScratchModeToggle.css` +2 | `rgba(68, 68, 68, 0.1)` |
| 13 | `features/game/scratch/styles.css` | `oklch(0.51 0.02 67.35)` |
| 13 | `components/collection/CollectionPage.css`, `components/creator/ScratchModeToggle.css` +2 | `rgba(170, 170, 170, 0.25)` |
| 13 | `components/collection/CollectionPage.css`, `components/creator/ScratchModeToggle.css` +2 | `rgba(169, 169, 169, 0.25)` |
| 12 | `components/creator/creator-influencer.css`, `components/profile/game-settings.css` +2 | `#d4145a` |
| 12 | `components/LiquidGlassNav.css`, `theme.css` | `oklch(0.779 0.139 1.41)` |
| 10 | `features/packs/packs-entry.css`, `features/packs/packs.css` | `oklch(0.88 0.25 151.94)` |
| 9 | `features/game/game.css`, `features/game/scratch/styles.css` | `oklch(0.937 0.086 91.56)` |
| 9 | `components/purchase/PurchaseFlow.tsx`, `components/store/StoreScreen.tsx` +1 | `oklch(0.711_0.166_22.22)` |
| 8 | `components/inbox/InboxScreen.css`, `components/rewards/RewardsScreen.css` +2 | `oklch(0.828 0.101 230.32)` |
| 7 | `features/packs/packs-entry.css`, `features/packs/packs.css` +2 | `oklch(0.26 0 0 / 0.18)` |
| 7 | `components/cta/CtaButton.tsx`, `components/cta/ctaTemplates.ts` +3 | `#aa3c6b` |
| 7 | `components/cta/CtaButton.tsx`, `components/cta/ctaTemplates.ts` +3 | `#ea2e89` |
| 7 | `components/cta/CtaButton.tsx`, `components/cta/ctaTemplates.ts` +3 | `#933e4c` |
| 7 | `components/cta/ctaCssTone.self-check.ts`, `components/cta/ctaTemplates.ts` | `#3d2808` |
| 6 | `components/LiquidGlassNav.css`, `features/game/game.css` | `oklch(0.779 0.139 1.41 / 0.9)` |
| 6 | `components/creator/creator-influencer.css`, `components/creator/mcp-photo-play-cta-css.css` +1 | `#f0e4ff` |
| 5 | `components/rewards/RewardsScreen.css`, `components/store/StoreScreen.css` +2 | `oklch(0.811 0.101 293.57)` |
| 5 | `components/LiquidGlassNav.css`, `theme.css` | `oklch(0.316 0.126 12.15)` |
| 5 | `features/game/scratch/styles.css`, `features/reveal/lib/duckInTimeline.ts` +2 | `oklch(0.837 0.164 84.43)` |
| 5 | `features/game/game.css` | `#f0c14a` |
| 5 | `features/game/scratch/styles.css` | `oklch(0.47 0.183 28.18)` |
| 5 | `components/creator/creator-influencer.css` | `#3b0a53` |
| 5 | `components/collection/CollectionAvatarRing.css`, `components/collection/CollectionPage.css` +3 | `#aa004f` |
| 5 | `components/creator/creator-influencer.css`, `components/motion-card/MotionCard.css` +1 | `#e8c19c` |
| 5 | `components/creator/creator-influencer.css` | `#ffc640` |
| 4 | `components/profile/ProfileScreen.css`, `theme.css` | `oklch(0.84 0.14 318 / 0.96)` |
| 4 | `components/LiquidGlassNav.css`, `theme.css` | `oklch(0.635 0.254 16.01 / 0.161)` |
| 4 | `components/LiquidGlassNav.css`, `theme.css` | `oklch(0.467 0.187 14.78 / 0.341)` |
| 4 | `components/photo-pop-number/PhotoPopNumber.css`, `features/game/game.css` | `#956602` |
| 4 | `features/game/game.css` | `oklch(0.937 0.086 91.56 / 0.35)` |
| 4 | `features/game/scratch/styles.css` | `oklch(0.85 0.18 145 / 0.95)` |
| 4 | `features/game/scratch/styles.css` | `oklch(0.915 0.022 74.09)` |
| 4 | `features/game/scratch/styles.css` | `oklch(0.898 0 0)` |
| 4 | `components/collection/CollectionPage.css`, `components/creator/creator-influencer.css` +2 | `rgba(170, 0, 79, 0.5)` |
| 4 | `components/collection/CollectionAvatarRing.css`, `components/collection/CollectionPage.css` +2 | `#ff79b7` |
| 4 | `components/collection/CollectionAvatarRing.tsx`, `components/collection/CollectionPage.css` +2 | `oklch(0.69 0.32 348.63)` |
| 4 | `components/collection/CollectionAvatarRing.tsx`, `components/collection/CollectionPage.css` +2 | `oklch(0.75 0.21 54.14)` |
| 4 | `components/collection/CollectionAvatarRing.tsx`, `components/collection/CollectionPage.css` +2 | `oklch(0.68 0.31 355.85)` |

### Suggested new global tokens (based on repetition)

- `--color-hot-pink: oklch(0.779 0.139 1.41)` — 12+ uses in LiquidGlassNav, repeated as the nav 'hot' color

- `--color-gold-light: oklch(0.937 0.086 91.56)` / champagne-family variants — pack/card shine gradients

- `--color-success-bright: oklch(0.88 0.25 151.94)` — brighter than `--color-success`, used in game UI

- Neutral gray ramp (`rgba(68,68,68,…)`, `rgba(170,170,170,…)`, `oklch(0.51 0.02 67.35)`) — ~40 uses, no gray-scale tokens exist today

- `#d4145a` / `#aa004f` / `#ea2e89` — legacy hex pinks that duplicate the `--color-accent`/`--color-rose` hue family at different lightness; consolidate


## 4. How to use the CSV

`color-token-audit.csv` has one row per occurrence: `file, line, hardcoded_value, nearest_var, var_value, deltaE, alpha_hardcoded, alpha_var, class, context`. Filter `class = exact` for the safe bulk-replace list; `class = 'color match, alpha differs'` for color-mix conversions.

## Method & caveats

- Token sources: every `--name: <color>` definition in `src/**/*.css` (77 tokens, incl. component-local vars like `--bar-tint`, `--cc-badge-pink`).

- Colors normalized to OKLab; ΔE = Euclidean distance. exact < 0.004, close < 0.02.

- Tailwind underscore syntax (`oklch(0.196_0_0)`) normalized. `transparent`/`currentColor`/named colors and Tailwind `white`/`black` utilities (182 uses) are **not** included in these numbers.

- Alpha-only matches assume you're fine converting to `color-mix()` or defining alpha tokens; otherwise treat as 'review'.
