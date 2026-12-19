/** Tiny seek so WebKit paints a paused frame when there is no `poster`. */
export const POSTERLESS_VIDEO_SEEK_S = 0.001;

export type InfluencerSceneClipPlan =
  | {
      mode: "video";
      videoSrc: string;
      /** movie_sticker_poster only — never the profile photo sticker */
      videoPosterUrl?: string;
    }
  | { mode: "still"; stillSrc: string }
  | { mode: "empty" };

/** Same-origin media URL with a media fragment when posterless (WebKit still). */
export function sceneVideoElementSrc(
  videoSrc: string,
  hasMoviePoster: boolean,
): string {
  const trimmed = videoSrc.trim();
  if (!trimmed || hasMoviePoster) return trimmed;
  if (trimmed.includes("#")) return trimmed;
  return `${trimmed}#t=${POSTERLESS_VIDEO_SEEK_S}`;
}

/** Posterless clips need `auto` preload so paused slides decode a frame. */
export function sceneVideoPreloadAttr(
  hasMoviePoster: boolean,
  isActiveSlide: boolean,
): "auto" | "metadata" {
  if (!hasMoviePoster) return "auto";
  return isActiveSlide ? "auto" : "metadata";
}

/**
 * Whether load handlers should paint a posterless still (focused slide plays
 * unless reduced-motion — painting there would fight `play()`).
 */
export function shouldPaintPosterlessSceneOnLoad(
  isFocusedSlide: boolean,
  prefersReducedMotion: boolean,
): boolean {
  return !isFocusedSlide || prefersReducedMotion;
}

/** Seek a paused posterless clip to a paintable frame; never interrupt playback. */
export function paintPosterlessVideoFrame(video: HTMLVideoElement): void {
  if (video.poster?.trim()) return;
  if (!video.paused && !video.ended) return;
  try {
    video.pause();
    if (video.currentTime < 0.05) {
      video.currentTime = POSTERLESS_VIDEO_SEEK_S;
    }
  } catch {
    /* ignore seek before metadata */
  }
}

/**
 * Chooses video vs still for the background scene strip.
 * When a scene has movie_sticker video but no movie_sticker_poster, far slides
 * still mount <video> (metadata preload) instead of falling back to photo-sticker.
 */
export function planInfluencerSceneClip(input: {
  videoSrc: string;
  moviePosterUrl?: string;
  /** Turbo profile card photo-sticker — only when there is no scene video */
  cardPhotoStickerUrl?: string;
  nearFocusedBand: boolean;
}): InfluencerSceneClipPlan {
  const videoSrc = input.videoSrc.trim();
  const hasVideo = Boolean(videoSrc);
  const moviePoster = input.moviePosterUrl?.trim() || undefined;
  const cardSticker = input.cardPhotoStickerUrl?.trim() || undefined;

  if (hasVideo && (input.nearFocusedBand || !moviePoster)) {
    return {
      mode: "video",
      videoSrc,
      videoPosterUrl: moviePoster,
    };
  }

  if (moviePoster) return { mode: "still", stillSrc: moviePoster };
  if (!hasVideo && cardSticker) return { mode: "still", stillSrc: cardSticker };
  return { mode: "empty" };
}