import { api } from "../scratch/api";
import {
  getGameAudioContext,
  getGameAudioOutput,
} from "./gameAudioContext";

export type BubbleSoundGroup = "scale" | "wrong" | "moan" | "combo";

export type BubbleSoundInfo = {
  slot: string;
  group: BubbleSoundGroup;
  label: string;
  file: string;
  src: string | null;
  ready: boolean;
  /** Scale step (1-based) for scale tones and pop moans; finished-set number for combos. */
  step?: number | null;
};

export async function fetchBubbleSounds(): Promise<BubbleSoundInfo[]> {
  const data = await api<{ sounds: BubbleSoundInfo[] }>("/api/bubble-sounds");
  return Array.isArray(data.sounds) ? data.sounds : [];
}

/** Ready files only, grouped for playback. */
export type BubbleSoundBank = {
  /** Index 0 is scale step 1. A gap is null. */
  scale: (string | null)[];
  wrong: string[];
  /** Scale step -> pop-moan takes. */
  moans: ReadonlyMap<number, string[]>;
  /** Finished-set number -> combo moan. */
  combos: ReadonlyMap<number, string>;
};

export const EMPTY_BUBBLE_SOUND_BANK: BubbleSoundBank = {
  scale: [],
  wrong: [],
  moans: new Map(),
  combos: new Map(),
};

export function buildBubbleSoundBank(sounds: readonly BubbleSoundInfo[]): BubbleSoundBank {
  const scale: (string | null)[] = [];
  const wrong: string[] = [];
  const moans = new Map<number, string[]>();
  const combos = new Map<number, string>();
  for (const sound of sounds) {
    if (!sound.ready || !sound.src) continue;
    const step =
      typeof sound.step === "number" && Number.isInteger(sound.step) && sound.step > 0
        ? sound.step
        : null;
    if (sound.group === "scale" && step !== null) {
      scale[step - 1] = sound.src;
    } else if (sound.group === "wrong") {
      wrong.push(sound.src);
    } else if (sound.group === "moan" && step !== null) {
      const takes = moans.get(step) ?? [];
      takes.push(sound.src);
      moans.set(step, takes);
    } else if (sound.group === "combo" && step !== null) {
      combos.set(step, sound.src);
    }
  }
  for (let index = 0; index < scale.length; index += 1) {
    if (scale[index] === undefined) scale[index] = null;
  }
  return { scale, wrong, moans, combos };
}

/** Random pick that avoids repeating the previous one when there is a choice. */
export function pickVariation(
  options: readonly string[],
  previous: string | null,
  random: () => number = Math.random,
): string | null {
  if (options.length === 0) return null;
  const pool =
    options.length > 1 ? options.filter((src) => src !== previous) : options;
  const effectivePool = pool.length > 0 ? pool : options;
  return effectivePool[Math.floor(random() * effectivePool.length)] ?? null;
}

/**
 * Sound for a correct tap at 1-based `step`. Steps past the end of the scale hold
 * the last note. A step that has pop-moan takes plays one of them instead.
 */
export function correctTapSound(
  bank: BubbleSoundBank,
  step: number,
  previous: string | null,
  random: () => number = Math.random,
): string | null {
  if (bank.scale.length === 0) return null;
  const clamped = Math.min(Math.max(step, 1), bank.scale.length);
  const moan = pickVariation(bank.moans.get(clamped) ?? [], previous, random);
  return moan ?? bank.scale[clamped - 1] ?? null;
}

/**
 * Combo moan for a streak of consecutive finished sets (wrong tap resets to 0).
 * Streak 1 has none; later steps up (combo, nice combo, ultra combo) and the last holds.
 */
export function comboSound(bank: BubbleSoundBank, streak: number): string | null {
  let best: { sets: number; src: string } | null = null;
  for (const [sets, src] of bank.combos) {
    if (sets <= streak && (best === null || sets > best.sets)) best = { sets, src };
  }
  return best?.src ?? null;
}

export function wrongTapSound(
  bank: BubbleSoundBank,
  previous: string | null,
  random: () => number = Math.random,
): string | null {
  return pickVariation(bank.wrong, previous, random);
}

const preloaded = new Map<string, HTMLAudioElement>();
const buffers = new Map<string, AudioBuffer>();
const decoding = new Map<string, Promise<void>>();

function bankUrls(bank: BubbleSoundBank): string[] {
  return [
    ...bank.scale,
    ...bank.wrong,
    ...[...bank.moans.values()].flat(),
    ...bank.combos.values(),
  ].filter((url): url is string => Boolean(url));
}

function warmWebAudioBuffer(url: string): void {
  if (buffers.has(url) || decoding.has(url)) return;
  const ctx = getGameAudioContext();
  if (!ctx) return;
  const job = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.arrayBuffer();
      const buffer = await ctx.decodeAudioData(data.slice(0));
      buffers.set(url, buffer);
    } catch {
      /* keep HTMLAudio fallback */
    } finally {
      decoding.delete(url);
    }
  })();
  decoding.set(url, job);
}

/** Warm HTMLAudio + Web Audio buffers so the first tap is not waiting on decode. */
export function preloadBubbleSounds(bank: BubbleSoundBank): void {
  if (typeof Audio === "undefined") return;
  for (const url of bankUrls(bank)) {
    if (!preloaded.has(url)) {
      const audio = new Audio(url);
      audio.preload = "auto";
      preloaded.set(url, audio);
    }
    warmWebAudioBuffer(url);
  }
}

/** Default level for tap / wrong / moan / combo one-shots. */
const BUBBLE_SOUND_VOLUME = 0.18;

function playViaWebAudio(src: string, volume: number): boolean {
  const ctx = getGameAudioContext();
  const buffer = buffers.get(src);
  if (!ctx || !buffer) return false;
  if (ctx.state !== "running") void ctx.resume().catch(() => undefined);
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.buffer = buffer;
  source.connect(gain);
  gain.connect(getGameAudioOutput(ctx));
  // start(now) — no GAME_AUDIO_LOOKAHEAD; taps should feel immediate.
  source.start(ctx.currentTime);
  return true;
}

/** Fire-and-forget playback. Prefers decoded Web Audio; HTMLAudio is fallback. */
export function playBubbleSound(
  src: string | null,
  volume = BUBBLE_SOUND_VOLUME,
): void {
  if (!src || typeof Audio === "undefined") return;
  if (playViaWebAudio(src, volume)) return;
  warmWebAudioBuffer(src);
  const base = preloaded.get(src);
  const audio = base ? (base.cloneNode(true) as HTMLAudioElement) : new Audio(src);
  audio.volume = volume;
  void audio.play().catch(() => undefined);
}
