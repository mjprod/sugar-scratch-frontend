import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Search, User } from "lucide-react";
import { CurrencyBalances } from "@/components/CurrencyBalances";
import { InboxUtilityBadge, PacksButton } from "@/components/InboxButton";
import { GuestCollectionIcon, LoginIcon } from "@/components/navIcons";
import {
  DESKTOP_TABS,
  GUEST_DESKTOP_TABS,
  GUEST_TABS,
  TABS,
  type TabConfig,
} from "@/components/navTabs";
import { BorderGlow } from "@/components/ui/BorderGlow";
import { useAuth } from "@/contexts/useAuth";
import type { AppTab } from "@/types/app";
import { Link, useLocation } from "react-router-dom";
import { pathForTab } from "@/routes/Paths";
import { DESKTOP_MIN_PX } from "@/lib/navChrome";
import "./LiquidGlassNav.css";

function isModifiedClick(event: {
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}) {
  return event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
}

const DESKTOP_MQ = `(min-width: ${DESKTOP_MIN_PX}px)`;

function isDesktopViewport() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia(DESKTOP_MQ).matches && window.innerWidth >= DESKTOP_MIN_PX
  );
}
type NavHandoff = "none" | "to-desktop" | "to-mobile";

type DockBubble = {
  x: number;
  y: number;
  w: number;
  h: number;
  radius: string;
  /** 0–1 how much the bubble is under the Collection hero */
  underCollection: number;
  visible: boolean;
  ready: boolean;
};

const BUBBLE_RADIUS = {
  /** Left end-cap (Rank tab is first). */
  home: "1.5rem 0.2rem 0.2rem 1.5rem",
  profile: "0.2rem 1.5rem 1.5rem 0.2rem",
  default: "0.5rem",
} as const;

/** Four-corner rem values — default pill vs Rank / Settings end-caps. */
const BUBBLE_RADIUS_CORNERS = {
  default: [0.5, 0.5, 0.5, 0.5] as const,
  home: [1.5, 0.2, 0.2, 1.5] as const,
  profile: [0.2, 1.5, 1.5, 0.2] as const,
};

/** How close (px) to an end-tab center before the pill fully becomes that end-cap. */
const DOCK_BUBBLE_EDGE_MORPH_PX = 64;

function formatBubbleRadiusCorners(
  corners: readonly [number, number, number, number],
): string {
  return `${corners[0]}rem ${corners[1]}rem ${corners[2]}rem ${corners[3]}rem`;
}

function lerpBubbleRadiusCorners(
  from: readonly [number, number, number, number],
  to: readonly [number, number, number, number],
  t: number,
): string {
  const u = Math.max(0, Math.min(1, t));
  return formatBubbleRadiusCorners([
    from[0] + (to[0] - from[0]) * u,
    from[1] + (to[1] - from[1]) * u,
    from[2] + (to[2] - from[2]) * u,
    from[3] + (to[3] - from[3]) * u,
  ]);
}

/**
 * Progressive end-cap morph while dragging: 0 at mid-dock, 1 at Rank / Settings.
 * Collection (primary) is skipped so the center circle never appears mid-drag.
 */
function dockBubbleRadiusForDragX(
  bubbleCenterX: number,
  parentRect: DOMRect,
  tabRefs: Array<HTMLElement | null>,
  tabs: TabConfig[],
): string {
  let leftCenter: number | null = null;
  let rightCenter: number | null = null;
  for (let i = 0; i < tabs.length; i += 1) {
    const tab = tabs[i];
    if (tab?.primary) continue;
    const el = tabRefs[i];
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    const cx = rect.left - parentRect.left + rect.width / 2;
    if (leftCenter == null) leftCenter = cx;
    rightCenter = cx;
  }
  if (leftCenter == null || rightCenter == null || rightCenter <= leftCenter) {
    return formatBubbleRadiusCorners(BUBBLE_RADIUS_CORNERS.default);
  }

  const leftT = Math.max(
    0,
    Math.min(1, 1 - Math.abs(bubbleCenterX - leftCenter) / DOCK_BUBBLE_EDGE_MORPH_PX),
  );
  const rightT = Math.max(
    0,
    Math.min(
      1,
      1 - Math.abs(bubbleCenterX - rightCenter) / DOCK_BUBBLE_EDGE_MORPH_PX,
    ),
  );

  if (leftT <= 0 && rightT <= 0) {
    return formatBubbleRadiusCorners(BUBBLE_RADIUS_CORNERS.default);
  }
  if (leftT >= rightT) {
    return lerpBubbleRadiusCorners(
      BUBBLE_RADIUS_CORNERS.default,
      BUBBLE_RADIUS_CORNERS.home,
      leftT,
    );
  }
  return lerpBubbleRadiusCorners(
    BUBBLE_RADIUS_CORNERS.default,
    BUBBLE_RADIUS_CORNERS.profile,
    rightT,
  );
}

const HIDDEN_BUBBLE: DockBubble = {
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  radius: BUBBLE_RADIUS.default,
  underCollection: 0,
  visible: false,
  ready: false,
};

function bubbleRadiusForTab(id: AppTab) {
  if (id === "home") return BUBBLE_RADIUS.home;
  if (id === "profile") return BUBBLE_RADIUS.profile;
  return BUBBLE_RADIUS.default;
}

/**
 * Source: /public/svg/bottomNavClip.svg (viewBox 0 0 512.2 106.5)
 *
 * IMPORTANT: clip-path does NOT reliably clip backdrop-filter (blur stays
 * rectangular). mask-image with this SVG works for glass silhouettes.
 * White-filled data URI so luminance masking is solid (file fill is decorative).
 */
const DOCK_PATH =
  "M470.5,23.6h-173.6C288.7,9.5,273.5,0,256.1,0s-32.6,9.4-40.8,23.5H41.7C18.8,23.6.2,42.1.2,65H.2c0,22.9,18.6,41.5,41.5,41.5h428.9c22.9,0,41.5-18.6,41.5-41.5h0c0-22.9-18.6-41.5-41.5-41.5h0Z";

// Symmetric bleed around the path so left/right caps aren't clipped by mask AA
// or a one-sided viewBox stretch (path lives ~0.2 → 512.1 in a 512.2 artboard).
const DOCK_VIEWBOX = "-2 -1 516.2 108.5";
const DOCK_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${DOCK_VIEWBOX}" preserveAspectRatio="none"><path fill="white" d="${DOCK_PATH}"/></svg>`,
)}")`;

/**
 * Exactly 3 mesh colors for Collection BorderGlow rim.
 * Keep hex — BorderGlow gradient mesh consumes these as CSS color stops and
 * some engines/pipelines still resolve hex more reliably than oklch here.
 */
const COLLECTION_GLOW_COLORS = ["#ff8fb1", "#f472b6", "#c084fc"] as const;

/** Locked Collection glow center cutout */
const CUTOUT = {
  offsetX: 50,
  offsetY: 52,
  size: 62,
  feather: 72,
  edgeScale: 0.63,
} as const;

const CUTOUT_STYLE = {
  ["--cutout-x" as string]: `${CUTOUT.offsetX}%`,
  ["--cutout-y" as string]: `${CUTOUT.offsetY}%`,
  ["--cutout-size" as string]: `${CUTOUT.size}%`,
  ["--cutout-feather" as string]: `${Math.max(CUTOUT.size, CUTOUT.feather)}%`,
  ["--cutout-edge-size" as string]: `${Math.max(1, CUTOUT.size * CUTOUT.edgeScale)}%`,
  ["--cutout-edge-feather" as string]: `${Math.max(
    CUTOUT.size * CUTOUT.edgeScale + 1,
    Math.max(CUTOUT.size, CUTOUT.feather) * CUTOUT.edgeScale,
  )}%`,
};

/** Fixed dock bubble size — keep in sync with --dock-bubble-* in CSS. */
const DOCK_BUBBLE_H_REM = 3.3;
/** After dock-items gap, keep indicator at a compact fixed width. */
const DOCK_BUBBLE_W_REM = 3.8;

function remToPx(rem: number) {
  if (typeof document === "undefined") return rem * 16;
  const rootPx = parseFloat(
    getComputedStyle(document.documentElement).fontSize || "16",
  );
  return rem * (Number.isFinite(rootPx) && rootPx > 0 ? rootPx : 16);
}

function measureBubbleForTab(
  parent: HTMLElement,
  target: HTMLElement,
  tabId: AppTab,
  authedHome: boolean,
): Omit<DockBubble, "visible" | "ready" | "underCollection"> {
  const parentRect = parent.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  const bubbleH = remToPx(DOCK_BUBBLE_H_REM);
  const bubbleW = remToPx(DOCK_BUBBLE_W_REM);
  // Logged-in Home: circle on the raised heart. Guest Home is a regular dock item.
  if (tabId === "bag" && authedHome) {
    const heart = target.querySelector(".nav-test-dock-primary-icon, .nav-test-dock-primary-guest-card");
    const heartRect = heart?.getBoundingClientRect() ?? rect;
    const size = Math.max(heartRect.width, heartRect.height) + 11;
    return {
      x: heartRect.left - parentRect.left + (heartRect.width - size) / 2,
      y: heartRect.top - parentRect.top + (heartRect.height - size) / 2,
      w: size,
      h: size,
      radius: "50%",
    };
  }
  // Fixed inside the dock row. Measuring off the tab cell lets a taller
  // viewport stretch the cell and slide the indicator up and down.
  const bubbleY = Math.max(0, parentRect.height - bubbleH - 20);

  // Center the fixed-width bubble on the tab cell (works with dock-items gap).
  let bubbleX =
    rect.left - parentRect.left + (rect.width - bubbleW) / 2;

  // Side-pad compensation for end caps (Rank / Profile)
  if (tabId === "home") {
    bubbleX -= 2;
  } else if (tabId === "profile") {
    bubbleX += 2;
  }

  return {
    x: bubbleX,
    y: bubbleY,
    w: bubbleW,
    h: bubbleH,
    radius: bubbleRadiusForTab(tabId),
  };
}

type TopNavTarget = AppTab | "cart";

/** Top-nav bubble — centered on the item, includes Collection and cart. */
function measureTopBubbleForTab(
  parent: HTMLElement,
  target: HTMLElement,
  tabId: TopNavTarget,
): Omit<DockBubble, "visible" | "ready" | "underCollection"> {
  const parentRect = parent.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  // Pocket is a smaller hit target than Profile; match Profile's indicator height.
  const heightRect =
    tabId === "cart"
      ? parent
          .querySelector<HTMLElement>(".nav-test-top-profile")
          ?.getBoundingClientRect() ?? rect
      : rect;
  // Slight outer pad so the pill reads roomier than the label (esp. My Collection).
  const padX = tabId === "profile" || tabId === "cart" ? 8 : 6;
  const insetY = 4;
  const fullH = Math.max(0, heightRect.height - insetY * 2);
  const bubbleH = fullH * 1.2;
  const bubbleY = rect.top - parentRect.top + (rect.height - bubbleH) / 2;

  // Top nav has uniform corners — no Home/Profile end-cap compensation
  const bubbleX = rect.left - parentRect.left - padX;
  const bubbleW = Math.max(0, rect.width + padX * 2);

  return {
    x: bubbleX,
    y: bubbleY,
    w: bubbleW,
    h: bubbleH,
    radius: BUBBLE_RADIUS.default,
  };
}

export type LiquidGlassNavProps = {
  activeTab: AppTab | null;
  onTabChange: (tab: AppTab) => void;
  onReselect?: (tab: AppTab) => void;
  hidden?: boolean;
  /** Desktop top-bar balances (optional — omitted on playground). */
  coins?: number | null;
  diamonds?: number | null;
  onOpenStore?: () => void;
  onOpenUnopenedPacks?: () => void;
  /** Desktop search control (opens global search overlay). */
  onOpenSearch?: () => void;
  /** Cart / Pack Pocket is active — bubble sits on the cart utility. */
  packsActive?: boolean;
  /** Search overlay open — highlights the search control. */
  searchActive?: boolean;
  /** Hide the mobile bottom dock (purchase keeps the top bar only). */
  hideDock?: boolean;
};

/**
 * Liquid-glass primary navigation — bottom dock on mobile, top bar on desktop.
 * Ported from NavTestPage for product chrome.
 */
export function LiquidGlassNav({
  activeTab,
  onTabChange,
  onReselect,
  hidden = false,
  coins = null,
  diamonds = null,
  onOpenStore,
  onOpenUnopenedPacks,
  onOpenSearch,
  packsActive = false,
  searchActive = false,
  hideDock = false,
}: LiquidGlassNavProps) {
  const { authed, authReady, hasLoggedInBefore, guestAuthLabel, inboxUnread, openCreateAccount } =
    useAuth();
  const chromeAuthed = authReady ? authed : hasLoggedInBefore;
  const { pathname } = useLocation();
  const creatorRoute = pathname.startsWith("/creator");
  const desktopTabs = useMemo(
    () => (chromeAuthed ? DESKTOP_TABS : GUEST_DESKTOP_TABS),
    [chromeAuthed],
  );
  // Guests keep the center Collection slot on the mobile dock so the 5-column
  // layout stays symmetrical around the notch (AC26). Desktop still omits it.
  const dockTabs = useMemo(() => {
    const source = chromeAuthed ? TABS : GUEST_TABS;
    return source.map((tab) =>
      tab.id === "profile" && !chromeAuthed
        ? { ...tab, label: guestAuthLabel, icon: LoginIcon }
        : tab,
    );
  }, [chromeAuthed, guestAuthLabel]);
  const active = packsActive ? null : activeTab;
  const [isDesktop, setIsDesktop] = useState(isDesktopViewport);
  const [handoff, setHandoff] = useState<NavHandoff>("none");
  const [bubble, setBubble] = useState<DockBubble>(HIDDEN_BUBBLE);
  const [topBubble, setTopBubble] = useState<DockBubble>(HIDDEN_BUBBLE);
  const [isDraggingBubble, setIsDraggingBubble] = useState(false);
  const [isDraggingTopBubble, setIsDraggingTopBubble] = useState(false);
  const [dragHoverTab, setDragHoverTab] = useState<AppTab | null>(null);
  const [topDragHoverTab, setTopDragHoverTab] = useState<TopNavTarget | null>(
    null,
  );
  const [utilsOverlap, setUtilsOverlap] = useState(0);
  const topUtilsRef = useRef<HTMLDivElement>(null);

  const dockItemsRef = useRef<HTMLDivElement>(null);
  const dockTabRefs = useRef<Array<HTMLElement | null>>([]);
  const topBarRef = useRef<HTMLElement>(null);
  const topItemsRef = useRef<HTMLDivElement>(null);
  const topTabRefs = useRef<Array<HTMLElement | null>>([]);
  const topProfileRef = useRef<HTMLElement>(null);
  const topCartRef = useRef<HTMLButtonElement>(null);
  const bubbleDragRef = useRef<{
    pointerId: number;
    grabOffsetX: number;
    originY: number;
    startX: number;
    moved: boolean;
    width: number;
    height: number;
    radius: string;
  } | null>(null);
  const topBubbleDragRef = useRef<{
    pointerId: number;
    grabOffsetX: number;
    originY: number;
    startX: number;
    moved: boolean;
    width: number;
    height: number;
  } | null>(null);
  const suppressTabClickRef = useRef(false);
  /** Wall-clock until first-load geometry is trusted (hard-refresh settle). */
  const bubbleArmAfterRef = useRef(0);

  const findNearestTab = useCallback(
    (
      clientX: number,
      tabRefs: Array<HTMLElement | null>,
      tabs: TabConfig[],
      opts?: { ignorePrimary?: boolean },
    ): {
      id: AppTab;
      index: number;
      el: HTMLElement;
      dist: number;
    } | null => {
      // Horizontal-only targeting.
      type Nearest = {
        id: AppTab;
        index: number;
        el: HTMLElement;
        dist: number;
      };
      let best: Nearest | null = null;

      for (let index = 0; index < tabs.length; index += 1) {
        const tab = tabs[index];
        if (opts?.ignorePrimary && tab.primary) continue;
        const el = tabRefs[index];
        if (!el) continue;

        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const dist = Math.abs(clientX - cx);

        // Prefer actual horizontal hit, else nearest center X.
        const hit = clientX >= rect.left && clientX <= rect.right;
        const score = hit ? dist * 0.25 : dist;

        if (!best || score < best.dist) {
          best = { id: tab.id, index, el, dist: score };
        }
      }

      return best;
    },
    [],
  );

  const findNearestDraggableTab = useCallback(
    (clientX: number) =>
      findNearestTab(clientX, dockTabRefs.current, dockTabs, {
        ignorePrimary: true,
      }),
    [dockTabs, findNearestTab],
  );

  const measureUtilsOverlap = useCallback(
    (bubbleX: number, bubbleW: number) => {
      const parent = topBarRef.current;
      const utils = topUtilsRef.current;
      if (!parent || !utils || bubbleW <= 0) return 0;

      const parentRect = parent.getBoundingClientRect();
      const utilsRect = utils.getBoundingClientRect();
      const utilsLeft = utilsRect.left - parentRect.left;
      const utilsRight = utilsRect.right - parentRect.left;
      const bubbleLeft = bubbleX;
      const bubbleRight = bubbleX + bubbleW;
      const overlap = Math.min(bubbleRight, utilsRight) - Math.max(bubbleLeft, utilsLeft);
      return overlap > 0 ? 1 : 0;
    },
    [],
  );

  const findNearestTopTab = useCallback(
    (clientX: number) => {
      type Candidate = {
        id: TopNavTarget;
        index: number;
        el: HTMLElement;
        dist: number;
      };
      let best: Candidate | null = findNearestTab(
        clientX,
        topTabRefs.current,
        desktopTabs,
      );

      const consider = (
        id: TopNavTarget,
        el: HTMLElement | null,
        index: number,
      ) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const dist = Math.abs(clientX - cx);
        const hit = clientX >= rect.left && clientX <= rect.right;
        const score = hit ? dist * 0.25 : dist;
        if (!best || score < best.dist) {
          best = { id, index, el, dist: score };
        }
      };

      consider("cart", topCartRef.current, desktopTabs.length);
      consider("profile", topProfileRef.current, desktopTabs.length + 1);
      return best;
    },
    [desktopTabs, findNearestTab],
  );

  /** 0–1 how centered the bubble is under Collection (smooth falloff). */
  const measureUnderCollection = useCallback(
    (bubbleX: number, bubbleW: number) => {
      const parent = dockItemsRef.current;
      const collectionIndex = dockTabs.findIndex((tab) => tab.primary);
      const collectionEl = dockTabRefs.current[collectionIndex];
      if (!parent || !collectionEl || bubbleW <= 0) return 0;

      const parentRect = parent.getBoundingClientRect();
      const collectionRect = collectionEl.getBoundingClientRect();
      const collectionCenter =
        collectionRect.left - parentRect.left + collectionRect.width / 2;
      const bubbleCenter = bubbleX + bubbleW / 2;
      const dist = Math.abs(bubbleCenter - collectionCenter);
      // Tighter range + ease-in so the duck hits harder near center
      const fadeRange = Math.max(collectionRect.width * 0.42, 22);
      const linear = Math.max(0, Math.min(1, 1 - dist / fadeRange));
      // Aggressive curve (ease-in cubic)
      return linear * linear * linear;
    },
    [dockTabs],
  );

  const updateDockBubble = useCallback(() => {
    if (bubbleDragRef.current) return;

    const parent = dockItemsRef.current;
    const activeIndex = dockTabs.findIndex((tab) => tab.id === active);
    const activeTabConfig = dockTabs[activeIndex];
    const target = dockTabRefs.current[activeIndex];

    // Cart keeps the dock indicator off. The center heart keeps its own glow
    // except on Home, where the shared indicator becomes a circle under it.
    if (
      packsActive ||
      !parent ||
      !target ||
      !activeTabConfig ||
      (activeTabConfig.primary && !(chromeAuthed && active === "bag"))
    ) {
      setBubble((prev) => ({
        ...prev,
        underCollection: 0,
        visible: false,
        // Keep ready so a later tab change can still animate from last geometry.
        ready: prev.ready,
      }));
      return;
    }

    const measured = measureBubbleForTab(parent, target, activeTabConfig.id, chromeAuthed);
    const under = measureUnderCollection(measured.x, measured.w);
    setBubble((prev) => {
      // Pre-ready geometry drift = layout still settling — push arm deadline.
      // Identical remeasures must not extend it or arming never completes.
      if (
        !prev.ready &&
        prev.visible &&
        prev.w > 0 &&
        (Math.abs(prev.x - measured.x) > 0.5 ||
          Math.abs(prev.y - measured.y) > 0.5 ||
          Math.abs(prev.w - measured.w) > 0.5)
      ) {
        bubbleArmAfterRef.current = Math.max(
          bubbleArmAfterRef.current,
          performance.now() + 120,
        );
      }
      return {
        ...measured,
        underCollection: under,
        visible: true,
        // First placement must stay duration:0 until settle completes, otherwise
        // the bubble eases from an early y (often upward) down into place.
        ready: prev.ready,
      };
    });
  }, [active, chromeAuthed, creatorRoute, dockTabs, measureUnderCollection, packsActive]);

  const updateTopBubble = useCallback(() => {
    if (topBubbleDragRef.current) return;

    const parent = topBarRef.current;
    let target: HTMLElement | null = null;
    let activeTabId: TopNavTarget | undefined;

    if (packsActive) {
      target = topCartRef.current;
      activeTabId = "cart";
    } else if (active === "profile") {
      target = topProfileRef.current;
      activeTabId = "profile";
    } else {
      const activeIndex = desktopTabs.findIndex((tab) => tab.id === active);
      target = topTabRefs.current[activeIndex] ?? null;
      activeTabId = desktopTabs[activeIndex]?.id;
    }

    if (!parent || !target || !activeTabId) {
      setTopBubble((prev) => ({
        ...prev,
        visible: false,
        ready: prev.ready,
      }));
      return;
    }

    const measured = measureTopBubbleForTab(parent, target, activeTabId);
    setTopBubble((prev) => {
      if (
        !prev.ready &&
        prev.visible &&
        prev.w > 0 &&
        (Math.abs(prev.x - measured.x) > 0.5 ||
          Math.abs(prev.y - measured.y) > 0.5 ||
          Math.abs(prev.w - measured.w) > 0.5 ||
          Math.abs(prev.h - measured.h) > 0.5)
      ) {
        bubbleArmAfterRef.current = Math.max(
          bubbleArmAfterRef.current,
          performance.now() + 120,
        );
      }
      return {
        ...measured,
        underCollection: 0,
        visible: true,
        // Same first-paint snap as the dock bubble.
        ready: prev.ready,
      };
    });
  }, [active, desktopTabs, packsActive]);

  useLayoutEffect(() => {
    updateDockBubble();
    updateTopBubble();
  }, [updateDockBubble, updateTopBubble, handoff, isDesktop]);

  // Hard refresh / first paint: fonts, safe-area, and dock grid can still settle
  // after the first measure. Keep transition duration at 0 until past
  // bubbleArmAfterRef (extended by each pre-ready remeasure).
  useEffect(() => {
    const needsDockArm = bubble.visible && !bubble.ready && bubble.w > 0;
    const needsTopArm = topBubble.visible && !topBubble.ready && topBubble.w > 0;
    if (!needsDockArm && !needsTopArm) return;

    let cancelled = false;
    let timer = 0;
    let raf = 0;

    // Seed a minimum settle window on first visible measure.
    if (bubbleArmAfterRef.current <= 0) {
      bubbleArmAfterRef.current = performance.now() + 120;
    }

    const armIfQuiet = () => {
      if (cancelled) return;
      const wait = Math.max(0, bubbleArmAfterRef.current - performance.now());
      if (wait > 0) {
        timer = window.setTimeout(armIfQuiet, wait + 1);
        return;
      }
      // One last snap while duration is still 0, then arm on the next frame.
      updateDockBubble();
      updateTopBubble();
      raf = requestAnimationFrame(() => {
        if (cancelled) return;
        // If a remeasure pushed the deadline during the final snap, wait again.
        if (performance.now() < bubbleArmAfterRef.current) {
          armIfQuiet();
          return;
        }
        if (needsDockArm) {
          setBubble((prev) =>
            prev.visible && !prev.ready && prev.w > 0
              ? { ...prev, ready: true }
              : prev,
          );
        }
        if (needsTopArm) {
          setTopBubble((prev) =>
            prev.visible && !prev.ready && prev.w > 0
              ? { ...prev, ready: true }
              : prev,
          );
        }
      });
    };

    armIfQuiet();

    // Icon/label fonts shifting tab boxes is a common hard-refresh culprit.
    const fonts = document.fonts;
    if (fonts) {
      void fonts.ready.then(() => {
        if (cancelled) return;
        updateDockBubble();
        updateTopBubble();
      });
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [
    bubble.ready,
    bubble.visible,
    bubble.w,
    bubble.x,
    bubble.y,
    topBubble.ready,
    topBubble.visible,
    topBubble.w,
    topBubble.x,
    topBubble.y,
    updateDockBubble,
    updateTopBubble,
  ]);

  useEffect(() => {
    const dockParent = dockItemsRef.current;
    const topParent = topBarRef.current;

    const onResize = () => {
      updateDockBubble();
      updateTopBubble();
    };

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }

    const ro = new ResizeObserver(onResize);
    if (dockParent) ro.observe(dockParent);
    if (topParent) ro.observe(topParent);
    // Tab cells can reflow without the parent box changing size (fonts/icons).
    for (const el of dockTabRefs.current) {
      if (el) ro.observe(el);
    }
    for (const el of topTabRefs.current) {
      if (el) ro.observe(el);
    }
    if (topProfileRef.current) ro.observe(topProfileRef.current);
    if (topCartRef.current) ro.observe(topCartRef.current);
    window.addEventListener("resize", onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [updateDockBubble, updateTopBubble, dockTabs, desktopTabs]);

  const handleBubblePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      if (!bubble.visible) return;

      const parent = dockItemsRef.current;
      if (!parent) return;

      const parentRect = parent.getBoundingClientRect();
      const grabOffsetX = event.clientX - parentRect.left - bubble.x;

      bubbleDragRef.current = {
        pointerId: event.pointerId,
        grabOffsetX,
        // Lock vertical position for the whole drag
        originY: bubble.y,
        startX: event.clientX,
        moved: false,
        width: bubble.w,
        height: bubble.h,
        radius: bubble.radius,
      };

      event.currentTarget.setPointerCapture(event.pointerId);
      setIsDraggingBubble(true);
      setDragHoverTab(active);
      event.preventDefault();
    },
    [active, bubble.h, bubble.radius, bubble.visible, bubble.w, bubble.x, bubble.y],
  );

  const handleBubblePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = bubbleDragRef.current;
      const parent = dockItemsRef.current;
      if (!drag || !parent || event.pointerId !== drag.pointerId) return;

      const dx = event.clientX - drag.startX;
      if (!drag.moved && Math.abs(dx) > 4) {
        drag.moved = true;
      }

      const parentRect = parent.getBoundingClientRect();
      const nextX = event.clientX - parentRect.left - drag.grabOffsetX;
      // Horizontal-only: keep the locked origin Y
      const nextY = drag.originY;

      const nearest = findNearestDraggableTab(event.clientX);
      const hoverId = nearest?.id ?? null;
      setDragHoverTab(hoverId);

      // Follow X only; keep fixed dock size. Morph corner radius by how close
      // the pill center is to Rank / Settings — progressive, not a snap.
      const previewRadius = dockBubbleRadiusForDragX(
        nextX + drag.width / 2,
        parentRect,
        dockTabRefs.current,
        dockTabs,
      );

      setBubble((prev) => ({
        ...prev,
        x: nextX,
        y: nextY,
        w: drag.width,
        h: drag.height,
        radius: previewRadius,
        underCollection: measureUnderCollection(nextX, drag.width),
        visible: true,
        ready: true,
      }));
    },
    [dockTabs, findNearestDraggableTab, measureUnderCollection],
  );

  const endBubbleDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = bubbleDragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;

      const parent = dockItemsRef.current;
      const moved = drag.moved;
      bubbleDragRef.current = null;
      setIsDraggingBubble(false);
      setDragHoverTab(null);

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // already released
      }

      if (!parent) {
        updateDockBubble();
        return;
      }

      if (moved) {
        // Avoid accidental tab click right after a drag drop.
        suppressTabClickRef.current = true;
        window.setTimeout(() => {
          suppressTabClickRef.current = false;
        }, 0);

        const nearest = findNearestDraggableTab(event.clientX);
        if (nearest) {
          // Collection is never selected via bubble drag.
          onTabChange(nearest.id);
          const measured = measureBubbleForTab(
            parent,
            nearest.el,
            nearest.id,
            chromeAuthed,
          );
          setBubble({
            ...measured,
            underCollection: measureUnderCollection(measured.x, measured.w),
            visible: true,
            ready: true,
          });
          return;
        }
      }

      // Snap back to current active if no valid drop target.
      updateDockBubble();
    },
    [
      chromeAuthed,
      findNearestDraggableTab,
      measureUnderCollection,
      onTabChange,
      updateDockBubble,
    ],
  );

  const selectTab = useCallback(
    (id: AppTab) => {
      if (suppressTabClickRef.current) return;
      // Guests keep the Collection slot for dock symmetry, but it is not a
      // login prompt — it opens create account.
      if (id === "bag" && !authed) {
        openCreateAccount();
        return;
      }
      if (id === active) {
        onReselect?.(id);
        window.dispatchEvent(
          new CustomEvent("sugar:footer-reselect", {
            detail: { tab: id },
          }),
        );
        const scroller = document.querySelector<HTMLElement>("[data-page-scroll]");
        if (scroller && scroller.scrollTop > 2) {
          const reduce = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches;
          scroller.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        }
        return;
      }
      onTabChange(id);
    },
    [active, authed, onReselect, onTabChange, openCreateAccount],
  );

  const onPrimaryNavClick = useCallback(
    (id: AppTab) => (event: ReactMouseEvent<HTMLAnchorElement>) => {
      if (isModifiedClick(event)) return;
      event.preventDefault();
      selectTab(id);
    },
    [selectTab],
  );

  /** Logo always leaves secondary/immersive routes (tear, pack pocket, etc.). */
  const goHome = useCallback(() => {
    if (suppressTabClickRef.current) return;
    onTabChange(chromeAuthed ? "bag" : "feed");
  }, [chromeAuthed, onTabChange]);

  const homeHref = pathForTab(chromeAuthed ? "bag" : "feed", chromeAuthed);

  const handleTopBubblePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      if (!topBubble.visible) return;

      const parent = topBarRef.current;
      if (!parent) return;

      const parentRect = parent.getBoundingClientRect();
      const grabOffsetX = event.clientX - parentRect.left - topBubble.x;

      topBubbleDragRef.current = {
        pointerId: event.pointerId,
        grabOffsetX,
        originY: topBubble.y,
        startX: event.clientX,
        moved: false,
        width: topBubble.w,
        height: topBubble.h,
      };

      event.currentTarget.setPointerCapture(event.pointerId);
      setIsDraggingTopBubble(true);
      setTopDragHoverTab(packsActive ? "cart" : active);
      event.preventDefault();
    },
    [
      active,
      packsActive,
      topBubble.h,
      topBubble.visible,
      topBubble.w,
      topBubble.x,
      topBubble.y,
    ],
  );

  const handleTopBubblePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = topBubbleDragRef.current;
      const parent = topBarRef.current;
      if (!drag || !parent || event.pointerId !== drag.pointerId) return;

      const dx = event.clientX - drag.startX;
      if (!drag.moved && Math.abs(dx) > 4) {
        drag.moved = true;
      }

      const parentRect = parent.getBoundingClientRect();
      const nextX = event.clientX - parentRect.left - drag.grabOffsetX;
      const nextY = drag.originY;

      // Include Collection on desktop top nav (no ducking).
      const nearest = findNearestTopTab(event.clientX);
      setTopDragHoverTab(nearest?.id ?? null);
      const overlapW = nearest
        ? measureTopBubbleForTab(parent, nearest.el, nearest.id).w
        : drag.width;
      setUtilsOverlap(
        nearest?.id === "cart" ? 0 : measureUtilsOverlap(nextX, overlapW),
      );

      if (nearest) {
        const measured = measureTopBubbleForTab(parent, nearest.el, nearest.id);
        setTopBubble((prev) => ({
          ...prev,
          x: nextX,
          y: nextY,
          w: measured.w,
          h: measured.h,
          radius: measured.radius,
          underCollection: 0,
          visible: true,
          ready: true,
        }));
      } else {
        setTopBubble((prev) => ({
          ...prev,
          x: nextX,
          y: nextY,
          underCollection: 0,
          visible: true,
          ready: true,
        }));
      }
    },
    [findNearestTopTab, measureUtilsOverlap],
  );

  const endTopBubbleDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = topBubbleDragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;

      const parent = topBarRef.current;
      const moved = drag.moved;
      topBubbleDragRef.current = null;
      setIsDraggingTopBubble(false);
      setTopDragHoverTab(null);
      setUtilsOverlap(0);

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // already released
      }

      if (!parent) {
        updateTopBubble();
        return;
      }

      if (moved) {
        suppressTabClickRef.current = true;
        window.setTimeout(() => {
          suppressTabClickRef.current = false;
        }, 0);

        const nearest = findNearestTopTab(event.clientX);
        if (nearest) {
          if (nearest.id === "cart") {
            onOpenUnopenedPacks?.();
          } else {
            onTabChange(nearest.id);
          }
          const measured = measureTopBubbleForTab(
            parent,
            nearest.el,
            nearest.id,
          );
          setTopBubble({
            ...measured,
            underCollection: 0,
            visible: true,
            ready: true,
          });
          return;
        }
      }

      updateTopBubble();
    },
    [findNearestTopTab, onOpenUnopenedPacks, onTabChange, updateTopBubble],
  );

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_MQ);
    let settleTimer = 0;

    /** Publish mode so mobile HUD / desktop utils can share handoff timing. */
    const publishChromeMode = (
      matches: boolean,
      phase: NavHandoff,
    ) => {
      const mode =
        phase === "to-desktop"
          ? "to-desktop"
          : phase === "to-mobile"
            ? "to-mobile"
            : matches
              ? "desktop"
              : "mobile";
      document.body.dataset.liquidNav = mode;
    };

    const apply = (matches: boolean, animate: boolean) => {
      setIsDesktop(matches);
      window.clearTimeout(settleTimer);

      if (!animate) {
        setHandoff("none");
        publishChromeMode(matches, "none");
        return;
      }

      // Keep handoff class until the longest enter/exit sequence finishes.
      const phase: NavHandoff = matches ? "to-desktop" : "to-mobile";
      setHandoff(phase);
      publishChromeMode(matches, phase);
      // Dock/top sequences peak ~300ms; hold chrome mode until both settle.
      settleTimer = window.setTimeout(() => {
        setHandoff("none");
        publishChromeMode(matches, "none");
      }, 400);
    };

    const sync = (animate: boolean) => apply(isDesktopViewport(), animate);

    sync(false);

    const onChange = () => sync(true);
    mq.addEventListener("change", onChange);
    window.addEventListener("resize", onChange);
    window.visualViewport?.addEventListener("resize", onChange);
    return () => {
      window.clearTimeout(settleTimer);
      mq.removeEventListener("change", onChange);
      window.removeEventListener("resize", onChange);
      window.visualViewport?.removeEventListener("resize", onChange);
      delete document.body.dataset.liquidNav;
    };
  }, []);

  // Mutually exclusive modes so resting styles don't fight handoff animations.
  const rootClass = [
    "nav-test",
    "liquid-glass-nav",
    hidden ? "is-chrome-hidden" : "",
    hideDock ? "is-dock-hidden" : "",
    handoff === "to-desktop"
      ? "is-handoff-to-desktop"
      : handoff === "to-mobile"
        ? "is-handoff-to-mobile"
        : isDesktop
          ? "is-desktop"
          : "is-mobile",
    isDraggingBubble ? "is-dragging-bubble" : "",
    isDraggingTopBubble ? "is-dragging-top-bubble" : "",
  ]
    .filter(Boolean)
    .join(" ");

  // AC7: only the visible chrome lane is keyboard-focusable (dock XOR top).
  const topNavKeyboard = !hidden && isDesktop;
  const dockKeyboard = !hidden && !hideDock && !isDesktop;
  const topTabIndex = topNavKeyboard ? undefined : -1;
  const dockTabIndex = dockKeyboard ? undefined : -1;

  // Show as soon as we have measured geometry. Transitions stay duration:0 until
  // `ready` so hard-refresh layout settle snaps instead of easing downward.
  const dockBubbleMeasured =
    (bubble.visible && bubble.w > 0) || isDraggingBubble;
  const bubbleVisualOpacity = bubble.visible && dockBubbleMeasured ? 1 : 0;
  const bubbleVisualBlur = 0;
  const glowVisualOpacity = bubble.visible && dockBubbleMeasured ? 0.5 : 0;
  const bubbleVisualScale = 1;

  const dockBubbleStyle = {
    // Always use measured geometry once we have it — only the transition duration
    // is gated on ready. Gating x/w on ready reintroduced a slide on arming.
    ["--dock-bubble-x" as string]:
      bubble.w > 0 ? `${bubble.x}px` : "4.7rem",
    ["--dock-bubble-y" as string]: `${bubble.y}px`,
    ["--dock-bubble-w" as string]:
      bubble.w > 0 ? `${bubble.w}px` : `${DOCK_BUBBLE_W_REM}rem`,
    ["--dock-bubble-h" as string]:
      bubble.radius === "50%" && bubble.h > 0
        ? `${bubble.h}px`
        : `${DOCK_BUBBLE_H_REM}rem`,
    ["--dock-bubble-radius" as string]: bubble.radius,
    ["--dock-bubble-opacity" as string]: String(bubbleVisualOpacity),
    ["--dock-bubble-blur" as string]: `${bubbleVisualBlur}px`,
    ["--dock-bubble-glow-opacity" as string]: String(glowVisualOpacity),
    ["--dock-bubble-scale" as string]: String(bubbleVisualScale),
    // Instant follow while dragging / first placement; smooth snap/morph otherwise
    ["--dock-bubble-duration" as string]:
      isDraggingBubble || !bubble.ready ? "0ms" : "280ms",
    // Keep first reveal + settle snaps opaque-instant; ease only after ready.
    ["--dock-bubble-opacity-duration" as string]:
      isDraggingBubble || bubble.ready ? "70ms" : "0ms",
  } satisfies CSSProperties;

  const topBubbleMeasured =
    (topBubble.visible && topBubble.w > 0) || isDraggingTopBubble;
  const topBubbleStyle = {
    ["--top-bubble-x" as string]: `${topBubble.x}px`,
    ["--top-bubble-y" as string]: `${topBubble.y}px`,
    ["--top-bubble-w" as string]: `${topBubble.w}px`,
    ["--top-bubble-h" as string]: `${topBubble.h}px`,
    ["--top-bubble-radius" as string]: topBubble.radius,
    ["--top-bubble-opacity" as string]:
      topBubble.visible && topBubbleMeasured
        ? String(1 - utilsOverlap)
        : "0",
    ["--top-bubble-scale" as string]: String(1 - utilsOverlap * 0.4),
    ["--top-bubble-duration" as string]:
      isDraggingTopBubble || !topBubble.ready ? "0ms" : "280ms",
    ["--top-bubble-opacity-duration" as string]:
      !topBubbleMeasured || !topBubble.ready
        ? "0ms"
        : isDraggingTopBubble
          ? "80ms"
          : "220ms",
  } satisfies CSSProperties;

  return (
    <div className={rootClass} aria-hidden={hidden || undefined}>
      {/*
        Desktop / wide top nav.
        Glass + displacement MUST live on this same node as the centered
        transform (like .top-nav-mobile). A child with backdrop-filter under a
        transformed parent often samples nothing — no visible distortion.
      */}
      <nav
        ref={topBarRef}
        className="nav-test-top glass glass-strength-40 glass-blur-1 glass-saturation-150 glass-brightness-35 glass-surface"
        aria-label="Primary"
        aria-hidden={topNavKeyboard ? undefined : true}
        {...(!topNavKeyboard ? { inert: true } : {})}
        style={topBubbleStyle}
      >
        <div className="nav-test-top-bubble-active-glow" aria-hidden="true" />
        <div
          className={[
            "nav-test-top-bubble",
            isDraggingTopBubble ? "is-dragging" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-hidden="true"
        />
        <div
          className={[
            "nav-test-top-bubble-handle",
            topBubble.visible ? "is-interactive" : "",
            isDraggingTopBubble ? "is-dragging" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-hidden="true"
          onPointerDown={handleTopBubblePointerDown}
          onPointerMove={handleTopBubblePointerMove}
          onPointerUp={endTopBubbleDrag}
          onPointerCancel={endTopBubbleDrag}
        />
        <Link
          to={homeHref}
          className="nav-test-top-brand"
          aria-label="Sugar Scratch Home"
          tabIndex={topTabIndex}
          onClick={(event) => {
            if (isModifiedClick(event)) return;
            event.preventDefault();
            goHome();
          }}
        >
          <img
            src="/svg/logoSugarScratch.svg"
            alt="Sugar Scratch"
            className="nav-test-top-brand-logo"
            draggable={false}
          />
        </Link>

        <div className="nav-test-top-items" ref={topItemsRef}>
          {desktopTabs.map((tab, index) => {
            const Icon = tab.icon;
            const isActive = !packsActive && active === tab.id;
            const isDragTarget =
              isDraggingTopBubble && topDragHoverTab === tab.id;

            return (
              <div key={tab.id} className="nav-test-top-slot">
                <Link
                  ref={(node) => {
                    topTabRefs.current[index] = node;
                    topTabRefs.current.length = desktopTabs.length;
                  }}
                  to={pathForTab(tab.id, chromeAuthed)}
                  className={[
                    "nav-test-top-item",
                    tab.primary ? "is-primary" : "",
                    isActive ? "is-active" : "",
                    isDragTarget ? "is-drag-target" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={tab.label}
                  tabIndex={topTabIndex}
                  onClick={onPrimaryNavClick(tab.id)}
                >
                  <Icon
                    className="nav-test-top-icon"
                    strokeWidth={isActive || isDragTarget ? 2.1 : 1.8}
                    fill={isActive || isDragTarget ? "currentColor" : "none"}
                    fillOpacity={isActive || isDragTarget ? 0.2 : 0}
                    aria-hidden="true"
                  />
                  <span className="nav-test-top-label">{tab.label}</span>
                </Link>
              </div>
            );
          })}
        </div>

        <div className="liquid-glass-desktop-utils nav-test-top-utils">
          {authed ? (
            <div ref={topUtilsRef} className="nav-test-top-utils-hover">
              <CurrencyBalances
                coins={coins}
                diamonds={diamonds}
                onOpenStore={onOpenStore}
              />
            </div>
          ) : null}
          {onOpenSearch ? (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search"
              aria-pressed={searchActive}
              tabIndex={topTabIndex}
              className={[
                "inbox-utility-btn inbox-utility-btn--ghost relative grid size-11 shrink-0 place-items-center rounded-md border border-transparent bg-transparent text-white/55 transition hover:bg-white/[0.06] hover:text-white/85 active:scale-95",
                searchActive ? "is-active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <Search className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
            </button>
          ) : null}
          {authed && onOpenUnopenedPacks ? (
            <PacksButton
              ref={topCartRef}
              onOpen={onOpenUnopenedPacks}
              variant="ghost"
              active={packsActive || topDragHoverTab === "cart"}
              className={
                isDraggingTopBubble && topDragHoverTab === "cart"
                  ? "is-drag-target"
                  : ""
              }
            />
          ) : null}
          {chromeAuthed ? (
          <Link
            ref={(node) => {
              topProfileRef.current = node;
            }}
            to={pathForTab("profile", true)}
            className={[
              "nav-test-top-profile",
              !packsActive && active === "profile" ? "is-active" : "",
              isDraggingTopBubble && topDragHoverTab === "profile"
                ? "is-drag-target"
                : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-label="Settings"
            aria-current={
              !packsActive && active === "profile" ? "page" : undefined
            }
            tabIndex={topTabIndex}
            onClick={onPrimaryNavClick("profile")}
          >
              <User
                className="nav-test-top-profile-icon"
                strokeWidth={
                  (!packsActive && active === "profile") ||
                  topDragHoverTab === "profile"
                    ? 2.1
                    : 1.8
                }
                fill={
                  (!packsActive && active === "profile") ||
                  topDragHoverTab === "profile"
                    ? "currentColor"
                    : "none"
                }
                fillOpacity={
                  (!packsActive && active === "profile") ||
                  topDragHoverTab === "profile"
                    ? 0.2
                    : 0
                }
                aria-hidden="true"
              />
          </Link>
          ) : (
          <button
            ref={(node) => {
              topProfileRef.current = node;
            }}
            type="button"
            className={[
              "nav-test-top-profile",
              "is-login",
              !packsActive && active === "profile" ? "is-active" : "",
              isDraggingTopBubble && topDragHoverTab === "profile"
                ? "is-drag-target"
                : "",
            ]
              .filter(Boolean)
              .join(" ")}
            aria-label={guestAuthLabel}
            tabIndex={topTabIndex}
            onClick={() => selectTab("profile")}
          >
            <LoginIcon className="nav-test-top-profile-icon" />
            <span className="nav-test-top-profile-label">{guestAuthLabel}</span>
          </button>
          )}
        </div>
      </nav>

      <div
        className="nav-test-dock-wrap"
        hidden={!dockKeyboard && handoff === "none"}
        aria-hidden={dockKeyboard ? undefined : true}
        {...(!dockKeyboard ? { inert: true } : {})}
      >
        <nav className="nav-test-dock" aria-label="Mobile">
          {/*
            Glass fill — SVG mask-image from public/svg/bottomNavClip.svg
            (not clip-path) so backdrop-filter is shaped.
          */}
          <div
            className="nav-test-dock-surface"
            style={{
              maskImage: DOCK_MASK,
              WebkitMaskImage: DOCK_MASK,
            }}
            aria-hidden="true"
          />

          {/* Rim light sets — narrow 2px stroke strips at left / center / right */}
          <div className="nav-test-dock-rims" aria-hidden="true">
            <div className="top-left-rim-light">
              <div className="rim-left-a" />
              <div className="rim-left-a-b" />
            </div>

            <div className="middle-right-rim-light">
              <div className="rim-center-a" />
              <div className="rim-center-a-b" />
            </div>

            <div className="bottom-right-rim-light">
              <div className="rim-right-a" />
              <div className="rim-right-a-b" />
            </div>
          </div>

          <div
            className="nav-test-dock-items"
            ref={dockItemsRef}
            style={dockBubbleStyle}
          >
            {/* Sliding active bubble + glow twin — drag to a nearby tab (not Collection) */}
            <div className="nav-test-dock-bubble-active-glow" aria-hidden="true" />
            <div
              className={[
                "nav-test-dock-bubble",
                isDraggingBubble ? "is-dragging" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-hidden="true"
            />
            {/*
              Transparent hit target above tabs so the bubble can be grabbed.
              Visual bubble stays under Collection; this handle receives the drag.
            */}
            <div
              className={[
                "nav-test-dock-bubble-handle",
                bubble.visible ? "is-interactive" : "",
                isDraggingBubble ? "is-dragging" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              role="slider"
              aria-label="Drag navigation indicator"
              aria-valuetext={
                dragHoverTab
                  ? dockTabs.find((t) => t.id === dragHoverTab)?.label
                  : dockTabs.find((t) => t.id === active)?.label
              }
              aria-hidden={bubble.visible ? undefined : true}
              onPointerDown={handleBubblePointerDown}
              onPointerMove={handleBubblePointerMove}
              onPointerUp={endBubbleDrag}
              onPointerCancel={endBubbleDrag}
            />

            {dockTabs.map((tab, index) => {
              const Icon = tab.icon;
              const isActive = !packsActive && active === tab.id;
              const isDragTarget =
                isDraggingBubble && dragHoverTab === tab.id && !tab.primary;

              if (tab.primary) {
                return (
                  <div
                    key={tab.id}
                    ref={(node) => {
                      dockTabRefs.current[index] = node;
                    }}
                    className={[
                      "nav-test-dock-primary",
                      isActive ? "is-active" : "",
                      !chromeAuthed ? "is-guest-disabled" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <BorderGlow
                      className="nav-test-dock-primary-glow nav-test-hero-btn border-glow-always-on"
                      borderRadius={999}
                      backgroundColor="transparent"
                      glowColor="330 90 78"
                      glowRadius={21}
                      glowIntensity={1.05}
                      coneSpread={28}
                      edgeSensitivity={0}
                      fillOpacity={0.2}
                      animated={false}
                      orbit
                      orbitDuration={7}
                      colors={[...COLLECTION_GLOW_COLORS]}
                      style={CUTOUT_STYLE}
                    >
                      {chromeAuthed ? (
                      <Link
                        to={pathForTab(tab.id, true)}
                        className="nav-test-dock-primary-btn"
                        aria-current={isActive ? "page" : undefined}
                        aria-label={tab.label}
                        tabIndex={dockTabIndex}
                        onClick={onPrimaryNavClick(tab.id)}
                      >
                        <Icon
                          className="nav-test-dock-primary-icon"
                          aria-hidden="true"
                        />
                      </Link>
                      ) : (
                      <button
                        type="button"
                        className="nav-test-dock-primary-btn"
                        aria-current={isActive ? "page" : undefined}
                        aria-label={tab.label}
                        tabIndex={dockTabIndex}
                        onClick={() => selectTab(tab.id)}
                      >
                        <GuestCollectionIcon className="nav-test-dock-primary-guest-card" />
                      </button>
                      )}
                    </BorderGlow>
                    {chromeAuthed ? (
                      <span className="nav-test-dock-primary-label" aria-hidden="true">
                        {tab.label}
                      </span>
                    ) : null}
                  </div>
                );
              }

              const showInboxBadge = tab.id === "profile" && chromeAuthed;
              const itemLabel =
                showInboxBadge && inboxUnread > 0
                  ? `${tab.label}, ${inboxUnread} unread`
                  : tab.label;
              const itemClass = [
                "nav-test-dock-item",
                isActive ? "is-active" : "",
                isDragTarget ? "is-drag-target" : "",
              ]
                .filter(Boolean)
                .join(" ");
              const itemInner = (
                <>
                  <span className="nav-test-dock-icon-wrap">
                    <Icon
                      className="nav-test-dock-icon"
                      strokeWidth={isActive || isDragTarget ? 2.1 : 1.8}
                      fill={isActive || isDragTarget ? "currentColor" : "none"}
                      fillOpacity={isActive || isDragTarget ? 0.2 : 0}
                      aria-hidden="true"
                    />
                    {showInboxBadge ? (
                      <InboxUtilityBadge count={inboxUnread} tone="inbox" />
                    ) : null}
                  </span>
                  <span className="nav-test-dock-label">{tab.label}</span>
                </>
              );

              if (tab.id === "profile" && !chromeAuthed) {
                return (
                  <button
                    key={tab.id}
                    ref={(node) => {
                      dockTabRefs.current[index] = node;
                    }}
                    type="button"
                    className={itemClass}
                    aria-label={itemLabel}
                    tabIndex={dockTabIndex}
                    onClick={() => selectTab(tab.id)}
                  >
                    {itemInner}
                  </button>
                );
              }

              return (
                <Link
                  key={tab.id}
                  ref={(node) => {
                    dockTabRefs.current[index] = node;
                  }}
                  to={pathForTab(tab.id, chromeAuthed)}
                  className={itemClass}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={itemLabel}
                  tabIndex={dockTabIndex}
                  onClick={onPrimaryNavClick(tab.id)}
                >
                  {itemInner}
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
