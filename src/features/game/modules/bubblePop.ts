/**
 * Bubble Pop — shared WebGL renderer for up to 16 independently positioned bubbles.
 * Ported from bubble-pop-production.html (shader, defaults, particles, timing).
 * One instance per game screen. Game owns placement / groups / pop triggers.
 */

export const BUBBLE_POP_COLORS = [
  "#FF0068",
  "#39E879",
  "#36A8FF",
  "#FF982D",
] as const;

/** Our match-game color slot names → Pop renderer group 1..4. */
export const BUBBLE_COLOR_TO_GROUP: Readonly<Record<string, 1 | 2 | 3 | 4>> = {
  pink: 1,
  green: 2,
  blue: 3,
  orange: 4,
  // No 5th group in the approved palette — warm fallback.
  yellow: 4,
};

/** Slot name → hex (same order as BUBBLE_POP_COLORS). */
export const BUBBLE_SLOT_HEX: Readonly<Record<string, string>> = {
  pink: BUBBLE_POP_COLORS[0],
  green: BUBBLE_POP_COLORS[1],
  blue: BUBBLE_POP_COLORS[2],
  orange: BUBBLE_POP_COLORS[3],
  yellow: BUBBLE_POP_COLORS[3],
};

export function bubbleSlotHex(color: string): string {
  return BUBBLE_SLOT_HEX[color] ?? BUBBLE_POP_COLORS[0];
}

export const BUBBLE_POP_DURATION_S = 0.5;
export const BUBBLE_POP_PARTICLES = 25;
export const BUBBLE_POP_MAX = 16;
/** Demo-preview long-edge default from the HTML (small square canvas). */
export const BUBBLE_POP_RESOLUTION = 256;
/** Demo-preview long-edge hard cap from the HTML. */
export const BUBBLE_POP_RESOLUTION_MAX = 512;
/**
 * Game stage overlay: match CSS × this DPR cap (same as garment WebGL).
 * The HTML's 256–512 cap was for a ≤512px preview; stretching that across a
 * full photo stage is what made bubbles look soft.
 */
export const BUBBLE_POP_PIXEL_RATIO_MAX = 2;
export const BUBBLE_POP_IDLE_FPS = 45;
export const BUBBLE_POP_ACTIVE_FPS = 60;

export type BubblePopItem = {
  id: string | number;
  x: number;
  y: number;
  group: 1 | 2 | 3 | 4;
};

export type BubblePopApi = {
  setBubbles: (items: BubblePopItem[]) => void;
  reset: () => void;
  setGroup: (id: string | number, group: 1 | 2 | 3 | 4) => boolean;
  pop: (id: string | number) => boolean;
  popAt: (x: number, y: number) => string | number | null;
  pause: () => void;
  resume: () => void;
  destroy: () => void;
  resize: () => void;
};

type BubblePopOptions = {
  bubbles?: BubblePopItem[];
  colors?: readonly [string, string, string, string];
  /** Demo long-edge cap (64–512). Ignored when `matchStage` is true. */
  resolution?: number;
  /**
   * Full-stage overlay mode: buffer = CSS size × min(dpr, 2).
   * Use in the game; leave off for the small HTML preview behaviour.
   */
  matchStage?: boolean;
  /** When false, canvas does not capture taps (game owns hit targets). */
  interactive?: boolean;
};

type InternalBubble = {
  id: string | number;
  x: number;
  y: number;
  t: number;
  seed: number;
  group: number;
  done?: boolean;
};

const VS = `attribute vec2 a_center;attribute float a_size;attribute float a_kind;attribute float a_age;attribute float a_seed;attribute float a_alpha;attribute float a_group;uniform float u_res;varying vec4 v;varying float groupId;void main(){gl_Position=vec4(a_center*2.0-1.0,0.,1.);gl_PointSize=a_size*u_res;v=vec4(a_kind,a_age,a_seed,a_alpha);groupId=a_group;}`;

const FS = `precision mediump float;varying vec4 v;varying float groupId;uniform vec3 u_colors[4];uniform vec4 u_style;uniform vec4 u_coreA;uniform vec4 u_coreB;uniform vec4 u_coreC;uniform float u_coreContrast;uniform vec2 u_sheen;uniform float u_outerSat;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;float edge=1.-smoothstep(.95,1.,r);vec3 col;float a;vec3 u_color=groupId<.5?u_colors[0]:groupId<1.5?u_colors[1]:groupId<2.5?u_colors[2]:u_colors[3];float outerLum=dot(u_color,vec3(.299,.587,.114));vec3 outerCol=mix(vec3(outerLum),u_color,u_outerSat);if(v.x<.5){float z=sqrt(max(0.,1.-r*r));vec3 n=vec3(p,z);float fres=pow(1.-z,2.1);float hue=.5+.5*sin(5.*p.x+4.*p.y);vec3 tint=mix(outerCol,vec3(.25,.85,1.),hue*.65);float hi=exp(-18.*dot(p-vec2(-.32,-.35),p-vec2(-.32,-.35)));float hi2=exp(-45.*dot(p-vec2(.36,.37),p-vec2(.36,.37)));float arc=exp(-pow((r-.86)*15.,2.))*(.35+.65*max(0.,-p.y));float shine=(hi+hi2*.5)*u_style.x;float interior=1.-smoothstep(max(0.,u_coreA.z-u_coreA.w),u_coreA.z,r);tint=mix(tint,outerCol,interior);col=tint*(.38+fres*.8)+vec3(shine)+vec3(.85,.95,1.)*arc*u_style.y*.65;float theta=6.2831853*(v.y-.25);vec2 dir=vec2(cos(theta),sin(theta));float sweep=smoothstep(1.-u_sheen.y,1.,dot(p/max(r,.001),dir));float sheen=sweep*max(0.,1.-abs(r-.88)*18.)*v.z*u_sheen.x;col+=vec3(.95,.98,1.)*sheen;float baseAlpha=edge*clamp(sheen*.55+(.16+fres*.68)*mix(1.,u_coreA.x,interior)+shine*.7+arc*.2,0.,1.)*u_style.z;float lum=dot(u_color,vec3(.299,.587,.114));vec3 core=mix(vec3(lum),u_color,u_coreB.y);core=max(vec3(0.),(core-.5)*u_coreContrast+.5)*u_coreB.x;vec2 lightDir=vec2(cos(u_coreB.w),sin(u_coreB.w));core*=1.-u_coreB.z*.5*(1.+dot(p,lightDir));core*=mix(1.,.35+.65*z,u_coreC.x);float glint=exp(-dot(p-vec2(-.32,-.35),p-vec2(-.32,-.35))/max(.002,u_coreC.z*u_coreC.z));core+=vec3(glint*u_coreC.y+u_coreC.w*smoothstep(.35,.9,r));float fill=interior*u_coreA.y;float styled=interior*max(fill,max(abs(u_coreB.x-1.),max(abs(u_coreB.y-1.),max(u_coreB.z,max(u_coreC.x,max(u_coreC.y,max(u_coreC.w,abs(u_coreContrast-1.))))))));col=mix(col,clamp(core,0.,1.)+vec3(shine)+vec3(sheen),clamp(styled,0.,1.));a=mix(baseAlpha,edge*u_coreA.x,fill);}else if(v.x<1.5){float core=1.-smoothstep(.15,.85,r);col=mix(u_color,vec3(1.),core);a=core*v.w;}else{float line=exp(-pow((r-.83)*18.,2.));col=mix(outerCol,vec3(1.),.55);a=line*v.w*u_style.w;}gl_FragColor=vec4(col*a,a);}`;

export function bubbleGroupForColor(color: string): 1 | 2 | 3 | 4 {
  return BUBBLE_COLOR_TO_GROUP[color] ?? 1;
}

/**
 * Create one shared bubble renderer on `canvas`.
 * Use interactive:false when the game already owns tap targets.
 */
export function createBubblePop(
  canvas: HTMLCanvasElement,
  options: BubblePopOptions = {},
): BubblePopApi {
  if (!canvas || typeof canvas.getContext !== "function") {
    throw new TypeError("A canvas is required");
  }

  const defs = {
    count: 16,
    radius: 0.0855,
    gloss: 0.7,
    rim: 0.6,
    opacity: 1,
    particles: BUBBLE_POP_PARTICLES,
    size: 0.018,
    speed: 0.54,
    gravity: 0.7,
    duration: BUBBLE_POP_DURATION_S,
    ring: 1.55,
    resolution: BUBBLE_POP_RESOLUTION,
    fps: BUBBLE_POP_ACTIVE_FPS,
    innerOpacity: 0.56,
    innerMix: 1,
    coreFill: 0.78,
    coreRadius: 1,
    coreFeather: 0.37,
    coreBrightness: 1,
    coreSaturation: 1.46,
    outerSaturation: 2,
    coreGradient: 0,
    coreAngle: 45,
    coreDepth: 0,
    coreHighlight: 0,
    coreHighlightSize: 0.35,
    coreEdgeLight: 0,
    coreContrast: 1,
    pulseAmount: 0.09,
    pulsePeriod: 1,
    idleFps: BUBBLE_POP_IDLE_FPS,
    sheen: 0.45,
    sheenInterval: 3.2,
    sheenDuration: 0.8,
    sheenWidth: 0.32,
  };
  const cfg = { ...defs };
  const defaultColors: string[] = [...BUBBLE_POP_COLORS];
  if (options.colors) {
    if (
      options.colors.length !== 4 ||
      !options.colors.every((c) => /^#[0-9a-f]{6}$/i.test(c))
    ) {
      throw new Error("Expected four hex colors");
    }
    defaultColors.splice(0, 4, ...options.colors);
  }
  if (options.resolution) {
    cfg.resolution = Math.max(
      64,
      Math.min(BUBBLE_POP_RESOLUTION_MAX, Math.round(options.resolution)),
    );
  }
  const matchStage = options.matchStage === true;

  let destroyed = false;
  let paused = false;
  let pauseTime = 0;
  let observer: IntersectionObserver | undefined;
  let ro: ResizeObserver | undefined;
  let layout: BubblePopItem[] = [];
  const completed: Array<string | number> = [];
  let gl: WebGLRenderingContext | null = null;
  let prog: WebGLProgram | null = null;
  let buf: WebGLBuffer | null = null;
  let un: Array<WebGLUniformLocation | null> = [];
  let raf = 0;
  let last = 0;
  let lost = false;
  let visible = true;
  let bubbles: InternalBubble[] = [];
  let dirty = true;
  let draws = 0;
  const max = 16 * (32 + 1 + 1);
  const data = new Float32Array(max * 8);
  let used = 0;
  const palette = new Float32Array(12);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let activeBursts = 0;

  function shader(type: number, src: string): WebGLShader {
    if (!gl) throw new Error("WebGL unavailable");
    const s = gl.createShader(type);
    if (!s) throw new Error("WebGL shader alloc failed");
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const msg = gl.getShaderInfoLog(s) || "shader compile failed";
      gl.deleteShader(s);
      throw new Error(msg);
    }
    return s;
  }

  function init() {
    gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    });
    if (!gl) throw new Error("WebGL unavailable");
    prog = gl.createProgram();
    if (!prog) throw new Error("WebGL program alloc failed");
    const a = shader(gl.VERTEX_SHADER, VS);
    const b = shader(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(prog, a);
    gl.attachShader(prog, b);
    gl.linkProgram(prog);
    gl.deleteShader(a);
    gl.deleteShader(b);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || "link failed");
    }
    gl.useProgram(prog);
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    const names = [
      "a_center",
      "a_size",
      "a_kind",
      "a_age",
      "a_seed",
      "a_alpha",
      "a_group",
    ];
    const sizes = [2, 1, 1, 1, 1, 1, 1];
    let off = 0;
    for (let i = 0; i < names.length; i++) {
      const l = gl.getAttribLocation(prog, names[i]);
      if (l >= 0) {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, sizes[i], gl.FLOAT, false, 32, off * 4);
      }
      off += sizes[i];
    }
    un = [
      "u_res",
      "u_colors[0]",
      "u_style",
      "u_coreA",
      "u_coreB",
      "u_coreC",
      "u_coreContrast",
      "u_sheen",
      "u_outerSat",
    ].map((n) => gl!.getUniformLocation(prog!, n));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    resize();
  }

  function resize() {
    if (!gl) return;
    const cssW = canvas.clientWidth || 256;
    const cssH = canvas.clientHeight || 256;
    let nextW: number;
    let nextH: number;
    if (matchStage) {
      // Sharp on phone/retina: same pixel budget policy as garment WebGL.
      const dpr = Math.min(
        BUBBLE_POP_PIXEL_RATIO_MAX,
        typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
      );
      nextW = Math.max(1, Math.round(cssW * dpr));
      nextH = Math.max(1, Math.round(cssH * dpr));
    } else {
      // Standalone HTML preview: long edge capped at cfg.resolution.
      const long = Math.max(cssW, cssH);
      const scale = long > cfg.resolution ? cfg.resolution / long : 1;
      nextW = Math.max(1, Math.round(cssW * scale));
      nextH = Math.max(1, Math.round(cssH * scale));
    }
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    invalidate();
  }

  function reset() {
    setBubbles(layout);
  }

  function add(
    x: number,
    y: number,
    s: number,
    k: number,
    t: number,
    seed: number,
    a: number,
    g: number,
  ) {
    const i = used * 8;
    data[i] = x;
    data[i + 1] = y;
    data[i + 2] = s;
    data[i + 3] = k;
    data[i + 4] = t;
    data[i + 5] = seed;
    data[i + 6] = a;
    data[i + 7] = g;
    used++;
  }

  function scale(b: InternalBubble, now: number) {
    return reduced.matches
      ? 1
      : 1 +
          cfg.pulseAmount *
            Math.sin((now * 0.0062831853) / cfg.pulsePeriod + b.seed);
  }

  function draw(now: number) {
    if (!gl || !prog || !buf) return false;
    used = 0;
    let active = 0;
    let alive = 0;
    for (const b of bubbles) {
      if (b.t < 0) {
        const phase =
          ((now / 1000 + b.seed * 0.137) % cfg.sheenInterval) /
          Math.min(cfg.sheenDuration, cfg.sheenInterval);
        const sh =
          phase < 1 && !reduced.matches ? Math.sin(Math.PI * phase) : 0;
        add(
          b.x,
          b.y,
          cfg.radius * 2 * scale(b, now),
          0,
          Math.min(phase, 1),
          sh,
          1,
          b.group,
        );
        alive++;
        continue;
      }
      const sec = (now - b.t) / 1000;
      const t = sec / cfg.duration;
      if (t >= 1) {
        if (!b.done) {
          b.done = true;
          completed.push(b.id);
        }
        continue;
      }
      active++;
      const fade = (1 - t) * (1 - t);
      add(
        b.x,
        b.y,
        cfg.radius * 2 * (1 + t * 1.5),
        2,
        t,
        0,
        fade * 0.8,
        b.group,
      );
      for (let i = 0; i < cfg.particles; i++) {
        const angle = i * 2.399963 + b.seed;
        const q = 0.5 + 0.5 * Math.sin(i * 78.233 + b.seed);
        const d = cfg.radius * 0.65 + cfg.speed * sec * (0.45 + 0.55 * q);
        add(
          b.x +
            Math.cos(angle) *
              d *
              Math.min(1, canvas.height / canvas.width),
          b.y +
            (Math.sin(angle) * d - cfg.gravity * sec * sec) *
              Math.min(1, canvas.width / canvas.height),
          cfg.size * 2 * (0.6 + q * 0.7) * (1 - t * 0.65),
          1,
          t,
          q,
          fade,
          b.group,
        );
      }
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(un[0], Math.min(canvas.width, canvas.height));
    for (let j = 0; j < 4; j++) {
      const h = defaultColors[j];
      palette[j * 3] = parseInt(h.slice(1, 3), 16) / 255;
      palette[j * 3 + 1] = parseInt(h.slice(3, 5), 16) / 255;
      palette[j * 3 + 2] = parseInt(h.slice(5, 7), 16) / 255;
    }
    gl.uniform3fv(un[1], palette);
    gl.uniform4f(un[2], cfg.gloss, cfg.rim, cfg.opacity, cfg.ring);
    gl.uniform4f(
      un[3],
      cfg.innerOpacity,
      cfg.coreFill,
      cfg.coreRadius,
      cfg.coreFeather,
    );
    gl.uniform4f(
      un[4],
      cfg.coreBrightness,
      cfg.coreSaturation,
      cfg.coreGradient,
      (cfg.coreAngle * Math.PI) / 180,
    );
    gl.uniform4f(
      un[5],
      cfg.coreDepth,
      cfg.coreHighlight,
      cfg.coreHighlightSize,
      cfg.coreEdgeLight,
    );
    gl.uniform1f(un[6], cfg.coreContrast);
    gl.uniform2f(un[7], cfg.sheen, cfg.sheenWidth);
    gl.uniform1f(un[8], cfg.outerSaturation);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, used * 8));
    if (used) gl.drawArrays(gl.POINTS, 0, used);
    draws++;
    activeBursts = active;
    return (
      active > 0 ||
      (alive > 0 &&
        (cfg.pulseAmount > 0 || cfg.sheen > 0) &&
        !reduced.matches)
    );
  }

  function invalidate() {
    if (destroyed || paused) return;
    dirty = true;
    if (!raf && !lost && visible && !document.hidden) {
      raf = requestAnimationFrame(frame);
    }
  }

  function frame(now: number) {
    raf = 0;
    if (destroyed || paused || lost || !visible || document.hidden) return;
    if (
      !dirty &&
      now - last <
        1000 / (activeBursts ? cfg.fps : Math.min(cfg.fps, cfg.idleFps)) - 1
    ) {
      raf = requestAnimationFrame(frame);
      return;
    }
    last = now;
    dirty = false;
    const again = draw(now);
    for (const id of completed.splice(0)) {
      canvas.dispatchEvent(new CustomEvent("bubblecomplete", { detail: { id } }));
    }
    if (again && !raf && !destroyed && !paused) {
      raf = requestAnimationFrame(frame);
    }
  }

  function popBubble(b: InternalBubble) {
    if (b.t < 0) {
      b.t = performance.now();
      activeBursts++;
      canvas.dispatchEvent(
        new CustomEvent("bubblepop", {
          detail: { id: b.id, group: b.group + 1 },
        }),
      );
    }
    invalidate();
  }

  function setBubbles(items: BubblePopItem[]) {
    if (destroyed) return;
    if (!Array.isArray(items) || items.length > BUBBLE_POP_MAX) {
      throw new Error("Maximum 16 bubbles");
    }
    const ids = new Set<string | number>();
    for (const item of items) {
      if (
        item.id == null ||
        ids.has(item.id) ||
        !Number.isFinite(item.x) ||
        !Number.isFinite(item.y) ||
        item.x < 0 ||
        item.x > 1 ||
        item.y < 0 ||
        item.y > 1 ||
        !Number.isInteger(item.group) ||
        item.group < 1 ||
        item.group > 4
      ) {
        throw new Error(
          "Invalid bubble: unique id, x/y in 0..1, group 1..4 required",
        );
      }
      ids.add(item.id);
    }
    layout = items.map((item) => ({ ...item }));
    const prev = new Map(bubbles.map((b) => [b.id, b]));
    // Keep mid-pop bubbles that left the layout until their burst finishes.
    const lingering = bubbles.filter(
      (b) => b.t >= 0 && !b.done && !ids.has(b.id),
    );
    bubbles = [
      ...layout.map((item) => {
        const old = prev.get(item.id);
        if (old) {
          return {
            ...old,
            x: item.x,
            y: 1 - item.y,
            group: item.group - 1,
          };
        }
        return {
          id: item.id,
          x: item.x,
          y: 1 - item.y,
          t: -1,
          seed: Math.random() * 100,
          group: item.group - 1,
        };
      }),
      ...lingering,
    ];
    // Cap: drop finished leftovers first (should already be gone), then oldest idle.
    while (bubbles.length > BUBBLE_POP_MAX) {
      const idleAt = bubbles.findIndex((b) => b.t < 0);
      if (idleAt >= 0) bubbles.splice(idleAt, 1);
      else bubbles.pop();
    }
    activeBursts = bubbles.filter((b) => b.t >= 0 && !b.done).length;
    invalidate();
  }

  function popAt(x: number, y: number) {
    if (paused || destroyed) return null;
    const now = performance.now();
    const w = canvas.width;
    const h = canvas.height;
    const m = Math.min(w, h);
    const b = bubbles.find(
      (bubble) =>
        bubble.t < 0 &&
        Math.hypot(
          (x - bubble.x) * (w / m),
          (1 - y - bubble.y) * (h / m),
        ) <=
          cfg.radius * scale(bubble, now) * 1.1,
    );
    if (!b) return null;
    popBubble(b);
    return b.id;
  }

  function pointer(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    popAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }

  function suspend() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function visibility() {
    if (document.hidden) suspend();
    else invalidate();
  }

  function onLost(e: Event) {
    e.preventDefault();
    lost = true;
    suspend();
  }

  function onRestored() {
    lost = false;
    try {
      init();
      invalidate();
    } catch (err) {
      canvas.dispatchEvent(new CustomEvent("bubbleerror", { detail: err }));
    }
  }

  function onResize() {
    if (!lost && !destroyed) resize();
  }

  function pause() {
    if (paused || destroyed) return;
    paused = true;
    pauseTime = performance.now();
    suspend();
  }

  function resume() {
    if (!paused || destroyed) return;
    const delta = performance.now() - pauseTime;
    for (const b of bubbles) {
      if (b.t >= 0 && !b.done) b.t += delta;
    }
    paused = false;
    invalidate();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    suspend();
    observer?.disconnect();
    ro?.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    reduced.removeEventListener?.("change", invalidate);
    canvas.removeEventListener("pointerdown", pointer);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    if (gl && !lost) {
      if (buf) gl.deleteBuffer(buf);
      if (prog) gl.deleteProgram(prog);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl = null;
    prog = null;
    buf = null;
  }

  init();
  setBubbles(options.bubbles || [{ id: "bubble", x: 0.5, y: 0.5, group: 1 }]);
  if (options.interactive !== false) {
    canvas.addEventListener("pointerdown", pointer);
  }
  document.addEventListener("visibilitychange", visibility);
  reduced.addEventListener?.("change", invalidate);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (!visible) suspend();
      else invalidate();
    });
    observer.observe(canvas);
  }
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(onResize);
    ro.observe(canvas);
  }

  return {
    setBubbles,
    reset,
    popAt,
    setGroup(id, group) {
      if (destroyed || !Number.isInteger(group) || group < 1 || group > 4) {
        return false;
      }
      const b = bubbles.find((bubble) => bubble.id === id && bubble.t < 0);
      if (!b) return false;
      b.group = group - 1;
      const item = layout.find((entry) => entry.id === id);
      if (item) item.group = group;
      invalidate();
      return true;
    },
    pop(id) {
      if (paused || destroyed) return false;
      const b = bubbles.find((bubble) => bubble.id === id && bubble.t < 0);
      if (!b) return false;
      popBubble(b);
      return true;
    },
    pause,
    resume,
    destroy,
    resize: onResize,
  };
}
