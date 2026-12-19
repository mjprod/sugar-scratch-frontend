/**
 * Fever Mode ×N pill — neon border WebGL + metallic type.
 * Ported from fever-pill-integration.html (shader, defaults, sparks, API).
 * Callers: start / pause / reset / setMultiplier / destroy.
 */

export const FEVER_PILL_DEFAULTS = Object.freeze({
  speed: 1.85,
  glow: 1.8,
  thick: 1.2,
  spark: 2,
  pulse: 0.8,
  center: 0.92,
  fill: 0.35,
  warm: 0.2,
  stretch: 1,
  roundness: 1,
  textSize: 7.3,
});

export const FEVER_PILL_INTERNAL = Object.freeze({
  width: 320,
  height: 80,
  fps: 60,
});

export type FeverPillApi = {
  start: () => void;
  pause: () => void;
  reset: () => void;
  setMultiplier: (value: number | string) => void;
  destroy: () => void;
};

const VS = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

// Palette, bloom, streak and spark functions adapted from the approved Fever Mode shader.
const FS = `precision mediump float;uniform vec2 res;uniform float time,speed,glow,thick,spark,pulse,center,fill,warm,stretch,roundness;const float PI=3.14159265;const float TAU=6.2831853;
float gauss(float d,float w){float x=d/max(w,.001);return exp(-x*x);}float ad(float a,float b){return abs(mod(a-b+PI,TAU)-PI);}
vec3 palette(float a){float x=mod(a/TAU,1.)*6.;vec3 c0=vec3(1.,.22,.02),c1=vec3(1.,.85,.14),c2=vec3(1.,.11,.37),c3=vec3(.88,.025,.67),c4=vec3(.66,.055,1.),c5=vec3(1.,.08,.42);float f=smoothstep(0.,1.,fract(x));if(x<1.)return mix(c0,c1,f);if(x<2.)return mix(c1,c2,f);if(x<3.)return mix(c2,c3,f);if(x<4.)return mix(c3,c4,f);if(x<5.)return mix(c4,c5,f);return mix(c5,c0,f);}
float boxd(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// Map perimeter distance to a looping phase along straight edges and rounded corners.
float perimeter(vec2 p,float x,float y,float rad){vec2 a=abs(p);float sx=x-rad,sy=y-rad;vec2 q=a-vec2(sx,sy);float s;if(q.x>0.&&q.y>0.)s=sx+rad*atan(q.x,max(q.y,.0001));else if(q.x>0.||q.x>q.y)s=sx+rad*PI*.5+max(sy-a.y,0.);else s=a.x;float quarter=sx+rad*PI*.5+sy; if(p.y<0.)s=2.*quarter-s;if(p.x<0.)s=4.*quarter-s;return s/(4.*quarter)*TAU;}
void main(){vec2 p=(2.*gl_FragCoord.xy-res)/res.y;float x=3.53*stretch,y=.60,rad=y*roundness;float d=boxd(p,vec2(x,y),rad);float a=perimeter(p,x,y,rad),z=time*speed,w=.044*thick;vec3 c=mix(palette(a-z*1.7+1.2),vec3(1.,.27,.035),warm*.72);float beat=1.+pulse*.13*sin(time*5.);vec3 light=c*glow*beat*(.38*gauss(d,.135)+.52*gauss(d,.077));float band=1.-smoothstep(w*.7,w*1.35,abs(d));light+=c*band*1.05;light+=mix(c,vec3(1.,.94,.83),.42)*gauss(d+.012,.012)*.65;light+=c*gauss(d-.026*thick,.012)*.65;
float hi=0.;for(int i=0;i<3;i++){float j=float(i);float h=ad(a,z*2.3+j*2.094+.35);hi+=exp(-pow(h/(.16+j*.035),4.));}light+=vec3(1.,.94,.83)*hi*(gauss(d,.013)*1.2+glow*.42*gauss(d,.045));
light+=vec3(1.,.12,.49)*gauss(d+.095,.007)*.8;
for(int i=0;i<7;i++){float j=float(i);float ang=j*2.399+z*(.24+mod(j,3.)*.08);float px=(fract(ang/TAU)*2.-1.)*(x-.13);float py=(mod(j,2.)<.5?1.:-1.)*(y+.12+.09*sin(j*2.3));vec2 q=p-vec2(px,py);float flash=pow(.5+.5*sin(time*(2.5+mod(j,4.))+j*3.1),5.);float dot=gauss(length(q),.017);float ray=gauss(q.x,.006)*gauss(q.y,.065)+gauss(q.y,.006)*gauss(q.x,.07);light+=spark*flash*(vec3(1.,.18,.12)*gauss(length(q),.065)*.75+vec3(1.,.78,.51)*(dot+ray*.62));}
float inside=1.-smoothstep(-.025,.025,d);float base=inside*center;vec3 inner=mix(vec3(.045,.008,.031),mix(vec3(.43,.018,.11),vec3(.52,.12,.015),warm),fill*(.7+.3*sin(p.x*.6+time*.7)));vec3 bg=inner*base;vec3 rgb=1.-exp(-light*1.6);float m=max(rgb.r,max(rgb.g,rgb.b));float alpha=m+base*(1.-m);gl_FragColor=vec4(clamp(rgb+bg*(1.-m),0.,alpha),alpha);}`;

const UNIFORM_KEYS = [
  "speed",
  "glow",
  "thick",
  "spark",
  "pulse",
  "center",
  "fill",
  "warm",
  "stretch",
  "roundness",
] as const;

/**
 * Bind FeverPill WebGL to an existing root that contains a canvas +
 * `[data-fever-pill-mult]` label. Does not remove the root on destroy (React owns DOM).
 */
export function createFeverPill(root: HTMLElement): FeverPillApi {
  if (!root || typeof document === "undefined") {
    throw new TypeError("A fever-pill root is required");
  }

  const canvasNode = root.querySelector("canvas");
  const multNode = root.querySelector<HTMLElement>("[data-fever-pill-mult]");
  if (!canvasNode || typeof canvasNode.getContext !== "function") {
    throw new TypeError("A canvas is required");
  }
  if (!multNode) {
    throw new TypeError("A [data-fever-pill-mult] label is required");
  }
  // Re-bind so nested fns see non-null (tsc CFA drops outer narrowing).
  const canvas = canvasNode;
  const mult = multNode;

  const values = FEVER_PILL_DEFAULTS;
  const { width, height, fps } = FEVER_PILL_INTERNAL;

  let gl: WebGLRenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  const loc: Record<string, WebGLUniformLocation | null> = {};
  let raf = 0;
  let playing = false;
  let t = 0;
  let last = 0;
  let drawn = 0;
  let destroyed = false;
  let lost = false;

  function shader(type: number, src: string): WebGLShader {
    if (!gl) throw new Error("WebGL unavailable");
    const sh = gl.createShader(type);
    if (!sh) throw new Error("WebGL shader failed");
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const msg = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(String(msg));
    }
    return sh;
  }

  function init(): void {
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
    if (!program) throw new Error("WebGL program failed");
    const v = shader(gl.VERTEX_SHADER, VS);
    const f = shader(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(program, v);
    gl.attachShader(program, f);
    gl.linkProgram(program);
    gl.deleteShader(v);
    gl.deleteShader(f);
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
    for (const k of ["res", "time", ...UNIFORM_KEYS]) {
      loc[k] = gl.getUniformLocation(program, k);
    }
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(loc.res, width, height);
    for (const k of UNIFORM_KEYS) {
      if (loc[k] != null) gl.uniform1f(loc[k], values[k]);
    }
    draw();
  }

  function draw(): void {
    if (destroyed || lost || !gl || gl.isContextLost()) return;
    gl.uniform1f(loc.time, t % 600);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now: number): void {
    raf = 0;
    if (!playing || destroyed || lost || document.hidden) return;
    if (last) t += Math.min(0.1, (now - last) / 1000);
    last = now;
    if (now - drawn >= 1000 / fps - 1) {
      draw();
      drawn = now;
    }
    raf = requestAnimationFrame(loop);
  }

  function run(): void {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    drawn = 0;
    if (playing && !document.hidden && !destroyed && !lost) {
      raf = requestAnimationFrame(loop);
    }
  }

  function fail(e: unknown): void {
    root.classList.add("is-fallback");
    console.warn("FeverPill:", e);
  }

  function onLost(e: Event): void {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(raf);
    raf = 0;
    root.classList.add("is-fallback");
  }

  function onRestored(): void {
    if (destroyed) return;
    lost = false;
    try {
      init();
      root.classList.remove("is-fallback");
      run();
    } catch (e) {
      fail(e);
    }
  }

  function start(): void {
    if (destroyed) return;
    playing = true;
    run();
  }

  function pause(): void {
    playing = false;
    run();
  }

  function reset(): void {
    t = 0;
    draw();
  }

  function setMultiplier(value: number | string): void {
    mult.textContent = `×${String(value)}`;
  }

  function destroy(): void {
    if (destroyed) return;
    playing = false;
    destroyed = true;
    cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener("visibilitychange", run);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    if (gl && !gl.isContextLost()) {
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
    }
    gl = null;
    program = null;
    buffer = null;
  }

  document.addEventListener("visibilitychange", run);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  try {
    init();
  } catch (e) {
    fail(e);
  }

  return { start, pause, reset, setMultiplier, destroy };
}
