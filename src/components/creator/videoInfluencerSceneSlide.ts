export type InfluencerSceneClipPlan =
  | {
      mode: "video";
      videoSrc: string;
      /** movie_sticker_poster only — never the profile photo sticker */
      videoPosterUrl?: string;
    }
  | { mode: "still"; stillSrc: string }
  | { mode: "empty" };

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