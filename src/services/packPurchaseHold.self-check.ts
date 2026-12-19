/**
 * Pack purchase hold — diamond top-up retry must not duplicate cart rows.
 * Run: npx tsx src/services/packPurchaseHold.self-check.ts
 */
import { clearCart, countPackCopiesInCart } from "./cart.ts";
import {
  clearPackPurchaseHold,
  holdPackForDiamondTopUp,
} from "./packPurchaseHold.ts";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const local = new Map<string, string>();
const session = new Map<string, string>();

(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (key: string) => local.get(key) ?? null,
  setItem: (key: string, value: string) => void local.set(key, value),
  removeItem: (key: string) => void local.delete(key),
};
(globalThis as { sessionStorage?: unknown }).sessionStorage = {
  getItem: (key: string) => session.get(key) ?? null,
  setItem: (key: string, value: string) => void session.set(key, value),
  removeItem: (key: string) => void session.delete(key),
};
(globalThis as { window?: unknown }).window = {
  localStorage: globalThis.localStorage,
  sessionStorage: globalThis.sessionStorage,
  dispatchEvent: () => true,
  location: { pathname: "/browse", search: "", href: "http://localhost/browse" },
};

const samplePack = {
  packId: "foil-cyber",
  packName: "Cyber Nights",
  creator: "Emily",
  characterId: "cyber-model",
};

local.clear();
session.clear();
clearCart();
clearPackPurchaseHold();

holdPackForDiamondTopUp(samplePack, 2);
assert(
  countPackCopiesInCart(samplePack.packId, samplePack.characterId) === 2,
  "first hold adds requested quantity",
);

holdPackForDiamondTopUp(samplePack, 2);
assert(
  countPackCopiesInCart(samplePack.packId, samplePack.characterId) === 2,
  "second hold does not duplicate packs in cart",
);

console.log("packPurchaseHold.self-check.ts OK");