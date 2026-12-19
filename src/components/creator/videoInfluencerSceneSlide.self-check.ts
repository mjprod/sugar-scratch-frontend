/**
 * Run: npx tsx src/components/creator/videoInfluencerSceneSlide.self-check.ts
 */
import { planInfluencerSceneClip } from "./videoInfluencerSceneSlide.ts";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const girlClip = "/models/juliana/themes/firegirl/movie-sticker.mp4";
const themeStill = "/themes/firegirl/movie-sticker-poster.webp";
const cardSticker = "/themes/firegirl/photo-sticker.webp";

const farVideoOnly = planInfluencerSceneClip({
  videoSrc: girlClip,
  moviePosterUrl: undefined,
  cardPhotoStickerUrl: cardSticker,
  nearFocusedBand: false,
});
assert(farVideoOnly.mode === "video", "far slide with video-only uses video, not sticker");
assert(
  farVideoOnly.mode === "video" && !farVideoOnly.videoPosterUrl,
  "no poster attr when girl movie has no movie_sticker_poster",
);

const farWithStill = planInfluencerSceneClip({
  videoSrc: girlClip,
  moviePosterUrl: themeStill,
  cardPhotoStickerUrl: cardSticker,
  nearFocusedBand: false,
});
assert(farWithStill.mode === "still" && farWithStill.stillSrc === themeStill, "far slide uses map poster");

const nearVideoOnly = planInfluencerSceneClip({
  videoSrc: girlClip,
  nearFocusedBand: true,
  cardPhotoStickerUrl: cardSticker,
});
assert(nearVideoOnly.mode === "video", "near slide plays video");

const noVideo = planInfluencerSceneClip({
  videoSrc: "",
  cardPhotoStickerUrl: cardSticker,
  nearFocusedBand: false,
});
assert(noVideo.mode === "still" && noVideo.stillSrc === cardSticker, "no scene video → card sticker");

console.log("videoInfluencerSceneSlide.self-check: ok");