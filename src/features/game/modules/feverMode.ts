/**
 * Fever Mode V8 — WebGL neon ring + bolt art.
 * Ported from fever-mode-integration.html (shader, colours, timings, defaults).
 * No autoplay / click-to-replay; callers use start / reset / miss / destroy.
 */

export const FEVER_DURATION_S = 8;
export const FEVER_OFF_AT_S = 5;

export const FEVER_DEFAULTS = {
  speed: 1.85,
  glow: 1.8,
  thick: 1.2,
  spark: 0.95,
  hud: 1.4,
  pulse: 0.8,
  center: 1,
  boltScale: 0.15,
  boltSpeed: 1.5,
  boltSpark: 1,
  boltReach: 1,
  boltGlow: 1,
  offBright: 0.85,
  offRim: 0.45,
  offHudLevel: 0.8,
  offCenter: 0.9,
  flickerStart: 3,
  strobeStart: 4,
  flickerDepth: 0.85,
  flickerRate: 1,
  flickerEndRate: 3,
} as const;

const COLORS = {
  offRing: "#56545c",
  offHud: "#424047",
  offText: "#77747d",
  offBolt: "#57565e",
} as const;

export type FeverModeState =
  | "idle"
  | "playing"
  | "missed"
  | "complete"
  | "unavailable"
  | "destroyed";

export type FeverModeApi = {
  start: () => void;
  reset: () => void;
  miss: () => void;
  destroy: () => void;
  readonly state: FeverModeState;
};

export type FeverModeEventName = "start" | "missed" | "complete" | "error";

/** Dying-neon burnout mix 0→1. Flicker @3s, strobe @4s, hard off @5s. */
export function dyingNeon(
  e: number,
  values: {
    flickerStart: number;
    strobeStart: number;
    flickerDepth: number;
    flickerRate: number;
    flickerEndRate: number;
  } = FEVER_DEFAULTS,
  offAt: number = FEVER_OFF_AT_S,
): number {
  if (e >= offAt) return 1;
  const start = values.flickerStart;
  const strobe = values.strobeStart;
  if (e <= start) return 0;
  if (e < strobe) {
    const wave = Math.sin(2 * Math.PI * (e - start) * values.flickerRate);
    return values.flickerDepth * Math.pow(Math.max(0, wave), 3) * 0.55;
  }
  return (e - strobe) * values.flickerEndRate % 1 < 0.5 ? 0 : 1;
}

function emit(name: FeverModeEventName, state: FeverModeState) {
  window.dispatchEvent(
    new CustomEvent(`fever:${name}`, { detail: { state } }),
  );
}

function hexRgb(h: string): [number, number, number] {
  return [
    parseInt(h.slice(1, 3), 16) / 255,
    parseInt(h.slice(3, 5), 16) / 255,
    parseInt(h.slice(5, 7), 16) / 255,
  ];
}

function isGamePaused(): boolean {
  return (
    typeof document !== "undefined" &&
    (Boolean(document.querySelector(".game-pause")) || document.hidden)
  );
}

const VS = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FS = `precision mediump float; uniform vec2 res; uniform float time,speed,glow,thick,spark,hud,pulse,center; uniform float burnout,offBright,offRim,offHudLevel,offCenter; uniform vec3 offRing,offHud; const float PI=3.14159265; const float TAU=6.2831853;
float gauss(float d,float w){float x=d/max(w,.001);return exp(-x*x);}
float ad(float a,float b){return abs(mod(a-b+PI,TAU)-PI);}
vec3 palette(float a){float x=mod(a/TAU,1.)*6.;vec3 c0=vec3(1.,.22,.02),c1=vec3(1.,.85,.14),c2=vec3(1.,.11,.37),c3=vec3(.88,.025,.67),c4=vec3(.66,.055,1.),c5=vec3(1.,.08,.42);float f=smoothstep(0.,1.,fract(x));if(x<1.)return mix(c0,c1,f);if(x<2.)return mix(c1,c2,f);if(x<3.)return mix(c2,c3,f);if(x<4.)return mix(c3,c4,f);if(x<5.)return mix(c4,c5,f);return mix(c5,c0,f);}
void main(){vec2 p=(2.*gl_FragCoord.xy-res)/min(res.x,res.y);float r=length(p),a=atan(p.y,p.x);float z=time*speed;float w=.036*thick;float d=r-.70;vec3 c=palette(a-z*1.7+1.2);float beat=1.+pulse*.13*sin(time*5.);vec3 light=vec3(0.);light+=c*glow*beat*(.38*gauss(d,.105)+.52*gauss(d,.064));float band=1.-smoothstep(w*.7,w*1.35,abs(d));light+=c*band*1.05;light+=mix(c,vec3(1.,.94,.83),.42)*gauss(d+.012,.009)*.65;light+=c*gauss(d-.026*thick,.009)*.65;
float hi=0.;for(int i=0;i<3;i++){float j=float(i);float h=ad(a,z*2.3+j*2.094+.35);hi+=exp(-pow(h/(.22+j*.055),4.));}light+=vec3(1.,.94,.83)*hi*(gauss(d,.009)*1.2+glow*.42*gauss(d,.035));
light+=vec3(1.,.12,.49)*gauss(r-.641,.003)*.8;light+=vec3(1.,.48,.16)*gauss(r-.790,.0025)*hud*.83;light+=vec3(.8,.10,.33)*gauss(r-.874,.002)*hud*.42;
float b=mod(a+z*.65+PI,TAU);float group=mod(b,TAU/3.);float seg=mod(group,.084);float ticks=(1.-smoothstep(.029,.036,abs(seg-.042)))*(1.-smoothstep(.58,.61,group));float tickRad=1.-smoothstep(.012,.015,abs(r-.844));light+=vec3(1.,.43,.67)*ticks*tickRad*hud;light+=vec3(1.,.08,.31)*ticks*gauss(r-.844,.025)*glow*.24*hud;
float line=1.-smoothstep(.29,.33,ad(a,-z*.65+1.));light+=vec3(1.,.84,.55)*line*gauss(r-.804,.003)*hud;
for(int i=0;i<8;i++){float j=float(i);float ang=j*2.399+z*(.32+mod(j,3.)*.1);float rad=.80+.12*fract(sin(j*17.2+2.)*4375.);vec2 q=p-vec2(cos(ang),sin(ang))*rad;float flash=pow(.5+.5*sin(time*(2.5+mod(j,4.))+j*3.1),5.);float dot=gauss(length(q),.007);float ray=gauss(q.x,.003)*gauss(q.y,.043)+gauss(q.y,.003)*gauss(q.x,.035);light+=spark*flash*(vec3(1.,.18,.12)*gauss(length(q),.039)*.75+vec3(1.,.78,.51)*(dot+ray*.62));}
float base=(1.-smoothstep(.64,.70,r))*center;vec3 bg=vec3(.045,.008,.031)*base;vec3 rgb=1.-exp(-light*1.6);float alpha=max(base,max(rgb.r,max(rgb.g,rgb.b)));vec3 premul=rgb+bg*(1.-max(rgb.r,max(rgb.g,rgb.b)));vec4 activeColor=vec4(clamp(premul,0.,alpha),alpha);
float tube=1.-smoothstep(w*.88,w*1.12,abs(d));
float shade=.58+.34*gauss(d+.009,.019)+.12*sin(a+.8);
vec3 tubeColor=clamp(offRing*offBright*shade+vec3(offRim*.24)*gauss(d+.023*thick,.005),0.,1.);
float rim=gauss(r-.641,.003)*.8;float outer=clamp(gauss(r-.790,.003)*.9+gauss(r-.874,.0025)*.6+ticks*tickRad,0.,1.)*min(offHudLevel,1.);
float darkBase=(1.-smoothstep(.64,.70,r))*offCenter;
vec4 offColor=vec4(vec3(.018,.016,.022)*darkBase,darkBase);
vec4 metal=vec4(tubeColor*tube,tube);offColor=metal+offColor*(1.-metal.a);
vec4 edges=vec4(offHud*rim*offHudLevel,rim*min(offHudLevel,1.));offColor=edges+offColor*(1.-edges.a);
vec4 outside=vec4(offHud*outer,outer);offColor=outside+offColor*(1.-outside.a);
gl_FragColor=mix(activeColor,offColor,burnout);}`;

let uidSeq = 0;

/**
 * Mount Fever Mode into `host` (transparent stage fills the host).
 * Dispatches window events: fever:start | fever:missed | fever:complete | fever:error.
 */
export function createFeverMode(host: HTMLElement): FeverModeApi {
  const values = { ...FEVER_DEFAULTS };
  const uid = `fm${++uidSeq}`;
  const boltGradId = `bolt-${uid}`;

  host.replaceChildren();
  const stage = document.createElement("div");
  stage.className = "fever-mode-stage";
  stage.innerHTML = `
<canvas class="fever-mode-canvas" width="256" height="256"></canvas>
<div class="fever-mode-art">
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="${boltGradId}" x2="0" y2="1">
        <stop stop-color="#fff7a0"/>
        <stop offset="1" stop-color="#ffb71e"/>
      </linearGradient>
    </defs>
    <g class="bolt-sparks"></g>
    <path class="bolt-shape" d="M72 3L15 60H44L32 98 87 39H60Z" fill="url(#${boltGradId})" stroke="#fff3b3" stroke-width="1.5"/>
  </svg>
  <div class="word fever">FEVER</div>
  <div class="word mode">MODE</div>
</div>
<div class="fever-mode-error" hidden></div>`;
  host.appendChild(stage);

  const canvas = stage.querySelector("canvas") as HTMLCanvasElement;
  const art = stage.querySelector(".fever-mode-art") as HTMLElement;
  const errorEl = stage.querySelector(".fever-mode-error") as HTMLElement;
  const boltShape = stage.querySelector(".bolt-shape") as SVGPathElement;
  const boltSvg = boltShape.ownerSVGElement as SVGSVGElement;
  const boltSparks = stage.querySelector(".bolt-sparks") as SVGGElement;
  const modeWord = art.querySelector(".mode") as HTMLElement;

  const particles: SVGLineElement[] = [];
  for (let i = 0; i < 10; i++) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("stroke", i % 3 === 0 ? "#fff9dc" : "#ffc34b");
    line.setAttribute("stroke-width", i % 3 === 0 ? "2.4" : "1.6");
    line.setAttribute("stroke-linecap", "round");
    boltSparks.appendChild(line);
    particles.push(line);
  }

  let t = 0;
  let burn = 0;
  let gl: WebGLRenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  const loc: Record<string, WebGLUniformLocation | null> = {};
  let raf = 0;
  let endTimer = 0;
  let startTime = 0;
  let pauseAnchor = 0;
  let state: FeverModeState = "idle";
  let lastDraw = -Infinity;
  let destroyed = false;

  function updateBolt(missed: boolean) {
    const power = missed ? 0 : 1 - burn;
    const phase = t * values.boltSpeed * Math.PI * 2;
    const scale = 1 + values.boltScale * Math.sin(phase) * power;
    boltShape.style.transform = `scale(${scale.toFixed(3)})`;
    boltSvg.style.filter = missed
      ? "none"
      : `drop-shadow(0 0 ${(6 * values.boltGlow * power * (1 + 0.3 * Math.sin(phase))).toFixed(1)}px #ff431f)`;
    boltSparks.style.display =
      power > 0 && values.boltSpark > 0 ? "" : "none";
    const origins: [number, number][] = [
      [72, 3],
      [15, 60],
      [32, 98],
      [87, 39],
      [60, 39],
    ];
    for (let i = 0; i < particles.length; i++) {
      const l = particles[i];
      const age = (t * (1.5 + (i % 3) * 0.18) + i * 0.173) % 1;
      const o = origins[i % origins.length];
      const ox = 50 + (o[0] - 50) * scale;
      const oy = 50 + (o[1] - 50) * scale;
      const a = Math.atan2(oy - 50, ox - 50) + Math.sin(i * 4.71) * 0.55;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const dist = (3 + age * 38) * values.boltReach;
      const len = (2 + 7 * (1 - age)) * values.boltReach;
      const opacity =
        Math.min(1, values.boltSpark * power) *
        (1 - age) *
        Math.min(1, age * 12);
      l.setAttribute("x1", String(ox + dx * dist));
      l.setAttribute("y1", String(oy + dy * dist));
      l.setAttribute("x2", String(ox + dx * (dist + len)));
      l.setAttribute("y2", String(oy + dy * (dist + len)));
      l.setAttribute("opacity", opacity.toFixed(3));
    }
  }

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
    program = gl.createProgram();
    if (!program) throw new Error("WebGL program alloc failed");
    const v = shader(gl.VERTEX_SHADER, VS);
    const f = shader(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(program, v);
    gl.attachShader(program, f);
    gl.linkProgram(program);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "link failed");
    }
    gl.useProgram(program);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    for (const k of [
      "res",
      "time",
      ...Object.keys(values),
      "burnout",
      "offRing",
      "offHud",
    ]) {
      loc[k] = gl.getUniformLocation(program, k);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(loc.res, canvas.width, canvas.height);
    for (const k of Object.keys(values) as (keyof typeof values)[]) {
      if (loc[k] != null) gl.uniform1f(loc[k], values[k]);
    }
    for (const k of ["offRing", "offHud"] as const) {
      const [r, g, b] = hexRgb(COLORS[k]);
      gl.uniform3f(loc[k], r, g, b);
    }
    art.style.setProperty("--offtext", COLORS.offText);
    art.style.setProperty("--offbolt", COLORS.offBolt);
  }

  function draw(e: number) {
    if (!gl || gl.isContextLost()) return;
    t = Math.min(e, FEVER_OFF_AT_S);
    burn = dyingNeon(e, values, FEVER_OFF_AT_S);
    const missed = e >= FEVER_OFF_AT_S;
    const hardOff = e >= values.strobeStart && burn >= 1;
    art.classList.toggle("missed", missed || hardOff);
    art.classList.toggle("strobe-off", hardOff && !missed);
    modeWord.textContent = missed ? "MISSED" : "MODE";
    art.style.opacity = String(missed || hardOff ? 1 : 1 - 0.65 * burn);
    art.style.filter =
      missed || hardOff
        ? "none"
        : `saturate(${1 - 0.8 * burn}) brightness(${1 - 0.55 * burn})`;
    updateBolt(missed || hardOff);
    gl.uniform1f(loc.time, t % 600);
    gl.uniform1f(loc.burnout, burn);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function cancel() {
    cancelAnimationFrame(raf);
    clearTimeout(endTimer);
    raf = 0;
    endTimer = 0;
    pauseAnchor = 0;
  }

  function scheduleComplete(elapsedAtMiss: number) {
    const remainMs = Math.max(0, (FEVER_DURATION_S - elapsedAtMiss) * 1000);
    let left = remainMs;
    let last = performance.now();
    const tick = () => {
      if (state !== "missed") return;
      const now = performance.now();
      if (!isGamePaused()) {
        left -= now - last;
        if (left <= 0) {
          state = "complete";
          emit("complete", state);
          return;
        }
      }
      last = now;
      endTimer = window.setTimeout(tick, 50);
    };
    endTimer = window.setTimeout(tick, 50);
  }

  function frame(now: number) {
    if (state !== "playing") return;
    if (isGamePaused()) {
      if (!pauseAnchor) pauseAnchor = now;
      raf = requestAnimationFrame(frame);
      return;
    }
    if (pauseAnchor) {
      startTime += now - pauseAnchor;
      pauseAnchor = 0;
    }
    const e = (now - startTime) / 1000;
    if (e >= FEVER_OFF_AT_S) {
      draw(FEVER_OFF_AT_S);
      state = "missed";
      emit("missed", state);
      // Stop continuous GPU rendering after burn-out.
      scheduleComplete(e);
      return;
    }
    if (now - lastDraw >= 1000 / 60 - 1) {
      draw(e);
      lastDraw = now;
    }
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (destroyed || !gl || gl.isContextLost()) return;
    cancel();
    state = "playing";
    startTime = performance.now();
    lastDraw = -Infinity;
    draw(0);
    raf = requestAnimationFrame(frame);
    emit("start", state);
  }

  function reset() {
    if (destroyed) return;
    cancel();
    state = "idle";
    draw(0);
  }

  function miss() {
    if (destroyed) return;
    cancel();
    state = "missed";
    draw(FEVER_OFF_AT_S);
    emit("missed", state);
  }

  function lost(e: Event) {
    e.preventDefault();
    cancel();
    state = "unavailable";
    emit("error", state);
  }

  function restored() {
    if (destroyed) return;
    try {
      init();
      reset();
    } catch (err) {
      fail(err);
    }
  }

  function fail(err: unknown) {
    state = "unavailable";
    errorEl.hidden = false;
    errorEl.textContent =
      err instanceof Error ? err.message : "Fever Mode unavailable";
    emit("error", state);
  }

  function destroy() {
    if (destroyed) return;
    cancel();
    destroyed = true;
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("webglcontextrestored", restored);
    if (gl && !gl.isContextLost()) {
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
    }
    gl = null;
    program = null;
    buffer = null;
    state = "destroyed";
    stage.remove();
  }

  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);

  try {
    init();
    reset();
  } catch (err) {
    fail(err);
  }

  return {
    start,
    reset,
    miss,
    destroy,
    get state() {
      return state;
    },
  };
}
