import {
  deckScopeForSeason,
  pickInitialSeasonId,
  seasonThumbFromSession,
  sortSessionsForThumbs,
  type ThemeSessionInfo,
} from "./themeSessions";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const sessions: ThemeSessionInfo[] = [
  {
    id: "default",
    label: "Default",
    is_default: true,
    theme_ids: [],
    status: "fallback",
    is_running: false,
    sort_order: 0,
    poster: null,
  },
  {
    id: "summer",
    label: "Summer",
    is_default: false,
    theme_ids: ["gym", "firegirl"],
    status: "ended",
    is_running: false,
    sort_order: 1,
    poster: "/seasons/summer/poster.webp?v=1",
  },
  {
    id: "xms",
    label: "XMS",
    is_default: false,
    theme_ids: ["police", "gym"],
    status: "running",
    is_running: true,
    sort_order: 2,
    poster: null,
  },
];

assert(pickInitialSeasonId(sessions) === "xms", "picks running season");
assert(pickInitialSeasonId(sessions.slice(0, 2)) === "summer", "picks custom");
assert(pickInitialSeasonId([]) === null, "empty → null");

assert(
  sortSessionsForThumbs(sessions).map((s) => s.id).join(",") ===
    "xms,default,summer",
  "live season first in thumbs",
);
assert(
  sortSessionsForThumbs(sessions.slice(0, 2)).map((s) => s.id).join(",") ===
    "default,summer",
  "no live → keep sort_order",
);

assert(
  seasonThumbFromSession(sessions[1]!).posterUrl ===
    "/seasons/summer/poster.webp?v=1",
  "keeps season poster",
);
assert(
  seasonThumbFromSession(sessions[2]!).posterUrl === "/img/placeholder.webp",
  "null poster → placeholder",
);

assert(deckScopeForSeason(sessions[0], null) === null, "default = all themes");
assert(
  JSON.stringify([...(deckScopeForSeason(sessions[2], null) ?? [])]) ===
    JSON.stringify(["police", "gym"]),
  "running season scopes theme ids",
);
assert(
  JSON.stringify([
    ...(deckScopeForSeason(sessions[1], ["gym", "police"]) ?? []),
  ]) === JSON.stringify(["gym"]),
  "intersects published theme ids",
);

console.log("themeSessions.self-check: ok");
