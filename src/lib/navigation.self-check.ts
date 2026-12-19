/**
 * Navigation classification + primary chrome AC self-check.
 * Run: npx tsx src/lib/navigation.self-check.ts
 */
import { formatBalance } from "./formatBalance.ts";
import { Paths, tabFromPathname } from "../routes/Paths.ts";
import { pluralize } from "./pluralize.ts";
import {
  DESKTOP_MIN_PX,
  DESKTOP_PRIMARY_LABELS,
  GUEST_DESKTOP_PRIMARY_LABELS,
  GUEST_MOBILE_DOCK_LABELS,
  MOBILE_DOCK_LABELS,
  NAV_LABEL_MIN_PX,
} from "./navChrome.ts";
import {
  isPrimaryTab,
  resolveSecondaryBack,
  SECONDARY_SURFACES,
  SURFACE_KIND,
} from "./navigation.ts";
import {
  collectionReturnHref,
  gameReturnHrefFromSearch,
} from "../shared/navigation/collectionReturn.ts";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

assert(SURFACE_KIND.home === "primary", "home primary");
assert(SURFACE_KIND.inbox === "secondary", "inbox secondary");
assert(SURFACE_KIND.cart === "secondary", "cart secondary");
assert(SURFACE_KIND["pack-pocket"] === "secondary", "pack pocket secondary");
assert(SURFACE_KIND["purchase-flow"] === "immersive", "purchase immersive");
assert(SURFACE_KIND["sign-in"] === "auth", "auth");
assert(isPrimaryTab("home"), "home primary");
assert(isPrimaryTab("feed"), "browse primary");
assert(isPrimaryTab("bag"), "collection primary");
assert(SECONDARY_SURFACES.inbox.fallbackTab === "profile", "inbox fallback");
assert(SECONDARY_SURFACES.store.fallbackTab === "feed", "store fallback");
assert(SECONDARY_SURFACES.cart.fallbackTab === "feed", "cart fallback");
assert(SECONDARY_SURFACES.cart.title === "My Packs", "my packs title");
assert(resolveSecondaryBack("hub", "inbox") === "hub", "prefer previous");
assert(resolveSecondaryBack(null, "inbox") === "profile", "direct inbox");
assert(resolveSecondaryBack("bag", "store") === "bag", "store from home");
assert(tabFromPathname("/creator/sophia") === "bag", "guest creator stays on Collect");
assert(tabFromPathname("/creator/sophia", true) === "hub", "authed creator stays on Collect");
assert(
  tabFromPathname("/creator/sophia/packs") === "bag",
  "guest creator packs stays on Collect",
);
assert(
  tabFromPathname("/creator/sophia/theme/nurse", true) === "hub",
  "authed creator theme stays on Collect",
);
assert(
  Paths.creatorPacks("juliana") === "/creator/juliana/packs",
  "creator packs path",
);
assert(
  Paths.creatorTheme("juliana", "nurse") === "/creator/juliana/theme/nurse",
  "creator theme path",
);
assert(tabFromPathname("/collection") === "bag", "guest collection selects bag");
assert(tabFromPathname("/collection", true) === "hub", "authed collection selects hub");
assert(tabFromPathname("/discover") === "home", "guest reel selects Discover");
assert(tabFromPathname("/discover", true) === "bag", "authed reel selects Home");
assert(tabFromPathname("/rank", true) === "home", "rank selects Rank");
assert(tabFromPathname("/get-diamonds") === "hub", "guest store selects Get Diamonds");

// AC4 — authenticated primary destinations (desktop top bar)
assert(
  DESKTOP_PRIMARY_LABELS.join("|") === "Home|Shop|Collect|Rank",
  "AC4 desktop primary tabs",
);
assert(
  GUEST_DESKTOP_PRIMARY_LABELS.join("|") === "Home|Discover|TopUp",
  "guest desktop primary tabs",
);

// AC8a — mobile dock order + center Home (authed) / Collection (guest)
assert(
  MOBILE_DOCK_LABELS.join("|") ===
    "Rank|Shop|Home|Collect|Settings",
  "AC8a mobile dock order",
);
assert(MOBILE_DOCK_LABELS[2] === "Home", "AC8a center elevated");

// AC8b / AC8c breakpoints
assert(DESKTOP_MIN_PX === 821, "chrome swap at 821");
assert(NAV_LABEL_MIN_PX === 990, "AC8c labels from 990");
assert(NAV_LABEL_MIN_PX > DESKTOP_MIN_PX, "tablet icon-only band exists");

// AC7 — every primary control exposes an accessible name
for (const label of [
  ...DESKTOP_PRIMARY_LABELS,
  ...GUEST_DESKTOP_PRIMARY_LABELS,
  ...MOBILE_DOCK_LABELS,
  ...GUEST_MOBILE_DOCK_LABELS,
]) {
  assert(label.trim().length > 0, `AC7 accessible name "${label}"`);
}

// AC12 / AC13 — balance formatting
assert(formatBalance(0) === "0", "AC13 zero renders as 0");
assert(formatBalance(5133) === "5,133", "AC12 thousands separator");
assert(formatBalance(null) === "--", "null balance placeholder");

// AC26 — guest mobile dock keeps the center Collection slot for symmetry
assert(
  GUEST_MOBILE_DOCK_LABELS.join("|") ===
    "Discover|Home|Collect|TopUp|Profile",
  "AC26 guest dock keeps center Collect slot",
);
assert(GUEST_MOBILE_DOCK_LABELS[2] === "Collect", "AC26 center slot reserved");

assert(Paths.profile === "/settings", "settings hub url");
assert(pluralize(1, "card") === "card", "one card");
assert(pluralize(0, "card") === "cards", "zero cards");
assert(pluralize(2, "card") === "cards", "many cards");

assert(
  collectionReturnHref({
    creatorId: "juliana",
    themeId: "nurse",
    cardId: "motion-1",
  }) === "/creator/juliana?theme=nurse&scratch=video&card=motion-1",
  "motion exit with theme returns to video carousel on that theme",
);
assert(
  collectionReturnHref({
    creatorId: "juliana",
    themeId: "nurse",
    cardId: "motion-1_slot_01",
  }) === "/creator/juliana?theme=nurse&scratch=turbo&card=motion-1",
  "photo-scratch exit with theme returns to turbo carousel on that theme",
);
assert(
  collectionReturnHref({
    creatorId: "juliana",
    cardId: "motion-1",
  }) === "/creator/juliana?card=motion-1",
  "game exit without theme returns to creator profile",
);
assert(
  gameReturnHrefFromSearch(
    "?model=m1&card=c1&creator=juliana&theme=nurse",
  ) === "/creator/juliana?theme=nurse&scratch=video&card=c1",
  "motion search with theme exits to video carousel on that theme",
);
assert(
  gameReturnHrefFromSearch(
    "?model=m1&card=c1_slot_03&creator=juliana&theme=nurse",
  ) === "/creator/juliana?theme=nurse&scratch=turbo&card=c1",
  "photo-scratch search with theme exits to turbo carousel on that theme",
);

console.log("v8 navigation self-check passed");
