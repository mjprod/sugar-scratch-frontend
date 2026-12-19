/**
 * Collection regroup self-check.
 * Run: npx tsx src/shared/backend/collection.self-check.ts
 */
import {
  packFanCatalogFromCards,
  photoScratchSlotPrices,
  regroupCollectionGroups,
  sameModelId,
  type BackendCard,
  type BackendCollectionGroup,
} from "./collection";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function card(id: string, label: string): BackendCollectionGroup["cards"][number] {
  return {
    id,
    label,
    videoUrl: "",
    photoScratchDone: 0,
    photoUrls: [],
  };
}

const groups: BackendCollectionGroup[] = [
  {
    id: "julianaval-police-1",
    modelId: "julianaval",
    title: "Juliana Police",
    themeName: "Police",
    themeId: "police",
    cards: [card("julianaval_cop", "Julianaval Cop")],
  },
  {
    id: "julianaval-motion-1",
    modelId: "julianaval",
    title: "Juliana Motion",
    themeName: "Motion",
    themeId: null,
    cards: [
      card("juliana_1", "Julianaval Cop 2"),
      card("thai_1", "Julianaval Cop 3"),
      card("asian_2", "Julianaval Teacher 3"),
    ],
  },
  {
    id: "julianaval-motion-2",
    modelId: "julianaval",
    title: "Juliana Motion 2",
    themeName: "Motion",
    themeId: null,
    cards: [
      card("julianaval_teacher", "Julianaval Teacher"),
      card("juliana_2", "Julianaval Nurse"),
      card("ju_gym", "Julianaval Nurse 2"),
    ],
  },
  {
    id: "julianaval-motion-3",
    modelId: "julianaval",
    title: "Juliana Motion 3",
    themeName: "Motion",
    themeId: null,
    cards: [
      card("asia_gym", "Julianaval Nurse 3"),
      card("julianaval_gym", "Julianaval gym"),
      card("asia_gym2", "Julianaval gym 2"),
    ],
  },
  {
    id: "julianaval-motion-4",
    modelId: "julianaval",
    title: "Juliana Motion 4",
    themeName: "Motion",
    themeId: null,
    cards: [
      card("glaucamp_1", "Julianaval firegirl 2"),
      card("julianaval_firegirl", "Julianaval firegirl"),
    ],
  },
  {
    id: "julianaval-teacher-1",
    modelId: "julianaval",
    title: "Juliana Teacher",
    themeName: "Teacher",
    themeId: "teacher",
    cards: [card("juliana_3", "Julianaval Teacher 2")],
  },
];

const regrouped = regroupCollectionGroups(groups);
const names = regrouped.map((group) => group.themeName);

assert(names.filter((name) => name === "Police").length === 1, "police appears once");
assert(
  names.join(",") === "Police,Teacher,Nurse,Gym,Firegirl",
  `costume order is Police, Teacher, Nurse, Gym, Firegirl (got ${names.join(", ")})`,
);
assert(
  regrouped.every((group) => group.themeName !== "Motion"),
  "mixed motion buckets are gone",
);

const police = regrouped.find((group) => group.themeId === "police");
assert(police?.cards.some((entry) => entry.id === "julianaval_cop"), "keeps themed police card");
assert(police?.cards.some((entry) => entry.id === "juliana_1"), "absorbs motion cop cards");

const prices = photoScratchSlotPrices([
  { id: "slot_01", card_price: 10 },
  { id: "slot_02", card_price: 12.4 },
  { id: "slot_03" },
]);
assert(prices.length === 10, "always 10 slot prices");
assert(prices[0] === 10, "slot 01 uses API card_price");
assert(prices[1] === 12, "slot 02 rounds API card_price");
assert(prices[2] === null, "missing card_price stays null");
assert(prices[9] === null, "unlisted slots stay null");

const reorderedPrices = photoScratchSlotPrices([
  { id: "juliana_1_slot_03", card_price: 30 },
  { id: "juliana_1_slot_01", card_price: 10 },
  { id: "slot_02", card_price: 20 },
]);
assert(reorderedPrices[0] === 10, "prices match by slot id, not array order");
assert(reorderedPrices[1] === 20, "slot_02 price by id");
assert(reorderedPrices[2] === 30, "slot_03 price by id");

function fanCard(
  id: string,
  modelId: string,
  themeId: string,
): BackendCard {
  return {
    id,
    label: `${modelId} ${themeId}`,
    background: "",
    foreground: `/cards/${id}.mp4`,
    model_id: modelId,
    sort_order: 0,
    photo_scratch_done: 0,
    theme_id: themeId,
    trailer: `/cards/${id}-trailer.mp4`,
  };
}

assert(sameModelId("wildhalli", "WILDHALLI"), "model ids match case-insensitively");
assert(!sameModelId("wildhalli", "julianaval"), "halli is not juliana");

const mixedCards = [
  fanCard("julianaval_cop", "julianaval", "police"),
  fanCard("halli_cop", "wildhalli", "police"),
  fanCard("halli_nurse", "wildhalli", "nurse"),
];
const halliFan = packFanCatalogFromCards(mixedCards, "wildhalli");
assert(
  halliFan.cards.every((card) => card.modelId === "wildhalli"),
  "scoped fan never includes juliana cards",
);
assert(halliFan.cards.length === 2, "scoped fan keeps only halli motions");
assert(
  packFanCatalogFromCards(mixedCards, "wildhalli").cards.some(
    (card) => card.id === "halli_cop",
  ),
  "halli police clip stays in the halli fan",
);
assert(
  !packFanCatalogFromCards(mixedCards, "wildhalli").cards.some(
    (card) => card.id === "julianaval_cop",
  ),
  "juliana police clip is dropped from the halli fan",
);

console.log("collection regroup self-check: ok");
