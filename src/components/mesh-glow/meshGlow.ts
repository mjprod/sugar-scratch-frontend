/**
 * Mesh Glow — WebGL aurora under logos / pill chrome.
 * Ported from mesh-glow-integration.html (approved colours, heights, core).
 */

export type MeshGlowApi = {
  start: () => void;
  resume: () => void;
  pause: () => void;
  reset: () => void;
  destroy: () => void;
};

export type MeshGlowColors = {
  pink?: string;
  orange?: string;
  teal?: string;
};

/** Approved defaults — do not drift from mesh-glow-integration.html. */
export const MESH_GLOW_DEFAULTS = Object.freeze({
  pink: "#ff2868",
  orange: "#ff7024",
  teal: "#ff00d0",
  intensity: 1.05,
  pinkHeight: 1.61,
  orangeHeight: 1.65,
  tealHeight: 0.48,
  spread: 1.15,
  speed: 1,
  drift: 0.2,
  edge: 0.95,
  tealMix: 0.18,
  opacity: 0.35,
  coreIntensity: 1.7,
  coreHeight: 0.1,
  coreWidth: 0.475,
  coreOffset: 0.02,
  angle: 0,
  /** Internal canvas width; height is resolution/4 → 64×16. */
  resolution: 64,
  fps: 60,
});

const VS = "attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}";

const FS = `precision mediump float;
uniform vec2 res;uniform float time,intensity,pinkHeight,orangeHeight,tealHeight,spread,drift,edge,tealMix,opacity,coreIntensity,coreHeight,coreWidth,coreOffset;uniform vec2 tilt;uniform vec3 pink,orange,teal;
void main(){vec2 uv=gl_FragCoord.xy/res; // Rotate the entire mesh in aspect-correct coordinates, not the pill or logo.
vec2 q=(uv-.5)*vec2(res.x/res.y,1.);q=vec2(tilt.x*q.x+tilt.y*q.y,-tilt.y*q.x+tilt.x*q.y);q=q/vec2(res.x/res.y,1.)+.5;
float x=q.x,y=max(0.,q.y);
float travel=fract(time*drift*.75);float p=fract(.34+travel);float o=fract(.67+travel);float w=max(.08,spread*.42);
float dp=abs(fract(x-p+.5)-.5);float dO=abs(fract(x-o+.5)-.5);
float a=1.-smoothstep(0.,w,dp);float b=1.-smoothstep(0.,w,dO);a*=a;b*=b;
float pf=1.-smoothstep(0.,max(.04,pinkHeight),y);float of=1.-smoothstep(0.,max(.04,orangeHeight),y);pf*=pf;of*=of;float base=1.-smoothstep(0.,.1,y);float ends=smoothstep(0.,.12,uv.x)*smoothstep(0.,.12,1.-uv.x);
float pa=a*pf;float ob=b*of;float f=pa+ob;vec3 c=(pink*(pa+base*edge*a)+orange*(ob+base*edge*b))/max(.001,f+base*edge*(a+b));
float t=tealMix*(1.-smoothstep(0.,max(.04,tealHeight),y))* (1.-smoothstep(.0,.8,abs(fract(x-.12-travel+.5)-.5)));
float al=clamp((f*intensity+base*edge*(a+b)+t)*opacity*ends,0.,1.);c=mix(c,teal,clamp(t/max(.001,f+t),0.,1.));// White-hot moving core, sharing the same travel phase as the colour pools.
float dc=abs(fract(x-(.505+travel+coreOffset)+.5)-.5);
float coreX=1.-smoothstep(0.,max(.015,coreWidth),dc);
float coreY=1.-smoothstep(0.,max(.015,coreHeight),y);
float hot=clamp(coreX*coreX*coreY*coreY*coreIntensity,0.,1.);
float hotAlpha=hot*opacity*ends;
float outAlpha=hotAlpha+al*(1.-hotAlpha);
vec3 premul=vec3(1.)*hotAlpha+c*al*(1.-hotAlpha);
gl_FragColor=vec4(premul,outAlpha);}`;

/**
 * Mount on a positioned, isolated, overflow-hidden parent. Keeps the layer
 * below content (z-index -1). Pauses offscreen; destroy() releases GPU.
 */
export function createMeshGlow(
  parent: HTMLElement,
  colors?: MeshGlowColors,
): MeshGlowApi {
  if (!parent || typeof document === "undefined") {
    throw new TypeError("A mesh-glow parent is required");
  }

  const s = { ...MESH_GLOW_DEFAULTS, ...colors };
  const canvas = document.createElement("canvas");
  canvas.className = "mesh-glow__layer";
  canvas.width = s.resolution;
  canvas.height = s.resolution / 4;
  canvas.setAttribute("aria-hidden", "true");
  Object.assign(canvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: "-1",
  });
  parent.prepend(canvas);

  // WebKit/Safari page-composites WebGL as premultiplied; straight-alpha
  // (premultipliedAlpha:false) paints an almost-solid slab over the pill.
  const gl = canvas.getContext("webgl", {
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
  const u: Record<string, WebGLUniformLocation | null> = {};
  let raf = 0;
  let last = 0;
  let phase = 0;
  let running = true;
  let dead = false;
  let visible = true;

  const fallback = document.createElement("div");
  fallback.className = "mesh-glow__fallback";
  Object.assign(fallback.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "-1",
    background: `radial-gradient(ellipse 65% 161% at 34% 100%,${s.pink},transparent 100%),radial-gradient(ellipse 65% 165% at 67% 100%,${s.orange},transparent 100%),radial-gradient(ellipse 55% 48% at 12% 100%,${s.teal},transparent 100%)`,
    opacity: ".35",
    display: "none",
  });
  parent.prepend(fallback);

  function shader(type: number, src: string): WebGLShader {
    if (!gl) throw new Error("WebGL unavailable");
    const sh = gl.createShader(type);
    if (!sh) throw new Error("shader alloc failed");
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const msg = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(msg || "shader compile failed");
    }
    return sh;
  }

  function init(): void {
    if (!gl) throw new Error("WebGL unavailable");
    const v = shader(gl.VERTEX_SHADER, VS);
    const f = shader(gl.FRAGMENT_SHADER, FS);
    program = gl.createProgram();
    if (!program) throw new Error("program alloc failed");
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
      "intensity",
      "pinkHeight",
      "orangeHeight",
      "tealHeight",
      "spread",
      "drift",
      "edge",
      "tealMix",
      "opacity",
      "coreIntensity",
      "coreHeight",
      "coreWidth",
      "coreOffset",
      "tilt",
      "pink",
      "orange",
      "teal",
    ] as const) {
      u[k] = gl.getUniformLocation(program, k);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.res, canvas.width, canvas.height);
    for (const k of [
      "intensity",
      "pinkHeight",
      "orangeHeight",
      "tealHeight",
      "spread",
      "drift",
      "edge",
      "tealMix",
      "opacity",
      "coreIntensity",
      "coreHeight",
      "coreWidth",
      "coreOffset",
    ] as const) {
      gl.uniform1f(u[k], s[k]);
    }
    const angle = (s.angle * Math.PI) / 180;
    gl.uniform2f(u.tilt, Math.cos(angle), Math.sin(angle));
    for (const k of ["pink", "orange", "teal"] as const) {
      const h = s[k];
      gl.uniform3f(
        u[k],
        parseInt(h.slice(1, 3), 16) / 255,
        parseInt(h.slice(3, 5), 16) / 255,
        parseInt(h.slice(5, 7), 16) / 255,
      );
    }
    fallback.style.display = "none";
    canvas.style.display = "block";
  }

  function draw(): void {
    if (dead || !gl || !program || gl.isContextLost()) return;
    gl.uniform1f(u.time, phase);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function stop(): void {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  function tick(now: number): void {
    raf = 0;
    if (!running || dead || document.hidden || !visible || !program) return;
    if (!last || now - last >= 1000 / s.fps - 1) {
      phase =
        (phase + (last ? Math.min(0.1, (now - last) / 1000) * s.speed : 0)) %
        (1 / (s.drift * 0.75));
      last = now;
      draw();
    }
    raf = requestAnimationFrame(tick);
  }

  function startLoop(): void {
    if (
      !raf &&
      running &&
      !dead &&
      !document.hidden &&
      visible &&
      program
    ) {
      raf = requestAnimationFrame(tick);
    }
  }

  function visibility(): void {
    if (document.hidden) stop();
    else startLoop();
  }

  function showFallback(): void {
    stop();
    canvas.style.display = "none";
    fallback.style.display = "block";
  }

  function lost(e: Event): void {
    e.preventDefault();
    showFallback();
    program = null;
    buffer = null;
  }

  function restored(): void {
    if (dead) return;
    try {
      init();
      draw();
      startLoop();
    } catch (err) {
      console.error(err);
      showFallback();
    }
  }

  const io =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          visible = Boolean(entries[0]?.isIntersecting);
          if (visible) startLoop();
          else stop();
        })
      : null;
  if (io) io.observe(parent);
  document.addEventListener("visibilitychange", visibility);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);

  try {
    init();
    draw();
    startLoop();
  } catch (err) {
    console.error(err);
    showFallback();
  }

  return {
    start() {
      running = true;
      startLoop();
    },
    resume() {
      running = true;
      startLoop();
    },
    pause() {
      running = false;
      stop();
    },
    reset() {
      phase = 0;
      last = 0;
      draw();
    },
    destroy() {
      if (dead) return;
      dead = true;
      stop();
      if (io) io.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      if (gl && !gl.isContextLost()) {
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
      }
      canvas.remove();
      fallback.remove();
    },
  };
}
