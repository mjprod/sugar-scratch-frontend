/**
 * Pop Coins countdown — WebGL ring + SVG lettering/reels.
 * Ported from pop-coins-integration.html (shader, typography, defaults).
 * No click-to-replay; callers use start / reset / hold / pause / resume / destroy.
 */

export const POP_COINS_DURATION_S = 8;
export const POP_COINS_FROM = 999;
export const POP_COINS_TO = 100;

export const POP_COINS_DEFAULTS = {
  progress: 100,
  arcMax: 100,
  startAngle: 14,
  thickness: 0.063,
  ringSize: 0.7,
  bloom: 1.3,
  core: 1,
  track: 0.65,
  hud: 1.4,
  outerSpeed: 0.65,
  centre: 0.4,
  pulse: 1,
  sparks: 0.95,
  streaks: 1.9,
  energySpeed: 1.4,
  duration: POP_COINS_DURATION_S,
  numberSize: 100,
  motionBlur: 0.4,
  trailLength: 5,
  trailCopies: 2,
} as const;

export type PopCoinsApi = {
  start: () => void;
  reset: () => void;
  /** Freeze digits + arc; keep energy shader time running. */
  hold: () => void;
  /** Hard stop (digits, arc, energy). */
  pause: () => void;
  resume: () => void;
  destroy: () => void;
  readonly playing: boolean;
  readonly destroyed: boolean;
};

const VS = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FS = `precision mediump float;
uniform vec2 res;uniform vec3 color;uniform float progress,arcMax,startAngle,dir,thickness,bloom,core,hud,track,centre,pulse,t,outerSpeed,ringSize,sparks,streaks,energySpeed;
const float TAU=6.2831853;const float PI=3.14159265;
float gauss(float d,float w){float x=d/max(w,.001);return exp(-x*x);}
float ad(float a,float b){return abs(mod(a-b+PI,TAU)-PI);}
float arcDistance(vec2 p,float R,float a,float len,float direction){float theta=atan(p.x,p.y);float f=mod((theta-a)*direction+TAU,TAU);float e=a+len*direction;return f<=len?abs(length(p)-R):min(length(p-R*vec2(sin(a),cos(a))),length(p-R*vec2(sin(e),cos(e))));}
void main(){vec2 p=(2.*gl_FragCoord.xy-res)/min(res.x,res.y);float r=length(p),a=atan(p.x,p.y),z=t*energySpeed,R=ringSize,w=thickness,rd=r-R;float len=TAU*arcMax*progress;float d=arcDistance(p,R,startAngle,len,dir);float enabled=smoothstep(0.,.008,len);float f=mod((a-startAngle)*dir+TAU,TAU);float onArc=1.-smoothstep(len,len+.035,f);float beat=1.+pulse*.13*sin(t*5.);vec3 hot=mix(color,vec3(1.),.84),light=vec3(0.);
light+=color*bloom*beat*(.38*gauss(d,.105)+.52*gauss(d,.064))*enabled;
float band=1.-smoothstep(w*.7,w*1.35,d);light+=color*band*1.05*enabled;light+=mix(color,vec3(1.),.42)*gauss(d,.013)*.65*core*enabled;
light+=color*gauss(rd-.026*thickness/.0432,.009)*.65*onArc*enabled;
float hi=0.;for(int i=0;i<3;i++){float j=float(i);float h=ad(a,z*2.3+j*2.094+.35);hi+=exp(-pow(h/(.22+j*.055),4.));}light+=hot*hi*(gauss(rd,.009)*1.2+bloom*.42*gauss(rd,.035))*onArc*enabled*streaks;
light+=color*gauss(r-(R-.059),.003)*.8*onArc*enabled;
light+=color*gauss(r-(R+.09),.0025)*hud*.83;light+=color*gauss(r-(R+.174),.002)*hud*.42;
float b=mod(a+z*outerSpeed+PI,TAU),group=mod(b,TAU/3.),seg=mod(group,.084);float ticks=(1.-smoothstep(.029,.036,abs(seg-.042)))*(1.-smoothstep(.58,.61,group));float tickRad=1.-smoothstep(.012,.015,abs(r-(R+.144)));light+=mix(color,vec3(1.),.38)*ticks*tickRad*hud;light+=color*ticks*gauss(r-(R+.144),.025)*bloom*.24*hud;
float trail=1.-smoothstep(.29,.33,ad(a,-z*outerSpeed+1.));light+=hot*trail*gauss(r-(R+.104),.003)*hud;
for(int i=0;i<8;i++){float j=float(i);float ang=j*2.399+z*(.32+mod(j,3.)*.1);float rad=R+.10+.12*fract(sin(j*17.2+2.)*4375.);vec2 q=p-vec2(sin(ang),cos(ang))*rad;float flash=pow(.5+.5*sin(t*(2.5+mod(j,4.))+j*3.1),5.);float dot=gauss(length(q),.007);float ray=gauss(q.x,.003)*gauss(q.y,.043)+gauss(q.y,.003)*gauss(q.x,.035);float allowed=step(mod((ang-startAngle)*dir+TAU,TAU),len)*enabled;light+=sparks*flash*allowed*(color*gauss(length(q),.039)*.75+hot*(dot+ray*.62));}
float base=(1.-smoothstep(R-.06,R,r))*centre;vec3 bg=vec3(.045,.008,.031)*base;float tr=gauss(rd,w)*track;vec3 rgb=1.-exp(-light*1.6);float peak=max(rgb.r,max(rgb.g,rgb.b));vec3 under=bg*(1.-tr);float underAlpha=tr*.75+base*(1.-tr);float alpha=peak+underAlpha*(1.-peak);gl_FragColor=vec4(clamp(rgb+under*(1.-peak),0.,alpha),alpha);}`;

/** Continuous reel value 999→100 for fraction f (1→0). Matches integration HTML. */
export function popCoinsReelValue(f: number): number {
  return 100 + 899 * Math.max(0, Math.min(1, f));
}

/** Displayed whole number (ceil), clamped to 999…100. */
export function popCoinsDigits(f: number): number {
  const value = popCoinsReelValue(f);
  return Math.min(999, Math.ceil(value - 1e-8));
}

/** Linear progress fraction for elapsed time (1 at start → 0 at end). */
export function popCoinsProgressFraction(
  elapsedSec: number,
  durationSec: number = POP_COINS_DURATION_S,
): number {
  if (durationSec <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - elapsedSec / durationSec));
}

function emit(
  name: "start" | "complete" | "error",
  detail: Record<string, unknown>,
) {
  window.dispatchEvent(new CustomEvent(`popcoins:${name}`, { detail }));
}

function isGamePaused(): boolean {
  return (
    typeof document !== "undefined" &&
    (Boolean(document.querySelector(".game-pause")) || document.hidden)
  );
}

let uidSeq = 0;

/**
 * Mount Pop Coins into `host` (transparent stage fills the host).
 * Dispatches: popcoins:start | popcoins:complete | popcoins:error.
 */
export function createPopCoins(
  host: HTMLElement,
  options?: { duration?: number },
): PopCoinsApi {
  const settings: {
    progress: number;
    arcMax: number;
    startAngle: number;
    thickness: number;
    ringSize: number;
    bloom: number;
    core: number;
    track: number;
    hud: number;
    outerSpeed: number;
    centre: number;
    pulse: number;
    sparks: number;
    streaks: number;
    energySpeed: number;
    duration: number;
    numberSize: number;
    motionBlur: number;
    trailLength: number;
    trailCopies: number;
  } = {
    ...POP_COINS_DEFAULTS,
    duration: options?.duration ?? POP_COINS_DEFAULTS.duration,
  };
  const uid = `pc${++uidSeq}`;
  const id = (name: string) => `${name}-${uid}`;

  host.replaceChildren();
  const stage = document.createElement("div");
  stage.className = "pop-coins-stage";
  stage.innerHTML = `
<canvas class="pop-coins-canvas" width="192" height="192"></canvas>
<svg class="pop-coins-art" viewBox="0 0 400 400" aria-hidden="true">
  <defs>
    <path id="${id("topArc")}" d="M 99,184 A 105,105 0 0 1 301,184"/>
    <path id="${id("subArc")}" d="M 126,190 A 77,77 0 0 1 274,190"/>
    <linearGradient id="${id("metal")}" x1="0%" x2="0%" y1="0%" y2="100%">
      <stop stop-color="#ffffff"/>
      <stop offset=".28" stop-color="#fff9fc"/>
      <stop offset=".49" stop-color="#d3c7d0"/>
      <stop offset=".51" stop-color="#a99aa8"/>
      <stop offset=".78" stop-color="#e9dfe7"/>
      <stop offset="1" stop-color="#8d7e8d"/>
    </linearGradient>
    <linearGradient id="${id("goldMetal")}" x1="0%" x2="0%" y1="0%" y2="100%">
      <stop stop-color="#ffffff"/>
      <stop offset=".24" stop-color="#fff9df"/>
      <stop offset=".48" stop-color="#ffe675"/>
      <stop offset=".52" stop-color="#ffbd24"/>
      <stop offset=".80" stop-color="#ff931a"/>
      <stop offset="1" stop-color="#e76508"/>
    </linearGradient>
  </defs>
  <g class="pop-coins-lettering" text-anchor="middle" fill="#fff7fa" font-family="Arial,Helvetica,sans-serif" font-weight="900" font-style="italic">
    <text font-size="27" letter-spacing="-.7" fill="url(#${id("metal")})" stroke="#fff4fa" stroke-width=".45" paint-order="stroke fill" style="filter:drop-shadow(0 1px 1px #180914)">
      <textPath href="#${id("topArc")}" startOffset="50%">POP COINS</textPath>
    </text>
    <text font-size="17" letter-spacing=".2" fill="url(#${id("goldMetal")})" stroke="#ffe6a1" stroke-width=".45" paint-order="stroke fill" style="filter:drop-shadow(0 0 2px #ff9800)">
      <textPath href="#${id("subArc")}" startOffset="50%">COUNTDOWN</textPath>
    </text>
    <g class="pop-coins-count" role="img" aria-label="999">
      <defs>
        <clipPath id="${id("reelWindow")}"><rect x="-100" y="-81" width="200" height="91"/></clipPath>
      </defs>
      <g class="pop-coins-reel-scale" transform="translate(200 247)" fill="url(#${id("metal")})" stroke="#fff4fa" stroke-width=".8" paint-order="stroke fill" font-size="100" style="font-variant-numeric:tabular-nums;filter:drop-shadow(0 3px 1px #372333) drop-shadow(0 0 5px #ff006855)">
        ${[0, 1, 2]
          .map((i) => {
            const x = i === 0 ? -54 : i === 1 ? 0 : 54;
            return `<g transform="translate(${x} 0)" clip-path="url(#${id("reelWindow")})">
          <g class="pop-coins-trail" data-i="${i}" pointer-events="none" visibility="hidden">
            <use class="pop-coins-ghost" data-g="1" href="#${id(`reel${i}`)}" opacity="0"/>
            <use class="pop-coins-ghost" data-g="2" href="#${id(`reel${i}`)}" opacity="0"/>
            <use class="pop-coins-ghost" data-g="3" href="#${id(`reel${i}`)}" opacity="0"/>
          </g>
          <g id="${id(`reel${i}`)}" class="pop-coins-reel" data-i="${i}">
            <text class="pop-coins-digit" data-i="${i}" x="0" y="0">9</text>
            <text class="pop-coins-next" data-i="${i}" x="0" y="-92">8</text>
          </g>
        </g>`;
          })
          .join("")}
      </g>
    </g>
  </g>
</svg>`;
  host.appendChild(stage);

  const canvas = stage.querySelector("canvas") as HTMLCanvasElement;
  const countEl = stage.querySelector(".pop-coins-count") as SVGGElement;
  const reelScale = stage.querySelector(
    ".pop-coins-reel-scale",
  ) as SVGGElement;

  type ReelNode = {
    reel: SVGGElement;
    digit: SVGTextElement;
    next: SVGTextElement;
    trail: SVGGElement;
    ghosts: SVGUseElement[];
  };

  const reelNodes: ReelNode[] = [0, 1, 2].map((i) => ({
    reel: stage.querySelector(`.pop-coins-reel[data-i="${i}"]`) as SVGGElement,
    digit: stage.querySelector(
      `.pop-coins-digit[data-i="${i}"]`,
    ) as SVGTextElement,
    next: stage.querySelector(
      `.pop-coins-next[data-i="${i}"]`,
    ) as SVGTextElement,
    trail: stage.querySelector(
      `.pop-coins-trail[data-i="${i}"]`,
    ) as SVGGElement,
    ghosts: [1, 2, 3].map(
      (j) =>
        stage.querySelector(
          `.pop-coins-trail[data-i="${i}"] .pop-coins-ghost[data-g="${j}"]`,
        ) as SVGUseElement,
    ),
  }));

  let gl: WebGLRenderingContext | null = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: "low-power",
  });
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  let vs: WebGLShader | null = null;
  let fs: WebGLShader | null = null;
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  let playing = false;
  let last = 0;
  let raf = 0;
  let origin = 0;
  let elapsed = 0;
  let t = 0;
  let ready = false;
  let destroyed = false;
  let pauseAnchor = 0;
  /** Digits/arc frozen; RAF still advances `t` for energy. */
  let holdProgress = false;

  function shader(type: number, source: string): WebGLShader {
    if (!gl) throw new Error("WebGL not supported in this browser.");
    const s = gl.createShader(type);
    if (!s) throw new Error("WebGL shader alloc failed");
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const msg = gl.getShaderInfoLog(s) || "shader compile failed";
      gl.deleteShader(s);
      throw new Error(msg);
    }
    return s;
  }

  function setup() {
    if (!gl) throw new Error("WebGL not supported in this browser.");
    program = gl.createProgram();
    if (!program) throw new Error("WebGL program alloc failed");
    vs = shader(gl.VERTEX_SHADER, VS);
    fs = shader(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "link failed");
    }
    gl.useProgram(program);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const a = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const name of [
      "res",
      "color",
      "progress",
      "arcMax",
      "startAngle",
      "dir",
      "thickness",
      "bloom",
      "core",
      "hud",
      "track",
      "centre",
      "pulse",
      "t",
      "outerSpeed",
      "ringSize",
      "sparks",
      "streaks",
      "energySpeed",
    ]) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    ready = true;
  }

  function renderReels(f: number) {
    const current = popCoinsDigits(f);
    const counting = playing && !holdProgress;
    // While counting, phase slides between ceil digits; when held/stopped, sit whole.
    const value = counting ? popCoinsReelValue(f) : current;
    const phase =
      current <= 100 || !counting
        ? 0
        : Math.max(0, Math.min(1, current - value));
    const next = Math.max(100, current - 1);
    countEl.setAttribute("aria-label", String(current));
    reelScale.setAttribute(
      "transform",
      `translate(200 247) scale(${settings.numberSize / 100})`,
    );
    for (let i = 0; i < 3; i++) {
      const place = 10 ** (2 - i);
      const a = Math.floor(current / place) % 10;
      const b = Math.floor(next / place) % 10;
      const n = reelNodes[i];
      if (n.digit.textContent !== String(a)) n.digit.textContent = String(a);
      if (n.next.textContent !== String(b)) n.next.textContent = String(b);
      n.reel.setAttribute(
        "transform",
        `translate(0 ${a === b ? 0 : phase * 92})`,
      );
      const moving =
        counting &&
        current > 100 &&
        a !== b &&
        settings.motionBlur > 0 &&
        settings.trailLength > 0;
      n.trail.setAttribute("visibility", moving ? "visible" : "hidden");
      if (moving) {
        const copies = settings.trailCopies;
        const speed = Math.min(1, 899 / (settings.duration * place * 30));
        const strength = settings.motionBlur * (0.4 + 0.6 * speed);
        const length = settings.trailLength * (0.45 + 0.55 * speed);
        for (let j = 0; j < 3; j++) {
          const ghost = n.ghosts[j];
          const active = j < copies;
          ghost.setAttribute(
            "opacity",
            active ? String(strength * (1 - (j + 0.5) / (copies + 0.5))) : "0",
          );
          if (active) {
            ghost.setAttribute(
              "transform",
              `translate(0 ${(-length * (j + 1)) / copies})`,
            );
          }
        }
      }
    }
  }

  function draw() {
    if (destroyed) return;
    const f = settings.progress / 100;
    renderReels(f);
    if (!ready || !gl || gl.isContextLost() || !program) return;
    const n = 192;
    if (canvas.width !== n) {
      canvas.width = canvas.height = n;
    }
    gl.viewport(0, 0, n, n);
    gl.useProgram(program);
    gl.uniform2f(uniforms.res, n, n);
    gl.uniform3f(uniforms.color, 1, 0, 104 / 255);
    const vals: Record<string, number> = {
      ...settings,
      progress: f,
      arcMax: settings.arcMax / 100,
      startAngle: (settings.startAngle * Math.PI) / 180,
      dir: -1,
      t,
    };
    for (const key of [
      "progress",
      "arcMax",
      "startAngle",
      "dir",
      "thickness",
      "bloom",
      "core",
      "hud",
      "track",
      "centre",
      "pulse",
      "t",
      "outerSpeed",
      "ringSize",
      "sparks",
      "streaks",
      "energySpeed",
    ]) {
      gl.uniform1f(uniforms[key], vals[key]);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function stop() {
    playing = false;
    holdProgress = false;
    cancelAnimationFrame(raf);
    raf = 0;
    pauseAnchor = 0;
  }

  function snapProgressToWholeDigit() {
    const whole = popCoinsDigits(settings.progress / 100);
    const snappedF = whole <= 100 ? 0 : (whole - 100) / 899;
    settings.progress = snappedF * 100;
    elapsed = settings.duration * (1 - snappedF);
  }

  function loop(now: number) {
    if (!playing || destroyed) return;
    if (isGamePaused()) {
      if (!pauseAnchor) pauseAnchor = now;
      raf = requestAnimationFrame(loop);
      return;
    }
    if (pauseAnchor) {
      origin += now - pauseAnchor;
      pauseAnchor = 0;
    }

    // Sets cleared / early hold — freeze digits + arc; keep energy `t` alive.
    if (holdProgress) {
      if (now - last >= 1000 / 60 - 1) {
        const dt = last > 0 ? Math.min(0.05, (now - last) / 1000) : 0;
        last = now;
        t += dt;
        draw();
      }
      raf = requestAnimationFrame(loop);
      return;
    }

    elapsed = Math.min(settings.duration, (now - origin) / 1000);
    if (now - last >= 1000 / 60 - 1 || elapsed >= settings.duration) {
      last = now;
      t = elapsed;
      settings.progress = 100 * (1 - elapsed / settings.duration);
      draw();
    }
    if (elapsed >= settings.duration) {
      playing = false;
      raf = 0;
      emit("complete", { value: 100 });
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function reset() {
    if (destroyed) return;
    stop();
    settings.progress = 100;
    t = 0;
    elapsed = 0;
    draw();
  }

  function start() {
    if (destroyed) return;
    reset();
    origin = performance.now();
    last = 0;
    playing = true;
    emit("start", { value: 999, duration: settings.duration });
    raf = requestAnimationFrame(loop);
  }

  /** Freeze digits + arc; keep the energy ring animating. */
  function hold() {
    if (destroyed) return;
    snapProgressToWholeDigit();
    holdProgress = true;
    if (!playing) {
      last = 0;
      playing = true;
      raf = requestAnimationFrame(loop);
    } else {
      draw();
    }
  }

  function pause() {
    if (destroyed) return;
    stop();
    // Round up to a whole reel number so pause never sits mid-digit.
    snapProgressToWholeDigit();
    draw();
  }

  function resume() {
    if (destroyed || settings.progress <= 0) return;
    if (playing && !holdProgress) return;
    holdProgress = false;
    origin = performance.now() - elapsed * 1000;
    last = 0;
    playing = true;
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function onVisibility() {
    if (document.hidden && playing) pause();
  }

  function onLost(e: Event) {
    e.preventDefault();
    stop();
    ready = false;
    emit("error", { message: "WebGL context lost" });
  }

  function onRestored() {
    if (destroyed) return;
    try {
      setup();
      draw();
    } catch (err) {
      emit("error", {
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  function destroy() {
    if (destroyed) return;
    stop();
    destroyed = true;
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    if (gl && !gl.isContextLost()) {
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
    }
    gl = null;
    program = null;
    buffer = null;
    vs = null;
    fs = null;
    ready = false;
    stage.remove();
  }

  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  try {
    setup();
    reset();
  } catch (err) {
    reset();
    emit("error", {
      message: err instanceof Error ? err.message : String(err),
    });
    console.error(err);
  }

  return {
    start,
    reset,
    hold,
    pause,
    resume,
    destroy,
    get playing() {
      return playing;
    },
    get destroyed() {
      return destroyed;
    },
  };
}
