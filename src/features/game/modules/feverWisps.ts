/**
 * Fever Mode energy wisps — mid-viewport WebGL ribbons (50dvh @ bottom 25dvh).
 * Ported from fever-wisps-production.html (shader, colours, defaults, timing).
 * One instance per game screen. Callers: start / stop / resize / destroy.
 */

export const FEVER_WISPS_DEFAULTS = {
  color: "#ff0068",
  opacity: 1,
  brightness: 1.71,
  glow: 1.51,
  thickness: 3,
  amplitude: 1.07,
  speed: 4,
  frequency: 0.96,
  secondary: 0.68,
  highlight: 1.2,
  highlightSpeed: 1.25,
  highlightWidth: 0.18,
  height: 50,
  resolution: 384,
  fps: 60,
  rainbow: true,
  hueCycle: 2.5,
} as const;

export type FeverWispsApi = {
  start: () => void;
  stop: () => void;
  destroy: () => void;
  resize: () => void;
};

const VS =
  "attribute vec2 p; varying vec2 uv; void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}";

const FS = `precision mediump float; varying vec2 uv; uniform float flowPhase; uniform float t,opacity,brightness,glow,thickness,amplitude,speed,frequency,secondary,highlight,highlightSpeed,highlightWidth; uniform vec3 color; uniform float rainbow;
float wave(float x,float phase){return .40+amplitude*(.12*sin(x*6.283*frequency+phase)+.045*sin(x*12.566*frequency-phase*.67));}
float band(float d,float w){return exp(-abs(d)/max(w,.001));}
void main(){float x=uv.x,y=uv.y;float phase=flowPhase;float a=wave(x,phase);float b=.39+amplitude*(.115*sin(x*6.283*frequency-phase*.78+2.4)+.035*sin(x*12.566*frequency+phase));float c=a+.045*sin(x*9.+phase*1.2);float da=abs(y-a),db=abs(y-b),dc=abs(y-c);float w=.009*thickness;float packet=pow(.5+.5*cos(x*6.283-t*highlightSpeed*2.2),max(2.,1./highlightWidth));float packet2=pow(.5+.5*cos(x*6.283+t*highlightSpeed*1.65+2.1),max(2.,1./highlightWidth));float thin=band(da,w)*(.42+packet*.58)+secondary*band(db,w*.55)*(.35+.65*packet2)+secondary*.3*band(dc,w*.4);float halo=(band(da,w*6.)*.42+secondary*band(db,w*7.)*.28)*glow;float silk=band(da,w*2.5)*packet*.55+secondary*band(db,w*2.)*packet2*.42;float hot=highlight*(band(da,w*.8)*packet+secondary*band(db,w*.8)*packet2);float fade=smoothstep(0.,.035,y)*(1.-smoothstep(.75,1.,y));float alpha=clamp((thin*.8+halo+silk+hot*.45)*opacity*fade,0.,1.);vec3 rgb=mix(color,mix(vec3(1.,.91,.98),vec3(1.),rainbow),clamp(hot*.85+thin*.12,0.,1.))*brightness;rgb=clamp(rgb,0.,1.);gl_FragColor=vec4(rgb*alpha,alpha);}`;

const UNIFORM_KEYS = [
  "opacity",
  "brightness",
  "glow",
  "thickness",
  "amplitude",
  "speed",
  "frequency",
  "secondary",
  "highlight",
  "highlightSpeed",
  "highlightWidth",
] as const;

/**
 * Create one fever-wisps renderer on `canvas`.
 * Reuse across Fever activations; stop when inactive; destroy on leave.
 */
export function createFeverWisps(canvas: HTMLCanvasElement): FeverWispsApi {
  if (!canvas || typeof canvas.getContext !== "function") {
    throw new TypeError("A canvas is required");
  }

  const s = FEVER_WISPS_DEFAULTS;
  let gl: WebGLRenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  const loc: Record<string, WebGLUniformLocation | null> = {};
  let raf = 0;
  let playing = false;
  let time = 0;
  let last = 0;
  let prev = 0;
  let lost = false;
  let dead = false;
  let huePhase = 0.932;
  let flowPhase = 0;
  let observer: ResizeObserver | null = null;

  function shader(type: number, src: string): WebGLShader {
    if (!gl) throw new Error("WebGL unavailable");
    const o = gl.createShader(type);
    if (!o) throw new Error("WebGL shader failed");
    gl.shaderSource(o, src);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
      throw new Error(String(gl.getShaderInfoLog(o)));
    }
    return o;
  }

  function init(): void {
    // iOS Safari page-composites WebGL as premultiplied; straight-alpha
    // (premultipliedAlpha:false) paints an opaque slab behind the ribbons.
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
    const a = shader(gl.VERTEX_SHADER, VS);
    const b = shader(gl.FRAGMENT_SHADER, FS);
    program = gl.createProgram();
    if (!program) throw new Error("WebGL program failed");
    gl.attachShader(program, a);
    gl.attachShader(program, b);
    gl.linkProgram(program);
    gl.deleteShader(a);
    gl.deleteShader(b);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(String(gl.getProgramInfoLog(program)));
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
    for (const k of ["t", "color", "flowPhase", "rainbow", ...UNIFORM_KEYS]) {
      loc[k] = gl.getUniformLocation(program, k);
    }
    gl.clearColor(0, 0, 0, 0);
    resize();
  }

  function resize(): void {
    if (dead) return;
    canvas.style.height = `${s.height}dvh`;
    const w = s.resolution;
    const h = Math.max(
      32,
      Math.round(
        (w * canvas.clientHeight) / Math.max(1, canvas.clientWidth),
      ),
    );
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (gl && !lost) {
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  function draw(): void {
    if (!gl || !program) return;
    gl.useProgram(program);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(loc.t, time);
    for (const k of UNIFORM_KEYS) {
      // HTML quirk: speed uniform is always 1; motion comes from flowPhase.
      gl.uniform1f(loc[k], k === "speed" ? 1 : s[k]);
    }
    gl.uniform1f(loc.flowPhase, flowPhase);
    gl.uniform1f(loc.rainbow, s.rainbow ? 1 : 0);
    let r: number;
    let g: number;
    let b: number;
    const n = Number.parseInt(s.color.slice(1), 16);
    r = ((n >> 16) & 255) / 255;
    g = ((n >> 8) & 255) / 255;
    b = (n & 255) / 255;
    if (s.rainbow) {
      const h = huePhase * 6;
      const k = Math.floor(h);
      const f = h - k;
      switch (k % 6) {
        case 0:
          r = 1;
          g = f;
          b = 0;
          break;
        case 1:
          r = 1 - f;
          g = 1;
          b = 0;
          break;
        case 2:
          r = 0;
          g = 1;
          b = f;
          break;
        case 3:
          r = 0;
          g = 1 - f;
          b = 1;
          break;
        case 4:
          r = f;
          g = 0;
          b = 1;
          break;
        default:
          r = 1;
          g = 0;
          b = 1 - f;
      }
    }
    gl.uniform3f(loc.color, r, g, b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function schedule(): void {
    if (
      !raf &&
      !lost &&
      !dead &&
      typeof document !== "undefined" &&
      !document.hidden &&
      playing
    ) {
      raf = requestAnimationFrame(frame);
    }
  }

  function frame(now: number): void {
    raf = 0;
    if (
      lost ||
      dead ||
      (typeof document !== "undefined" && document.hidden) ||
      !playing
    ) {
      return;
    }
    if (!prev) prev = now;
    const dt = Math.min(0.1, (now - prev) / 1000);
    time += dt;
    flowPhase += dt * s.speed;
    huePhase = (huePhase + dt / s.hueCycle) % 1;
    prev = now;
    if (!last || now - last >= 1000 / s.fps - 1) {
      draw();
      last = now;
    }
    schedule();
  }

  function cancel(): void {
    cancelAnimationFrame(raf);
    raf = 0;
    prev = 0;
    last = 0;
  }

  function start(): void {
    if (dead || playing) return;
    playing = true;
    canvas.style.visibility = "visible";
    resize();
    schedule();
  }

  function stop(): void {
    playing = false;
    cancel();
    canvas.style.visibility = "hidden";
    if (gl && !lost) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  function visibility(): void {
    if (typeof document !== "undefined" && document.hidden) cancel();
    else schedule();
  }

  function onLost(e: Event): void {
    e.preventDefault();
    lost = true;
    cancel();
  }

  function onRestore(): void {
    if (dead) return;
    lost = false;
    init();
    schedule();
  }

  function destroy(): void {
    if (dead) return;
    stop();
    dead = true;
    observer?.disconnect();
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", visibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestore);
    if (gl && !lost) {
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
    }
    gl = null;
    program = null;
    buffer = null;
  }

  canvas.style.cssText =
    "position:absolute;bottom:25dvh;left:0;width:100%;height:50dvh;pointer-events:none;visibility:hidden;";
  init();
  observer =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(resize)
      : null;
  observer?.observe(canvas);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", visibility);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestore);

  return { start, stop, destroy, resize };
}
