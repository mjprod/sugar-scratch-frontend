import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useNavigate } from "react-router-dom";
import { navigateBackOr } from "@/hooks/useGoBack";
import { consumeLoseGlContextOnUnmount } from "@/lib/memory/glContextLeave";
import { useMarkPageReady } from "@/shared/ui/usePageReady";
import {
  effectiveSoundEffect,
  setGameSoundOn,
  subscribeGameAudioPrefs,
} from "@/services/gameAudioPrefs";
import {
  getScratchZoomEnabled,
  syncScratchZoomDataset,
} from "@/services/scratchZoomPref";
import { noteCoinsReceived } from "@/services/coinReceipt";
import {
  claimScratchCoins,
  scratchCoinAwardAction,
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
import { AutoScratchHudIcon } from "../AutoScratchHudIcon";
import { GamePauseButton } from "../GamePauseButton";
import { StageCoinCount } from "../StageCoinCount";
import { DiamondLottie } from "@/components/ui/DiamondLottie";
import { formatBalance } from "@/lib/formatBalance";
import { GameSymbolIcon } from "../modules/GameSymbolIcon";
import { MatchFlight } from "../modules/MatchFlight";
import {
  finaleHaptics,
  playFinaleBoomSound,
  playFinaleChargeSound,
} from "../modules/finaleFx";
import {
  chargeAmount,
  explosionOrigin,
  finaleHidesForeground,
  finalePhaseAt,
  finaleTimeline,
  garmentRevealSatisfied,
  shouldExplodeGarment,
  type FinalePhase,
  type FinaleTimeline,
} from "../modules/garmentExplosion";
import { PackProgress } from "../modules/PackProgress";
import {
  beginPhotoPhase,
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
import { PhotoDiamondReveal } from "../modules/PhotoDiamondReveal";
import { NoMatchOutcome } from "../modules/NoMatchOutcome";
import { gameReturnHrefFromSearch } from "@/shared/navigation/collectionReturn";
import { useAuth } from "@/contexts/useAuth";
import { useWallet } from "@/contexts/WalletContext";
import {
  advanceHuntHintCycle,
  applyBodyFindHits,
  buildBodySymbols,
  buildTopSymbols,
  photoHuntSymbolCount,
  claimNextTopSlot,
  loadSymbolTypes,
  matchedTopSlots,
  resolveHuntPhase,
  resolveMatchGame,
  resolveScratchOutcome,
  SYMBOL_TYPE_COUNT,
  TOP_SYMBOL_COUNT,
  type HuntHintCycle,
  type MatchGameOutcome,
} from "../modules/matchGame";
import {
  isCountdownSoundUnlocked,
  TOP_BAR_DOCK_MS,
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
  ScratchFrameProgress,
  type SymbolDiscoveryBatch,
} from "../modules/ScratchFrameProgress";
import {
  TopSymbolBar,
  TOP_BAR_SHOWCASE_MS,
  type TopBarPhase,
} from "../modules/TopSymbolBar";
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
  crossedProgressMilestones,
  CURSOR_FX_EMIT_MODE,
  CURSOR_FX_FALL_GRAVITY,
  CURSOR_FX_FALL_VELOCITY,
  CURSOR_FX_MOBILE_BURST_SIZE_MUL,
  resolveCursorFxDeviceProfile,
} from "../modules/cursorFxCelebrate";
import {
  fairyDustSpawnMinDistancePx,
  shouldSpawnFairyDust,
} from "../modules/fairyDustSpawnPolicy";
import {
  COIN_BADGE_AWARD_HOLD_MS,
  rollSparkleCoinAward,
} from "../modules/sparkleCoinAward";
import {
  playSparkleCoinSound,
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

const PHOTO_CURSOR_FX = detectPhotoCursorFx();
const PHOTO_CURSOR_FX_REDUCED =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const BACK_LAYER_SRC = "/photo-scratch/background.jpg";
const MID_LAYER_SRC = "/photo-scratch/mid.png";
const FRONT_LAYER_SRC = "/photo-scratch/foreground.png";
const MESH_SRC = "/photo-scratch/mesh.json";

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
const GAME_OUTCOME_OVERLAY_PAD_MS = 300;
const GAME_OUTCOME_SILENT_DELAY_MS = 1500;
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
// Room blur/zoom ease slower than girl lock; keep blur subtle.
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

type FlyingMatch = {
  id: number;
  typeId: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  delayMs: number;
  bodyIndex: number;
  topSlot: number;
};

const MATCH_FLIGHT_STAGGER_MS = 90;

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
  if (typeof window === "undefined") return AUTO_SCRATCH_DEFAULTS;
  try {
    const raw = localStorage.getItem(AUTO_SCRATCH_STORAGE_KEY);
    if (!raw) return AUTO_SCRATCH_DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<AutoScratchSettings>;
    return {
      enabled: parsed.enabled ?? AUTO_SCRATCH_DEFAULTS.enabled,
      speed: clamp(
        Number(parsed.speed) || AUTO_SCRATCH_DEFAULTS.speed,
        1,
        120,
      ),
    };
  } catch {
    return AUTO_SCRATCH_DEFAULTS;
  }
}

function ensureSymbolAudio(state: SymbolAudioState) {
  if (typeof window === "undefined") return null;
  state.ctx ??= getGameAudioContext();
  if (!state.ctx) return null;
  if (state.ctx.state === "suspended") void state.ctx.resume();
  return state.ctx;
}

function playMatchFindSound(
  state: SymbolAudioState,
  enabled: boolean,
  startOffsetS = 0,
) {
  if (!enabled) return;
  const ctx = ensureSymbolAudio(state);
  if (!ctx) return;
  const t = gameAudioStartTime(ctx) + startOffsetS;
  // Bright ascending ding — claims a top-bar slot.
  const out = soundMixOutput("match") ?? getGameAudioOutput(ctx);
  scheduleTone(ctx, t, 659.25, 0.1, 0.2, "triangle", out);
  scheduleTone(ctx, t + 0.055, 880, 0.12, 0.18, "sine", out);
  scheduleTone(ctx, t + 0.11, 1174.66, 0.14, 0.12, "sine", out);
}

/** Per newly revealed body icon: ding only when it claims a top-bar slot. */
function playBodyFindSounds(
  state: SymbolAudioState,
  top: number[],
  body: number[],
  revealedBefore: readonly boolean[],
  newlyRevealed: readonly number[],
  enabled: boolean,
) {
  if (!enabled || newlyRevealed.length === 0) return;
  const revealed = revealedBefore.slice();
  newlyRevealed.forEach((index, i) => {
    const before = matchedTopSlots(top, body, revealed).filter(Boolean).length;
    revealed[index] = true;
    const after = matchedTopSlots(top, body, revealed).filter(Boolean).length;
    if (after > before) {
      playMatchFindSound(state, true, i * 0.07);
    }
  });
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

export function PhotoScratch({ onLeave }: { onLeave?: () => void } = {}) {
  const navigate = useNavigate();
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
    syncScratchZoomDataset(getScratchZoomEnabled("photo"));
  }, []);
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
  const [topSymbols, setTopSymbols] = useState(() => buildTopSymbols("photo"));
  const topSymbolsRef = useRef(topSymbols);
  topSymbolsRef.current = topSymbols;
  const [dockHidden, setDockHidden] = useState(false);
  const [topBarPhase, setTopBarPhase] = useState<TopBarPhase>("center");
  const topBarPhaseRef = useRef(topBarPhase);
  topBarPhaseRef.current = topBarPhase;
  const [topBarRound, setTopBarRound] = useState(0);
  const [introGateActive, setIntroGateActive] = useState(false);
  const introGateActiveRef = useRef(introGateActive);
  introGateActiveRef.current = introGateActive;
  const introDockTimerRef = useRef<number | null>(null);
  const [matchOutcome, setMatchOutcome] = useState<MatchGameOutcome | null>(
    null,
  );
  const matchOutcomeRef = useRef<MatchGameOutcome | null>(null);
  const [revealedSymbols, setRevealedSymbols] = useState(0);
  const [bodyRevealed, setBodyRevealed] = useState<boolean[]>(() =>
    Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false),
  );
  const [bodyFindHits, setBodyFindHits] = useState<boolean[]>(() =>
    Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false),
  );
  const bodyFindHitsRef = useRef(bodyFindHits);
  bodyFindHitsRef.current = bodyFindHits;
  const [litTopSlots, setLitTopSlots] = useState<boolean[]>(() =>
    Array.from({ length: TOP_SYMBOL_COUNT }, () => false),
  );
  const [shakingTopSlots, setShakingTopSlots] = useState<boolean[]>(() =>
    Array.from({ length: TOP_SYMBOL_COUNT }, () => false),
  );
  const [shakeDelayMs, setShakeDelayMs] = useState<number[]>(() =>
    Array.from({ length: TOP_SYMBOL_COUNT }, () => 0),
  );
  const [flyingMatches, setFlyingMatches] = useState<FlyingMatch[]>([]);
  const claimedTopSlotsRef = useRef<boolean[]>(
    Array.from({ length: TOP_SYMBOL_COUNT }, () => false),
  );
  const topBarSlotElsRef = useRef<(HTMLDivElement | null)[]>(
    Array.from({ length: TOP_SYMBOL_COUNT }, () => null),
  );
  const matchFlightIdRef = useRef(0);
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
  const [frameDiscoveryBatches, setFrameDiscoveryBatches] = useState<
    SymbolDiscoveryBatch[]
  >([]);
  const frameDiscoveryKeyRef = useRef(0);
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
  const [introActive, setIntroActive] = useState(false);
  const [introCover, setIntroCover] = useState(false);
  const [introLeaving, setIntroLeaving] = useState(false);
  const introActiveRef = useRef(false);
  introActiveRef.current = introActive;
  const introCoverRef = useRef(false);
  introCoverRef.current = introCover;
  const introFreezeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const introFadeTimerRef = useRef<number | null>(null);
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

  function clearIntroDockTimer() {
    if (introDockTimerRef.current !== null) {
      window.clearTimeout(introDockTimerRef.current);
      introDockTimerRef.current = null;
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
    if (introActiveRef.current) return true;
    return (
      hasBodySymbolsRef.current &&
      (topBarPhaseRef.current === "center" || introGateActiveRef.current)
    );
  }

  function onMatchEntryTap() {
    unlockCountdownSound();
    unlockMotionScratchBgm();
    setEntryReady(true);
  }

  function armIntroForEntry(entry: PhotoScratchCardEntry | undefined) {
    if (!entryReadyRef.current) {
      pendingIntroEntryRef.current = { entry };
      return;
    }
    pendingIntroEntryRef.current = null;
    const url =
      THEME_INTROS_ENABLED && entry ? entry.intro?.trim() : "";
    const themeId = entry ? entry.theme_id?.trim() : "";
    if (!url || !themeId || introShownForThemeRef.current.has(themeId)) {
      setIntroVideoUrl("");
      setIntroActive(false);
      introActiveRef.current = false;
      setIntroCover(false);
      introCoverRef.current = false;
      setIntroLeaving(false);
      return;
    }
    introShownForThemeRef.current.add(themeId);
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
  }

  function skipIntro() {
    setIntroGateActive(false);
    introGateActiveRef.current = false;
    clearIntroDockTimer();
    dismissIntro();
  }

  function dismissIntro() {
    if (!introActiveRef.current && !introCoverRef.current) return;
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
    clearIntroDockTimer();
    setTopSymbols(buildTopSymbols("photo"));
    setTopBarPhase("center");
    topBarPhaseRef.current = "center";
    setIntroGateActive(false);
    introGateActiveRef.current = false;
    setTopBarRound((n) => n + 1);
    const symbols = buildBodySymbols(
      "photo",
      huntTotalRef.current > 0
        ? huntTotalRef.current
        : PHOTO_SYMBOL_POINT_COUNT,
    );
    sessionSymbolsRef.current = symbols;
    setSessionSymbols(symbols);
    setMatchOutcome(null);
  }

  function onTopBarAllRevealed() {
    setTopBarPhase("docked");
    topBarPhaseRef.current = "docked";
    setIntroGateActive(true);
    introGateActiveRef.current = true;
    clearIntroDockTimer();
    // Photo scratch has no 3-2-1 — unlock body play after the bar docks.
    introDockTimerRef.current = window.setTimeout(() => {
      introDockTimerRef.current = null;
      setIntroGateActive(false);
      introGateActiveRef.current = false;
    }, TOP_BAR_DOCK_MS);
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
      setTopBarPhase("docked");
      topBarPhaseRef.current = "docked";
      setIntroGateActive(false);
      introGateActiveRef.current = false;
    }
    setRevealedSymbols(0);
    setFrameDiscoveryBatches([]);
    frameDiscoveryKeyRef.current = 0;
    setBodyRevealed(Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false));
    setBodyFindHits(Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false));
    bodyFindHitsRef.current = Array.from(
      { length: PHOTO_SYMBOL_POINT_COUNT },
      () => false,
    );
    setLitTopSlots(Array.from({ length: TOP_SYMBOL_COUNT }, () => false));
    setShakingTopSlots(Array.from({ length: TOP_SYMBOL_COUNT }, () => false));
    setShakeDelayMs(Array.from({ length: TOP_SYMBOL_COUNT }, () => 0));
    claimedTopSlotsRef.current = Array.from(
      { length: TOP_SYMBOL_COUNT },
      () => false,
    );
    setFlyingMatches([]);
    setHasBodySymbols(huntCount > 0);
    finishAutoActiveRef.current = false;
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
      const autoActive =
        finishAutoActiveRef.current || autoSettings.enabled;
      const huntComplete = hasBodySymbolsRef.current
        ? photoHuntComplete(revealedSymbolsRef.current)
        : true;
      const autoSampleCount = revealSamplesRef.current.length;
      const autoStillScratching =
        autoActive &&
        (autoSettings.enabled || huntComplete) &&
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
        (autoSettings.enabled || huntComplete) &&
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
        claimedRef.current = true;
        setClaimed(true);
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
          const visible = revealed && !bodyFindHitsRef.current[index];
          const world = sampleMeshUvToWorld(
            sample,
            bodyPoints[index].u,
            bodyPoints[index].v,
          );
          const stagePos = worldPointToStage(world, fgCanvas, stage, frontCam);
          marker.style.display = visible ? "flex" : "none";
          if (visible) {
            marker.style.transform = `translate(${stagePos.x}px, ${stagePos.y}px)`;
          }
          marker.classList.toggle("is-revealed", visible);
        }

        // Nudge toward one still-unfound mark once the player has run out of
        // obvious surface to scratch, or is down to the last few.
        const nowMs = performance.now();
        const remainingSymbols =
          bodyPoints.length - revealedSymbolsRef.current;
        const pulsarEligible =
          hasBodySymbolsRef.current &&
          topBarPhaseRef.current === "docked" &&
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

  function creditScratchMilestone(milestone: number, handId: string) {
    const award = rollSparkleCoinAward();
    const cardId = handCardIdRef.current || undefined;
    const paysDiamonds = handCurrencyRef.current === "diamonds";
    queueMicrotask(() => {
      coinBadge.award(award.amount);
      if (!paysDiamonds) {
        addCoins(award.amount);
        if (freePlayLaunch) freePlayCreditRef.current.coins += award.amount;
        else noteCoinsReceived(award.amount);
      }
      playSparkleCoinSound(award.soundSrc);
      // Persist only with a server-issued hand — forged client ids are rejected.
      // Free play is juice only: the wallet is put back when the card ends.
      if (handId && authed && !freePlayLaunch) {
        void claimScratchCoins({
          handId,
          milestone,
          cardId,
          amount: award.amount,
        }).then((claimed) => {
          if (!claimed || claimed.currency !== "diamonds") return;
          const paid = Math.max(0, Math.trunc(claimed.diamonds ?? 0));
          if (paid <= 0) return;
          addDiamonds(paid);
          if (freePlayLaunch) freePlayCreditRef.current.diamonds += paid;
        });
      }
      // Milestone counts as activity — hold longer so +N / count-up can read.
      huntHintActivityAtRef.current = performance.now();
      coinBadge.scheduleIdleHide(COIN_BADGE_AWARD_HOLD_MS);
    });
  }

  function flushHeldScratchMilestones(handId: string) {
    const held = pendingMilestonesRef.current;
    pendingMilestonesRef.current = [];
    for (const milestone of held) {
      creditScratchMilestone(milestone, handId);
    }
  }

  function maybeCelebrateScratchProgress(nextProgress: number) {
    const crossedBands = crossedProgressMilestones(
      celebrateProgressRef.current,
      nextProgress,
    );
    celebrateProgressRef.current = nextProgress;
    if (crossedBands.length === 0) return;
    const crossed = crossedBands[crossedBands.length - 1];
    // Award sparkle coins on every hand, including a replay. Free play shows
    // them too, then gives the wallet back when the card ends.
    // One finalize can jump several 10% bands; persist each band or those coins
    // never get claimed. Signed-in awards wait for a server hand.
    const awardAction = scratchCoinAwardAction({
      freePlay: false,
      practice: practiceRef.current,
      coinsDisabled: coinAwardsDisabledRef.current,
      authed,
      handId: handIdRef.current,
    });
    if (awardAction === "hold") {
      pendingMilestonesRef.current.push(...crossedBands);
    } else if (awardAction === "persist") {
      for (const milestone of crossedBands) {
        creditScratchMilestone(milestone, handIdRef.current);
      }
    } else if (awardAction === "local") {
      for (const milestone of crossedBands) {
        creditScratchMilestone(milestone, "");
      }
    }

    if (PHOTO_CURSOR_FX_REDUCED) return;

    const celebrateMs = celebrateDurationMs(PHOTO_CURSOR_FX.coarsePointer);
    celebrateUntilRef.current = performance.now() + celebrateMs;
    setCursorFxCelebrate(true);
    setCursorFxBurstCount(
      celebrateBurstCount(crossed, PHOTO_CURSOR_FX.coarsePointer),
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

    const bodyPoints = trackedMeshRef.current?.symbolPoints;
    if (bodyPoints && photoHuntSymbolCount(bodyPoints.length) > 0) {
      const newlyRevealed: number[] = [];
      const revealedBefore = revealedPointsRef.current.slice();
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
        setBodyFindHits((prev) => {
          const next = applyBodyFindHits(
            topSymbolsRef.current,
            sessionSymbolsRef.current,
            revealedBefore,
            newlyRevealed,
            prev,
          );
          bodyFindHitsRef.current = next;
          return next;
        });
        playBodyFindSounds(
          symbolAudioRef.current,
          topSymbolsRef.current,
          sessionSymbolsRef.current,
          revealedBefore,
          newlyRevealed,
          soundEnabledRef.current,
        );
        pushFrameDiscoveryBatch(newlyRevealed, nextSymbolCount);
        spawnBodyMatchFlights(newlyRevealed);
        if (
          nextSymbolCount >= bodyPoints.length &&
          !startGarmentFinale(newlyRevealed) &&
          !isProductPhotoScratch()
        ) {
          beginFinishAutoScratch();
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
      if (!claimedRef.current) {
        claimedRef.current = true;
        setClaimed(true);
      }
      tryResolveGameRef.current();
    }
    return freshCells;
  }
  applyScratchAtUvRef.current = applyScratchAtUv;

  function pushFrameDiscoveryBatch(
    newlyRevealed: readonly number[],
    foundAfter: number,
  ) {
    const stage = stageRef.current;
    const sample = trackedSampleRef.current;
    const bodyPoints = trackedMeshRef.current?.symbolPoints;
    const fgCanvas = fgCanvasRef.current;
    if (
      !stage ||
      !sample ||
      !bodyPoints ||
      !fgCanvas ||
      newlyRevealed.length === 0
    ) {
      return;
    }

    const stageRect = stage.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) return;
    const frontCam = fgRendererRef.current?.getFrontPresentCamera() ?? {
      x: 0,
      y: 0,
    };
    const positions: SymbolDiscoveryBatch["positions"] = [];

    for (const bodyIndex of newlyRevealed) {
      const point = bodyPoints[bodyIndex];
      if (!point) continue;
      const world = sampleMeshUvToWorld(sample, point.u, point.v);
      const from = worldPointToStage(world, fgCanvas, stage, frontCam);
      positions.push({
        nx: from.x / stageRect.width,
        ny: from.y / stageRect.height,
      });
      const marker = bodyMarkerRefs.current[bodyIndex];
      if (marker) {
        marker.classList.remove("is-symbol-pop");
        void marker.offsetWidth;
        marker.classList.add("is-symbol-pop");
      }
    }

    if (positions.length === 0) return;
    setFrameDiscoveryBatches((prev) => [
      ...prev,
      {
        key: (frameDiscoveryKeyRef.current += 1),
        positions,
        foundAfter,
      },
    ]);
  }

  function removeFlyingMatch(id: number) {
    setFlyingMatches((current) => {
      const coin = current.find((entry) => entry.id === id);
      const rest = current.filter((entry) => entry.id !== id);
      if (coin && coin.topSlot >= 0) {
        const slot = coin.topSlot;
        queueMicrotask(() => {
          setShakingTopSlots((prev) => {
            if (!prev[slot]) return prev;
            const next = prev.slice();
            next[slot] = false;
            return next;
          });
          setLitTopSlots((prev) => {
            if (prev[slot]) return prev;
            const next = prev.slice();
            next[slot] = true;
            return next;
          });
        });
      }
      return rest;
    });
  }

  function spawnBodyMatchFlights(newlyRevealed: readonly number[]) {
    const stage = stageRef.current;
    const sample = trackedSampleRef.current;
    const bodyPoints = trackedMeshRef.current?.symbolPoints;
    const fgCanvas = fgCanvasRef.current;
    if (
      !stage ||
      !sample ||
      !bodyPoints ||
      !fgCanvas ||
      newlyRevealed.length === 0
    ) {
      return;
    }

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stageRect = stage.getBoundingClientRect();
    const frontCam = fgRendererRef.current?.getFrontPresentCamera() ?? {
      x: 0,
      y: 0,
    };
    const top = topSymbolsRef.current;
    const body = sessionSymbolsRef.current;
    const claimed = claimedTopSlotsRef.current.slice();
    const coins: FlyingMatch[] = [];
    let flightIndex = 0;

    for (const bodyIndex of newlyRevealed) {
      const typeId = body[bodyIndex];
      if (typeId === undefined) continue;
      const topSlot = claimNextTopSlot(top, typeId, claimed);
      if (topSlot < 0) continue;
      claimed[topSlot] = true;

      if (reduceMotion) {
        setLitTopSlots((prev) => {
          if (prev[topSlot]) return prev;
          const next = prev.slice();
          next[topSlot] = true;
          return next;
        });
        continue;
      }

      const point = bodyPoints[bodyIndex];
      const world = sampleMeshUvToWorld(sample, point.u, point.v);
      const from = worldPointToStage(world, fgCanvas, stage, frontCam);
      const slotEl = topBarSlotElsRef.current[topSlot];
      if (!slotEl) {
        setLitTopSlots((prev) => {
          if (prev[topSlot]) return prev;
          const next = prev.slice();
          next[topSlot] = true;
          return next;
        });
        continue;
      }

      const slotRect = slotEl.getBoundingClientRect();
      const toX = slotRect.left - stageRect.left + slotRect.width / 2;
      const toY = slotRect.top - stageRect.top + slotRect.height / 2;
      coins.push({
        id: (matchFlightIdRef.current += 1),
        typeId,
        fromX: from.x,
        fromY: from.y,
        toX,
        toY,
        delayMs: flightIndex * MATCH_FLIGHT_STAGGER_MS,
        bodyIndex,
        topSlot,
      });
      flightIndex += 1;
    }

    claimedTopSlotsRef.current = claimed;
    if (coins.length > 0) {
      setShakingTopSlots((prev) => {
        const next = prev.slice();
        for (const coin of coins) {
          if (coin.topSlot >= 0) next[coin.topSlot] = true;
        }
        return next;
      });
      setShakeDelayMs((prev) => {
        const next = prev.slice();
        for (const coin of coins) {
          if (coin.topSlot >= 0) next[coin.topSlot] = coin.delayMs;
        }
        return next;
      });
      setFlyingMatches((current) => [...current, ...coins]);
    }
  }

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

  function updateAutoScratch(patch: Partial<AutoScratchSettings>) {
    if (patch.enabled && isBodyScratchLocked()) {
      return;
    }
    if (patch.enabled && soundEnabledRef.current) {
      ensureSymbolAudio(symbolAudioRef.current);
      preloadScratchSounds();
    }
    setAutoScratch((current) => ({ ...current, ...patch }));
  }

  function beginFinishAutoScratch() {
    autoPathIndexRef.current = 0;
    autoPathProgressRef.current = 0;
    if (soundEnabledRef.current) ensureSymbolAudio(symbolAudioRef.current);
    finishAutoActiveRef.current = true;
  }

  /** Last symbol found: charge up, then shatter the remaining clothes. */
  function startGarmentFinale(newlyRevealed: readonly number[]): boolean {
    if (
      !shouldExplodeGarment({
        useBodySymbols: hasBodySymbolsRef.current,
        found: revealedSymbolsRef.current,
        total: huntTotalRef.current,
        alreadyStarted:
          finaleStartRef.current !== null || garmentExplodedRef.current,
        packRevealBlocked:
          scratchCompletionHandledRef.current ||
          cardFlowStateRef.current === "showing-result" ||
          packFlowStateRef.current === "complete" ||
          cardTransitionRef.current,
      })
    ) {
      return false;
    }
    const sample = trackedSampleRef.current;
    const bodyPoints = trackedMeshRef.current?.symbolPoints;
    finaleOriginRef.current = explosionOrigin(
      newlyRevealed.map((index) => {
        const point = bodyPoints?.[index];
        return sample && point
          ? sampleMeshUvToWorld(sample, point.u, point.v)
          : null;
      }),
      { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 },
    );
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeline = finaleTimeline({
      reducedMotion: reducedMotion || !fgRendererRef.current,
    });
    finaleTimelineRef.current = timeline;
    finalePhaseRef.current = null;
    finaleStartRef.current = performance.now();
    finishAutoActiveRef.current = false;
    onPointerUp();
    claimedRef.current = true;
    if (!timeline.reducedMotion) {
      if (soundEnabledRef.current) {
        playFinaleChargeSound(timeline.burstAtMs / 1000);
      }
      finaleHaptics("charge");
    }
    return true;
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
    setClaimed(true);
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
      match = resolveMatchGame(
        topSymbolsRef.current,
        sessionSymbolsRef.current,
      );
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
    // Showcase top bar briefly, then enter per-card result (overlay handles ~2s hold).
    if (hasBodySymbolsRef.current) {
      setTopBarPhase("showcase");
      topBarPhaseRef.current = "showcase";
      const reduceMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const showcaseMs = reduceMotion
        ? 200
        : Math.min(advanceDelayMs, TOP_BAR_SHOWCASE_MS);
      gameResultTimerRef.current = window.setTimeout(() => {
        gameResultTimerRef.current = null;
        enterCardResultRef.current();
      }, showcaseMs);
      return;
    }
    gameResultTimerRef.current = window.setTimeout(() => {
      gameResultTimerRef.current = null;
      enterCardResultRef.current();
    }, Math.min(advanceDelayMs, 300));
  }
  tryResolveGameRef.current = tryResolveGame;

  function enterCardResult() {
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

    if (inGame) {
      // Bank 0 in free play so the hand summary / settle cannot keep the win.
      // The overlay still shows the diamonds the match actually paid.
      recordPhotoCardResult(finishedId, freePlayLaunch ? 0 : diamonds);
    }
    if (freePlayLaunch && diamonds > 0) {
      const shown = Math.max(0, Math.trunc(diamonds));
      addDiamonds(shown);
      freePlayCreditRef.current.diamonds += shown;
    }

    setCardFlowState("showing-result");
    cardFlowStateRef.current = "showing-result";
    setPhotoResult({
      win: diamonds > 0,
      diamonds,
      resultId: `${finishedId}:${diamonds}`,
    });
  }

  function markCurrentCardCompleted(finishedId: string) {
    if (completedCardIdsRef.current.includes(finishedId)) return;
    const nextCompleted = [...completedCardIdsRef.current, finishedId];
    completedCardIdsRef.current = nextCompleted;
    setCompletedCardIds(nextCompleted);
  }

  function resetScratchStateForNewCard(opts?: { resumeHand?: boolean }) {
    clearGameResultTimer();
    cardTransitionRef.current = true;
    scratchCompletionHandledRef.current = false;
    finishAutoActiveRef.current = false;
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
    if (opts?.resumeHand) {
      setTopBarPhase("docked");
      topBarPhaseRef.current = "docked";
      setIntroGateActive(false);
      introGateActiveRef.current = false;
    }
  }

  function loadNextPackCard(nextCard: PhotoScratchCardEntry) {
    const resumeHand =
      isGameModeUrl() && completedCardIdsRef.current.length > 0;
    resetScratchStateForNewCard({ resumeHand });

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
      })
      .catch((error) => {
        cardTransitionRef.current = false;
        setLoadError(
          error instanceof Error ? error.message : "Failed to load next card",
        );
      });
  }

  function advanceAfterResult() {
    if (cardFlowStateRef.current !== "showing-result") return;
    const finishedId = selectedCardId;
    if (!finishedId) return;

    setPhotoResult(null);
    markCurrentCardCompleted(finishedId);

    if (!isGameModeUrl()) {
      resetGameOutcome();
      claimedRef.current = false;
      setClaimed(false);
      setCardFlowState("ready");
      cardFlowStateRef.current = "ready";
      navigateBackOr(navigate, gameReturnHrefFromSearch());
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
    setFrameDiscoveryBatches([]);
    frameDiscoveryKeyRef.current = 0;
    setBodyRevealed(Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false));
    setBodyFindHits(Array.from({ length: PHOTO_SYMBOL_POINT_COUNT }, () => false));
    bodyFindHitsRef.current = Array.from(
      { length: PHOTO_SYMBOL_POINT_COUNT },
      () => false,
    );
    setLitTopSlots(Array.from({ length: TOP_SYMBOL_COUNT }, () => false));
    setShakingTopSlots(Array.from({ length: TOP_SYMBOL_COUNT }, () => false));
    setShakeDelayMs(Array.from({ length: TOP_SYMBOL_COUNT }, () => 0));
    claimedTopSlotsRef.current = Array.from(
      { length: TOP_SYMBOL_COUNT },
      () => false,
    );
    setFlyingMatches([]);
    finishAutoActiveRef.current = false;
    resetGarmentFinale();
    revealedSymbolsRef.current = 0;
    scratchCompletionHandledRef.current = false;
    autoScratchRef.current = { ...autoScratchRef.current, enabled: false };
    setAutoScratch((current) => ({ ...current, enabled: false }));
  }

  useEffect(() => () => {
    clearGameResultTimer();
    clearIntroDockTimer();
    if (introFadeTimerRef.current !== null) {
      window.clearTimeout(introFadeTimerRef.current);
      introFadeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!entryReady) return;
    const pending = pendingIntroEntryRef.current;
    if (!pending) return;
    pendingIntroEntryRef.current = null;
    armIntroForEntry(pending.entry);
  }, [entryReady]);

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

  function applyPhotoScratchZoom(clientX: number, clientY: number, zoomIn: boolean) {
    if (!getScratchZoomEnabled("photo")) return;
    const stage = stageRef.current;
    const canvas = fgCanvasRef.current;
    if (!stage || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      stage.style.setProperty(
        "--scratch-zoom-x",
        `${((clientX - rect.left) / rect.width) * 100}%`,
      );
      stage.style.setProperty(
        "--scratch-zoom-y",
        `${((clientY - rect.top) / rect.height) * 100}%`,
      );
    }
    stage.style.setProperty(
      "--scratch-zoom-duration",
      zoomIn ? "1000ms" : "600ms",
    );
  }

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
    applyPhotoScratchZoom(clientX, clientY, true);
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
    const last = lastPointerRef.current;
    if (last) applyPhotoScratchZoom(last.x, last.y, false);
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

  const parallaxState = parallaxStateRef.current;
  const symbolsHuntComplete =
    hasBodySymbols && huntTotal > 0 && revealedSymbols >= huntTotal;
  const cursorFxPlayWindow =
    entryReady &&
    !introActive &&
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
      !introGateActive &&
      !gameResult,
    topBarPhase,
    src: bgmSrc,
  });
  const huntPhase = resolveHuntPhase({
    active:
      hasBodySymbols &&
      entryReady &&
      !introActive &&
      !introGateActive &&
      !gameResult,
    topBarPhase,
    found: revealedSymbols,
    total: huntTotal,
  });
  const photoOutcome = resolveScratchOutcome({
    scratchCompleted: photoResult != null,
    photoCardFound: false,
    diamondFound: (photoResult?.diamonds ?? 0) > 0,
  });
  // Keep the frame mounted through the no-match beat so its energy can drain
  // instead of vanishing with the rest of the gameplay HUD.
  const frameSettling = hasBodySymbols && photoOutcome === "no-match";
  const frameProgressActive =
    (hasBodySymbols &&
      entryReady &&
      !introActive &&
      !introGateActive &&
      !gameResult &&
      handSummaryDiamonds == null &&
      topBarPhase !== "center" &&
      (huntPhase === "hunt" || symbolsHuntComplete)) ||
    frameSettling;
  const autoScratchLocked =
    introActive ||
    cardFlowState === "showing-result" ||
    packFlowState === "complete" ||
    cardTransitionRef.current ||
    (hasBodySymbols &&
      (topBarPhase === "center" || introGateActive));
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
    navigateBackOr(navigate, gameReturnHrefFromSearch());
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
              <li>Turn on phone tilt in Profile to enable tilt parallax.</li>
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

          <fieldset className="photo-scratch-settings">
            <legend>Auto scratch</legend>
            {autoScratchLocked ? (
              <p className="auto-scratch-hint">
                {topBarPhase === "center"
                  ? "Scratch the foil to unlock play controls."
                  : introGateActive
                    ? "Get ready — play starts when the top bar docks."
                    : "Wait for play to unlock."}
              </p>
            ) : null}
            <label className="checkbox-label">
              <input
                checked={autoScratch.enabled}
                disabled={autoScratchLocked}
                onChange={(event) =>
                  updateAutoScratch({ enabled: event.currentTarget.checked })
                }
                type="checkbox"
              />
              Enable auto scratch
            </label>
            <label>
              Speed ({autoScratch.speed.toFixed(0)} pts/s)
              <input
                disabled={!autoScratch.enabled}
                max={120}
                min={1}
                onChange={(event) =>
                  updateAutoScratch({ speed: Number(event.currentTarget.value) })
                }
                step={1}
                type="range"
                value={autoScratch.speed}
              />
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
          }${handSummaryDiamonds != null ? " is-hand-summary" : ""}${topBarPhase === "showcase" ? " is-showcase-phase" : ""}${
            hasBodySymbols && !introActive && topBarPhase === "center"
              ? " is-bar-phase"
              : ""
          }${hasBodySymbols && introGateActive ? " is-countdown-phase" : ""}${introActive ? " is-intro-video-phase" : ""}${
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
              gravity={CURSOR_FX_FALL_GRAVITY}
              initialVelocity={CURSOR_FX_FALL_VELOCITY}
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
          {introCover || (introActive && introVideoUrl) ? (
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
                <canvas
                  ref={introFreezeCanvasRef}
                  className={`photo-scratch-intro-freeze${introActive ? "" : " is-visible"}`}
                />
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
                row 1: pause | icon-bar track
                row 2: cards left | progress toast slot */}
          <div
            className={`stage-game__top-chrome${
              topBarPhase === "docked" ? " is-docked" : ""
            }`}
          >
            <div className="stage-game__top-chrome-row is-controls">
              <div className="stage-game__top-chrome-side is-start">
                {onLeave ? (
                  <GamePauseButton onLeave={onLeave} zoomMode="photo" />
                ) : null}
              </div>
              <div className="stage-game__top-chrome-center">
                {selectedCardId &&
                dockHidden &&
                handSummaryDiamonds == null &&
                photoResult == null &&
                gameResult == null ? (
                  <button
                    type="button"
                    className={[
                      "stage-game__auto-scratch",
                      autoScratch.enabled ? "is-active" : "",
                      symbolsHuntComplete ? "is-symbols-complete" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    disabled={autoScratchLocked}
                    aria-label={
                      autoScratchLocked
                        ? "Auto scratch unlocks when play starts"
                        : autoScratch.enabled
                          ? "Auto scratch running"
                          : "Enable auto scratch"
                    }
                    aria-pressed={autoScratch.enabled}
                    onClick={() =>
                      updateAutoScratch({ enabled: !autoScratch.enabled })
                    }
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 18.45 16.95"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M9.28,9.47c-.28,0-.5-.22-.5-.5v-.85c0-.28.22-.5.5-.5s.5.22.5.5v.85c0,.28-.22.5-.5.5ZM7.57,8.19c-.13,0-.26-.05-.35-.15-.2-.2-.2-.51,0-.71l.51-.51c.2-.2.51-.2.71,0s.2.51,0,.71l-.51.51c-.1.1-.23.15-.35.15ZM12.27,6.49h-.85c-.28,0-.5-.22-.5-.5s.22-.5.5-.5h.85c.28,0,.5.22.5.5s-.22.5-.5.5ZM7.14,6.49h-.85c-.28,0-.5-.22-.5-.5s.22-.5.5-.5h.85c.28,0,.5.22.5.5s-.22.5-.5.5ZM8.08,5.29c-.13,0-.26-.05-.35-.15l-.51-.51c-.2-.19-.2-.51,0-.71s.51-.2.71,0l.51.51c.2.19.2.51,0,.71-.1.1-.23.15-.35.15ZM10.47,5.29c-.13,0-.26-.05-.35-.15-.2-.2-.2-.51,0-.71l.51-.51c.2-.2.51-.2.71,0,.19.2.19.51,0,.71l-.51.51c-.1.1-.23.15-.35.15ZM9.28,4.35c-.28,0-.5-.22-.5-.5v-.85c0-.28.22-.5.5-.5s.5.22.5.5v.85c0,.28-.22.5-.5.5Z" />
                      <rect x="13.27" y="5.83" width="1.5" height="9.79" transform="translate(-3.48 13.06) rotate(-45)" />
                      <path d="M9.21,13.38c-.19,0-.38-.07-.53-.22L3.1,7.59c-.29-.29-.29-.77,0-1.06s.77-.29,1.06,0l5.57,5.57c.29.29.29.77,0,1.06-.15.15-.34.22-.53.22Z" />
                      <rect x="8.53" y="5.48" width="2.09" height="1.5" transform="translate(7.21 -4.95) rotate(45)" />
                      <path d="M6.26,13.51c-.16,0-.32-.06-.44-.18l-2.78-2.78c-.24-.24-.24-.64,0-.88s.64-.24.88,0l2.78,2.78c.24.24.24.64,0,.88-.12.12-.28.18-.44.18Z" />
                      <path d="M4.25,13.75c-.1,0-.19-.04-.27-.11l-.91-.91c-.15-.15-.15-.38,0-.53s.38-.15.53,0l.91.91c.15.15.15.38,0,.53-.07.07-.17.11-.27.11Z" />
                      <path d="M13.3,12.13v1.17c0,.61-.49,1.1-1.1,1.1H3.2c-.61,0-1.1-.49-1.1-1.1V3.3c0-.61.49-1.1,1.1-1.1h9c.61,0,1.1.49,1.1,1.1v4.58l1.8,1.8V3.3c0-1.6-1.3-2.9-2.9-2.9H3.2C1.6.4.3,1.7.3,3.3v10c0,1.6,1.3,2.9,2.9,2.9h9c1.4,0,2.58-1,2.84-2.33l-1.74-1.74Z" />
                    </svg>
                    <span className="stage-game__auto-scratch-label">AutoScratch</span>
                  </button>
                ) : null}
              </div>
              <div className="stage-game__top-chrome-side is-end">
                <button
                  type="button"
                  className={[
                    "stage-game__auto-scratch-a",
                    topBarPhase !== "docked" ? "is-waiting" : "",
                    autoScratch.enabled ? "is-active" : "",
                    symbolsHuntComplete ? "is-symbols-complete" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  disabled={autoScratchLocked || topBarPhase !== "docked"}
                  aria-label={
                    topBarPhase !== "docked"
                      ? "Auto scratch unlocks when the symbol dock reaches the top"
                      : autoScratchLocked
                        ? "Auto scratch unlocks when play starts"
                        : autoScratch.enabled
                          ? "Auto scratch running"
                          : "Enable auto scratch"
                  }
                  aria-pressed={autoScratch.enabled}
                  onClick={() =>
                    updateAutoScratch({ enabled: !autoScratch.enabled })
                  }
                >
                  <AutoScratchHudIcon />
                </button>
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
          {hasBodySymbols ? (
            <TopSymbolBar
              symbols={topSymbols}
              phase={topBarPhase}
              roundKey={topBarRound}
              matchedSlots={litTopSlots}
              shakingSlots={shakingTopSlots}
              matchInFlight={flyingMatches.length > 0}
              shakeDelayMs={shakeDelayMs}
              slotElsOutRef={topBarSlotElsRef}
              onAllRevealed={onTopBarAllRevealed}
              onDockHiddenChange={setDockHidden}
              zoomMode="photo"
              holdAfterPointerMs={getScratchZoomEnabled("photo") ? 600 : 0}
            />
          ) : null}
          <ScratchFrameProgress
            active={frameProgressActive}
            found={revealedSymbols}
            total={huntTotal}
            batches={frameDiscoveryBatches}
            settling={frameSettling}
          />
          {/* Bottom HUD: [ coin count | Sugar Scratch logo ], same as motion. Badge idle-hides. */}
          <div className="stage-game__bottom-chrome">
            <div className="stage-game__bottom-chrome-row is-status">
              <div className="stage-game__bottom-chrome-status-cards">
                {freePlayLaunch ? (
                  <span className="stage-game__free-play-pill">
                    Free play · no rewards
                  </span>
                ) : null}
                {topBarPhase === "docked" ? (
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
                    ) : (
                      <StageCoinCount
                        popNonce={coinBadge.popNonce}
                        awardAmount={coinBadge.awardFlash}
                      />
                    )}
                  </div>
                ) : null}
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
            {hasBodySymbols
              ? sessionSymbols.map((typeId, index) => (
                  <div
                    key={`body-symbol-${index}`}
                    ref={(el) => {
                      bodyMarkerRefs.current[index] = el;
                    }}
                    className={`body-symbol-marker${
                      bodyRevealed[index] && !bodyFindHits[index]
                        ? " is-missed"
                        : ""
                    }`}
                    style={{ display: "none" }}
                  >
                    {bodyRevealed[index] && !bodyFindHits[index] ? (
                      <span className="body-symbol-icon">
                        <GameSymbolIcon
                          typeId={typeId}
                          size={BODY_SYMBOL_ICON_PX}
                          pixelScale={1.2}
                          paused
                        />
                      </span>
                    ) : null}
                  </div>
                ))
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
            {flyingMatches.map((coin) => (
              <MatchFlight
                key={coin.id}
                typeId={coin.typeId}
                fromX={coin.fromX}
                fromY={coin.fromY}
                toX={coin.toX}
                toY={coin.toY}
                delayMs={coin.delayMs}
                onArrive={() => removeFlyingMatch(coin.id)}
              />
            ))}
          </div>
          {photoResult && photoOutcome === "diamond" ? (
            <PhotoDiamondReveal
              key={photoResult.resultId}
              diamonds={photoResult.diamonds}
              resultId={photoResult.resultId}
              onComplete={advanceAfterResult}
            />
          ) : null}
          {photoResult && photoOutcome === "no-match" ? (
            <NoMatchOutcome
              key={photoResult.resultId}
              onComplete={advanceAfterResult}
            />
          ) : null}
          {handSummaryDiamonds != null ? (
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
