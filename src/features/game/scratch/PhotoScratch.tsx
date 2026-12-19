import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { consumeLoseGlContextOnUnmount } from "@/lib/memory/glContextLeave";
import { memoryNavigate } from "@/lib/memory/memoryNavigate";
import { useMarkPageReady } from "@/shared/ui/usePageReady";
import {
  effectiveSoundEffect,
  setGameSoundOn,
  subscribeGameAudioPrefs,
} from "@/services/gameAudioPrefs";
import {
  scratchHandAlreadyIssued,
  startScratchHand,
} from "@/services/scratchCoinReward";
import {
  fetchCatalogPhotoCards,
  type CatalogPhotoCard,
} from "../shared/catalog";
import {
  GarmentGLRenderer,
  MAX_PIXEL_RATIO,
  PRESENT_ZOOM,
  type ImageLayerCameras,
} from "./glRenderer";
import { GamePauseButton } from "../GamePauseButton";
import { StageCoinCount } from "../StageCoinCount";
import { DiamondLottie } from "@/components/ui/DiamondLottie";
import { formatBalance } from "@/lib/formatBalance";
import { GameSymbolIcon } from "../modules/GameSymbolIcon";
import {
  finaleHaptics,
  playFinaleBoomSound,
} from "../modules/finaleFx";
import {
  chargeAmount,
  finaleHidesForeground,
  finalePhaseAt,
  garmentRevealSatisfied,
  type FinalePhase,
  type FinaleTimeline,
} from "../modules/garmentExplosion";
import { PackProgress } from "../modules/PackProgress";
import {
  beginPhotoPhase,
  collectionPlayMatchCredit,
  finishPhotoHand,
  isFreePlayUrl,
  isGameModeUrl,
  loadGameSession,
  promoteCompletePhotoHand,
  recordPhotoCardResult,
  settleDonePhotoHand,
  type GameSession,
} from "../modules/gameSession";
import { PhotoHandSummary } from "../modules/PhotoHandSummary";
import { gameReturnHrefFromSearch } from "@/shared/navigation/collectionReturn";
import { PhotoCountdown } from "@/components/photo-countdown/PhotoCountdown";
import {
  PHOTO_COUNTDOWN_FROM,
  PHOTO_COUNTDOWN_TO,
  countdownDigits,
} from "@/components/photo-countdown/countdownValue";
import { PhotoScorePops, type PhotoScorePop } from "@/components/photo-pop-number/PhotoScorePops";
import {
  PHOTO_READY_GO_MS,
  PhotoReadyGo,
} from "../modules/PhotoReadyGo";
import {
  PHOTO_FIRE_RUSH_S,
  PHOTO_POP_SLOT_SIZE_PX,
  PhotoFireRush,
} from "../modules/PhotoFireRush";
import {
  bubbleGroupForColor,
  bubbleSlotHex,
  createBubblePop,
  type BubblePopApi,
  type BubblePopItem,
} from "../modules/bubblePop";
import {
  createFeverWisps,
  type FeverWispsApi,
} from "../modules/feverWisps";
import { MatchFlight } from "../modules/MatchFlight";
import { useAuth } from "@/contexts/useAuth";
import { useWallet } from "@/contexts/WalletContext";
import {
  advanceHuntHintCycle,
  buildBodySymbols,
  clearInProgressSequence,
  clickColorSequence,
  EMPTY_COLOR_SEQUENCE,
  loadSymbolTypes,
  lostColorSets,
  outcomeForColorSets,
  photoHuntSymbolCount,
  popEntireColorSet,
  shouldKeepBodySymbolIcon,
  SYMBOL_TYPE_COUNT,
  tripleBubbleColors,
  unclickColorSet,
  type ColorSequence,
  type HuntHintCycle,
  type MatchGameOutcome,
} from "../modules/matchGame";
import {
  ComboBurst,
  comboBurstSrc,
} from "../modules/ComboBurst";
import {
  isCountdownSoundUnlocked,
  unlockCountdownSound,
  resumeCountdownAudioIfActive,
  stopCountdownAudio,
} from "../modules/InitialCountdown";
import {
  syncMotionScratchBgm,
  unlockMotionScratchBgm,
} from "../modules/motionScratchBgm";
import { useMotionScratchBgm, useScratchBgmSrc } from "../modules/useMotionScratchBgm";
import {
  gameAudioStartTime,
  getGameAudioContext,
  getGameAudioOutput,
} from "../shared/gameAudioContext";
import {
  endScratchSoundStroke,
  noteScratchStamp,
  preloadScratchSounds,
  stopScratchSounds,
} from "../modules/scratchSound";
import {
  createScratchCoverage,
  createStrokeFreshness,
  noteStrokeStamp,
  rebuildScratchCoverage,
  resetScratchCoverage,
  resetStrokeFreshness,
  SCRATCH_COVERAGE_SIZE,
  stampScratchCoverage,
} from "../modules/scratchCoverage";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  PHOTO_SYMBOL_POINT_COUNT,
  parseTrackedMesh,
  sampleMeshUvToWorld,
  sampleTrackedMesh,
  trackedWorldToUv,
  type TrackedMesh,
  type TrackedMeshSample,
  type Vec2,
} from "./meshGeometry";
import {
  applyBoundThemeIntroSound,
  bindThemeIntroVideo,
  playThemeIntro,
  releaseMediaElement,
  retryThemeIntroPlayback,
  setThemeIntroSound,
  unbindThemeIntroVideo,
} from "../shared/media";
import { soundMixOutput } from "../shared/soundMix";
import {
  buildBubbleSoundBank,
  comboSound,
  correctTapSound,
  EMPTY_BUBBLE_SOUND_BANK,
  fetchBubbleSounds,
  playBubbleSound,
  preloadBubbleSounds,
  wrongTapSound,
  type BubbleSoundBank,
} from "../shared/bubbleSounds";
import { THEME_INTROS_ENABLED } from "../shared/themes";
import { useMotion } from "@/features/collection/hooks/useMotion";
import { useDeviceParallax, type ParallaxState } from "../useDeviceParallax";
import { COIN_LOTTIE_SRC } from "@/components/ui/CoinLottie";
import { FairyDustCursor, type ParticleType } from "../cursorFx/FairyDustCursor";
import { loadLottieUrlSource } from "../cursorFx/loadLottieSource";
import {
  celebrateBurstCount,
  celebrateDurationMs,
  celebrateParticleBoost,
  CURSOR_FX_EMIT_MODE,
  CURSOR_FX_MOBILE_BURST_SIZE_MUL,
  CURSOR_FX_RISE_GRAVITY,
  CURSOR_FX_RISE_VELOCITY,
  resolveCursorFxDeviceProfile,
} from "../modules/cursorFxCelebrate";
import {
  fairyDustSpawnMinDistancePx,
  shouldSpawnFairyDust,
} from "../modules/fairyDustSpawnPolicy";
import {
  preloadSparkleCoinSounds,
  stopSparkleCoinSounds,
} from "../modules/sparkleCoinSound";
import { useScratchCoinBadge } from "../modules/useScratchCoinBadge";

function detectPhotoCursorFx() {
  if (typeof window === "undefined") {
    return resolveCursorFxDeviceProfile({
      reducedMotion: false,
      coarsePointer: false,
      narrowViewport: false,
    });
  }
  return resolveCursorFxDeviceProfile({
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    coarsePointer: window.matchMedia("(pointer: coarse)").matches,
    narrowViewport: window.matchMedia("(max-width: 700px)").matches,
  });
}

/** Photo scratch keeps the coin trail off — diamonds are the prize, not FX coins. */
const PHOTO_CURSOR_FX = { ...detectPhotoCursorFx(), fairyDust: false };
const PHOTO_CURSOR_FX_REDUCED =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const BACK_LAYER_SRC = "/photo-scratch/background.jpg";
const MID_LAYER_SRC = "/photo-scratch/mid.png";
const FRONT_LAYER_SRC = "/photo-scratch/foreground.png";
const MESH_SRC = "/photo-scratch/mesh.json";

/** Demo police photo intro — stills + 1-frame white flash behind Ready/Go. */
/** Under /images — /photo-scratch/ is proxied to media and would 404 these. */
const DEMO_POLICE_INTRO_STILLS = [
  "/images/photo-intro/demo-police/01.webp",
  "/images/photo-intro/demo-police/02.webp",
  "/images/photo-intro/demo-police/03.webp",
] as const;
/** One display frame at 60Hz — camera flash between stills. */
const INTRO_FLASH_FRAME_MS = 16;

function isDemoPoliceFlashIntro(cardId: string): boolean {
  return /demo_wg2_police/i.test(cardId.trim());
}

type PhotoScratchCardEntry = CatalogPhotoCard;

type CardFlowState = "ready" | "scratching" | "showing-result";
type PackFlowState = "playing" | "complete";

function isProductPhotoScratch(): boolean {
  return isGameModeUrl() || Boolean(readCardIdFromLocation());
}

function readCardIdFromLocation(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("card")?.trim() || "";
}

async function fetchPhotoScratchIndex(): Promise<PhotoScratchCardEntry[]> {
  return fetchCatalogPhotoCards();
}

const SCRATCH_RADIUS = 0.03;
const MANUAL_SCRATCH_PATH_STEP = SCRATCH_RADIUS * 0.65 * CANVAS_HEIGHT;
const MANUAL_SCRATCH_MAX_POINTS = 40;
const AUTO_SCRATCH_STORAGE_KEY = "sugar-scratchie:auto-scratch";
const AUTO_SCRATCH_RADIUS = 0.092;
const AUTO_SCRATCH_DIAGONAL_LINES = 18;
const AUTO_SCRATCH_PATH_STEP_UV = AUTO_SCRATCH_RADIUS * 0.72;
const AUTO_SCRATCH_FILL_BATCH = 36;
const AUTO_SCRATCH_MAX_PER_FRAME = 32;
const FULL_REVEAL_MANUAL_THRESHOLD = 0.7;
/** Once this share of the garment is scratched, auto scratch clears the rest. */
const AUTO_FINISH_REVEAL_FRACTION = 0.9;
/**
 * Within the 5s earn window: hit this coverage → Fever Mode + finish auto-scratch.
 * After the window, only AUTO_FINISH_REVEAL_FRACTION (no fever) applies.
 */
const FEVER_EARN_REVEAL_FRACTION = 0.75;
const GAME_OUTCOME_OVERLAY_PAD_MS = 300;
const GAME_OUTCOME_SILENT_DELAY_MS = 1500;
/** After scratch: POP COINS window to tap color sets (PopCoins 8s, 999→100). */
const BUBBLE_COLLECT_TIMER_S = 8;
const BUBBLE_COLLECT_TIMER_SIZE_PX = PHOTO_POP_SLOT_SIZE_PX;
/** After Ready→Go: scratch ≥75% within this window → fever ×10 + auto-scratch. */
const FIRE_MODE_EARN_WINDOW_S = 5;
/** If garment not cleared by then, auto-scratch. Matches Fever Mode (8s). */
const GARMENT_AUTO_SCRATCH_S = PHOTO_FIRE_RUSH_S;
const FIRE_MODE_MULTIPLIER = 10;
const FOREGROUND_CHROMA = false;
// Room bg needs extra overscan beyond PRESENT_ZOOM so tilt + finger parallax
// never reveals the stage letterboxing.
const PARALLAX_MAX_X = 22;
const PARALLAX_MAX_Y = 16;
// Opposite room drift while scratching — girl layers stay locked.
const PARALLAX_FINGER_MAX = 16;
const PARALLAX_FINGER_GAIN = 0.22;
const BG_OVERSCAN = Math.max(
  PRESENT_ZOOM,
  1 + (2 * (PARALLAX_MAX_X + PARALLAX_FINGER_MAX)) / CANVAS_WIDTH,
  1 + (2 * (PARALLAX_MAX_Y + PARALLAX_FINGER_MAX)) / CANVAS_HEIGHT,
);
// Idle “alive” sway for synced bikini + clothes before the first scratch.
// Soft motion after load — mostly up/down with a slight right drift.
const IDLE_SWAY_AMP_X = 2.8;
const IDLE_SWAY_AMP_Y = 5.5;
const IDLE_SWAY_PERIOD_MS = 4200;
const IDLE_SWAY_EASE = 0.04;
// Softly ease girl cam toward lock (center) / unlock — no hard snap.
const GIRL_CAM_EASE = 0.085;
// Room blur eases slower than the girl lock; keep blur subtle.
const BG_FX_EASE = 0.035;
const BG_BLUR_PX = 7;
const BG_BRIGHTNESS_DIM = 0.8;

type ScratchMark = { u: number; v: number; radius: number };

/** Skip GPU sample when the stroke is nowhere near the symbol. */
const SYMBOL_REVEAL_UV_RADIUS = 0.06;
/** Require the scratch map itself to be clear at the symbol UV — stops icons
 * floating over still-opaque clothing just because a stroke passed nearby. */
const SYMBOL_SCRATCH_REVEAL_THRESHOLD = 0.55;
/** Lottie backing store matches the CSS marker so the find-bounce doesn't
 * upscale a soft canvas. */
const BODY_SYMBOL_ICON_PX = 44;
/** Bubbles bounce in one after another: delay per bubble, and how many steps before it stops growing. */
const BUBBLE_POP_STAGGER_MS = 45;
const BUBBLE_POP_STAGGER_MAX_STEPS = 8;

// Ring one unfound mark at a time once the player is idle and either only a few
// remain or the garment already reads as finished. The garment threshold is the
// generous one (a grid point ticks when a stroke passes within SCRATCH_RADIUS),
// while a symbol needs the scratch map itself past
// SYMBOL_SCRATCH_REVEAL_THRESHOLD at its exact UV — so the card can look done
// with symbols still missing, leaving nowhere obvious left to scratch.
const HINT_REMAINING_MAX = 3;
const HINT_IDLE_MS = 2200;
const HINT_PULSE_DWELL_MS = 2600;
const HINT_PULSE_GAP_MS = 1600;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function clamp(value: number, lo: number, hi: number) {
  return value < lo ? lo : value > hi ? hi : value;
}

type AutoScratchSettings = {
  enabled: boolean;
  speed: number;
};

const AUTO_SCRATCH_DEFAULTS: AutoScratchSettings = {
  enabled: false,
  speed: 58,
};

type SymbolAudioState = {
  ctx: AudioContext | null;
};

type GameResult = "win" | "lose";

function buildSessionSymbols(): number[] {
  return buildBodySymbols("photo");
}

/** True once enough is scratched for auto scratch to take over the last stretch. */
function hasReachedAutoFinish(revealedCount: number, sampleCount: number) {
  if (sampleCount === 0) return false;
  return revealedCount >= Math.ceil(sampleCount * AUTO_FINISH_REVEAL_FRACTION);
}

function isGarmentFullyRevealed(
  revealedCount: number,
  sampleCount: number,
  autoMode: boolean,
) {
  if (sampleCount === 0) return false;
  if (autoMode) return revealedCount >= sampleCount;
  return (
    revealedCount >= Math.ceil(sampleCount * FULL_REVEAL_MANUAL_THRESHOLD)
  );
}

/** asian_2_slot_01 → asian_2; bare ids pass through. */
function parentMotionCardId(entryId: string): string {
  const match = entryId.trim().match(/^(.*)_slot_\d+$/i);
  return match ? match[1] : entryId.trim();
}

function playlistForParent(
  cards: PhotoScratchCardEntry[],
  parentId: string,
): PhotoScratchCardEntry[] {
  const parent = parentId.trim();
  if (!parent) return [];
  const prefix = `${parent}_slot_`;
  return cards
    .filter((card) => card.id === parent || card.id.startsWith(prefix))
    .sort((a, b) =>
      a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" }),
    );
}

function playlistForGameSession(
  cards: PhotoScratchCardEntry[],
  session: GameSession,
): PhotoScratchCardEntry[] {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const ordered: PhotoScratchCardEntry[] = [];
  for (const id of session.wonPhotoIds) {
    const card = byId.get(id);
    if (card) ordered.push(card);
  }
  return ordered;
}

const loadSoundEnabled = () => effectiveSoundEffect();

function loadAutoScratchSettings(): AutoScratchSettings {
  // Photo scratch hides AutoScratch — never restore a motion-card "on" toggle.
  if (typeof window === "undefined") {
    return { ...AUTO_SCRATCH_DEFAULTS, enabled: false };
  }
  try {
    const raw = localStorage.getItem(AUTO_SCRATCH_STORAGE_KEY);
    if (!raw) return { ...AUTO_SCRATCH_DEFAULTS, enabled: false };
    const parsed = JSON.parse(raw) as Partial<AutoScratchSettings>;
    return {
      enabled: false,
      speed: clamp(
        Number(parsed.speed) || AUTO_SCRATCH_DEFAULTS.speed,
        1,
        120,
      ),
    };
  } catch {
    return { ...AUTO_SCRATCH_DEFAULTS, enabled: false };
  }
}

function ensureSymbolAudio(state: SymbolAudioState) {
  if (typeof window === "undefined") return null;
  state.ctx ??= getGameAudioContext();
  if (!state.ctx) return null;
  if (state.ctx.state === "suspended") void state.ctx.resume();
  return state.ctx;
}

function scheduleTone(
  ctx: AudioContext,
  startAt: number,
  frequency: number,
  durationS: number,
  volume: number,
  type: OscillatorType = "triangle",
  output: AudioNode = getGameAudioOutput(ctx),
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0001), startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationS);
  osc.connect(gain);
  gain.connect(output);
  osc.start(startAt);
  osc.stop(startAt + durationS + 0.02);
}

function playGameOutcomeSound(
  state: SymbolAudioState,
  outcome: GameResult,
  enabled: boolean,
): number {
  if (!enabled) return GAME_OUTCOME_SILENT_DELAY_MS;

  const ctx = ensureSymbolAudio(state);
  if (!ctx) return 1800;

  const now = gameAudioStartTime(ctx);
  const out =
    soundMixOutput(outcome === "win" ? "win" : "lose") ?? getGameAudioOutput(ctx);
  const tone = (
    startAt: number,
    frequency: number,
    durationS: number,
    volume: number,
    type: OscillatorType = "triangle",
  ) => {
    scheduleTone(ctx, startAt, frequency, durationS, volume, type, out);
  };

  if (outcome === "win") {
    const sparkle = [
      523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1174.66, 1318.51,
      1567.98, 1760, 2093,
    ];
    const sparkleStep = 0.048;
    sparkle.forEach((freq, index) => {
      tone(now + index * sparkleStep, freq, 0.09, 0.17, "sine");
      if (index % 2 === 0) {
        tone(
          now + index * sparkleStep + 0.012,
          freq * 2,
          0.055,
          0.09,
          "triangle",
        );
      }
    });

    const fanfareStart = now + sparkle.length * sparkleStep + 0.06;
    const fanfare = [523.25, 659.25, 783.99, 987.77, 1174.66];
    fanfare.forEach((freq, index) => {
      const t = fanfareStart + index * 0.1;
      tone(t, freq, 0.15, 0.3, "square");
      tone(t, freq * 0.5, 0.15, 0.14, "sawtooth");
      tone(t + 0.04, freq * 1.5, 0.08, 0.08, "triangle");
    });

    const chordAt = fanfareStart + fanfare.length * 0.1 + 0.1;
    const chord = [261.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((freq, index) => {
      const type: OscillatorType = index < 2 ? "sawtooth" : "triangle";
      tone(chordAt, freq, 0.78, index < 2 ? 0.11 : 0.13, type);
    });

    const glitterStart = chordAt + 0.12;
    const glitter = [2093, 2349, 2637, 2793, 3136, 3520];
    glitter.forEach((freq, index) => {
      tone(glitterStart + index * 0.045, freq, 0.11, 0.11, "sine");
    });

    const shimmerStart = glitterStart + glitter.length * 0.045 + 0.08;
    for (let i = 0; i < 6; i += 1) {
      tone(
        shimmerStart + i * 0.06,
        1760 + i * 110,
        0.07,
        0.09,
        "sine",
      );
    }

    const endTime = shimmerStart + 6 * 0.06 + 0.35;
    return (endTime - now) * 1000 + GAME_OUTCOME_OVERLAY_PAD_MS;
  }

  // No match is a resolved outcome, not a loss — a soft low chime that settles,
  // never a descending "you lost" sting.
  tone(now, 523.25, 0.34, 0.09, "sine");
  tone(now + 0.13, 392, 0.5, 0.075, "sine");
  return 700 + GAME_OUTCOME_OVERLAY_PAD_MS;
}

function buildRevealSamples(mesh: TrackedMesh | null): Vec2[] {
  const samplesAcross = 13;
  const samplesDown = 18;
  const garment = mesh?.garment ?? null;
  const cols = mesh?.cols ?? 0;
  const rows = mesh?.rows ?? 0;
  const points: Vec2[] = [];

  for (let yIndex = 0; yIndex <= samplesDown; yIndex += 1) {
    for (let xIndex = 0; xIndex <= samplesAcross; xIndex += 1) {
      const u = xIndex / samplesAcross;
      const v = yIndex / samplesDown;
      if (garment && cols > 0 && rows > 0) {
        const col = Math.round(u * (cols - 1));
        const row = Math.round(v * (rows - 1));
        if (!garment[row * cols + col]) continue;
      }
      points.push({ x: u, y: v });
    }
  }

  return points;
}

function densifyScratchPath(points: Vec2[], maxStep: number): Vec2[] {
  if (points.length === 0) return [];
  const out: Vec2[] = [{ x: points[0].x, y: points[0].y }];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= maxStep) {
      out.push(b);
      continue;
    }
    const steps = Math.ceil(dist / maxStep);
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      out.push({ x: a.x + dx * t, y: a.y + dy * t });
    }
  }
  return out;
}

function isGarmentUv(mesh: TrackedMesh | null, u: number, v: number) {
  const garment = mesh?.garment ?? null;
  const cols = mesh?.cols ?? 0;
  const rows = mesh?.rows ?? 0;
  if (!garment || cols <= 0 || rows <= 0) return true;
  const col = Math.round(clamp(u, 0, 1) * (cols - 1));
  const row = Math.round(clamp(v, 0, 1) * (rows - 1));
  return Boolean(garment[row * cols + col]);
}

// Parallel ↙ strokes (u+v = const): top → bottom on each line; lines sweep top-left → bottom-right.
function buildAutoScratchPath(mesh: TrackedMesh | null): Vec2[] {
  const lineCount = AUTO_SCRATCH_DIAGONAL_LINES;
  const lines: { startU: number; startV: number; points: Vec2[] }[] = [];

  for (let i = 0; i <= lineCount; i += 1) {
    const s = (i / lineCount) * 2;
    let startU: number;
    let startV: number;
    let endU: number;
    let endV: number;
    if (s <= 1) {
      startU = s;
      startV = 0;
      endU = 0;
      endV = s;
    } else {
      const t = s - 1;
      startU = 1;
      startV = 1 - t;
      endU = 1 - t;
      endV = 1;
    }

    const span = Math.hypot(endU - startU, endV - startV);
    if (span < 1e-6) continue;

    const linePoints: Vec2[] = [];
    const stepsAlong = Math.max(
      2,
      Math.ceil(span / (AUTO_SCRATCH_PATH_STEP_UV * 1.8)),
    );
    for (let j = 0; j <= stepsAlong; j += 1) {
      const f = j / stepsAlong;
      const u = startU + (endU - startU) * f;
      const v = startV + (endV - startV) * f;
      if (!isGarmentUv(mesh, u, v)) continue;
      linePoints.push({ x: u, y: v });
    }
    if (linePoints.length === 0) continue;
    lines.push({
      startU: linePoints[0].x,
      startV: linePoints[0].y,
      points: linePoints,
    });
  }

  lines.sort((a, b) => {
    if (Math.abs(a.startV - b.startV) > 1e-4) return a.startV - b.startV;
    return a.startU - b.startU;
  });

  const sparse: Vec2[] = [];
  for (const line of lines) {
    sparse.push(...densifyScratchPath(line.points, AUTO_SCRATCH_PATH_STEP_UV));
  }
  return sparse;
}

function worldPointToStage(
  worldPoint: Vec2,
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  camera: { x: number; y: number },
): Vec2 {
  const canvasRect = canvas.getBoundingClientRect();
  const stageRect = stage.getBoundingClientRect();
  const refClipX = (worldPoint.x / CANVAS_WIDTH) * 2 - 1;
  const refClipY = 1 - (worldPoint.y / CANVAS_HEIGHT) * 2;
  const presentX =
    ((refClipX * PRESENT_ZOOM + camera.x + 1) / 2) * CANVAS_WIDTH;
  const presentY =
    ((1 - (refClipY * PRESENT_ZOOM + camera.y)) / 2) * CANVAS_HEIGHT;
  const clientX =
    canvasRect.left + (presentX / CANVAS_WIDTH) * canvasRect.width;
  const clientY =
    canvasRect.top + (presentY / CANVAS_HEIGHT) * canvasRect.height;
  return { x: clientX - stageRect.left, y: clientY - stageRect.top };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    // Bust HTTP cache so rematched cutouts show up without a hard refresh war.
    const join = src.includes("?") ? "&" : "?";
    img.src = `${src}${join}t=${Date.now()}`;
  });
}

function workCardPreviewPath(cardId: string, file: string) {
  return `/api/files/preview?path=${encodeURIComponent(`.tmp/photo-flow/${cardId}/${file}`)}`;
}

async function loadWorkCardAssets(cardId: string) {
  const [back, mid, front, meshRes] = await Promise.all([
    loadImage(workCardPreviewPath(cardId, "background.png")),
    loadImage(workCardPreviewPath(cardId, "bikini.png")),
    loadImage(workCardPreviewPath(cardId, "clothes.png")),
    fetch(workCardPreviewPath(cardId, "mesh.json"), { cache: "no-store" }),
  ]);
  if (!meshRes.ok)
    throw new Error(`Work-folder mesh missing (${meshRes.status})`);
  const meshData = await meshRes.json();
  const mesh = parseTrackedMesh(meshData);
  if (!mesh) throw new Error(`Invalid work-folder mesh for ${cardId}`);
  return { back, mid, front, mesh, label: `${cardId} (unpublished preview)` };
}

async function loadSampleAssets() {
  const [back, mid, front, meshRes] = await Promise.all([
    loadImage(BACK_LAYER_SRC),
    loadImage(MID_LAYER_SRC),
    loadImage(FRONT_LAYER_SRC),
    fetch(MESH_SRC),
  ]);
  if (!meshRes.ok) throw new Error(`Failed to load mesh (${meshRes.status})`);
  const meshData = await meshRes.json();
  const mesh = parseTrackedMesh(meshData);
  if (!mesh) throw new Error("Invalid photo-scratch mesh.json");
  return { back, mid, front, mesh, label: "Sample assets" };
}

function resolvePublishedEntry(
  cards: PhotoScratchCardEntry[],
  cardId: string,
): PhotoScratchCardEntry | undefined {
  const exact = cards.find((card) => card.id === cardId);
  if (exact) return exact;
  // Motion-card id → first published photo-scratch slot (asian_2 → asian_2_slot_01).
  const prefix = `${cardId}_`;
  return cards.find((card) => card.id.startsWith(prefix));
}

async function loadCardAssets(cardId: string) {
  const cards = await fetchPhotoScratchIndex();
  const entry = resolvePublishedEntry(cards, cardId);
  if (!entry) throw new Error(`Photo card not found: ${cardId}`);
    const [back, mid, front, meshRes] = await Promise.all([
    loadImage(entry.background),
    loadImage(entry.bikini),
    loadImage(entry.clothes),
    fetch(`${entry.mesh}${entry.mesh.includes("?") ? "&" : "?"}t=${Date.now()}`, {
      cache: "no-store",
    }),
  ]);
  if (!meshRes.ok) throw new Error(`Failed to load mesh (${meshRes.status})`);
  const meshData = await meshRes.json();
  const mesh = parseTrackedMesh(meshData);
  if (!mesh) throw new Error(`Invalid mesh for card ${cardId}`);
  return { back, mid, front, mesh, label: entry.label };
}

async function loadCardAssetsWithFallback(cardId: string) {
  try {
    return await loadCardAssets(cardId);
  } catch (publishedError) {
    try {
      return await loadWorkCardAssets(cardId);
    } catch {
      throw publishedError;
    }
  }
}

function densifyStrokeSegment(
  from: Vec2,
  to: Vec2,
  maxStep: number,
  maxPoints: number,
): Vec2[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxStep) return [from, to];
  const steps = Math.ceil(dist / maxStep);
  const points: Vec2[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    points.push({ x: from.x + dx * t, y: from.y + dy * t });
  }
  if (points.length <= maxPoints) return points;
  const kept: Vec2[] = [points[0]];
  const lastIndex = points.length - 1;
  for (let i = 1; i < maxPoints - 1; i += 1) {
    const idx = Math.round((i / (maxPoints - 1)) * lastIndex);
    kept.push(points[idx]);
  }
  kept.push(points[lastIndex]);
  return kept;
}

function toGlSample(
  sample: TrackedMeshSample,
  garment: number[] | null = null,
) {
  return {
    cols: sample.cols,
    rows: sample.rows,
    uv: sample.uv,
    verts: sample.verts,
    vis: sample.vis,
    garment,
  };
}

function pxToClipX(px: number, cssWidth: number) {
  return clamp((px / cssWidth) * 2, -(PRESENT_ZOOM - 1), PRESENT_ZOOM - 1);
}

function pxToClipY(px: number, cssHeight: number) {
  return clamp((px / cssHeight) * 2, -(PRESENT_ZOOM - 1), PRESENT_ZOOM - 1);
}

function groupCamerasFromParallax(
  state: ParallaxState | null,
  cssWidth: number,
  cssHeight: number,
): ImageLayerCameras {
  const group = state?.group ?? { x: 0, y: 0 };
  const cam = {
    x: pxToClipX(group.x, cssWidth),
    y: pxToClipY(group.y, cssHeight),
  };
  return { back: cam, mid: cam, front: cam };
}

function motionStatusLabel(status: string) {
  switch (status) {
    case "active":
      return "motion active";
    case "pending":
      return "requesting…";
    case "denied":
      return "permission denied";
    case "insecure":
      return "needs HTTPS";
    case "unsupported":
      return "unsupported";
    default:
      return "idle";
  }
}

export function PhotoScratch({
  onLeave,
  loopFromIntro = false,
}: {
  onLeave?: () => void;
  /** Lab: after a card finishes, replay it from the theme intro. */
  loopFromIntro?: boolean;
} = {}) {
  const { authed, bumpInventoryRevision } = useAuth();
  const { addCoins, addDiamonds, spendCoins, spendDiamonds, diamonds } =
    useWallet();
  /** Server-issued scratch hand — required to persist 10% coin awards. */
  const handIdRef = useRef("");
  const handCardIdRef = useRef<string | null>(null);
  const handStartGenRef = useRef(0);
  /** Theme toggle only. A paid launch always awards, even on an owned card. */
  const freePlayLaunch = isFreePlayUrl();
  /** Practice zeroes a prize. Free play still shows it, then gives it back. */
  const practiceRef = useRef(false);
  /** Free-play juice shown this visit — taken back when the card ends. */
  const freePlayCreditRef = useRef({ coins: 0, diamonds: 0 });
  /** Quota spent / hand start failed — skip sparkle coins only, not diamonds. */
  const coinAwardsDisabledRef = useRef(false);
  const handCurrencyRef = useRef<"coins" | "diamonds">("coins");
  const [handCurrency, setHandCurrency] = useState<"coins" | "diamonds">("coins");
  /** 10% bands crossed while the paid hand POST is still in flight. */
  const pendingMilestonesRef = useRef<number[]>([]);
  const bgImageRef = useRef<HTMLImageElement>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const introVideoElRef = useRef<HTMLVideoElement | null>(null);
const setIntroVideoEl = useCallback((el: HTMLVideoElement | null) => {
  const prev = introVideoElRef.current;
  if (prev && prev !== el) unbindThemeIntroVideo(prev);
  introVideoElRef.current = el;
  if (el) bindThemeIntroVideo(el);
}, []);
  const fgRendererRef = useRef<GarmentGLRenderer | null>(null);
  const trackedMeshRef = useRef<TrackedMesh | null>(null);
  const trackedSampleRef = useRef<TrackedMeshSample | null>(null);
  const backImageRef = useRef<HTMLImageElement | null>(null);
  const midImageRef = useRef<HTMLImageElement | null>(null);
  const frontImageRef = useRef<HTMLImageElement | null>(null);
  const marksRef = useRef<ScratchMark[]>([]);
  const bodyMarkerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const revealedPointsRef = useRef<boolean[]>(
    Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false),
  );
  /** Single shared pulsar — repositioned onto one unfound mark at a time. */
  const huntPulsarRef = useRef<HTMLDivElement | null>(null);
  const huntPulsarStyleRef = useRef({
    transform: "",
    active: false,
    index: -1,
  });
  /** Last scratch activity — the pulsar waits HINT_IDLE_MS after this. */
  const huntHintActivityAtRef = useRef(performance.now());
  const huntHintCycleRef = useRef<HuntHintCycle>({
    index: -1,
    shownAt: 0,
    phase: "show",
  });
  const lastScratchWorldRef = useRef<Vec2 | null>(null);
  const isScratchingRef = useRef(false);
  const coinBadge = useScratchCoinBadge({
    isScratchingRef,
  });
  /** Top coin badge — session points only (starts 0, +bubble pops). */
  const [sessionCoinTotal, setSessionCoinTotal] = useState(0);
  const [sessionCoinPopNonce, setSessionCoinPopNonce] = useState(0);
  const [sessionCoinAward, setSessionCoinAward] = useState(0);
  const [sessionCoinKey, setSessionCoinKey] = useState(0);

  function resetSessionCoinTotal() {
    setSessionCoinTotal(0);
    setSessionCoinPopNonce(0);
    setSessionCoinAward(0);
    setSessionCoinKey((key) => key + 1);
  }
  const scratchStartedRef = useRef(false);
  const idleSwayRef = useRef<Vec2>({ x: 0, y: 0 });
  const girlCamRef = useRef<Vec2>({ x: 0, y: 0 });
  const bgBlurRef = useRef(0);
  const bgBrightnessRef = useRef(1);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const revealSamplesRef = useRef<Vec2[]>([]);
  const revealedRef = useRef<boolean[]>([]);
  const revealedCountRef = useRef(0);
  // Fine UV record of cleared fabric; scratch audio only plays while the
  // latest stamps cleared something new.
  const scratchCoverageRef = useRef(createScratchCoverage());
  const strokeFreshnessRef = useRef(createStrokeFreshness());
  const lastStampUvRef = useRef<{ u: number; v: number } | null>(null);
  const strokeFreshRef = useRef(false);
  const celebrateProgressRef = useRef(0);
  const celebrateUntilRef = useRef(0);
  const celebrateTimerRef = useRef<number | null>(null);
  const [cursorHost, setCursorHost] = useState<HTMLDivElement | null>(null);
  const [cursorFxCelebrate, setCursorFxCelebrate] = useState(false);
  const [cursorFxBurstNonce, setCursorFxBurstNonce] = useState(0);
  const [cursorFxBurstCount, setCursorFxBurstCount] = useState(() =>
    celebrateBurstCount(1, PHOTO_CURSOR_FX.coarsePointer),
  );
  const [cursorFxParticleTypes, setCursorFxParticleTypes] = useState<
    ParticleType[]
  >([]);
  const autoPathRef = useRef<Vec2[]>([]);
  const autoPathIndexRef = useRef(0);
  const autoPathProgressRef = useRef(0);
  const lastFrameTimeRef = useRef(0);
  const symbolAudioRef = useRef<SymbolAudioState>({ ctx: null });
  const claimedRef = useRef(false);
  const gameResultPendingRef = useRef<GameResult | null>(null);
  const gameResultTimerRef = useRef<number | null>(null);
  const gameResultLeaveTimerRef = useRef<number | null>(
    null,
  );
  const tryResolveGameRef = useRef<() => void>(() => undefined);
  const enterCardResultRef = useRef<() => void>(() => undefined);
  const advanceAfterResultRef = useRef<() => void>(() => undefined);
  const completedCardIdsRef = useRef<string[]>([]);
  /** Blocks scratch input while the next card is loading. */
  const cardTransitionRef = useRef(false);
  /** One completion resolve per card — reset when a new card begins. */
  const scratchCompletionHandledRef = useRef(false);
  const applyScratchAtUvRef = useRef<
    (u: number, v: number, radius: number) => number
  >(() => 0);
  const parallaxStateRef = useRef<ParallaxState | null>({
    fg: { x: 0, y: 0 },
    bg: { x: 0, y: 0 },
    group: { x: 0, y: 0 },
  });

  const {
    enabled: motionEnabled,
    permission: motionPermission,
    subscribe: subscribeMotion,
  } = useMotion();
  const motionTiltOn = motionEnabled && motionPermission === "granted";

  const parallax = useDeviceParallax({
    stageRef,
    stateOutRef: parallaxStateRef,
    maxX: PARALLAX_MAX_X,
    maxY: PARALLAX_MAX_Y,
    // Smaller rangeDeg = more travel per degree of tilt (compass feels livelier).
    rangeDeg: 12,
    bgGain: 1.15,
    fingerGain: PARALLAX_FINGER_GAIN,
    fingerMax: PARALLAX_FINGER_MAX,
    fingerMovesGroup: false,
    smooth: 0.12,
    enabled: motionTiltOn,
    subscribe: subscribeMotion,
  });

  const [loadError, setLoadError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useMarkPageReady(ready || loadError != null);
  useEffect(() => {
    if (!PHOTO_CURSOR_FX.fairyDust) return;
    let cancelled = false;
    void loadLottieUrlSource(COIN_LOTTIE_SRC, "Diamond Coin.lottie")
      .then((result) => {
        if (cancelled) return;
        setCursorFxParticleTypes([
          {
            id: "photo-cursor-fx-coin",
            kind: "lottie",
            name: result.name,
            source: result.source,
          },
        ]);
      })
      .catch(() => {
        if (!cancelled) setCursorFxParticleTypes([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => () => clearCelebrateTimer(), []);
  const [showMesh, setShowMesh] = useState(false);
  const [scratchCount, setScratchCount] = useState(0);
  const [isScratching, setIsScratching] = useState(false);
  const [pageOrigin, setPageOrigin] = useState("");
  const [usingSample, setUsingSample] = useState(true);
  const [uploadLabel, setUploadLabel] = useState("Sample assets");
  const [backSrc, setBackSrc] = useState(BACK_LAYER_SRC);
  const [midSrc, setMidSrc] = useState(MID_LAYER_SRC);
  const [frontSrc, setFrontSrc] = useState(FRONT_LAYER_SRC);
  const [showLayerBg, setShowLayerBg] = useState(true);
  const [showLayerMid, setShowLayerMid] = useState(true);
  const [showLayerClothes, setShowLayerClothes] = useState(true);
  const showLayersRef = useRef({
    bg: true,
    mid: true,
    clothes: true,
  });
  showLayersRef.current = {
    bg: showLayerBg,
    mid: showLayerMid,
    clothes: showLayerClothes,
  };
  const [sessionSymbols, setSessionSymbols] =
    useState<number[]>(buildSessionSymbols);
  const sessionSymbolsRef = useRef(sessionSymbols);
  sessionSymbolsRef.current = sessionSymbols;
  const [matchBubbleColors, setMatchBubbleColors] = useState<
    ReadonlyMap<number, string>
  >(() => new Map());
  const matchBubbleColorsRef = useRef(matchBubbleColors);
  matchBubbleColorsRef.current = matchBubbleColors;
  const [colorSequence, setColorSequence] =
    useState<ColorSequence>(EMPTY_COLOR_SEQUENCE);
  const colorSequenceRef = useRef(colorSequence);
  colorSequenceRef.current = colorSequence;
  const [clickedBubbles, setClickedBubbles] = useState<boolean[]>(() =>
    Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false),
  );
  const clickedBubblesRef = useRef(clickedBubbles);
  clickedBubblesRef.current = clickedBubbles;
  const [poppedBubbles, setPoppedBubbles] = useState<boolean[]>(() =>
    Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false),
  );
  const poppedBubblesRef = useRef(poppedBubbles);
  poppedBubblesRef.current = poppedBubbles;
  const [comboBurst, setComboBurst] = useState<{ src: string; token: number } | null>(
    null,
  );
  const bubbleSoundBankRef = useRef<BubbleSoundBank>(EMPTY_BUBBLE_SOUND_BANK);
  const tapStepRef = useRef(0);
  /** Consecutive finished sets without a wrong tap — drives combo moan / burst. */
  const comboStreakRef = useRef(0);
  const lastRightSoundRef = useRef<string | null>(null);
  const lastWrongSoundRef = useRef<string | null>(null);
  const bubblePopRef = useRef<BubblePopApi | null>(null);
  const bubblePopCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const feverWispsRef = useRef<FeverWispsApi | null>(null);
  const feverWispsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const autoFinishStartedRef = useRef(false);
  const [introGateActive, setIntroGateActive] = useState(false);
  const introGateActiveRef = useRef(introGateActive);
  introGateActiveRef.current = introGateActive;
  /** Bumps to remount Ready→Go per card / replay. */
  const [readyGoToken, setReadyGoToken] = useState(0);
  const readyGoTokenRef = useRef(0);
  /** POP COINS countdown while color bubbles are collectible. */
  const [bubbleCollectTimer, setBubbleCollectTimer] = useState<{
    token: number;
  } | null>(null);
  const bubbleCollectArmedRef = useRef(false);
  const bubbleCollectStartedAtRef = useRef(0);
  const scorePopIdRef = useRef(1);
  /** Last popped score this collect window — next pop may only stay flat or fall. */
  const lastScorePopValueRef = useRef(Number.POSITIVE_INFINITY);
  const [scorePops, setScorePops] = useState<PhotoScorePop[]>([]);
  /**
   * After Ready→Go: top 5→1. Clear the garment 100% before 5s → fire ×10.
   * Slower than 5s → normal. Badge shows once earned (at 100% in time).
   */
  const [fireRushToken, setFireRushToken] = useState<number | null>(null);
  const fireRushTokenRef = useRef<number | null>(null);
  fireRushTokenRef.current = fireRushToken;
  /** Fever stays mounted with CSS leave while POP COINS enters. */
  const [feverSlotLeaving, setFeverSlotLeaving] = useState(false);
  const fireRushStartedAtRef = useRef(0);
  const fireRushHideTimerRef = useRef<number | null>(null);
  const [fireModeEarned, setFireModeEarned] = useState(false);
  const fireModeEarnedRef = useRef(false);
  const fireModeMissedRef = useRef(false);
  /** `?debug=1` — force fever + freeze POP COINS so bubbles can be tested. */
  const photoDebugEnabled =
    (import.meta.env.DEV || import.meta.env.VITE_ENABLE_LABS === "1") &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("debug");
  const [debugTimerFrozen, setDebugTimerFrozen] = useState(false);
  const debugTimerFrozenRef = useRef(false);
  const [setFlights, setSetFlights] = useState<
    {
      id: number;
      typeId: number;
      color: string;
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
    }[]
  >([]);
  /** Completed-set symbols parked under the pause control after flight. */
  const [parkedSetSymbols, setParkedSetSymbols] = useState<
    { id: number; typeId: number; color: string; x: number; y: number }[]
  >([]);
  const setFlightIdRef = useRef(0);
  const parkedCountRef = useRef(0);
  const [matchOutcome, setMatchOutcome] = useState<MatchGameOutcome | null>(
    null,
  );
  const matchOutcomeRef = useRef<MatchGameOutcome | null>(null);
  const [revealedSymbols, setRevealedSymbols] = useState(0);
  const [bodyRevealed, setBodyRevealed] = useState<boolean[]>(() =>
    Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false),
  );
  const [hasBodySymbols, setHasBodySymbols] = useState(false);
  /** Points on the loaded mesh that this round actually hunts. 0 = no hunt. */
  const [huntTotal, setHuntTotal] = useState(0);
  const huntTotalRef = useRef(0);
  const [soundEnabled, setSoundEnabled] = useState(loadSoundEnabled);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const [autoScratch, setAutoScratch] = useState<AutoScratchSettings>(
    loadAutoScratchSettings,
  );
  const autoScratchRef = useRef(autoScratch);
  /** True while AutoScratch is the stroke keeping the scratch clips alive. */
  const autoScratchSoundingRef = useRef(false);
  autoScratchRef.current = autoScratch;
  /** Auto-clear garment after all body symbols found — not the settings toggle. */
  const finishAutoActiveRef = useRef(false);
  /** Hunt-complete finale (charge → shatter → hold); driven from the rAF loop. */
  const finaleStartRef = useRef<number | null>(null);
  const finaleTimelineRef = useRef<FinaleTimeline | null>(null);
  const finalePhaseRef = useRef<FinalePhase | null>(null);
  const finaleOriginRef = useRef<Vec2>({
    x: CANVAS_WIDTH / 2,
    y: CANVAS_HEIGHT / 2,
  });
  const garmentExplodedRef = useRef(false);
  const finaleBurstKeyRef = useRef(0);
  const [finalePhase, setFinalePhase] = useState<FinalePhase | null>(null);
  const [finaleBurst, setFinaleBurst] = useState<{
    key: number;
    x: number;
    y: number;
  } | null>(null);
  const revealedSymbolsRef = useRef(0);
  revealedSymbolsRef.current = revealedSymbols;
  const hasBodySymbolsRef = useRef(false);
  hasBodySymbolsRef.current = hasBodySymbols;
  const [claimed, setClaimed] = useState(false);
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const gameResultRef = useRef<GameResult | null>(null);
  gameResultRef.current = gameResult;
  const [, setGameResultLeaving] = useState(false);
  const [playlist, setPlaylist] = useState<PhotoScratchCardEntry[]>([]);
  const [selectedCardId, setSelectedCardIdState] = useState("");
  /** Choosing the card that is already open is a replay — it needs a new hand. */
  const [playVisit, setPlayVisit] = useState(() =>
    scratchHandAlreadyIssued(readCardIdFromLocation()) ? 1 : 0,
  );
  const setSelectedCardId = useCallback((id: string) => {
    setSelectedCardIdState((current) => {
      if (current && current === id) setPlayVisit((visit) => visit + 1);
      else setPlayVisit(0);
      return id;
    });
  }, []);
  const [completedCardIds, setCompletedCardIds] = useState<string[]>([]);
  completedCardIdsRef.current = completedCardIds;
  useEffect(() => {
    // Signed out — drop the hand so a later sign-in on the same card starts fresh.
    if (!authed) {
      handStartGenRef.current += 1;
      handIdRef.current = "";
      handCardIdRef.current = null;
      practiceRef.current = false;
      coinAwardsDisabledRef.current = false;
      pendingMilestonesRef.current = [];
      return;
    }
    const key = selectedCardId.trim();
    if (!key) return;
    // Remount / effect re-run for the same visit must not start a duplicate hand.
    // A later visit of this card is a replay — its old hand is already claimed.
    if (playVisit === 0 && handCardIdRef.current === key) return;
    handIdRef.current = "";
    handCardIdRef.current = key;
    practiceRef.current = false;
    coinAwardsDisabledRef.current = false;
    pendingMilestonesRef.current = [];
    const gen = ++handStartGenRef.current;
    void startScratchHand(key, {
      visit: playVisit,
    }).then((result) => {
      if (gen !== handStartGenRef.current) return;
      if (result?.handId) {
        handIdRef.current = result.handId;
        handCurrencyRef.current = result.currency === "diamonds" ? "diamonds" : "coins";
        setHandCurrency(handCurrencyRef.current);
        // Owned-card replays still award. Free play shows the win, then
        // gives it back — it must not skip minting.
        practiceRef.current = false;
        flushHeldScratchMilestones(result.handId);
        return;
      }
      // Failed / quota — skip awards so the HUD cannot show coins refreshWallet
      // will later wipe. A later card change can start a new hand.
      coinAwardsDisabledRef.current = true;
      pendingMilestonesRef.current = [];
      if (handCardIdRef.current === key) handCardIdRef.current = null;
    });
  }, [authed, freePlayLaunch, playVisit, selectedCardId]);
  const [handSummaryDiamonds, setHandSummaryDiamonds] = useState<number | null>(
    null,
  );
  const [photoResult, setPhotoResult] = useState<{
    win: boolean;
    diamonds: number;
    resultId: string;
  } | null>(null);
  const photoResultRef = useRef(photoResult);
  photoResultRef.current = photoResult;
  const [cardFlowState, setCardFlowState] = useState<CardFlowState>("ready");
  const cardFlowStateRef = useRef(cardFlowState);
  cardFlowStateRef.current = cardFlowState;
  const [packFlowState, setPackFlowState] = useState<PackFlowState>("playing");
  const packFlowStateRef = useRef(packFlowState);
  packFlowStateRef.current = packFlowState;
  const [introVideoUrl, setIntroVideoUrl] = useState("");
  const [introStillsOn, setIntroStillsOn] = useState(false);
  const [introStillSrc, setIntroStillSrc] = useState("");
  const [introFlash, setIntroFlash] = useState(false);
  const [introActive, setIntroActive] = useState(false);
  const [introCover, setIntroCover] = useState(false);
  const [introLeaving, setIntroLeaving] = useState(false);
  const introActiveRef = useRef(false);
  introActiveRef.current = introActive;
  const introCoverRef = useRef(false);
  introCoverRef.current = introCover;
  const introStillsOnRef = useRef(false);
  introStillsOnRef.current = introStillsOn;
  const introFreezeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const introFadeTimerRef = useRef<number | null>(null);
  const dismissIntroRef = useRef<() => void>(() => {});
  // Theme ids whose intro clip has already played this session — one
  // playthrough per theme, even across multiple motion cards / photo slots.
  const introShownForThemeRef = useRef<Set<string>>(new Set());
  /**
   * Cold refresh has no audio gesture — wait for Tap to play. Play/Continue
   * already called unlockCountdownSound(), so this starts true then.
   */
  const [entryReady, setEntryReady] = useState(
    () => !loadSoundEnabled() || isCountdownSoundUnlocked(),
  );
  const entryReadyRef = useRef(entryReady);
  entryReadyRef.current = entryReady;
  const pendingIntroEntryRef = useRef<{
    entry: PhotoScratchCardEntry | undefined;
  } | null>(null);

  function trackObjectUrl(url: string) {
    objectUrlsRef.current.push(url);
    return url;
  }

  function revokeObjectUrls() {
    for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
    objectUrlsRef.current = [];
  }

  function loadImageFromFile(file: File): Promise<HTMLImageElement> {
    return loadImage(trackObjectUrl(URL.createObjectURL(file)));
  }

  function clearGameResultTimer() {
    if (gameResultTimerRef.current !== null) {
      window.clearTimeout(gameResultTimerRef.current);
      gameResultTimerRef.current = null;
    }
  }

  function photoHuntComplete(found: number) {
    const total = huntTotalRef.current;
    return total > 0 && found >= total;
  }

  function isBodyScratchLocked() {
    // Garment finale owns the stage — a finger still down must not paint.
    if (finaleStartRef.current !== null || garmentExplodedRef.current) {
      return true;
    }
    if (!entryReadyRef.current) return true;
    if (introGateActiveRef.current) return true;
    if (introActiveRef.current) return true;
    return false;
  }

  function beginReadyGoCountdown() {
    readyGoTokenRef.current += 1;
    setReadyGoToken(readyGoTokenRef.current);
    introGateActiveRef.current = true;
    setIntroGateActive(true);
    // Catalog list rows are often slim (no intro/assets) — stills must still
    // arm under Ready/Go for the demo police card.
    const cardId =
      selectedCardId.trim() || readCardIdFromLocation();
    if (
      isDemoPoliceFlashIntro(cardId) &&
      !introStillsOnRef.current &&
      !introActiveRef.current
    ) {
      armIntroForEntry({
        id: cardId,
        label: cardId,
        theme_id: "police",
      } as PhotoScratchCardEntry);
    }
  }

  function clearFireRushHideTimer() {
    if (fireRushHideTimerRef.current != null) {
      window.clearInterval(fireRushHideTimerRef.current);
      fireRushHideTimerRef.current = null;
    }
  }

  function clearFireModeState() {
    clearFireRushHideTimer();
    fireRushStartedAtRef.current = 0;
    fireModeEarnedRef.current = false;
    fireModeMissedRef.current = false;
    setFeverSlotLeaving(false);
    setFireRushToken(null);
    setFireModeEarned(false);
  }

  function beginFireRush() {
    clearFireRushHideTimer();
    fireModeEarnedRef.current = false;
    fireModeMissedRef.current = false;
    setFireModeEarned(false);
    fireRushStartedAtRef.current = performance.now();
    setFireRushToken((token) => (token ?? 0) + 1);
    // Pause-aware deadline: only counts down while the pause overlay is closed.
    let remainingMs = GARMENT_AUTO_SCRATCH_S * 1000;
    let lastTick = performance.now();
    fireRushHideTimerRef.current = window.setInterval(() => {
      const now = performance.now();
      const paused =
        typeof document !== "undefined" &&
        Boolean(document.querySelector(".game-pause"));
      if (!paused) {
        remainingMs -= now - lastTick;
        if (remainingMs <= 0) {
          clearFireRushHideTimer();
          expireFireRush();
        }
      }
      lastTick = now;
    }, 100);
  }

  const beginFinishAutoScratchRef = useRef<() => void>(() => undefined);

  // Fever Mode burn-out (5s) → mark earn window missed if not already earned.
  useEffect(() => {
    const onMissed = () => {
      if (!fireModeEarnedRef.current) fireModeMissedRef.current = true;
    };
    window.addEventListener("fever:missed", onMissed);
    return () => window.removeEventListener("fever:missed", onMissed);
  }, []);

  const expireFireRush = useCallback(() => {
    clearFireRushHideTimer();
    // Keep Fever Mode mounted — parks on burn-out / missed frame (GPU loop already stopped).
    if (!fireModeEarnedRef.current) {
      fireModeMissedRef.current = true;
    }
    // Don't force auto-scratch once a result owns the HUD / card is leaving.
    if (
      photoResultRef.current != null ||
      cardFlowStateRef.current === "showing-result"
    ) {
      return;
    }
    // Clear whatever garment is left when the auto-scratch deadline hits.
    beginFinishAutoScratchRef.current();
  }, []);

  /**
   * Full clear / claim still within the 5s window → fever ×10 (fallback if
   * the 75% early path never fired).
   */
  function tryEarnFireModeOnFullScratch() {
    if (fireModeEarnedRef.current || fireModeMissedRef.current) return;
    const startedAt = fireRushStartedAtRef.current;
    if (startedAt <= 0) {
      fireModeMissedRef.current = true;
      return;
    }
    const elapsedMs = performance.now() - startedAt;
    if (elapsedMs >= FIRE_MODE_EARN_WINDOW_S * 1000) {
      fireModeMissedRef.current = true;
      return;
    }
    fireModeEarnedRef.current = true;
    setFireModeEarned(true);
  }

  /**
   * ≥75% garment clear within 5s of Ready→Go → earn Fever Mode and clear
   * the rest of the layer instantly. Past the window: no fever; 90% still autos.
   */
  function tryFeverEarnAndAutoScratch() {
    if (fireModeEarnedRef.current || fireModeMissedRef.current) return;
    if (claimedRef.current || autoFinishStartedRef.current) return;
    const startedAt = fireRushStartedAtRef.current;
    if (startedAt <= 0) return;
    if (performance.now() - startedAt >= FIRE_MODE_EARN_WINDOW_S * 1000) return;
    const sampleCount = revealSamplesRef.current.length;
    if (sampleCount === 0) return;
    if (
      revealedCountRef.current <
      Math.ceil(sampleCount * FEVER_EARN_REVEAL_FRACTION)
    ) {
      return;
    }
    fireModeEarnedRef.current = true;
    setFireModeEarned(true);
    finishGarmentInstantly();
  }

  /** Drop remaining clothes immediately (no auto-scratch brush-out). */
  function finishGarmentInstantly() {
    if (claimedRef.current) return;
    autoFinishStartedRef.current = true;
    finishAutoActiveRef.current = false;
    if (autoScratchRef.current.enabled) {
      autoScratchRef.current = { ...autoScratchRef.current, enabled: false };
      setAutoScratch((current) =>
        current.enabled ? { ...current, enabled: false } : current,
      );
    }
    const samples = revealSamplesRef.current;
    const revealed = revealedRef.current;
    for (let i = 0; i < samples.length; i += 1) {
      if (revealed[i]) continue;
      revealed[i] = true;
      revealedCountRef.current += 1;
    }
    // Satisfy resolve gate without waiting on the brush path.
    garmentExplodedRef.current = true;
    markScratchClaimed();
    tryResolveGameRef.current();
  }

  function markScratchClaimed() {
    if (claimedRef.current) return;
    claimedRef.current = true;
    setClaimed(true);
    tryEarnFireModeOnFullScratch();
  }

  const finishReadyGoCountdown = useCallback(() => {
    if (!introGateActiveRef.current) return;
    introGateActiveRef.current = false;
    setIntroGateActive(false);
    beginFireRush();
  }, []);

  /** Time’s up: forfeit every unfinished color set, then resolve the card.
   * Keep POP COINS mounted — parks on the finished frame (GPU loop already stopped). */
  const expireBubbleCollectTimer = useCallback(() => {
    if (debugTimerFrozenRef.current) return;
    bubbleCollectStartedAtRef.current = 0;
    lastScorePopValueRef.current = Number.POSITIVE_INFINITY;
    if (gameResultPendingRef.current !== null) return;
    if (scratchCompletionHandledRef.current) return;
    const body = sessionSymbolsRef.current;
    const colors = matchBubbleColorsRef.current;
    const sequence = colorSequenceRef.current;
    const lost = lostColorSets(
      body,
      colors,
      poppedBubblesRef.current,
      sequence.done,
    );
    // All sets already resolved — don't forfeit / re-resolve on a late tick.
    if (colors.size > 0 && sequence.done.length + lost.size >= colors.size) {
      return;
    }
    let popped = poppedBubblesRef.current.slice();
    for (const typeId of colors.keys()) {
      if (sequence.done.includes(typeId) || lost.has(typeId)) continue;
      // Same as before the WebGL swap: forfeit removes the set with no pop FX.
      popped = popEntireColorSet(body, popped, typeId);
    }
    poppedBubblesRef.current = popped;
    setPoppedBubbles(popped);
    if (sequence.typeId !== null && !sequence.done.includes(sequence.typeId)) {
      const clicked = unclickColorSet(
        body,
        clickedBubblesRef.current,
        sequence.typeId,
      );
      clickedBubblesRef.current = clicked;
      setClickedBubbles(clicked);
    }
    const cleared = clearInProgressSequence(sequence);
    colorSequenceRef.current = cleared;
    setColorSequence(cleared);
    comboStreakRef.current = 0;
    tryResolveGameRef.current();
  }, []);

  function onMatchEntryTap() {
    unlockCountdownSound();
    unlockMotionScratchBgm();
    // Decode bubble one-shots under the gesture so pops aren't waiting on HTMLAudio.
    preloadBubbleSounds(bubbleSoundBankRef.current);
    setEntryReady(true);
    entryReadyRef.current = true;
    beginReadyGoCountdown();
  }

  function clearIntroVisuals() {
    setIntroVideoUrl("");
    setIntroStillsOn(false);
    setIntroStillSrc("");
    setIntroFlash(false);
    setIntroActive(false);
    introActiveRef.current = false;
    setIntroCover(false);
    introCoverRef.current = false;
    setIntroLeaving(false);
  }

  function armIntroForEntry(entry: PhotoScratchCardEntry | undefined) {
    if (!entryReadyRef.current) {
      pendingIntroEntryRef.current = { entry };
      return;
    }
    pendingIntroEntryRef.current = null;
    const cardId = entry?.id?.trim() || "";
    const themeId = entry?.theme_id?.trim() || "";
    const flashIntro = isDemoPoliceFlashIntro(cardId);
    const shownKey = themeId || (flashIntro ? cardId : "");

    if (flashIntro) {
      // Already running (Ready/Go and load both call arm) — leave it alone.
      if (introStillsOnRef.current || introActiveRef.current) return;
      if (!shownKey || introShownForThemeRef.current.has(shownKey)) return;
      introShownForThemeRef.current.add(shownKey);
      setIntroVideoUrl("");
      setIntroStillSrc(DEMO_POLICE_INTRO_STILLS[0]);
      setIntroFlash(false);
      setIntroStillsOn(true);
      setIntroActive(true);
      introActiveRef.current = true;
      setIntroCover(true);
      introCoverRef.current = true;
      setIntroLeaving(false);
      return;
    }

    const url =
      THEME_INTROS_ENABLED && entry ? entry.intro?.trim() : "";
    if (!url || !themeId || introShownForThemeRef.current.has(themeId)) {
      clearIntroVisuals();
      return;
    }
    introShownForThemeRef.current.add(themeId);
    setIntroStillsOn(false);
    setIntroStillSrc("");
    setIntroFlash(false);
    setIntroVideoUrl(url);
    setIntroActive(true);
    introActiveRef.current = true;
    setIntroCover(true);
    introCoverRef.current = true;
    setIntroLeaving(false);
  }

  function captureIntroFreezeFrame(): boolean {
    const intro = introVideoElRef.current;
    const freeze = introFreezeCanvasRef.current;
    if (!intro || !freeze) return false;
    if (intro.videoWidth < 2 || intro.videoHeight < 2) return false;
    freeze.width = intro.videoWidth;
    freeze.height = intro.videoHeight;
    const ctx = freeze.getContext("2d");
    if (!ctx) return false;
    try {
      ctx.drawImage(intro, 0, 0);
      return true;
    } catch {
      return false;
    }
  }

  function finishIntroCover() {
    if (introFadeTimerRef.current !== null) {
      window.clearTimeout(introFadeTimerRef.current);
      introFadeTimerRef.current = null;
    }
    const intro = introVideoElRef.current;
    if (intro) releaseMediaElement(intro);
    unbindThemeIntroVideo(intro);
    const freeze = introFreezeCanvasRef.current;
    if (freeze) {
      freeze.width = 0;
      freeze.height = 0;
    }
    setIntroLeaving(false);
    setIntroCover(false);
    introCoverRef.current = false;
    setIntroVideoUrl("");
    setIntroStillsOn(false);
    setIntroStillSrc("");
    setIntroFlash(false);
  }

  function skipIntro() {
    // Finish Ready→Go through the normal path so fire rush still arms.
    // Clearing the gate alone would unmount PhotoReadyGo without beginFireRush.
    if (introGateActiveRef.current) {
      finishReadyGoCountdown();
    }
    dismissIntro();
  }

  function dismissIntro() {
    if (!introActiveRef.current && !introCoverRef.current) return;

    // Stills flash intro — cut to game on a white camera flash (no fade).
    if (introStillsOnRef.current) {
      setIntroActive(false);
      introActiveRef.current = false;
      setIntroLeaving(false);
      setIntroCover(true);
      introCoverRef.current = true;
      setIntroFlash(true);
      introFadeTimerRef.current = window.setTimeout(() => {
        introFadeTimerRef.current = null;
        finishIntroCover();
      }, INTRO_FLASH_FRAME_MS * 4);
      return;
    }

    const intro = introVideoElRef.current;
    if (intro) {
      try {
        intro.pause();
      } catch {
        // ignore
      }
    }
    const captured = captureIntroFreezeFrame();
    if (intro) releaseMediaElement(intro);
    unbindThemeIntroVideo(intro);
    setIntroActive(false);
    introActiveRef.current = false;
    setIntroVideoUrl("");
    if (!captured) {
      finishIntroCover();
      return;
    }
    setIntroCover(true);
    introCoverRef.current = true;
    setIntroLeaving(true);
    introFadeTimerRef.current = window.setTimeout(() => {
      introFadeTimerRef.current = null;
      finishIntroCover();
    }, 380);
  }
  dismissIntroRef.current = dismissIntro;

  function resetGameOutcome() {
    clearGameResultTimer();
    if (gameResultLeaveTimerRef.current !== null) {
      window.clearTimeout(gameResultLeaveTimerRef.current);
      gameResultLeaveTimerRef.current = null;
    }
    gameResultPendingRef.current = null;
    gameResultRef.current = null;
    matchOutcomeRef.current = null;
    setGameResult(null);
    setGameResultLeaving(false);
    setMatchOutcome(null);
  }

  function resetMatchRound() {
    setIntroGateActive(false);
    introGateActiveRef.current = false;
    const symbols = buildBodySymbols(
      "photo",
      huntTotalRef.current > 0
        ? huntTotalRef.current
        : PHOTO_SYMBOL_POINT_COUNT,
    );
    sessionSymbolsRef.current = symbols;
    setSessionSymbols(symbols);
    const colors = tripleBubbleColors(symbols);
    matchBubbleColorsRef.current = colors;
    setMatchBubbleColors(colors);
    colorSequenceRef.current = EMPTY_COLOR_SEQUENCE;
    setColorSequence(EMPTY_COLOR_SEQUENCE);
    clickedBubblesRef.current = Array.from(
      { length: PHOTO_SYMBOL_POINT_COUNT },
      () => false,
    );
    setClickedBubbles(clickedBubblesRef.current.slice());
    poppedBubblesRef.current = Array.from(
      { length: PHOTO_SYMBOL_POINT_COUNT },
      () => false,
    );
    setPoppedBubbles(poppedBubblesRef.current.slice());
    try {
      bubblePopRef.current?.setBubbles([]);
    } catch {
      /* ignore */
    }
    setComboBurst(null);
    tapStepRef.current = 0;
    comboStreakRef.current = 0;
    lastRightSoundRef.current = null;
    lastWrongSoundRef.current = null;
    bubbleCollectArmedRef.current = false;
    bubbleCollectStartedAtRef.current = 0;
    lastScorePopValueRef.current = Number.POSITIVE_INFINITY;
    debugTimerFrozenRef.current = false;
    setDebugTimerFrozen(false);
    setSetFlights([]);
    setParkedSetSymbols([]);
    parkedCountRef.current = 0;
    setBubbleCollectTimer(null);
    setScorePops([]);
    clearFireModeState();
    setMatchOutcome(null);
  }

  function applyMesh(mesh: TrackedMesh, opts?: { resumeHand?: boolean }) {
    trackedMeshRef.current = mesh;
    trackedSampleRef.current = sampleTrackedMesh(mesh, 0);
    revealedPointsRef.current = Array.from(
      { length: PHOTO_SYMBOL_POINT_COUNT },
      () => false,
    );
    revealSamplesRef.current = buildRevealSamples(mesh);
    revealedRef.current = new Array(revealSamplesRef.current.length).fill(
      false,
    );
    revealedCountRef.current = 0;
    scratchCoverageRef.current = createScratchCoverage(
      SCRATCH_COVERAGE_SIZE,
      mesh.garment,
      mesh.cols,
      mesh.rows,
    );
    rebuildScratchCoverage(scratchCoverageRef.current, marksRef.current);
    resetStrokeFresh();
    autoPathRef.current = buildAutoScratchPath(mesh);
    autoPathIndexRef.current = 0;
    autoPathProgressRef.current = 0;
    claimedRef.current = false;
    setClaimed(false);
    const huntCount = photoHuntSymbolCount(mesh.symbolPoints?.length ?? 0);
    huntTotalRef.current = huntCount;
    setHuntTotal(huntCount);
    hasBodySymbolsRef.current = huntCount > 0;
    resetGameOutcome();
    resetMatchRound();
    if (opts?.resumeHand) {
      setIntroGateActive(false);
      introGateActiveRef.current = false;
    }
    setRevealedSymbols(0);
    setBodyRevealed(Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false));
    setHasBodySymbols(huntCount > 0);
    finishAutoActiveRef.current = false;
    autoFinishStartedRef.current = false;
    resetGarmentFinale();
    revealedSymbolsRef.current = 0;
    setCardFlowState("ready");
    cardFlowStateRef.current = "ready";
    setAutoScratch((current) =>
      current.enabled ? { ...current, enabled: false } : current,
    );
  }

  async function applyLoadedAssets(
    assets: {
      back: HTMLImageElement;
      mid: HTMLImageElement;
      front: HTMLImageElement;
      mesh: TrackedMesh;
      label: string;
    },
    opts?: { resumeHand?: boolean },
  ) {
    backImageRef.current = assets.back;
    midImageRef.current = assets.mid;
    frontImageRef.current = assets.front;
    applyMesh(assets.mesh, opts);
    marksRef.current = [];
    resetScratchCoverage(scratchCoverageRef.current);
    celebrateProgressRef.current = 0;
    clearCelebrateTimer();
    setCursorFxCelebrate(false);
    coinBadge.reset();
    resetSessionCoinTotal();
    lastScratchWorldRef.current = null;
    scratchStartedRef.current = false;
    fgRendererRef.current?.clearScratch();
    setScratchCount(0);
    setBackSrc(assets.back.src);
    setMidSrc(assets.mid.src);
    setFrontSrc(assets.front.src);
    setUploadLabel(assets.label);
    setReady(true);
    setLoadError(null);
  }

  async function loadAssetsFromSample() {
    revokeObjectUrls();
    const cardId = readCardIdFromLocation();

    if (isGameModeUrl()) {
      const existing = loadGameSession();
      if (existing?.phase === "done") {
        const index = await fetchPhotoScratchIndex();
        const hand = playlistForGameSession(index, existing);
        setPlaylist(hand);
        setCompletedCardIds(existing.completedPhotoIds);
        completedCardIdsRef.current = existing.completedPhotoIds;
        setHandSummaryDiamonds(existing.diamondTotal);
        const lastId =
          existing.completedPhotoIds.at(-1) ??
          existing.wonPhotoIds.at(-1) ??
          "";
        if (lastId) {
          setSelectedCardId(lastId);
          const assets = await loadCardAssets(lastId);
          setUsingSample(false);
          await applyLoadedAssets(assets);
        } else {
          setReady(true);
        }
        return;
      }
      if (
        existing &&
        (existing.phase === "photo_reveal" || existing.phase === "photo") &&
        existing.wonPhotoIds.length > 0
      ) {
        const session = beginPhotoPhase() ?? existing;
        const index = await fetchPhotoScratchIndex();
        const hand = playlistForGameSession(index, session);
        const remaining = hand.filter(
          (entry) => !session.completedPhotoIds.includes(entry.id),
        );

        // All cards already scratched but phase never promoted → recover summary.
        if (remaining.length === 0 && session.wonPhotoIds.length > 0) {
          const finished = promoteCompletePhotoHand() ?? finishPhotoHand();
          if (finished) {
            setPlaylist(hand);
            setCompletedCardIds(finished.completedPhotoIds);
            completedCardIdsRef.current = finished.completedPhotoIds;
            setHandSummaryDiamonds(finished.diamondTotal);
            const lastId =
              finished.completedPhotoIds.at(-1) ??
              finished.wonPhotoIds.at(-1) ??
              "";
            if (lastId) {
              setSelectedCardId(lastId);
              const assets = await loadCardAssets(lastId);
              setUsingSample(false);
              await applyLoadedAssets(assets);
            } else {
              setReady(true);
            }
            return;
          }
        }

        setPlaylist(hand);
        setCompletedCardIds(session.completedPhotoIds);
        completedCardIdsRef.current = session.completedPhotoIds;
        const start =
          (cardId && remaining.find((entry) => entry.id === cardId)) ||
          remaining[0] ||
          hand[0];
        if (!start) {
          setLoadError("No won photocards left to play.");
          setReady(false);
          return;
        }
        setSelectedCardId(start.id);
        const url = new URL(window.location.href);
        url.searchParams.set("card", start.id);
        url.searchParams.set("game", "1");
        window.history.replaceState({}, "", url.toString());
        const assets = await loadCardAssets(start.id);
        setUsingSample(false);
        await applyLoadedAssets(assets);
        armIntroForEntry(start);
        return;
      }
    }

    if (!cardId) {
      const assets = await loadSampleAssets();
      setPlaylist([]);
      setSelectedCardId("");
      setCompletedCardIds([]);
      setUsingSample(true);
      await applyLoadedAssets(assets);
      armIntroForEntry(undefined);
      return;
    }

    const index = await fetchPhotoScratchIndex();
    const entry = resolvePublishedEntry(index, cardId);
    const parentId = parentMotionCardId(entry?.id ?? cardId);
    const siblings = playlistForParent(index, parentId);
    setPlaylist(
      isGameModeUrl()
        ? siblings
        : entry
          ? [entry]
          : [{ id: cardId, label: cardId } as PhotoScratchCardEntry],
    );
    setCompletedCardIds([]);

    if (entry) {
      setSelectedCardId(entry.id);
      const url = new URL(window.location.href);
      url.searchParams.set("card", entry.id);
      window.history.replaceState({}, "", url.toString());
      const assets = await loadCardAssets(entry.id);
      setUsingSample(false);
      await applyLoadedAssets(assets);
      armIntroForEntry(entry);
      return;
    }

    const assets = await loadCardAssetsWithFallback(cardId);
    setSelectedCardId(cardId);
    setUsingSample(false);
    await applyLoadedAssets(assets);
    armIntroForEntry({
      id: cardId,
      label: cardId,
      theme_id: isDemoPoliceFlashIntro(cardId) ? "police" : undefined,
    } as PhotoScratchCardEntry);
  }

  async function applyUploadedLayer(
    slot: "back" | "mid" | "front",
    file: File,
  ) {
    const img = await loadImageFromFile(file);
    if (slot === "back") {
      backImageRef.current = img;
      setBackSrc(img.src);
    }
    if (slot === "mid") {
      midImageRef.current = img;
      setMidSrc(img.src);
    }
    if (slot === "front") {
      frontImageRef.current = img;
      setFrontSrc(img.src);
    }
    if (!trackedMeshRef.current) {
      const meshRes = await fetch(MESH_SRC);
      if (!meshRes.ok)
        throw new Error(`Failed to load mesh (${meshRes.status})`);
      const mesh = parseTrackedMesh(await meshRes.json());
      if (!mesh) throw new Error("Invalid photo-scratch mesh.json");
      applyMesh(mesh);
    }
    setUsingSample(false);
    setUploadLabel(file.name);
    setReady(true);
    resetScratches();
    setLoadError(null);
  }

  async function applyFullPhoto(file: File) {
    revokeObjectUrls();
    const img = await loadImageFromFile(file);
    backImageRef.current = img;
    midImageRef.current = img;
    frontImageRef.current = img;
    setBackSrc(img.src);
    setMidSrc(img.src);
    setFrontSrc(img.src);
    if (!trackedMeshRef.current) {
      const meshRes = await fetch(MESH_SRC);
      if (!meshRes.ok)
        throw new Error(`Failed to load mesh (${meshRes.status})`);
      const mesh = parseTrackedMesh(await meshRes.json());
      if (!mesh) throw new Error("Invalid photo-scratch mesh.json");
      applyMesh(mesh);
    }
    setUsingSample(false);
    setUploadLabel(file.name);
    resetScratches();
    setReady(true);
    setLoadError(null);
  }

  useEffect(() => {
    setPageOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    loadSymbolTypes().catch(() => undefined);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty("--bg-base-scale", String(BG_OVERSCAN));
    stage.style.setProperty("--bg-base-x", "0px");
    stage.style.setProperty("--bg-base-y", "0px");
    stage.style.setProperty("--bg-blur", "0px");
    stage.style.setProperty("--bg-brightness", "1");
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        await loadAssetsFromSample();
        if (cancelled) return;
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error ? error.message : "Failed to load assets",
          );
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
      revokeObjectUrls();
    };
  }, []);

  useEffect(() => {
    const fgCanvas = fgCanvasRef.current;
    if (!fgCanvas || !ready) return;

    // Drop any prior renderer on this canvas before creating a new one.
    // Never loseContext here — same canvas is about to get a new renderer.
    fgRendererRef.current?.dispose({ loseContext: false });
    fgRendererRef.current = null;

    let fgRenderer: GarmentGLRenderer;
    try {
      const pixelRatio = Math.min(
        MAX_PIXEL_RATIO,
        typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
      );
      fgRenderer = new GarmentGLRenderer(
        fgCanvas,
        CANVAS_WIDTH,
        CANVAS_HEIGHT,
        {
          alpha: true,
          preserveDrawingBuffer: true,
          pixelRatio,
        },
      );
      fgRendererRef.current = fgRenderer;
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "WebGL2 unavailable",
      );
      return;
    }

    let frameId = 0;
    lastFrameTimeRef.current = performance.now();
    const render = () => {
      const now = performance.now();
      const dt = Math.min(
        0.05,
        Math.max(0, (now - lastFrameTimeRef.current) / 1000),
      );
      lastFrameTimeRef.current = now;

      const sample = trackedSampleRef.current;
      const rect = fgCanvas.getBoundingClientRect();
      const cameras = groupCamerasFromParallax(
        parallaxStateRef.current,
        rect.width || CANVAS_WIDTH,
        rect.height || CANVAS_HEIGHT,
      );

      const autoSettings = autoScratchRef.current;
      const huntComplete =
        !hasBodySymbolsRef.current ||
        photoHuntComplete(revealedSymbolsRef.current);
      // Past 90% scratched, auto scratch may clear the rest even with symbols unfound.
      const autoMayRun =
        huntComplete ||
        finishAutoActiveRef.current ||
        (autoFinishStartedRef.current &&
          hasReachedAutoFinish(
            revealedCountRef.current,
            revealSamplesRef.current.length,
          ));
      const autoActive =
        finishAutoActiveRef.current || autoSettings.enabled;
      const autoSampleCount = revealSamplesRef.current.length;
      const autoStillScratching =
        autoActive &&
        autoMayRun &&
        !isBodyScratchLocked() &&
        !introActiveRef.current &&
        cardFlowStateRef.current !== "showing-result" &&
        packFlowStateRef.current !== "complete" &&
        !cardTransitionRef.current &&
        !scratchCompletionHandledRef.current &&
        sample != null &&
        gameResultPendingRef.current === null &&
        !claimedRef.current &&
        !(
          autoSampleCount > 0 &&
          revealedCountRef.current >= autoSampleCount
        );
      let autoNotedSound = false;
      if (
        autoActive &&
        autoMayRun &&
        !isBodyScratchLocked() &&
        !introActiveRef.current &&
        cardFlowStateRef.current !== "showing-result" &&
        packFlowStateRef.current !== "complete" &&
        !cardTransitionRef.current &&
        !scratchCompletionHandledRef.current &&
        sample &&
        gameResultPendingRef.current === null &&
        !claimedRef.current
      ) {
        const path = autoPathRef.current;
        let fresh = false;
        let stamped = 0;
        const paintAutoStamp = (u: number, v: number) => {
          const newCells = applyScratchAtUvRef.current(
            u,
            v,
            AUTO_SCRATCH_RADIUS,
          );
          const prev = lastStampUvRef.current;
          fresh = noteStrokeStamp(
            strokeFreshnessRef.current,
            newCells,
            prev ? Math.hypot(u - prev.u, v - prev.v) : 0,
            AUTO_SCRATCH_RADIUS,
            scratchCoverageRef.current.size,
          );
          lastStampUvRef.current = { u, v };
          stamped += 1;
        };
        if (path.length > 0 && autoPathIndexRef.current < path.length) {
          autoPathProgressRef.current += autoSettings.speed * dt;
          while (
            autoPathProgressRef.current >= 1 &&
            autoPathIndexRef.current < path.length &&
            stamped < AUTO_SCRATCH_MAX_PER_FRAME
          ) {
            autoPathProgressRef.current -= 1;
            const pt = path[autoPathIndexRef.current];
            paintAutoStamp(pt.x, pt.y);
            autoPathIndexRef.current += 1;
          }
        }

        const pathDone =
          path.length === 0 || autoPathIndexRef.current >= path.length;
        const sampleCount = revealSamplesRef.current.length;
        const garmentComplete =
          sampleCount > 0 && revealedCountRef.current >= sampleCount;
        if (!garmentComplete && sampleCount > 0 && pathDone) {
          const samples = revealSamplesRef.current;
          const revealed = revealedRef.current;
          let filled = 0;
          for (
            let i = 0;
            i < samples.length && filled < AUTO_SCRATCH_FILL_BATCH;
            i += 1
          ) {
            if (revealed[i]) continue;
            const pt = samples[i];
            paintAutoStamp(pt.x, pt.y);
            filled += 1;
          }
        }
        if (stamped > 0) {
          noteScratchStamp(fresh);
          autoScratchSoundingRef.current = true;
          autoNotedSound = true;
        }
      }
      if (
        autoScratchSoundingRef.current &&
        !autoNotedSound &&
        !isScratchingRef.current &&
        !autoStillScratching
      ) {
        endScratchSoundStroke();
        resetStrokeFreshness(strokeFreshnessRef.current);
        lastStampUvRef.current = null;
        autoScratchSoundingRef.current = false;
      }

      // Synced bikini + clothes idle sway (up/down + diagonal to the right).
      // Active whenever the finger is up — same gentle motion as after load.
      const phase = (now / IDLE_SWAY_PERIOD_MS) * Math.PI * 2;
      const wantIdle = !isScratchingRef.current;
      const wave = Math.sin(phase);
      // Same phase on X/Y → diagonal; bias X positive so the drift leans right.
      const targetIdleX = wantIdle
        ? wave * IDLE_SWAY_AMP_X + Math.abs(wave) * 1.2
        : 0;
      const targetIdleY = wantIdle ? wave * IDLE_SWAY_AMP_Y : 0;
      const idle = idleSwayRef.current;
      idle.x += (targetIdleX - idle.x) * IDLE_SWAY_EASE;
      idle.y += (targetIdleY - idle.y) * IDLE_SWAY_EASE;

      // Ease girl cam toward center while scratching; ease back to tilt/idle after.
      // Hard-locking to {0,0} felt like a dry snap to the middle.
      const scratching = isScratchingRef.current;
      const liveCam = {
        x: cameras.front.x + pxToClipX(idle.x, rect.width || CANVAS_WIDTH),
        y: cameras.front.y + pxToClipY(idle.y, rect.height || CANVAS_HEIGHT),
      };
      const targetCam = scratching ? { x: 0, y: 0 } : liveCam;
      const girlCam = girlCamRef.current;
      girlCam.x += (targetCam.x - girlCam.x) * GIRL_CAM_EASE;
      girlCam.y += (targetCam.y - girlCam.y) * GIRL_CAM_EASE;
      const groupCam = { x: girlCam.x, y: girlCam.y };

      // Ease room blur + brightness in/out with scratch.
      const blurTarget = scratching ? BG_BLUR_PX : 0;
      const brightnessTarget = scratching ? BG_BRIGHTNESS_DIM : 1;
      bgBlurRef.current += (blurTarget - bgBlurRef.current) * BG_FX_EASE;
      bgBrightnessRef.current +=
        (brightnessTarget - bgBrightnessRef.current) * BG_FX_EASE;
      if (stageRef.current) {
        stageRef.current.style.setProperty(
          "--bg-blur",
          `${bgBlurRef.current.toFixed(2)}px`,
        );
        stageRef.current.style.setProperty(
          "--bg-brightness",
          bgBrightnessRef.current.toFixed(3),
        );
      }

      const sampleCount = revealSamplesRef.current.length;
      const autoMode = autoScratchRef.current.enabled;
      const canClaim =
        !hasBodySymbolsRef.current ||
        photoHuntComplete(revealedSymbolsRef.current);
      const finaleStart = finaleStartRef.current;
      const finaleTl = finaleTimelineRef.current;
      let finaleHide: boolean | null = null;
      if (finaleStart !== null && finaleTl) {
        const elapsed = now - finaleStart;
        const phase = finalePhaseAt(elapsed, finaleTl);
        fgRenderer.setForegroundCharge(chargeAmount(elapsed, finaleTl));
        if (phase !== finalePhaseRef.current) advanceGarmentFinale(phase);
        finaleHide = finaleHidesForeground(phase);
      }
      const hideClothes =
        finaleHide ??
        (claimedRef.current ||
          cardFlowStateRef.current === "showing-result" ||
          packFlowStateRef.current === "complete" ||
          (canClaim &&
            isGarmentFullyRevealed(
              revealedCountRef.current,
              sampleCount,
              autoMode,
            )));
      if (
        hideClothes &&
        !claimedRef.current &&
        cardFlowStateRef.current !== "showing-result" &&
        packFlowStateRef.current !== "complete" &&
        !cardTransitionRef.current &&
        !scratchCompletionHandledRef.current
      ) {
        markScratchClaimed();
        tryResolveGameRef.current();
      }

      const layers = showLayersRef.current;
      fgRenderer.renderPhotoForeground(
        layers.mid ? midImageRef.current : null,
        layers.clothes && !hideClothes ? frontImageRef.current : null,
        sample
          ? toGlSample(sample, trackedMeshRef.current?.garment ?? null)
          : null,
        showMesh,
        groupCam,
        FOREGROUND_CHROMA,
      );

      // Pin revealed Lottie symbols to their mesh-UV anchors.
      const bodyPoints = trackedMeshRef.current?.symbolPoints;
      const stage = stageRef.current;
      if (
        bodyPoints &&
        photoHuntSymbolCount(bodyPoints.length) > 0 &&
        sample &&
        stage
      ) {
        const frontCam = fgRenderer.getFrontPresentCamera();
        for (let index = 0; index < bodyPoints.length; index += 1) {
          const marker = bodyMarkerRefs.current[index];
          if (!marker) continue;
          const revealed = revealedPointsRef.current[index];
          const world = sampleMeshUvToWorld(
            sample,
            bodyPoints[index].u,
            bodyPoints[index].v,
          );
          const stagePos = worldPointToStage(world, fgCanvas, stage, frontCam);
          marker.style.display = revealed ? "flex" : "none";
          if (revealed) {
            marker.style.transform = `translate(${stagePos.x}px, ${stagePos.y}px)`;
          }
          marker.classList.toggle("is-revealed", revealed);
        }
        syncBubblePopLayout();

        // Nudge toward one still-unfound mark once the player has run out of
        // obvious surface to scratch, or is down to the last few.
        const nowMs = performance.now();
        const remainingSymbols =
          bodyPoints.length - revealedSymbolsRef.current;
        const pulsarEligible =
          hasBodySymbolsRef.current &&
          !claimedRef.current &&
          !isBodyScratchLocked() &&
          remainingSymbols > 0 &&
          (remainingSymbols <= HINT_REMAINING_MAX ||
            isGarmentFullyRevealed(
              revealedCountRef.current,
              revealSamplesRef.current.length,
              false,
            )) &&
          !isScratchingRef.current &&
          nowMs - huntHintActivityAtRef.current >= HINT_IDLE_MS;
        const activePulsarIndex = advanceHuntHintCycle(
          huntHintCycleRef.current,
          {
            now: nowMs,
            revealed: revealedPointsRef.current,
            eligible: pulsarEligible,
            dwellMs: HINT_PULSE_DWELL_MS,
            gapMs: HINT_PULSE_GAP_MS,
          },
        );

        const pulsar = huntPulsarRef.current;
        const pulsarApplied = huntPulsarStyleRef.current;
        if (pulsar) {
          if (activePulsarIndex >= 0) {
            const pt = bodyPoints[activePulsarIndex];
            const world = sampleMeshUvToWorld(sample, pt.u, pt.v);
            const stagePos = worldPointToStage(
              world,
              fgCanvas,
              stage,
              frontCam,
            );
            const transform = `translate(${stagePos.x}px, ${stagePos.y}px)`;
            if (
              !pulsarApplied.active ||
              pulsarApplied.index !== activePulsarIndex
            ) {
              pulsar.classList.add("is-active");
              pulsarApplied.active = true;
              pulsarApplied.index = activePulsarIndex;
            }
            if (pulsarApplied.transform !== transform) {
              pulsar.style.transform = transform;
              pulsarApplied.transform = transform;
            }
          } else if (pulsarApplied.active) {
            pulsar.classList.remove("is-active");
            pulsarApplied.active = false;
            pulsarApplied.index = -1;
            pulsarApplied.transform = "";
          }
        }
      }
      frameId = requestAnimationFrame(render);
    };
    frameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frameId);
      // showMesh / ready churn remounts on the same canvas — never lose here.
      fgRendererRef.current?.dispose({ loseContext: false });
      fgRendererRef.current = null;
    };
  }, [ready, showMesh]);

  // Free-play juice is given back when the card ends. The ref is left set
  // so a Strict Mode setup pass cannot wipe a credit the cleanup just undid.
  useEffect(() => {
    return () => {
      if (!freePlayLaunch) return;
      const credited = freePlayCreditRef.current;
      if (credited.coins > 0) spendCoins(credited.coins);
      if (credited.diamonds > 0) spendDiamonds(credited.diamonds);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real route leave: memory purge arms the flag; lose GL context once.
  useEffect(() => {
    return () => {
      if (!consumeLoseGlContextOnUnmount()) return;
      fgRendererRef.current?.dispose({ loseContext: true });
      fgRendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    const fgCanvas = fgCanvasRef.current;
    if (!fgCanvas || !ready) return;

    const blockTouchScroll = (event: TouchEvent) => {
      if (event.cancelable) event.preventDefault();
    };
    fgCanvas.addEventListener("touchstart", blockTouchScroll, {
      passive: false,
    });
    fgCanvas.addEventListener("touchmove", blockTouchScroll, {
      passive: false,
    });

    return () => {
      fgCanvas.removeEventListener("touchstart", blockTouchScroll);
      fgCanvas.removeEventListener("touchmove", blockTouchScroll);
    };
  }, [ready]);

  function getCanvasPoint(clientX: number, clientY: number): Vec2 | null {
    const canvas = fgCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const presentX = ((clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    const presentY = ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    const frontCam = fgRendererRef.current?.getFrontPresentCamera() ?? {
      x: 0,
      y: 0,
    };
    const refClipX =
      ((presentX / CANVAS_WIDTH) * 2 - 1 - frontCam.x) / PRESENT_ZOOM;
    const refClipY =
      (1 - (presentY / CANVAS_HEIGHT) * 2 - frontCam.y) / PRESENT_ZOOM;
    return {
      x: ((refClipX + 1) / 2) * CANVAS_WIDTH,
      y: ((1 - refClipY) / 2) * CANVAS_HEIGHT,
    };
  }

  function resetStrokeFresh() {
    resetStrokeFreshness(strokeFreshnessRef.current);
    lastStampUvRef.current = null;
    strokeFreshRef.current = false;
  }

  function clearCelebrateTimer() {
    if (celebrateTimerRef.current !== null) {
      window.clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = null;
    }
  }

  function flushHeldScratchMilestones(_handId: string) {
    pendingMilestonesRef.current = [];
  }

  function maybeCelebrateScratchProgress(nextProgress: number) {
    // Photo scratch pays diamonds from color sets only — no sparkle coins,
    // coin badge pops, or cursor FX coin bursts on scratch progress.
    celebrateProgressRef.current = nextProgress;
  }

  function applyScratchAtUv(u: number, v: number, radius: number): number {
    if (
      gameResultPendingRef.current !== null ||
      claimedRef.current ||
      cardFlowStateRef.current === "showing-result" ||
      packFlowStateRef.current === "complete" ||
      cardTransitionRef.current ||
      scratchCompletionHandledRef.current
    ) {
      return 0;
    }
    if (isBodyScratchLocked()) {
      return 0;
    }
    if (cardFlowStateRef.current === "ready") {
      setCardFlowState("scratching");
      cardFlowStateRef.current = "scratching";
    }

    marksRef.current = [...marksRef.current, { u, v, radius }].slice(-180);
    fgRendererRef.current?.paintScratch(u, v, radius);
    const freshCells = stampScratchCoverage(
      scratchCoverageRef.current,
      u,
      v,
      radius,
    );
    // Same fabric flakes as motion / ScratchPrototype — peel off on fresh stamps.
    if (freshCells > 0) {
      const sample = trackedSampleRef.current;
      const world = sample ? sampleMeshUvToWorld(sample, u, v) : null;
      if (world) fgRendererRef.current?.spawnFlakes(world.x, world.y);
    }
    setScratchCount(marksRef.current.length);

    const samples = revealSamplesRef.current;
    const revealed = revealedRef.current;
    for (let i = 0; i < samples.length; i += 1) {
      if (revealed[i]) continue;
      const distance = Math.hypot(
        (u - samples[i].x) / radius,
        (v - samples[i].y) / radius,
      );
      if (distance <= 1) {
        revealed[i] = true;
        revealedCountRef.current += 1;
      }
    }
    maybeCelebrateScratchProgress(
      samples.length ? revealedCountRef.current / samples.length : 0,
    );

    // 75% within 5s → fever + auto-scratch; else 90% → auto-scratch only.
    tryFeverEarnAndAutoScratch();
    if (
      !autoFinishStartedRef.current &&
      hasReachedAutoFinish(revealedCountRef.current, samples.length)
    ) {
      autoFinishStartedRef.current = true;
      beginFinishAutoScratch();
    }

    const bodyPoints = trackedMeshRef.current?.symbolPoints;
    if (bodyPoints && photoHuntSymbolCount(bodyPoints.length) > 0) {
      const newlyRevealed: number[] = [];
      const renderer = fgRendererRef.current;
      for (let index = 0; index < bodyPoints.length; index += 1) {
        if (revealedPointsRef.current[index]) continue;
        const distance = Math.hypot(
          u - bodyPoints[index].u,
          v - bodyPoints[index].v,
        );
        if (distance > SYMBOL_REVEAL_UV_RADIUS) continue;
        // Must have actually punched the clothing at this UV — proximity alone
        // used to pop icons on top of still-blue foil.
        if (
          !renderer ||
          renderer.scratchAmountAt(bodyPoints[index].u, bodyPoints[index].v) <
            SYMBOL_SCRATCH_REVEAL_THRESHOLD
        ) {
          continue;
        }
        revealedPointsRef.current[index] = true;
        newlyRevealed.push(index);
      }
      if (newlyRevealed.length > 0) {
        const nextSymbolCount = revealedPointsRef.current.filter(Boolean).length;
        revealedSymbolsRef.current = nextSymbolCount;
        setRevealedSymbols(nextSymbolCount);
        setBodyRevealed(revealedPointsRef.current.slice());
        for (const bodyIndex of newlyRevealed) {
          const marker = bodyMarkerRefs.current[bodyIndex];
          if (!marker) continue;
          marker.classList.remove("is-symbol-pop");
          void marker.offsetWidth;
          marker.classList.add("is-symbol-pop");
        }
        if (
          nextSymbolCount >= bodyPoints.length &&
          !startGarmentFinale(newlyRevealed) &&
          !isProductPhotoScratch()
        ) {
          finishGarmentInstantly();
        }
      }
    }

    const canClaim =
      !hasBodySymbolsRef.current ||
      photoHuntComplete(revealedSymbolsRef.current);
    if (
      canClaim &&
      finaleStartRef.current === null &&
      isGarmentFullyRevealed(
        revealedCountRef.current,
        samples.length,
        autoScratchRef.current.enabled,
      )
    ) {
      markScratchClaimed();
      tryResolveGameRef.current();
    }
    return freshCells;
  }
  applyScratchAtUvRef.current = applyScratchAtUv;

  function addScratch(clientX: number, clientY: number) {
    huntHintActivityAtRef.current = performance.now();
    const point = getCanvasPoint(clientX, clientY);
    const sample = trackedSampleRef.current;
    if (!point || !sample) return;

    const last = lastScratchWorldRef.current;
    const strokePoints =
      last !== null
        ? densifyStrokeSegment(
            last,
            point,
            MANUAL_SCRATCH_PATH_STEP,
            MANUAL_SCRATCH_MAX_POINTS,
          )
        : [point];

    let applied = false;
    let fresh = false;
    for (const strokePoint of strokePoints) {
      const uv = trackedWorldToUv(sample, strokePoint);
      if (!uv) continue;
      const newCells = applyScratchAtUv(uv.x, uv.y, SCRATCH_RADIUS);
      const prev = lastStampUvRef.current;
      fresh = noteStrokeStamp(
        strokeFreshnessRef.current,
        newCells,
        prev ? Math.hypot(uv.x - prev.u, uv.y - prev.v) : 0,
        SCRATCH_RADIUS,
        scratchCoverageRef.current.size,
      );
      lastStampUvRef.current = { u: uv.x, v: uv.y };
      applied = true;
    }
    if (applied) {
      lastScratchWorldRef.current = point;
      strokeFreshRef.current = fresh;
      noteScratchStamp(fresh);
    } else {
      strokeFreshRef.current = false;
    }
  }

  function updateSoundEnabled(enabled: boolean) {
    applyBoundThemeIntroSound(enabled);
    if (enabled) {
      unlockCountdownSound();
      unlockMotionScratchBgm();
      resumeCountdownAudioIfActive();
    } else {
      stopCountdownAudio();
    }
    setGameSoundOn(enabled);
  }

  function beginFinishAutoScratch() {
    // Already running (user toggle, or the 90% trigger fired first): keep the
    // current path position so the reveal continues instead of restarting.
    if (!autoScratchRef.current.enabled && !finishAutoActiveRef.current) {
      autoPathIndexRef.current = 0;
      autoPathProgressRef.current = 0;
    }
    if (soundEnabledRef.current) ensureSymbolAudio(symbolAudioRef.current);
    finishAutoActiveRef.current = true;
    autoScratchRef.current = { ...autoScratchRef.current, enabled: true };
    setAutoScratch((current) =>
      current.enabled ? current : { ...current, enabled: true },
    );
  }

  useEffect(() => {
    beginFinishAutoScratchRef.current = beginFinishAutoScratch;
  });

  /** Shatter disabled — caller finishes the garment via auto-scratch instead. */
  function startGarmentFinale(_newlyRevealed: readonly number[]): boolean {
    return false;
  }

  /** Runs on the first rAF of each finale phase (phases may be skipped on a slow frame). */
  function advanceGarmentFinale(phase: FinalePhase) {
    finalePhaseRef.current = phase;
    const timeline = finaleTimelineRef.current;
    if (!timeline) return;
    if (phase !== "charge" && !garmentExplodedRef.current) {
      fireGarmentBurst(timeline);
    }
    setFinalePhase(phase === "done" ? null : phase);
    if (phase === "done") {
      finaleStartRef.current = null;
      setFinaleBurst(null);
      tryResolveGameRef.current();
    }
  }

  function fireGarmentBurst(timeline: FinaleTimeline) {
    garmentExplodedRef.current = true;
    const renderer = fgRendererRef.current;
    const origin = finaleOriginRef.current;
    renderer?.setForegroundCharge(0);
    if (!timeline.reducedMotion) {
      renderer?.explodeForeground(origin.x, origin.y);
    }
    if (!claimedRef.current) markScratchClaimed();
    else setClaimed(true);
    if (soundEnabledRef.current) playFinaleBoomSound();
    if (timeline.reducedMotion) return;
    finaleHaptics("burst");
    const stage = stageRef.current;
    const fgCanvas = fgCanvasRef.current;
    const frontCam = renderer?.getFrontPresentCamera() ?? { x: 0, y: 0 };
    const stagePoint =
      stage && fgCanvas
        ? worldPointToStage(origin, fgCanvas, stage, frontCam)
        : null;
    finaleBurstKeyRef.current += 1;
    setFinaleBurst({
      key: finaleBurstKeyRef.current,
      x: stagePoint?.x ?? (stage?.clientWidth ?? 0) / 2,
      y: stagePoint?.y ?? (stage?.clientHeight ?? 0) / 2,
    });
    if (PHOTO_CURSOR_FX_REDUCED) return;
    const celebrateMs = celebrateDurationMs(PHOTO_CURSOR_FX.coarsePointer);
    celebrateUntilRef.current = performance.now() + celebrateMs;
    setCursorFxCelebrate(true);
    setCursorFxBurstCount(
      celebrateBurstCount(10, PHOTO_CURSOR_FX.coarsePointer),
    );
    setCursorFxBurstNonce((n) => n + 1);
    clearCelebrateTimer();
    celebrateTimerRef.current = window.setTimeout(() => {
      celebrateTimerRef.current = null;
      if (performance.now() >= celebrateUntilRef.current) {
        setCursorFxCelebrate(false);
      }
    }, celebrateMs + 40);
  }

  function resetGarmentFinale() {
    finaleStartRef.current = null;
    finaleTimelineRef.current = null;
    finalePhaseRef.current = null;
    garmentExplodedRef.current = false;
    fgRendererRef.current?.clearExplosion();
    setFinalePhase(null);
    setFinaleBurst(null);
  }

  function tryResolveGame() {
    if (gameResultPendingRef.current !== null) return;
    if (scratchCompletionHandledRef.current) return;
    if (
      cardFlowStateRef.current === "showing-result" ||
      packFlowStateRef.current === "complete" ||
      cardTransitionRef.current
    ) {
      return;
    }
    // The finale resolves the game itself once its hold ends.
    if (finaleStartRef.current !== null) return;
    const sampleCount = revealSamplesRef.current.length;
    if (
      !garmentRevealSatisfied({
        exploded: garmentExplodedRef.current,
        fullyRevealed: isGarmentFullyRevealed(
          revealedCountRef.current,
          sampleCount,
          autoScratchRef.current.enabled,
        ),
      })
    ) {
      return;
    }
    if (
      hasBodySymbolsRef.current &&
      !photoHuntComplete(revealedSymbolsRef.current)
    ) {
      return;
    }
    let outcome: GameResult;
    let match: MatchGameOutcome | null = null;
    if (hasBodySymbolsRef.current) {
      const sets = matchBubbleColorsRef.current.size;
      const done = colorSequenceRef.current.done.length;
      const lost = lostColorSets(
        sessionSymbolsRef.current,
        matchBubbleColorsRef.current,
        poppedBubblesRef.current,
        colorSequenceRef.current.done,
      ).size;
      if (sets > 0 && done + lost < sets) return;
      match = outcomeForColorSets(done);
      outcome = match.result;
    } else {
      const LEGACY_WIN_MATCH_COUNT = 3;
      const counts = new Array(SYMBOL_TYPE_COUNT).fill(0);
      outcome = "lose";
      for (const id of sessionSymbolsRef.current) {
        counts[id] += 1;
        if (counts[id] >= LEGACY_WIN_MATCH_COUNT) {
          outcome = "win";
          break;
        }
      }
    }
    gameResultPendingRef.current = outcome;
    matchOutcomeRef.current = match;
    gameResultRef.current = outcome;
    scratchCompletionHandledRef.current = true;
    setMatchOutcome(match);
    finishAutoActiveRef.current = false;
    autoScratchRef.current = { ...autoScratchRef.current, enabled: false };
    setAutoScratch((current) =>
      current.enabled ? { ...current, enabled: false } : current,
    );
    const advanceDelayMs = playGameOutcomeSound(
      symbolAudioRef.current,
      outcome,
      soundEnabledRef.current,
    );
    clearGameResultTimer();
    gameResultTimerRef.current = window.setTimeout(() => {
      gameResultTimerRef.current = null;
      enterCardResultRef.current();
    }, Math.min(advanceDelayMs, hasBodySymbolsRef.current ? 400 : 300));
  }
  tryResolveGameRef.current = tryResolveGame;

  function enterCardResult() {
    // Lab `?debug=1`: no win/lose overlay, but still offer Restart game.
    if (photoDebugEnabled) {
      clearGameResultTimer();
      gameResultPendingRef.current = null;
      clearFireRushHideTimer();
      setFeverSlotLeaving(false);
      setFireRushToken(null);
      setCardFlowState("showing-result");
      cardFlowStateRef.current = "showing-result";
      return;
    }

    const finishedId = selectedCardId;
    if (!finishedId) {
      resetScratches();
      return;
    }

    const inGame = isGameModeUrl() && loadGameSession()?.phase === "photo";
    const match = matchOutcomeRef.current ?? matchOutcome;
    const result =
      gameResultPendingRef.current ?? gameResultRef.current ?? gameResult;
    let diamonds = 0;
    if (practiceRef.current) {
      diamonds = 0;
    } else if (match) {
      diamonds = match.prize;
    } else if (result === "win") {
      diamonds = 1;
    }
    if (fireModeEarnedRef.current && diamonds > 0) {
      diamonds *= FIRE_MODE_MULTIPLIER;
    }

    if (inGame) {
      // Bank 0 in free play so the hand summary / settle cannot keep the win.
      // The overlay still shows the diamonds the match actually paid.
      recordPhotoCardResult(finishedId, freePlayLaunch ? 0 : diamonds);
    }
    if (freePlayLaunch && diamonds > 0) {
      const shown = Math.max(0, Math.trunc(diamonds));
      addDiamonds(shown);
      freePlayCreditRef.current.diamonds += shown;
    } else if (!inGame && diamonds > 0) {
      const credit = collectionPlayMatchCredit({
        inGameSession: false,
        freePlay: false,
        practice: practiceRef.current,
        prize: diamonds,
        kind: "photo",
      });
      if (credit.diamonds > 0) addDiamonds(credit.diamonds);
    }

    setCardFlowState("showing-result");
    cardFlowStateRef.current = "showing-result";
    // Drop the fever countdown — result / Restart game owns the HUD now.
    clearFireRushHideTimer();
    setFeverSlotLeaving(false);
    setFireRushToken(null);
    setPhotoResult({
      win: diamonds > 0,
      diamonds,
      resultId: `${finishedId}:${diamonds}${
        fireModeEarnedRef.current ? ":fire" : ""
      }`,
    });
  }

  function markCurrentCardCompleted(finishedId: string) {
    if (completedCardIdsRef.current.includes(finishedId)) return;
    const nextCompleted = [...completedCardIdsRef.current, finishedId];
    completedCardIdsRef.current = nextCompleted;
    setCompletedCardIds(nextCompleted);
  }

  function resetScratchStateForNewCard() {
    clearGameResultTimer();
    cardTransitionRef.current = true;
    scratchCompletionHandledRef.current = false;
    finishAutoActiveRef.current = false;
    autoFinishStartedRef.current = false;
    revealedSymbolsRef.current = 0;
    autoPathIndexRef.current = 0;
    autoPathProgressRef.current = 0;
    gameResultPendingRef.current = null;
    claimedRef.current = false;
    setClaimed(false);
    setPhotoResult(null);
    resetGameOutcome();
    resetScratches();
    setCardFlowState("ready");
    cardFlowStateRef.current = "ready";
    // Hold the gate closed until the next card assets land, then re-arm ready/go.
    setIntroGateActive(false);
    introGateActiveRef.current = false;
    clearFireModeState();
  }

  function loadNextPackCard(nextCard: PhotoScratchCardEntry) {
    const resumeHand =
      isGameModeUrl() && completedCardIdsRef.current.length > 0;
    resetScratchStateForNewCard();

    void loadCardAssets(nextCard.id)
      .then((assets) => {
        revokeObjectUrls();
        setSelectedCardId(nextCard.id);
        const url = new URL(window.location.href);
        url.searchParams.set("card", nextCard.id);
        if (isGameModeUrl()) url.searchParams.set("game", "1");
        if (freePlayLaunch) url.searchParams.set("freeplay", "1");
        window.history.replaceState({}, "", url.toString());
        return applyLoadedAssets(assets, { resumeHand });
      })
      .then(() => {
        armIntroForEntry(nextCard);
        cardTransitionRef.current = false;
        if (entryReadyRef.current) beginReadyGoCountdown();
      })
      .catch((error) => {
        cardTransitionRef.current = false;
        setLoadError(
          error instanceof Error ? error.message : "Failed to load next card",
        );
      });
  }

  /** Lab: replay this card instead of leaving after the result overlay. */
  function restartCurrentCardLab() {
    if (!loopFromIntro) return;
    const cardId = selectedCardId;
    if (!cardId) return;
    const entry = playlist.find((item) => item.id === cardId);

    // Free-play juice is normally clawed back on unmount — claw it here too
    // so looping does not inflate the wallet across rounds.
    if (freePlayLaunch) {
      const credited = freePlayCreditRef.current;
      if (credited.coins > 0) spendCoins(credited.coins);
      if (credited.diamonds > 0) spendDiamonds(credited.diamonds);
      freePlayCreditRef.current = { coins: 0, diamonds: 0 };
    }

    introShownForThemeRef.current.clear();
    setPhotoResult(null);
    resetScratchStateForNewCard();

    const mesh = trackedMeshRef.current;
    const back = backImageRef.current;
    const mid = midImageRef.current;
    const front = frontImageRef.current;
    const finishArm = () => {
      armIntroForEntry(entry);
      cardTransitionRef.current = false;
      if (entryReadyRef.current) beginReadyGoCountdown();
    };

    if (!mesh || !back || !mid || !front) {
      void loadCardAssets(cardId)
        .then((assets) => applyLoadedAssets(assets))
        .then(finishArm)
        .catch((error) => {
          cardTransitionRef.current = false;
          setLoadError(
            error instanceof Error ? error.message : "Failed to reload card",
          );
        });
      return;
    }

    void applyLoadedAssets({
      back,
      mid,
      front,
      mesh,
      label: entry?.label ?? uploadLabel,
    }).then(finishArm);
  }

  function advanceAfterResult() {
    if (cardFlowStateRef.current !== "showing-result") return;
    const finishedId = selectedCardId;
    if (!finishedId) return;

    setPhotoResult(null);

    // Lab: never leave — loop the same card for UI testing.
    if (loopFromIntro) {
      restartCurrentCardLab();
      return;
    }

    markCurrentCardCompleted(finishedId);

    if (!isGameModeUrl()) {
      resetGameOutcome();
      claimedRef.current = false;
      setClaimed(false);
      setCardFlowState("ready");
      cardFlowStateRef.current = "ready";
      // Force return href — history.back() drops ?theme=&scratch=turbo.
      memoryNavigate(gameReturnHrefFromSearch());
      return;
    }

    resetGameOutcome();
    claimedRef.current = false;
    setClaimed(false);
    gameResultPendingRef.current = null;

    const nextCard = playlist.find(
      (entry) => !completedCardIdsRef.current.includes(entry.id),
    );

    if (!nextCard) {
      const finished = finishPhotoHand() ?? loadGameSession();
      setCardFlowState("ready");
      cardFlowStateRef.current = "ready";
      setPackFlowState("complete");
      packFlowStateRef.current = "complete";
      setSelectedCardId("");
      cardTransitionRef.current = false;
      setHandSummaryDiamonds(finished?.diamondTotal ?? 0);
      return;
    }

    loadNextPackCard(nextCard);
  }

  enterCardResultRef.current = enterCardResult;
  advanceAfterResultRef.current = advanceAfterResult;

  function resetScratches() {
    marksRef.current = [];
    resetScratchCoverage(scratchCoverageRef.current);
    resetStrokeFresh();
    resetSessionCoinTotal();
    lastScratchWorldRef.current = null;
    scratchStartedRef.current = false;
    idleSwayRef.current = { x: 0, y: 0 };
    fgRendererRef.current?.clearScratch();
    setScratchCount(0);
    revealedPointsRef.current = Array.from(
      { length: PHOTO_SYMBOL_POINT_COUNT },
      () => false,
    );
    revealedRef.current = new Array(revealSamplesRef.current.length).fill(
      false,
    );
    revealedCountRef.current = 0;
    autoPathIndexRef.current = 0;
    autoPathProgressRef.current = 0;
    claimedRef.current = false;
    setClaimed(false);
    resetGameOutcome();
    resetMatchRound();
    setRevealedSymbols(0);
    setBodyRevealed(Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false));
    finishAutoActiveRef.current = false;
    autoFinishStartedRef.current = false;
    resetGarmentFinale();
    revealedSymbolsRef.current = 0;
    scratchCompletionHandledRef.current = false;
    autoScratchRef.current = { ...autoScratchRef.current, enabled: false };
    setAutoScratch((current) => ({ ...current, enabled: false }));
  }

  useEffect(() => () => {
    clearGameResultTimer();
    if (introFadeTimerRef.current !== null) {
      window.clearTimeout(introFadeTimerRef.current);
      introFadeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchBubbleSounds()
      .then((sounds) => {
        if (cancelled) return;
        const bank = buildBubbleSoundBank(sounds);
        bubbleSoundBankRef.current = bank;
        preloadBubbleSounds(bank);
      })
      .catch(() => {
        // If the tap-sound catalog is unavailable, taps stay silent.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // One shared Bubble Pop WebGL context for the whole photo stage.
  useEffect(() => {
    const canvas = bubblePopCanvasRef.current;
    if (!canvas) return;
    let api: BubblePopApi | null = null;
    try {
      api = createBubblePop(canvas, {
        bubbles: [],
        interactive: false,
        // Full-stage overlay: CSS × capped DPR (not the HTML's 256–512 preview cap).
        matchStage: true,
      });
      bubblePopRef.current = api;
      // Layout may not have clientWidth yet on the same tick.
      requestAnimationFrame(() => api?.resize());
    } catch {
      bubblePopRef.current = null;
    }
    return () => {
      api?.destroy();
      bubblePopRef.current = null;
    };
  }, []);

  // Fever wisps — one WebGL context for the stage; start/stop with fireModeEarned.
  useEffect(() => {
    const canvas = feverWispsCanvasRef.current;
    if (!canvas) return;
    let api: FeverWispsApi | null = null;
    try {
      api = createFeverWisps(canvas);
      feverWispsRef.current = api;
      if (fireModeEarnedRef.current) api.start();
      requestAnimationFrame(() => api?.resize());
    } catch {
      feverWispsRef.current = null;
    }
    return () => {
      api?.destroy();
      feverWispsRef.current = null;
    };
  }, []);

  useEffect(() => {
    const api = feverWispsRef.current;
    if (!api) return;
    if (fireModeEarned) api.start();
    else api.stop();
  }, [fireModeEarned]);

  // Pause bubble idle/pop animation while the pause sheet is open.
  useEffect(() => {
    const api = bubblePopRef.current;
    if (!api) return;
    const sync = () => {
      if (document.querySelector(".game-pause")) api.pause();
      else api.resume();
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    if (!entryReady) return;
    const pending = pendingIntroEntryRef.current;
    if (!pending) return;
    pendingIntroEntryRef.current = null;
    armIntroForEntry(pending.entry);
  }, [entryReady]);

  // Audio already unlocked (no Tap to play): start ready/go once the card is on stage.
  useEffect(() => {
    if (!entryReady || !ready || loadError) return;
    if (introGateActiveRef.current) return;
    if (readyGoTokenRef.current > 0) return;
    beginReadyGoCountdown();
  }, [entryReady, ready, loadError]);

  // Demo police: cycle three stills with a white flash between them.
  // Swap the next still WHILE the flash is up so no black frame leaks through.
  useEffect(() => {
    if (!introActive || !introStillsOn) return;
    let cancelled = false;
    const timers: number[] = [];
    const stills = DEMO_POLICE_INTRO_STILLS;
    // Cover the src swap + a couple paint frames of pure white.
    const flashMs = INTRO_FLASH_FRAME_MS * 3;
    const flashGaps = stills.length - 1;
    const holdMs = Math.max(
      120,
      Math.floor((PHOTO_READY_GO_MS - flashGaps * flashMs) / stills.length),
    );

    // Decode ahead so src swaps paint immediately under the flash.
    for (const src of stills) {
      const img = new Image();
      img.src = src;
    }

    setIntroStillSrc(stills[0]);
    setIntroFlash(false);

    let t = holdMs;
    for (let n = 1; n < stills.length; n += 1) {
      const idx = n;
      timers.push(
        window.setTimeout(() => {
          if (cancelled) return;
          setIntroFlash(true);
        }, t),
      );
      // One still at a time — swap while flash covers so no stack / no black.
      timers.push(
        window.setTimeout(() => {
          if (!cancelled) setIntroStillSrc(stills[idx]);
        }, t + INTRO_FLASH_FRAME_MS),
      );
      timers.push(
        window.setTimeout(() => {
          if (!cancelled) setIntroFlash(false);
        }, t + flashMs),
      );
      t += flashMs + holdMs;
    }
    timers.push(
      window.setTimeout(() => {
        if (!cancelled) dismissIntroRef.current();
      }, t),
    );

    return () => {
      cancelled = true;
      for (const id of timers) window.clearTimeout(id);
    };
  }, [introActive, introStillsOn]);

  // Android/iOS block unmuted autoplay after refresh or async mount — kick
  // playback with a muted fallback so the intro still runs.
  //
  // Do NOT depend on soundEnabled here — mute/unmute must only adjust volume
  // via the prefs subscriber. Re-running this effect calls playThemeIntro,
  // which forces muted=true and can permanently silence the clip.
  useEffect(() => {
    if (!introActive || !introVideoUrl) {
      return;
    }
    const video = introVideoElRef.current;
    if (!video) return;
    let cancelled = false;
    void playThemeIntro(video, () => effectiveSoundEffect()).then(
      (result) => {
        if (cancelled) return;
        if (!result.playing) {
          // Keep trying autoplay — do not tear down on cold-refresh failure.
          // Never flip muted=true after a gesture unlock (WebKit stays silent).
          retryThemeIntroPlayback(video);
          return;
        }
        // Never force-unmute here — that needs a user gesture after refresh.
        setThemeIntroSound(video, effectiveSoundEffect());
      },
    );
    const safetyId = window.setTimeout(() => {
      if (!cancelled && introActiveRef.current) dismissIntro();
    }, 20_000);
    return () => {
      cancelled = true;
      window.clearTimeout(safetyId);
    };
  }, [introActive, introVideoUrl]);

  // The pause overlay and profile settings write the same store, so follow it
  // rather than owning the flag. Notifications are synchronous, which keeps the
  // unlock below inside the click that flipped the switch — Safari requires
  // AudioContext work to happen in a user gesture.
  useEffect(
    () =>
      subscribeGameAudioPrefs(() => {
        const next = effectiveSoundEffect();
        soundEnabledRef.current = next;
        if (next) {
          ensureSymbolAudio(symbolAudioRef.current);
          unlockCountdownSound();
          unlockMotionScratchBgm();
          preloadBubbleSounds(bubbleSoundBankRef.current);
          preloadSparkleCoinSounds();
          preloadScratchSounds();
          resumeCountdownAudioIfActive();
        } else {
          stopCountdownAudio();
          stopSparkleCoinSounds();
          stopScratchSounds();
        }
        applyBoundThemeIntroSound(next);
        setSoundEnabled(next);
      }),
    [],
  );

  useEffect(
    () => () => {
      stopScratchSounds();
      stopSparkleCoinSounds();
    },
    [],
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        AUTO_SCRATCH_STORAGE_KEY,
        JSON.stringify(autoScratch),
      );
    } catch {
      // Ignore storage write failures (e.g. private mode / quota).
    }
  }, [autoScratch]);

  function trackFingerParallax(clientX: number, clientY: number) {
    const last = lastPointerRef.current;
    lastPointerRef.current = { x: clientX, y: clientY };
    if (!last) return;
    parallax.addFingerDelta(clientX - last.x, clientY - last.y);
  }

  function onPointerDown(clientX: number, clientY: number) {
    if (introActiveRef.current) return;
    if (finaleStartRef.current !== null) return;
    if (soundEnabledRef.current) {
      ensureSymbolAudio(symbolAudioRef.current);
      preloadSparkleCoinSounds();
      preloadScratchSounds();
    }
    // Re-assert Web Audio unlock inside this gesture (Safari).
    unlockMotionScratchBgm();
    syncMotionScratchBgm();
    if (isBodyScratchLocked()) {
      return;
    }
    isScratchingRef.current = true;
    scratchStartedRef.current = true;
    setIsScratching(true);
    lastScratchWorldRef.current = null;
    lastPointerRef.current = { x: clientX, y: clientY };
    addScratch(clientX, clientY);
  }

  function onPointerMove(clientX: number, clientY: number) {
    if (finaleStartRef.current !== null) return;
    trackFingerParallax(clientX, clientY);
    if (!isScratchingRef.current) return;
    addScratch(clientX, clientY);
  }

  function onPointerUp() {
    // Idle window starts when the finger lifts, so holding still mid-stroke
    // doesn't make the hint appear the instant they let go.
    huntHintActivityAtRef.current = performance.now();
    endScratchSoundStroke();
    resetStrokeFresh();
    isScratchingRef.current = false;
    setIsScratching(false);
    lastScratchWorldRef.current = null;
    lastPointerRef.current = null;
    parallax.releaseFinger();
    coinBadge.scheduleIdleHide();
  }

  /** Push marker positions into the shared Bubble Pop renderer (0..1 stage space). */
  function syncBubblePopLayout() {
    const api = bubblePopRef.current;
    const stage = stageRef.current;
    if (!api || !stage) return;
    if (!claimedRef.current) {
      try {
        api.setBubbles([]);
      } catch {
        /* ignore */
      }
      return;
    }
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (w < 1 || h < 1) return;
    const body = sessionSymbolsRef.current;
    const colors = matchBubbleColorsRef.current;
    const clicked = clickedBubblesRef.current;
    const popped = poppedBubblesRef.current;
    const items: BubblePopItem[] = [];
    for (let index = 0; index < body.length; index += 1) {
      // Idle faces only — clicked/popped are gone (mid-pop lingers inside the renderer).
      if (clicked[index] || popped[index]) continue;
      if (!revealedPointsRef.current[index]) continue;
      const typeId = body[index];
      if (typeId === undefined) continue;
      const color = colors.get(typeId);
      if (!color) continue;
      const marker = bodyMarkerRefs.current[index];
      if (!marker || marker.style.display === "none") continue;
      const stageBox = stage.getBoundingClientRect();
      const box = marker.getBoundingClientRect();
      const x = (box.left + box.width / 2 - stageBox.left) / w;
      const y = (box.top + box.height / 2 - stageBox.top) / h;
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      items.push({
        id: index,
        x: Math.min(1, Math.max(0, x)),
        y: Math.min(1, Math.max(0, y)),
        group: bubbleGroupForColor(color),
      });
      if (items.length >= 16) break;
    }
    try {
      api.setBubbles(items);
    } catch {
      /* invalid layout — skip frame */
    }
  }

  function popBubbleVisual(index: number) {
    bubblePopRef.current?.pop(index);
  }

  function playWrongTapSound() {
    if (!soundEnabledRef.current) return;
    const src = wrongTapSound(bubbleSoundBankRef.current, lastWrongSoundRef.current);
    if (!src) return;
    lastWrongSoundRef.current = src;
    playBubbleSound(src);
  }

  /** Next note up the scale. */
  function playRightTapSound() {
    tapStepRef.current += 1;
    if (!soundEnabledRef.current) return;
    const src = correctTapSound(
      bubbleSoundBankRef.current,
      tapStepRef.current,
      lastRightSoundRef.current,
    );
    if (!src) return;
    lastRightSoundRef.current = src;
    playBubbleSound(src);
  }

  /** Plays on top of the last tap of a set: streak 2 = combo, 3 = nice, 4+ = ultra. */
  function playComboSoundForSet(streak: number) {
    const burstSrc = comboBurstSrc(streak);
    if (burstSrc && !prefersReducedMotion()) {
      setComboBurst((current) => ({
        src: burstSrc,
        token: (current?.token ?? 0) + 1,
      }));
    }
    if (!soundEnabledRef.current) return;
    const src = comboSound(bubbleSoundBankRef.current, streak);
    if (src) playBubbleSound(src);
  }

  /**
   * Wrong color while a same-color set is in play (or tapping a lost set):
   * - First miss: one error pop + ouch, combo streak restarts, in-progress taps clear.
   * - Leftover bubbles of that lost color: remove silently (no second error).
   */
  function penalizeWrongTap(index: number, typeId: number) {
    const body = sessionSymbolsRef.current;
    const sequence = colorSequenceRef.current;
    const alreadyLost = lostColorSets(
      body,
      matchBubbleColorsRef.current,
      poppedBubblesRef.current,
      sequence.done,
    ).has(typeId);

    if (alreadyLost) {
      // Same lost color again — just clear the leftover bubble, no error / restart.
      const popped = poppedBubblesRef.current.slice();
      popped[index] = true;
      poppedBubblesRef.current = popped;
      setPoppedBubbles(popped);
      tryResolveGameRef.current();
      return;
    }

    // Sound first — HTML/React work after made pops feel late.
    playWrongTapSound();
    // Fresh wrong color: one error pop on the mistapped bubble; rest of the set clears.
    popBubbleVisual(index);
    const popped = popEntireColorSet(body, poppedBubblesRef.current, typeId);
    poppedBubblesRef.current = popped;
    setPoppedBubbles(popped);

    // Undo partial taps on the color that was in play so that set can restart.
    if (
      sequence.typeId !== null &&
      sequence.typeId !== typeId &&
      !sequence.done.includes(sequence.typeId)
    ) {
      const clicked = unclickColorSet(
        body,
        clickedBubblesRef.current,
        sequence.typeId,
      );
      clickedBubblesRef.current = clicked;
      setClickedBubbles(clicked);
    }

    const cleared = clearInProgressSequence(sequence);
    colorSequenceRef.current = cleared;
    setColorSequence(cleared);

    comboStreakRef.current = 0;
    tryResolveGameRef.current();
  }

  function onBubbleClick(index: number) {
    if (clickedBubblesRef.current[index] || poppedBubblesRef.current[index]) return;
    const body = sessionSymbolsRef.current;
    const typeId = body[index];
    const color =
      typeId === undefined ? undefined : matchBubbleColorsRef.current.get(typeId);
    if (typeId === undefined || color === undefined) return;
    const sequence = colorSequenceRef.current;
    const lostSets = lostColorSets(
      body,
      matchBubbleColorsRef.current,
      poppedBubblesRef.current,
      sequence.done,
    );
    // Combo / sequence needs the same color: any other color in play is wrong.
    const wrong =
      lostSets.has(typeId) ||
      sequence.done.includes(typeId) ||
      (sequence.typeId !== null && sequence.typeId !== typeId);
    if (wrong) {
      penalizeWrongTap(index, typeId);
      return;
    }
    const next = clickColorSequence(
      body,
      matchBubbleColorsRef.current,
      sequence,
      index,
    );
    if (!next) {
      penalizeWrongTap(index, typeId);
      return;
    }
    // Sound first so it lands with the pop, not after React state.
    playRightTapSound();
    const completed = next.done.length > sequence.done.length;
    if (completed) {
      comboStreakRef.current += 1;
      playComboSoundForSet(comboStreakRef.current);
    }
    // Visual only — game state below is unchanged from the Lottie era.
    popBubbleVisual(index);
    const clicked = clickedBubblesRef.current.slice();
    clicked[index] = true;
    clickedBubblesRef.current = clicked;
    setClickedBubbles(clicked);
    colorSequenceRef.current = next;
    setColorSequence(next);
    spawnBubbleScorePop(index);
    if (completed) {
      spawnSetCompleteFlight(index, typeId);
      tryResolveGameRef.current();
    }
  }

  /** Under the pause control; each next set parks downward with a clear gap. */
  function pauseParkPoint(parkIndex: number): { x: number; y: number } {
    const parkIconPx = 34;
    const parkGapPx = 12;
    const step = parkIconPx + parkGapPx;
    const oneDvh =
      typeof window !== "undefined" ? window.innerHeight * 0.01 : 8;
    const stage = stageRef.current;
    if (!stage) return { x: 40, y: 74 + oneDvh + parkIndex * step };
    const stageBox = stage.getBoundingClientRect();
    const pauseBtn = stage.querySelector(".stage-game__pause");
    let x = 40;
    let y = 74 + oneDvh;
    if (pauseBtn) {
      const pauseBox = pauseBtn.getBoundingClientRect();
      x = pauseBox.left + pauseBox.width / 2 - stageBox.left;
      y = pauseBox.bottom - stageBox.top + 20 + oneDvh;
    }
    return { x, y: y + parkIndex * step };
  }

  /** Last bubble of a color set → arc the symbol up under the pause control. */
  function spawnSetCompleteFlight(bodyIndex: number, typeId: number) {
    const stage = stageRef.current;
    const marker = bodyMarkerRefs.current[bodyIndex];
    if (!stage || !marker) return;
    const id = ++setFlightIdRef.current;
    const park = pauseParkPoint(parkedCountRef.current);
    parkedCountRef.current += 1;
    const color = matchBubbleColorsRef.current.get(typeId) ?? "pink";
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setParkedSetSymbols((current) => [
        ...current,
        { id, typeId, color, x: park.x, y: park.y },
      ]);
      return;
    }
    const stageBox = stage.getBoundingClientRect();
    const fromBox = marker.getBoundingClientRect();
    const fromX = fromBox.left + fromBox.width / 2 - stageBox.left;
    const fromY = fromBox.top + fromBox.height / 2 - stageBox.top;
    setSetFlights((current) => [
      ...current,
      { id, typeId, color, fromX, fromY, toX: park.x, toY: park.y },
    ]);
  }

  /** Combo multiplier for the streak already earned (cap ×4). Streak 0/1 → ×1. */
  function bubbleScoreMultiplier(streak: number): number {
    return Math.min(4, Math.max(1, streak || 1));
  }

  function spawnBubbleScorePop(index: number) {
    const startedAt = bubbleCollectStartedAtRef.current;
    if (startedAt <= 0) return;
    const elapsedSec = Math.max(
      0,
      (performance.now() - startedAt) / 1000,
    );
    // Base value from PopCoins linear reel (999→100).
    const base = countdownDigits(
      elapsedSec,
      BUBBLE_COLLECT_TIMER_S,
      PHOTO_COUNTDOWN_FROM,
      PHOTO_COUNTDOWN_TO,
    );
    const mult = bubbleScoreMultiplier(comboStreakRef.current);
    const score = Math.round(base * mult);
    const stage = stageRef.current;
    const marker = bodyMarkerRefs.current[index];
    let x = stage ? stage.clientWidth / 2 : 0;
    let y = 80;
    if (stage && marker) {
      const stageBox = stage.getBoundingClientRect();
      const markerBox = marker.getBoundingClientRect();
      x = markerBox.left + markerBox.width / 2 - stageBox.left;
      y = markerBox.top - stageBox.top;
    }
    // Timer falls; never let a pop climb above the previous one (combo can't reverse that).
    const value = Math.min(score, lastScorePopValueRef.current);
    lastScorePopValueRef.current = value;
    const id = scorePopIdRef.current++;
    setScorePops((current) => [...current.slice(-7), { id, value, x, y }]);
    setSessionCoinTotal((current) => current + value);
    setSessionCoinAward(value);
    setSessionCoinPopNonce((nonce) => nonce + 1);
  }

  function dismissScorePop(id: number) {
    setScorePops((current) => current.filter((pop) => pop.id !== id));
  }

  const parallaxState = parallaxStateRef.current;
  const symbolsHuntComplete =
    hasBodySymbols && huntTotal > 0 && revealedSymbols >= huntTotal;
  const lostSetCount = lostColorSets(
    sessionSymbols,
    matchBubbleColors,
    poppedBubbles,
    colorSequence.done,
  ).size;
  const setsLeft =
    matchBubbleColors.size - colorSequence.done.length - lostSetCount;
  /** All color sets done or lost — freeze POP COINS where it is. */
  const allBubbleSetsResolved =
    matchBubbleColors.size > 0 && setsLeft <= 0;
  const clearedBubbles = sessionSymbols.map(
    (_, i) => Boolean(poppedBubbles[i]) || Boolean(clickedBubbles[i]),
  );
  // Keep mounted after countdown / sets finish (parked frame). Hide only
  // during garment scratch (pre-claim) and when leaving the card entirely.
  const showBubbleCollectTimer =
    claimed &&
    matchBubbleColors.size > 0 &&
    handSummaryDiamonds == null &&
    bubbleCollectTimer != null;

  // Arm the bubble-collect timer once when bubbles first become tappable.
  useEffect(() => {
    if (!claimed || matchBubbleColors.size === 0) {
      bubbleCollectStartedAtRef.current = 0;
      lastScorePopValueRef.current = Number.POSITIVE_INFINITY;
      setBubbleCollectTimer(null);
      setScorePops([]);
      setFeverSlotLeaving(false);
      if (!claimed) bubbleCollectArmedRef.current = false;
      return;
    }
    if (bubbleCollectArmedRef.current || setsLeft <= 0) return;
    bubbleCollectArmedRef.current = true;
    bubbleCollectStartedAtRef.current = performance.now();
    lastScorePopValueRef.current = Number.POSITIVE_INFINITY;
    // Hand fever → POP COINS with CSS anticipate leave/enter (keep fever mounted).
    clearFireRushHideTimer();
    if (fireRushTokenRef.current != null) {
      setFeverSlotLeaving(true);
    } else {
      setFeverSlotLeaving(false);
      setFireRushToken(null);
    }
    setBubbleCollectTimer((current) => ({
      token: (current?.token ?? 0) + 1,
    }));
  }, [claimed, matchBubbleColors.size, setsLeft]);

  const cursorFxPlayWindow =
    entryReady &&
    !introActive &&
    !introGateActive &&
    !introCover &&
    !gameResult &&
    (!hasBodySymbols || (!introGateActive && !symbolsHuntComplete));
  const cursorFxSpawnGate = useCallback(() => strokeFreshRef.current, []);
  const photoThemeKey =
    playlist.find((entry) => entry.id === selectedCardId)?.theme_id?.trim() || "";
  const bgmSrc = useScratchBgmSrc(photoThemeKey);
  useMotionScratchBgm({
    warm:
      hasBodySymbols &&
      entryReady &&
      !introActive &&
      !gameResult,
    topBarPhase: "docked",
    src: bgmSrc,
  });
  // Result overlays removed — lab waits on Restart; live packs auto-advance.
  useEffect(() => {
    if (!photoResult) return;
    if (loopFromIntro || photoDebugEnabled) return;
    const timer = window.setTimeout(() => {
      advanceAfterResultRef.current();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [photoResult, loopFromIntro, photoDebugEnabled]);

  const remainingCards = playlist.filter(
    (entry) => !completedCardIds.includes(entry.id),
  );
  const activePlaylistLabel =
    playlist.find((entry) => entry.id === selectedCardId)?.label ?? uploadLabel;
  const immersive =
    isGameModeUrl() || Boolean(readCardIdFromLocation());

  function leavePhotoScratchAfterHand() {
    setHandSummaryDiamonds(null);
    settleDonePhotoHand(addDiamonds, addCoins);
    bumpInventoryRevision();
    memoryNavigate(gameReturnHrefFromSearch());
  }

  return (
    <main className="app-shell photo-scratch-page">
      <section
        className={`prototype photo-scratch-prototype${immersive ? " is-immersive" : ""}`}
      >
        <aside className="panel photo-scratch-panel">
          <header className="photo-scratch-header">
            <h1>
              {isGameModeUrl() ? "GAME · photo scratches" : "Photo scratch test"}
            </h1>
            <p>
              {playlist.length > 0
                ? `${activePlaylistLabel} · ${remainingCards.length}/${playlist.length} left${
                    isGameModeUrl() ? " · win diamonds" : ""
                  }`
                : "Upload pictures, scratch the clothes layer, and drag or tilt to move the scene."}
            </p>
            {isGameModeUrl() ? (
              <p>
                <a href="/collection">Back to My Collection</a>
              </p>
            ) : null}
          </header>

          <section className="photo-scratch-flow" aria-label="Scratch flow">
            <h2>Flow</h2>
            <ol>
              <li>
                Upload background, bikini, and clothes — or open with{" "}
                <code>?card=</code>.
              </li>
              <li>Click and drag on the canvas to scratch the clothes off.</li>
            </ol>
          </section>

          <section
            className="photo-scratch-uploads"
            aria-label="Make from picture"
          >
            <h2>Make from picture</h2>
            <p className="photo-scratch-upload-note">
              Current: <strong>{uploadLabel}</strong>
              {usingSample ? " (room + separated bikini/clothes PNGs)" : ""}
            </p>
            <div className="photo-scratch-upload-grid">
              <label className="photo-scratch-upload-field">
                <span>Full photo (quick test)</span>
                <input
                  accept="image/jpeg,image/png,image/webp"
                  type="file"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (!file) return;
                    void applyFullPhoto(file).catch((error) => {
                      setLoadError(
                        error instanceof Error
                          ? error.message
                          : "Upload failed",
                      );
                    });
                  }}
                />
              </label>
              <label className="photo-scratch-upload-field">
                <span>Background</span>
                <input
                  accept="image/jpeg,image/png,image/webp"
                  type="file"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (!file) return;
                    void applyUploadedLayer("back", file).catch((error) => {
                      setLoadError(
                        error instanceof Error
                          ? error.message
                          : "Upload failed",
                      );
                    });
                  }}
                />
              </label>
              <label className="photo-scratch-upload-field">
                <span>Reveal (bikini)</span>
                <input
                  accept="image/png,image/webp"
                  type="file"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (!file) return;
                    void applyUploadedLayer("mid", file).catch((error) => {
                      setLoadError(
                        error instanceof Error
                          ? error.message
                          : "Upload failed",
                      );
                    });
                  }}
                />
              </label>
              <label className="photo-scratch-upload-field">
                <span>Scratch layer (clothes)</span>
                <input
                  accept="image/png,image/webp"
                  type="file"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (!file) return;
                    void applyUploadedLayer("front", file).catch((error) => {
                      setLoadError(
                        error instanceof Error
                          ? error.message
                          : "Upload failed",
                      );
                    });
                  }}
                />
              </label>
            </div>
            <button
              type="button"
              className="photo-scratch-sample-btn"
              onClick={() => {
                void loadAssetsFromSample()
                  .then(() => resetScratches())
                  .catch((error) => {
                    setLoadError(
                      error instanceof Error
                        ? error.message
                        : "Failed to load sample",
                    );
                  });
              }}
            >
              Load sample assets
            </button>
          </section>

          <section
            className="photo-scratch-layers"
            aria-label="Layer stack"
          >
            <h2>Layers</h2>
            <p className="photo-scratch-upload-note">
              Stack bottom → top. Toggle one off to see what sits underneath.
            </p>
            <div className="photo-scratch-layer-grid">
              {(
                [
                  {
                    id: "bg",
                    label: "1. Background",
                    hint: "room",
                    src: backSrc,
                    on: showLayerBg,
                    set: setShowLayerBg,
                  },
                  {
                    id: "mid",
                    label: "2. Bikini",
                    hint: "mid / reveal",
                    src: midSrc,
                    on: showLayerMid,
                    set: setShowLayerMid,
                  },
                  {
                    id: "clothes",
                    label: "3. Clothes",
                    hint: "top / scratch",
                    src: frontSrc,
                    on: showLayerClothes,
                    set: setShowLayerClothes,
                  },
                ] as const
              ).map((layer) => (
                <label
                  key={layer.id}
                  className={`photo-scratch-layer-card${layer.on ? " is-on" : " is-off"}`}
                >
                  <span className="photo-scratch-layer-thumb">
                    <img src={layer.src} alt="" draggable={false} />
                  </span>
                  <span className="photo-scratch-layer-meta">
                    <span className="photo-scratch-layer-title">
                      {layer.label}
                    </span>
                    <span className="photo-scratch-layer-hint">{layer.hint}</span>
                    <span className="photo-scratch-layer-toggle">
                      <input
                        type="checkbox"
                        checked={layer.on}
                        onChange={(event) => layer.set(event.target.checked)}
                      />
                      {layer.on ? "visible" : "hidden"}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <div className="photo-scratch-layer-actions">
              <button
                type="button"
                onClick={() => {
                  setShowLayerBg(true);
                  setShowLayerMid(true);
                  setShowLayerClothes(true);
                }}
              >
                Show all
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLayerBg(true);
                  setShowLayerMid(false);
                  setShowLayerClothes(false);
                }}
              >
                Solo bg
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLayerBg(false);
                  setShowLayerMid(true);
                  setShowLayerClothes(false);
                }}
              >
                Solo bikini
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLayerBg(false);
                  setShowLayerMid(false);
                  setShowLayerClothes(true);
                }}
              >
                Solo clothes
              </button>
            </div>
          </section>

          <div className="photo-scratch-controls">
            {isGameModeUrl() ? (
              <a href="/collection">
                GAME {completedCardIds.length + (selectedCardId ? 1 : 0)}/
                {playlist.length || "?"} · diamonds
              </a>
            ) : null}
            {parallax.isActive ? (
              <button type="button" onClick={() => parallax.recalibrate()}>
                Recalibrate
              </button>
            ) : null}
            <button type="button" onClick={() => setShowMesh((v) => !v)}>
              {showMesh ? "Hide mesh" : "Mesh"}
            </button>
            <button type="button" onClick={resetScratches}>
              Reset scratches
            </button>
            <span className="photo-scratch-count">Marks: {scratchCount}</span>
            {hasBodySymbols ? (
              <span className="photo-scratch-count">
                Symbols: {revealedSymbols}/{huntTotal}
              </span>
            ) : null}
            {playlist.length > 0 ? (
              <span className="photo-scratch-count">
                Left {remainingCards.length}/{playlist.length}
                {claimed ? " · claimed" : ""}
              </span>
            ) : null}
          </div>

          <fieldset className="photo-scratch-settings">
            <legend>Sound</legend>
            <label className="checkbox-label">
              <input
                checked={soundEnabled}
                onChange={(event) =>
                  updateSoundEnabled(event.currentTarget.checked)
                }
                type="checkbox"
              />
              Game sounds
            </label>
          </fieldset>

          {loadError ? (
            <p className="photo-scratch-error">{loadError}</p>
          ) : null}

          <div className="photo-scratch-meta">
            <div>
              Phone URL:{" "}
              <code>{pageOrigin ? `${pageOrigin}/photo-scratch` : "…"}</code>
            </div>
            <div>
              Parallax: {motionStatusLabel(parallax.status)} · secure:{" "}
              {typeof window !== "undefined" && window.isSecureContext
                ? "yes"
                : "no"}
            </div>
            {parallax.isActive && parallaxState ? (
              <div>
                group ({parallaxState.group.x.toFixed(1)},{" "}
                {parallaxState.group.y.toFixed(1)})
              </div>
            ) : null}
            {parallax.isInsecure ? (
              <div className="photo-scratch-warn">
                Motion needs HTTPS on your phone.
              </div>
            ) : null}
          </div>
        </aside>

        <div
          ref={(node) => {
            stageRef.current = node;
            setCursorHost((current) => (current === node ? current : node));
          }}
          data-tutorial-target="reveal"
          className={`stage photo-scratch-stage${ready ? " is-ready" : ""}${isScratching ? " is-finger-dragging is-scratching" : ""}${showLayerBg ? "" : " is-bg-hidden"}${
            gameResult ? " is-game-over" : ""
          }${handSummaryDiamonds != null ? " is-hand-summary" : ""}${
            introGateActive ? " is-countdown-phase" : ""
          }${introActive ? " is-intro-video-phase" : ""}${
            finalePhase === "charge" ? " is-finale-charge" : ""
          }${
            finalePhase === "burst" || finalePhase === "hold"
              ? " is-finale-burst"
              : ""
          }`}
        >
          {PHOTO_CURSOR_FX.fairyDust && cursorHost ? (
            <FairyDustCursor
              element={cursorHost}
              particleTypes={cursorFxParticleTypes}
              particleSize={
                PHOTO_CURSOR_FX.particleSize * PHOTO_CURSOR_FX.displaySizeMul
              }
              burstSizeMul={
                PHOTO_CURSOR_FX.coarsePointer
                  ? CURSOR_FX_MOBILE_BURST_SIZE_MUL
                  : undefined
              }
              particleCount={
                cursorFxCelebrate
                  ? celebrateParticleBoost(
                      PHOTO_CURSOR_FX.particleCount,
                      PHOTO_CURSOR_FX.coarsePointer,
                    )
                  : PHOTO_CURSOR_FX.particleCount
              }
              gravity={CURSOR_FX_RISE_GRAVITY}
              initialVelocity={CURSOR_FX_RISE_VELOCITY}
              emitMode={CURSOR_FX_EMIT_MODE}
              spawnEnabled={shouldSpawnFairyDust({
                playWindow: cursorFxPlayWindow,
                celebrate: cursorFxCelebrate,
                isScratching,
                cursorOnMesh: true,
                coarsePointer: PHOTO_CURSOR_FX.coarsePointer,
              })}
              spawnMinDistance={fairyDustSpawnMinDistancePx(
                PHOTO_CURSOR_FX.coarsePointer,
              )}
              maxDevicePixelRatio={PHOTO_CURSOR_FX.maxOverlayDpr}
              burstNonce={cursorFxBurstNonce}
              burstCount={cursorFxBurstCount}
              spawnGate={cursorFxSpawnGate}
            />
          ) : null}
          {!entryReady ? (
            <div
              className="match-audio-gate"
              role="button"
              tabIndex={0}
              aria-label="Tap to play"
              onClick={onMatchEntryTap}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onMatchEntryTap();
                }
              }}
            >
              <span className="match-audio-gate-label">Tap to play</span>
            </div>
          ) : null}
          <PhotoScorePops pops={scorePops} onDone={dismissScorePop} />
          {introCover ||
          (introActive && (introVideoUrl || introStillsOn)) ? (
            <div
              className={`photo-scratch-intro-video${introLeaving ? " is-leaving" : ""}`}
              aria-hidden="true"
            >
              <div className="photo-scratch-intro-media">
                {introActive && introVideoUrl ? (
                  <video
                    ref={setIntroVideoEl}
                    autoPlay
                    playsInline
                    preload="auto"
                    src={introVideoUrl}
                    onEnded={dismissIntro}
                    onError={dismissIntro}
                  />
                ) : null}
                {introStillsOn ? (
                  <img
                    className="photo-scratch-intro-backdrop"
                    src={backSrc}
                    alt=""
                    draggable={false}
                    decoding="async"
                  />
                ) : null}
                {introStillsOn && introStillSrc ? (
                  <img
                    className="photo-scratch-intro-still"
                    src={introStillSrc}
                    alt=""
                    draggable={false}
                    decoding="sync"
                  />
                ) : null}
                <canvas
                  ref={introFreezeCanvasRef}
                  className={`photo-scratch-intro-freeze${
                    introActive || introStillsOn ? "" : " is-visible"
                  }`}
                />
                {introStillsOn ? (
                  <div
                    className={`photo-scratch-intro-photo-flash${
                      introFlash ? " is-on" : ""
                    }`}
                  />
                ) : null}
              </div>
              {introActive ? (
                <button
                  type="button"
                  className="photo-scratch-intro-skip"
                  onClick={skipIntro}
                >
                  Skip intro
                </button>
              ) : null}
            </div>
          ) : null}
          {/* Top chrome — match motion cards:
                row 1: pause | always-on coin badge (fills to safe edge)
                row 2: cards left | progress toast slot */}
          <div className="stage-game__top-chrome is-docked is-photo-coin-badge">
            <div className="stage-game__top-chrome-row is-controls">
              <div className="stage-game__top-chrome-side is-start">
                {onLeave ? (
                  <GamePauseButton onLeave={onLeave} zoomMode="photo" />
                ) : null}
              </div>
              <div className="stage-game__top-chrome-center">
                <div className="stage-game__top-coin-badge">
                  {freePlayLaunch ? (
                    <span className="stage-game__free-play-pill">
                      Free play · no rewards
                    </span>
                  ) : null}
                  <StageCoinCount
                    key={sessionCoinKey}
                    sessionOnly
                    awardFloat="below"
                    sessionDelta={sessionCoinTotal}
                    popNonce={sessionCoinPopNonce}
                    awardAmount={sessionCoinAward}
                    feverMultiplier={
                      entryReady && fireModeEarned ? FIRE_MODE_MULTIPLIER : 0
                    }
                  />
                </div>
              </div>
            </div>
            <div className="stage-game__top-chrome-row is-status">
              <div className="stage-game__top-chrome-status-cards">
                {playlist.length > 1 &&
                handSummaryDiamonds == null &&
                photoResult == null &&
                completedCardIds.length < playlist.length &&
                selectedCardId ? (
                  <div className="pack-progress-shell">
                    <PackProgress
                      current={Math.min(
                        completedCardIds.length + 1,
                        playlist.length,
                      )}
                      total={playlist.length}
                    />
                  </div>
                ) : null}
              </div>
              <div
                className="stage-game__top-chrome-status-notes"
                data-progress-toast-slot="1"
              />
            </div>
          </div>
          {comboBurst ? (
            <ComboBurst
              key={comboBurst.token}
              src={comboBurst.src}
              onDone={() =>
                setComboBurst((current) =>
                  current?.token === comboBurst.token ? null : current,
                )
              }
            />
          ) : null}
          {/* Bottom HUD: [ coin count | Sugar Scratch logo ], same as motion. Badge idle-hides. */}
          <div className="stage-game__bottom-chrome">
            <div className="stage-game__bottom-chrome-row is-status">
              <div className="stage-game__bottom-chrome-status-cards">
                <div
                  key={coinBadge.enterKey}
                  className={[
                    "stage-game__cards-left",
                    "pack-progress-shell",
                    "pack-progress-shell--bottom-left",
                    coinBadge.leaving ? "is-leaving" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onAnimationEnd={coinBadge.onLeaveEnd}
                >
                  {handCurrency === "diamonds" ? (
                    <div
                      className="stage-game__coin-count"
                      aria-label={`${formatBalance(diamonds)} diamonds`}
                    >
                      <DiamondLottie size={22} aria-hidden />
                      <span className="tabular-nums">{formatBalance(diamonds)}</span>
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="stage-game__bottom-chrome-brand" aria-hidden="true">
                <img
                  src="/svg/logoSugarScratch.svg"
                  alt=""
                  className="stage-game__bottom-chrome-logo"
                  draggable={false}
                  decoding="async"
                />
              </div>
            </div>
          </div>
          <div
            className={`bg-drag-scale${isScratching ? " is-bg-blurred" : ""}`}
            aria-hidden="true"
          >
            <img
              ref={bgImageRef}
              className="layer-bg photo-scratch-bg-layer"
              src={backSrc}
              alt=""
              draggable={false}
            />
          </div>
          {/* Fever wisps: above bg, under woman (fg). */}
          <canvas
            ref={feverWispsCanvasRef}
            className="fever-wisps-canvas"
            aria-hidden="true"
          />
          {/* Fever ↔ POP COINS share one slot: just above bg, under mid/clothes. */}
          {entryReady && fireRushToken != null ? (
            <PhotoFireRush
              key={fireRushToken}
              seconds={GARMENT_AUTO_SCRATCH_S}
              onExpire={expireFireRush}
              leaving={feverSlotLeaving}
              onLeaveEnd={() => {
                setFeverSlotLeaving(false);
                setFireRushToken(null);
              }}
            />
          ) : null}
          {showBubbleCollectTimer && bubbleCollectTimer ? (
            <div
              className={[
                "photo-bubble-collect-timer",
                "is-entering",
                /* Hue only after fire mode — miss the fever window → plain POP COINS. */
                fireModeEarned ? "is-hue-animating" : "",
                /* All sets cleared — pulse scale; digits/arc held, energy still runs. */
                allBubbleSetsResolved ? "is-sets-cleared" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={
                {
                  ["--photo-pop-size" as string]: `${BUBBLE_COLLECT_TIMER_SIZE_PX}px`,
                } as CSSProperties
              }
              aria-live="polite"
            >
              {debugTimerFrozen ? (
                <div className="photo-debug-timer-stopped" aria-label="Timer stopped">
                  STOPPED
                </div>
              ) : (
                <PhotoCountdown
                  key={bubbleCollectTimer.token}
                  size={BUBBLE_COLLECT_TIMER_SIZE_PX}
                  from={PHOTO_COUNTDOWN_FROM}
                  to={PHOTO_COUNTDOWN_TO}
                  duration={BUBBLE_COLLECT_TIMER_S}
                  paused={
                    allBubbleSetsResolved ||
                    matchOutcome != null ||
                    cardFlowState === "showing-result"
                  }
                  onComplete={expireBubbleCollectTimer}
                />
              )}
            </div>
          ) : null}
          {finaleBurst ? (
            <div
              key={finaleBurst.key}
              className="finale-burst"
              aria-hidden="true"
              style={
                {
                  "--finale-x": `${finaleBurst.x}px`,
                  "--finale-y": `${finaleBurst.y}px`,
                } as CSSProperties
              }
            >
              <div className="finale-flash" />
              <div className="finale-shockwave" />
              <div className="finale-shockwave is-late" />
            </div>
          ) : null}
          <div className="photo-scratch-fg-drag-scale">
            <canvas
              ref={fgCanvasRef}
              className="photo-scratch-fg-layer"
              data-tutorial-target="scratch-card"
              // Drawing-buffer size is set by GarmentGLRenderer from devicePixelRatio;
              // CSS (width/height 100%) keeps the logical 390×672 stage size.
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              style={{
                touchAction: "none",
                cursor: "crosshair",
                userSelect: "none",
                WebkitUserSelect: "none",
              }}
              // No preventDefault on pointerdown: it suppresses the mouse
              // events FairyDustCursor follows, so the coin trail stops
              // tracking the cursor mid-stroke.
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                onPointerDown(event.clientX, event.clientY);
              }}
              onPointerMove={(event) => {
                event.preventDefault();
                onPointerMove(event.clientX, event.clientY);
              }}
              onPointerUp={(event) => {
                event.preventDefault();
                onPointerUp();
              }}
              onPointerCancel={onPointerUp}
            />
            <canvas
              ref={bubblePopCanvasRef}
              className={[
                "bubble-pop-canvas",
                fireModeEarned ? "is-fever-sat" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-hidden="true"
            />
            {hasBodySymbols
              ? sessionSymbols.map((typeId, index) => {
                  const revealed = Boolean(bodyRevealed[index]);
                  const color = revealed ? matchBubbleColors.get(typeId) : undefined;
                  const picked = Boolean(color && clickedBubbles[index]);
                  const finished =
                    color !== undefined && colorSequence.done.includes(typeId);
                  const bubbleGone =
                    Boolean(poppedBubbles[index]) || Boolean(clickedBubbles[index]);
                  const keepSymbolIcon =
                    !color ||
                    shouldKeepBodySymbolIcon(
                      sessionSymbols,
                      index,
                      clearedBubbles,
                    );
                  const markerClass = [
                    "body-symbol-marker",
                    revealed ? "is-revealed" : "",
                    color ? "is-color" : "",
                    claimed && revealed && !color ? "is-missed" : "",
                    picked ? "is-picked" : "",
                    finished ? "is-done" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <div
                      key={`body-symbol-${index}`}
                      ref={(el) => {
                        bodyMarkerRefs.current[index] = el;
                      }}
                      className={markerClass}
                      style={{ display: "none" }}
                    >
                      {revealed && !claimed ? (
                        <span className="body-symbol-dot" aria-hidden="true" />
                      ) : null}
                      {revealed && keepSymbolIcon ? (
                        <span
                          className={[
                            "body-symbol-icon",
                            !claimed ? "is-delayed" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          <GameSymbolIcon
                            typeId={typeId}
                            size={BODY_SYMBOL_ICON_PX}
                            pixelScale={1.2}
                            paused
                          />
                        </span>
                      ) : null}
                      {claimed && revealed && color && !bubbleGone ? (
                        <button
                          type="button"
                          className="bubble-hit"
                          style={{
                            animationDelay: `${Math.min(index, BUBBLE_POP_STAGGER_MAX_STEPS) * BUBBLE_POP_STAGGER_MS}ms`,
                          }}
                          aria-label={`${color.charAt(0).toUpperCase()}${color.slice(1)} bubble`}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={() => onBubbleClick(index)}
                        />
                      ) : null}
                    </div>
                  );
                })
              : null}
            {hasBodySymbols ? (
              <div
                ref={huntPulsarRef}
                className="hunt-hint-pulsar"
                aria-hidden="true"
              >
                <span className="hunt-hint-pulsar-ring" />
                <span className="hunt-hint-pulsar-ring hunt-hint-pulsar-ring--delay" />
                <span className="hunt-hint-pulsar-core" />
              </div>
            ) : null}
          </div>
          {setFlights.map((flight) => (
            <MatchFlight
              key={flight.id}
              typeId={flight.typeId}
              fromX={flight.fromX}
              fromY={flight.fromY}
              toX={flight.toX}
              toY={flight.toY}
              delayMs={0}
              anticipate={false}
              onArrive={() => {
                setSetFlights((current) =>
                  current.filter((entry) => entry.id !== flight.id),
                );
                setParkedSetSymbols((current) => [
                  ...current,
                  {
                    id: flight.id,
                    typeId: flight.typeId,
                    color: flight.color,
                    x: flight.toX,
                    y: flight.toY,
                  },
                ]);
              }}
            />
          ))}
          {parkedSetSymbols.map((parked, parkIndex) => {
            const rank = parkIndex + 1;
            const multLabel = rank > 1 ? `${rank}x` : null;
            return (
              <div
                key={`parked-set-${parked.id}`}
                className="photo-set-parked"
                style={
                  {
                    transform: `translate(${parked.x}px, ${parked.y}px) translate(-50%, -50%)`,
                    ["--park-stroke" as string]: bubbleSlotHex(parked.color),
                  } as CSSProperties
                }
                aria-hidden="true"
              >
                <span className="photo-set-parked__icon">
                  <GameSymbolIcon
                    typeId={parked.typeId}
                    size={22}
                    pixelScale={1.2}
                    paused
                  />
                </span>
                {multLabel ? (
                  <span className="photo-set-parked__label">{multLabel}</span>
                ) : null}
              </div>
            );
          })}
          {/* HUD after the garment / bubble canvases. */}
          {entryReady && introGateActive ? (
            <PhotoReadyGo
              key={readyGoToken}
              onComplete={finishReadyGoCountdown}
            />
          ) : null}
          {photoDebugEnabled ? (
            <div className="photo-scratch-debug" role="group" aria-label="Photo debug">
              <button
                type="button"
                className="photo-scratch-debug__btn"
                onClick={() => {
                  fireModeMissedRef.current = false;
                  fireModeEarnedRef.current = true;
                  setFireModeEarned(true);
                }}
              >
                Fever mode on
              </button>
              <button
                type="button"
                className="photo-scratch-debug__btn"
                disabled={debugTimerFrozen || !showBubbleCollectTimer}
                onClick={() => {
                  debugTimerFrozenRef.current = true;
                  setDebugTimerFrozen(true);
                }}
              >
                Stop timer
              </button>
              <button
                type="button"
                className="photo-scratch-debug__btn"
                disabled={
                  !entryReady ||
                  introGateActive ||
                  photoResult != null ||
                  autoScratch.enabled
                }
                onClick={() => beginFinishAutoScratch()}
              >
                Auto scratch
              </button>
            </div>
          ) : null}
          {(photoDebugEnabled || loopFromIntro) &&
          cardFlowState === "showing-result" ? (
            <div className="photo-scratch-debug-restart" role="group">
              <button
                type="button"
                className="no-match__skip no-match__restart"
                onClick={() => advanceAfterResult()}
              >
                Restart game
              </button>
            </div>
          ) : null}
          {!photoDebugEnabled && handSummaryDiamonds != null ? (
            <PhotoHandSummary
              diamondTotal={handSummaryDiamonds}
              onCollect={leavePhotoScratchAfterHand}
            />
          ) : null}
        </div>
      </section>
    </main>
  );
}
