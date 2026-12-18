/**
 * Gold Coin Bar — WebGL neon border + metallic amount.
 * Ported from coin-bar-integration.html (shader, defaults, sparks, API).
 * Callers: setBalance / start / pause / resume / reset / destroy.
 * Does not remove the root on destroy (React owns DOM).
 */

export const COIN_BAR_DEFAULTS = Object.freeze({
  speed: 1.75,
  bloom: 1.25,
  thickness: 1.4,
  highlight: 1.25,
  sparks: 0.85,
  sparkSize: 3.9,
  sparkSpeed: 3,
  roundness: 37,
  darkness: 0.82,
  interior: 0.32,
  width: 56,
  height: 74,
  resolution: 512,
  fps: 30,
  neonColor: "#ffb752",
  sparkColor: "#ffc058",
});

/** Temporary spark/bloom bump while points land. */
export const COIN_BAR_AWARD_PULSE = Object.freeze({
  ms: 720,
  sparks: 2.35,
  sparkSize: 1.55,
  sparkSpeed: 2.1,
  bloom: 1.4,
  highlight: 1.45,
  /** Fill leans further into the gold tint. */
  interior: 1.6,
  /** Fill a touch more opaque (0.82 → ~0.9). */
  darkness: 1.1,
});

/** Fever Mode rim — hotter bloom/sparks; palette lives in the shader. */
export const COIN_BAR_FEVER = Object.freeze({
  speed: 1.12,
  bloom: 1.55,
  highlight: 1.4,
  sparks: 1.55,
  sparkSize: 1.2,
  sparkSpeed: 1.35,
});

export type CoinBarApi = {
  setBalance: (value: number | string | bigint) => void;
  /** Burst sparks + neon for a beat when points are awarded. */
  pulseAward: () => void;
  /** Fever Mode: rainbow neon rim (fever-pill palette) on/off. */
  setFever: (active: boolean) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  destroy: () => void;
};

const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

const FS = `precision mediump float;
uniform vec2 res, size;uniform float time,speed,bloom,thickness,highlight,sparks,sparkSize,sparkSpeed,roundness,darkness,interior,fever;uniform vec3 gold,coin;
float sd(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float ring(float x,float w){return exp(-abs(x)/max(w,.1));}
float hash(float n){return fract(sin(n*71.73)*4375.13);}
vec3 palette(float a){float x=mod(a/6.2831853,1.)*6.;vec3 c0=vec3(1.,.22,.02),c1=vec3(1.,.85,.14),c2=vec3(1.,.11,.37),c3=vec3(.88,.025,.67),c4=vec3(.66,.055,1.),c5=vec3(1.,.08,.42);float f=smoothstep(0.,1.,fract(x));if(x<1.)return mix(c0,c1,f);if(x<2.)return mix(c1,c2,f);if(x<3.)return mix(c2,c3,f);if(x<4.)return mix(c3,c4,f);if(x<5.)return mix(c4,c5,f);return mix(c5,c0,f);}
void main(){vec2 p=(gl_FragCoord.xy/res-.5)*size;vec2 b=size*.5-13.;float r=min(roundness,b.y);float d=sd(p,b,r);float aa=max(size.x/res.x,.7);float inside=1.-smoothstep(-aa,aa,d);float a=atan(p.y/max(b.y,.1),p.x/max(b.x,.1));float u=fract(a/6.2831853+.5);float x=fract(u-time*speed*.18);float h=exp(-pow(min(x,1.-x)*18.,2.))+0.7*exp(-pow((x-.49)*21.,2.));float core=1.-smoothstep(thickness*.5,thickness*.5+aa,abs(d));float halo=ring(d,2.9)*.36*bloom+ring(d,6.8)*.12*bloom;float rim=core*(.66+.34*sin(u*12.+time*.7));float hot=core*h*highlight;vec3 fillBase=fever>.5?vec3(.045,.008,.031):vec3(.055,.035,.006);vec3 fillTint=fever>.5?mix(vec3(.43,.018,.11),vec3(.52,.12,.015),.2):gold*.22;vec3 rgb=mix(fillBase,fillTint,interior*(.6+.4*p.y/max(b.y,1.)));float alpha=inside*darkness;float light=clamp(rim+halo+hot,0.,1.);vec3 neon=fever>.5?mix(palette(a-time*speed*1.7+1.2),vec3(1.,.27,.035),.14):gold;vec3 lit=mix(neon,vec3(1.,.97,.76),clamp(hot*.85,0.,.95));rgb=mix(rgb,lit,light);alpha=max(alpha,light);
for(int i=0;i<8;i++){float k=float(i);float seed=hash(k+1.);float phase=fract(time*(.28+.20*seed)*sparkSpeed+hash(k+9.));float xx=(hash(k+19.)*2.-1.)*(b.x-r*.45);float side=mod(k,2.)<.5?-1.:1.;float yy=side*(b.y+phase*8.);float dist=length(p-vec2(xx+(hash(k+27.)-.5)*phase*14.,yy));float rad=sparkSize*(.55+.55*seed);float fade=sin(phase*3.14159);float dotv=(1.-smoothstep(rad,rad+aa,dist))*fade*sparks;float soft=exp(-dist/max(rad*1.8,.2))*.22*fade*sparks;float v=clamp(dotv+soft,0.,1.);vec3 sparkCol=fever>.5?mix(coin,vec3(1.,.18,.42),.55):coin;rgb=mix(rgb,sparkCol,v);alpha=max(alpha,v);}
alpha=clamp(alpha,0.,1.);gl_FragColor=vec4(rgb*alpha,alpha);}`;

const UNIFORM_KEYS = [
  "speed",
  "bloom",
  "thickness",
  "highlight",
  "sparks",
  "sparkSize",
  "sparkSpeed",
  "roundness",
  "darkness",
  "interior",
] as const;

function hexColor(hex: string): Float32Array {
  return new Float32Array([
    Number.parseInt(hex.slice(1, 3), 16) / 255,
    Number.parseInt(hex.slice(3, 5), 16) / 255,
    Number.parseInt(hex.slice(5, 7), 16) / 255,
  ]);
}

/**
 * Bind CoinBar WebGL to a root that contains `canvas` + `[data-coin-bar-amount]`.
 */
export function createCoinBar(root: HTMLElement): CoinBarApi {
  if (!root || typeof document === "undefined") {
    throw new TypeError("A coin-bar root is required");
  }
  const canvasNode = root.querySelector("canvas");
  const amountNode = root.querySelector<HTMLElement>("[data-coin-bar-amount]");
  const readout = root.querySelector<HTMLElement>("[data-coin-bar-readout]");
  if (!canvasNode || typeof canvasNode.getContext !== "function") {
    throw new TypeError("A canvas is required");
  }
  if (!amountNode) {
    throw new TypeError("A [data-coin-bar-amount] label is required");
  }
  // Re-bind so nested fns see non-null (tsc CFA drops outer narrowing).
  const canvas = canvasNode;
  const amount = amountNode;

  const settings = COIN_BAR_DEFAULTS;
  const gold = hexColor(settings.neonColor);
  const coin = hexColor(settings.sparkColor);
  const format = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

  let gl: WebGLRenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let buf: WebGLBuffer | null = null;
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  let dirty = true;
  let playing = false;
  let destroyed = false;
  let lost = false;
  let raf = 0;
  let last = 0;
  let t = 0;
  let w = 0;
  let h = 0;
  let visible = true;
  let observer: ResizeObserver | null = null;
  let io: IntersectionObserver | null = null;
  let pulseTimer = 0;
  let feverOn = false;
  let awardingPulse = false;

  function applyLook(): void {
    if (!gl || !program) return;
    const f = feverOn ? COIN_BAR_FEVER : null;
    const m = awardingPulse ? COIN_BAR_AWARD_PULSE : null;
    gl.uniform1f(uniforms.fever, feverOn ? 1 : 0);
    gl.uniform1f(
      uniforms.speed,
      settings.speed * (f?.speed ?? 1),
    );
    gl.uniform1f(
      uniforms.sparks,
      settings.sparks * (f?.sparks ?? 1) * (m?.sparks ?? 1),
    );
    gl.uniform1f(
      uniforms.sparkSize,
      settings.sparkSize * (f?.sparkSize ?? 1) * (m?.sparkSize ?? 1),
    );
    gl.uniform1f(
      uniforms.sparkSpeed,
      settings.sparkSpeed * (f?.sparkSpeed ?? 1) * (m?.sparkSpeed ?? 1),
    );
    gl.uniform1f(
      uniforms.bloom,
      settings.bloom * (f?.bloom ?? 1) * (m?.bloom ?? 1),
    );
    gl.uniform1f(
      uniforms.highlight,
      settings.highlight * (f?.highlight ?? 1) * (m?.highlight ?? 1),
    );
    gl.uniform1f(uniforms.interior, settings.interior * (m?.interior ?? 1));
    gl.uniform1f(
      uniforms.darkness,
      Math.min(1, settings.darkness * (m?.darkness ?? 1)),
    );
  }

  function compile(type: number, src: string): WebGLShader {
    if (!gl) throw new Error("WebGL unavailable");
    const s = gl.createShader(type);
    if (!s) throw new Error("WebGL shader failed");
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(s);
      gl.deleteShader(s);
      throw new Error(String(error));
    }
    return s;
  }

  function init(): void {
    // iOS Safari page-composites WebGL as premultiplied; straight-alpha
    // (premultipliedAlpha:false) paints an opaque slab behind the bar.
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
    let v: WebGLShader | null = null;
    let f: WebGLShader | null = null;
    try {
      v = compile(gl.VERTEX_SHADER, VS);
      f = compile(gl.FRAGMENT_SHADER, FS);
      program = gl.createProgram();
      if (!program) throw new Error("WebGL program failed");
      gl.attachShader(program, v);
      gl.attachShader(program, f);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(String(gl.getProgramInfoLog(program)));
      }
    } finally {
      if (v) gl.deleteShader(v);
      if (f) gl.deleteShader(f);
    }
    gl.useProgram(program);
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const k of [
      "res",
      "size",
      "time",
      ...UNIFORM_KEYS,
      "fever",
      "gold",
      "coin",
    ]) {
      uniforms[k] = gl.getUniformLocation(program, k);
    }
    for (const k of UNIFORM_KEYS) {
      gl.uniform1f(uniforms[k], settings[k]);
    }
    gl.uniform3fv(uniforms.gold, gold);
    gl.uniform3fv(uniforms.coin, coin);
    applyLook();
    gl.clearColor(0, 0, 0, 0);
    root.style.background = "";
    root.style.border = "";
    root.style.borderRadius = "";
    canvas.style.visibility = "";
  }

  function authoredScale(): number {
    // Authored HTML height is 74px; HUD may shrink (e.g. pause circle 48px).
    return Math.max(0.35, root.clientHeight / settings.height);
  }

  function fitAmount(): void {
    const scale = authoredScale();
    const base = 43 * scale;
    const target = readout ?? amount;
    target.style.fontSize = `${base}px`;
    // Leave room for left coin mark (+ fever ×N on the right when active).
    const side = 110 * scale + (feverOn ? 52 * scale : 0);
    const available = Math.max(24 * scale, root.clientWidth - side);
    if (target.offsetWidth > available) {
      target.style.fontSize = `${Math.max(12 * scale, (base * available) / target.offsetWidth)}px`;
    }
  }

  function layout(): void {
    if (destroyed) return;
    const pad = 26 * authoredScale();
    w = root.clientWidth + pad;
    h = root.clientHeight + pad;
    const rw = settings.resolution;
    const rh = Math.max(24, Math.round((rw * h) / Math.max(1, w)));
    if (canvas.width !== rw || canvas.height !== rh) {
      canvas.width = rw;
      canvas.height = rh;
    }
    fitAmount();
    dirty = true;
    wake();
  }

  function draw(): void {
    if (!gl || !program || lost || gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform2f(uniforms.size, w, h);
    gl.uniform1f(uniforms.time, t % 600);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    dirty = false;
  }

  function tick(now: number): void {
    raf = 0;
    if (destroyed || lost || document.hidden || !program || !visible) return;
    if (!last) last = now;
    const dt = now - last;
    if (playing && dt >= 1000 / settings.fps - 1) {
      t += Math.min(dt, 100) / 1000;
      last = now;
      draw();
    } else if (dirty) {
      draw();
    }
    if (playing || dirty) wake();
  }

  function wake(): void {
    if (
      !raf &&
      !destroyed &&
      !lost &&
      !document.hidden &&
      visible &&
      program &&
      (playing || dirty)
    ) {
      raf = requestAnimationFrame(tick);
    }
  }

  function cancel(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  function fallback(): void {
    cancel();
    if (gl && !gl.isContextLost()) {
      if (buf) gl.deleteBuffer(buf);
      if (program) gl.deleteProgram(program);
    }
    program = null;
    buf = null;
    canvas.style.visibility = "hidden";
    root.style.background = "#50380c";
    root.style.border = "1px solid #ffb752";
    root.style.borderRadius = "37px";
  }

  function setBalance(value: number | string | bigint): void {
    if (destroyed) return;
    let n: number;
    try {
      n = Number(typeof value === "bigint" ? value : BigInt(value));
    } catch {
      n = Number(value);
      if (!Number.isFinite(n)) n = 0;
    }
    amount.textContent = format.format(n);
    fitAmount();
  }

  function clearPulse(): void {
    if (pulseTimer) {
      window.clearTimeout(pulseTimer);
      pulseTimer = 0;
    }
  }

  function pulseAward(): void {
    if (destroyed || !gl || !program || lost) return;
    clearPulse();
    awardingPulse = true;
    applyLook();
    dirty = true;
    if (!playing) start();
    else wake();
    pulseTimer = window.setTimeout(() => {
      pulseTimer = 0;
      awardingPulse = false;
      if (destroyed || !gl || !program || lost) return;
      applyLook();
      dirty = true;
      wake();
    }, COIN_BAR_AWARD_PULSE.ms);
  }

  function setFever(active: boolean): void {
    if (destroyed) return;
    feverOn = !!active;
    root.classList.toggle("is-fever", feverOn);
    if (!gl || !program || lost) {
      fitAmount();
      return;
    }
    applyLook();
    fitAmount();
    dirty = true;
    if (!playing) start();
    else wake();
  }

  function visibility(): void {
    cancel();
    if (!document.hidden) {
      dirty = true;
      wake();
    }
  }

  function contextLost(e: Event): void {
    e.preventDefault();
    lost = true;
    cancel();
    program = null;
    buf = null;
  }

  function restored(): void {
    if (destroyed) return;
    lost = false;
    try {
      init();
      layout();
    } catch (e) {
      fallback();
      console.warn("CoinBar:", e);
    }
  }

  function start(): void {
    if (destroyed) return;
    playing = true;
    last = 0;
    wake();
  }

  function pause(): void {
    playing = false;
    cancel();
  }

  function resume(): void {
    start();
  }

  function reset(): void {
    if (destroyed) return;
    t = 0;
    last = 0;
    setFever(false);
    setBalance(0);
    dirty = true;
    wake();
  }

  function destroy(): void {
    if (destroyed) return;
    destroyed = true;
    playing = false;
    clearPulse();
    cancel();
    observer?.disconnect();
    io?.disconnect();
    window.removeEventListener("resize", layout);
    document.removeEventListener("visibilitychange", visibility);
    canvas.removeEventListener("webglcontextlost", contextLost);
    canvas.removeEventListener("webglcontextrestored", restored);
    if (gl && !gl.isContextLost()) {
      if (buf) gl.deleteBuffer(buf);
      if (program) gl.deleteProgram(program);
    }
    gl = null;
    program = null;
    buf = null;
  }

  document.addEventListener("visibilitychange", visibility);
  canvas.addEventListener("webglcontextlost", contextLost);
  canvas.addEventListener("webglcontextrestored", restored);

  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(layout);
    observer.observe(root);
  } else {
    window.addEventListener("resize", layout);
  }

  if (typeof IntersectionObserver !== "undefined") {
    io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
        if (visible) {
          dirty = true;
          wake();
        } else {
          cancel();
        }
      },
      { threshold: 0 },
    );
    io.observe(root);
  }

  try {
    init();
    layout();
  } catch (e) {
    fallback();
    console.warn("CoinBar:", e);
  }

  return {
    setBalance,
    pulseAward,
    setFever,
    start,
    pause,
    resume,
    reset,
    destroy,
  };
}
