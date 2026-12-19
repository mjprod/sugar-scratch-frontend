/**
 * Run: npx tsx src/components/creator/videoInfluencerSceneSlide.self-check.ts
 */
import {
  paintPosterlessVideoFrame,
  POSTERLESS_VIDEO_SEEK_S,
  planInfluencerSceneClip,
  sceneVideoElementSrc,
  sceneVideoPreloadAttr,
  shouldPaintPosterlessSceneOnLoad,
} from "./videoInfluencerSceneSlide.ts";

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

assert(
  sceneVideoElementSrc(girlClip, false) === `${girlClip}#t=0.001`,
  "posterless src gets media fragment for WebKit",
);
assert(
  sceneVideoElementSrc(`${girlClip}?v=1`, false) === `${girlClip}?v=1#t=0.001`,
  "fragment appends after query string",
);
assert(
  sceneVideoElementSrc(`${girlClip}#t=0.5`, false) === `${girlClip}#t=0.5`,
  "existing fragment is preserved",
);
assert(
  sceneVideoElementSrc(girlClip, true) === girlClip,
  "poster present → raw src unchanged",
);
assert(
  sceneVideoPreloadAttr(false, false) === "auto",
  "posterless far slide preloads auto",
);
assert(
  sceneVideoPreloadAttr(true, false) === "metadata",
  "poster far slide stays metadata",
);

assert(
  !shouldPaintPosterlessSceneOnLoad(true, false),
  "focused playing slide skips load-time posterless paint",
);
assert(
  shouldPaintPosterlessSceneOnLoad(true, true),
  "focused reduced-motion slide paints on load",
);
assert(
  shouldPaintPosterlessSceneOnLoad(false, false),
  "neighbor slide paints posterless still on load",
);

let pauseCalls = 0;
let seekTime = 0.5;
const playingPosterless = {
  poster: "",
  paused: false,
  ended: false,
  get currentTime() {
    return seekTime;
  },
  set currentTime(value: number) {
    seekTime = value;
  },
  pause() {
    pauseCalls += 1;
    playingPosterless.paused = true;
  },
} as HTMLVideoElement;
paintPosterlessVideoFrame(playingPosterless);
assert(pauseCalls === 1, "paintPosterlessVideoFrame pauses a playing clip");
assert(
  seekTime === 0.5,
  "does not rewind when already past the posterless seek point",
);
seekTime = 0;
pauseCalls = 0;
playingPosterless.paused = false;
paintPosterlessVideoFrame(playingPosterless);
assert(
  seekTime === POSTERLESS_VIDEO_SEEK_S,
  "seeks to first frame when near t=0",
);

console.log("videoInfluencerSceneSlide.self-check: ok");