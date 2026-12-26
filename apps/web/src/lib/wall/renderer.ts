/**
 * A small WebGL2 renderer for glazed tiles. No scene graph, no dependencies:
 * the landing page should not pay for a 3D library to draw one wall.
 *
 * It draws only when something moved. Call `invalidate()` after a change.
 */
import { buildMesh, STRIDE, type Rgb, type WallTile } from "./pattern";

const NOISE = /* glsl */ `
uniform sampler2D uNoise;
`;

const TILE_VS = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in float aE;
layout(location=3) in vec2 aC;
layout(location=4) in vec2 aS;
layout(location=5) in vec3 aCol;
layout(location=6) in vec4 aM; // raw, delay, role, flip axis
uniform mat4 uVP;
uniform float uFlip;
uniform vec4 uHover;  // cell centre, strength, radius
uniform vec4 uRipple; // origin, age, strength
uniform vec2 uGhost;  // cell whose heart is missing
uniform float uGhostOn;
out vec3 vW, vN, vCol;
out vec2 vS, vL;
out float vE, vRaw;

mat3 spin(vec3 a, float t){
  float s=sin(t), c=cos(t), o=1.-c;
  return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s,
              o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s,
              o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c);
}

void main(){
  vec3 p = vec3(aP.xy-aC, aP.z);
  vec3 n = aN;
  float dir = aS.x*6.28318;
  vec3 axis = vec3(cos(dir), sin(dir), 0.);
  // set by hand: every piece sits about a degree off true
  mat3 tilt = spin(axis, (.3+.7*aS.y)*.026);
  p = tilt*p; n = tilt*n;
  p.z += (aS.y-.5)*.028;

  // pieces are laid face down and turn over in a wave
  float d = clamp((uFlip-aM.y-aS.x*.07)/.17, 0., 1.);
  d = d*d*(3.-2.*d);
  float turn = (1.-d)*3.14159*(1.-aM.x);
  if (turn > .001) {
    mat3 f = spin(vec3(cos(aM.w), sin(aM.w), 0.), turn);
    p = f*p; n = f*n;
    p.z += sin(turn)*.9+.075*(1.-d); // face down, the bevel must clear the plaster
  }

  float near = smoothstep(uHover.w, uHover.w*.55, distance(aC, uHover.xy))*uHover.z;
  p.z += near*(.10+.30*aM.z);
  float r = distance(aC, uRipple.xy);
  float wave = exp(-pow((r-uRipple.z*15.)*.55, 2.))*uRipple.w;
  p.z += wave*.42;

  if (uGhostOn > .5 && aM.z > .9 && distance(aC, uGhost) < .1) p.z -= 50.;

  vec3 w = vec3(p.xy+aC, p.z);
  vW=w; vN=n; vCol=aCol; vS=aS; vL=aP.xy; vE=aE; vRaw=aM.x;
  gl_Position = uVP*vec4(w, 1.);
}`;

const LIGHT = /* glsl */ `
uniform vec3 uLamp, uLampCol, uAmb, uSun, uSunDir, uEye;
vec3 encode(vec3 c){ c = c/(1.+c*.22); return pow(max(c,0.), vec3(1./2.2)); }
`;

const TILE_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vW, vN, vCol;
in vec2 vS, vL;
in float vE, vRaw;
out vec4 o;
uniform float uWet;
${NOISE}
${LIGHT}

vec3 clay(vec2 p, vec3 N, vec3 L, float at){
  vec4 a = texture(uNoise, p*.13+.37);
  vec4 b = texture(uNoise, p*1.05);
  vec3 c = mix(vec3(.335,.105,.042), vec3(.545,.215,.100), a.b);
  c *= .78+.50*b.a;
  c *= 1.-.30*smoothstep(.62,.86, texture(uNoise, p*.62+.2).a);
  c *= 1.-.22*smoothstep(.70,.78, texture(uNoise, p*2.9+.6).b);
  float d = max(dot(N,L),0.);
  float s = max(dot(N,uSunDir),0.);
  return c*(uAmb+uSun*s+uLampCol*d*at);
}

void main(){
  vec3 N = normalize(vN);
  bool back = N.z < 0.;
  if (back) N = -N;
  vec3 toL = uLamp-vW;
  float dist2 = dot(toL,toL);
  vec3 L = toL/sqrt(dist2);
  float at = 1./(1.+dist2*.010);
  vec3 V = normalize(uEye-vW);
  vec4 slow = texture(uNoise, vL*.075+vS*7.);
  vec4 mid  = texture(uNoise, vL*.42+vS.yx*3.);

  if (back || vRaw > .5) {
    vec3 Nc = normalize(N+vec3(mid.rg-.5, 0.)*.55);
    o = vec4(encode(clay(vL+vS*31., Nc, L, at)), 1.);
    return;
  }

  // hand-dipped glaze: slow swell, small ripples
  vec3 Ng = normalize(N+vec3((slow.rg-.5)*.62+(mid.rg-.5)*.20, 0.)*uWet);
  float lum = dot(vCol, vec3(.3,.6,.1));
  // pooled glaze is deeper, thin glaze lets the clay warm it up
  // (whites show the swell less than deep colours do)
  float depth = mix(1., .45, smoothstep(.35,.75,lum));
  vec3 base = vCol*(.90+.20*(vS.x-.5)+depth*(.46*(slow.b-.5)+.22*(mid.b-.5)));
  base = mix(base, base*vec3(.93,1.,1.06), vS.y*.6*lum);
  float rim = 1.-smoothstep(0.,1.,vE);
  base = mix(base, base*1.28+vec3(.030,.016,.008), rim*.6);

  // chips: only some pieces, only at the edge, never as a dotted line
  float chipNoise = texture(uNoise, vL*.31+vS*13.).a;
  float chip = smoothstep(.76,.80, chipNoise+rim*.12)*step(.45, vS.x)*rim;
  float pin = smoothstep(.84,.90, texture(uNoise, vL*1.35+vS*5.).a)*.4*step(.6,vS.y);

  float d = max(dot(Ng,L),0.);
  float sd = max(dot(Ng,uSunDir),0.);
  vec3 col = base*(uAmb+uSun*sd+uLampCol*d*at);

  vec3 H = normalize(L+V);
  float nh = max(dot(Ng,H),0.);
  col += uLampCol*(pow(nh,260.)*2.1+pow(nh,34.)*.10)*at;
  vec3 Hs = normalize(uSunDir+V);
  float ns = max(dot(Ng,Hs),0.);
  col += uSun*(pow(ns,340.)*1.5+pow(ns,40.)*.06);
  // a strip of open sky above the courtyard wall
  vec3 R = reflect(-V,Ng);
  float sky = smoothstep(.02,.40,R.y+R.x*.22)*smoothstep(1.02,.60,R.y);
  float fr = .035+.45*pow(1.-max(dot(Ng,V),0.),4.);
  col += (uAmb*.9+uSun*.35)*vec3(.80,.92,1.08)*sky*fr*1.8;

  col = mix(col, clay(vL*1.6, N, L, at), clamp(chip+pin*.35,0.,1.));
  col *= mix(.62, 1., smoothstep(-.02,.055,vW.z)); // the joint keeps its shade
  o = vec4(encode(col), 1.);
}`;

const WALL_VS = /* glsl */ `#version 300 es
layout(location=0) in vec2 aP;
uniform mat4 uVP;
out vec2 vP;
void main(){ vP=aP; gl_Position=uVP*vec4(aP,-.05,1.); }`;

const WALL_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
out vec4 o;
uniform vec3 uBase;
uniform float uLampOnWall;
${NOISE}
${LIGHT}
void main(){
  vec4 a = texture(uNoise, vP*.021);
  vec4 b = texture(uNoise, vP*.11);
  vec4 c = texture(uNoise, vP*.63);
  // trowel marks: relief that only shows under raking light
  vec2 g = (a.rg-.5)*.50+(b.rg-.5)*.42+(c.rg-.5)*.18;
  vec3 N = normalize(vec3(g,1.));
  vec3 toL = uLamp-vec3(vP,0.);
  float dist2 = dot(toL,toL);
  float at = 1./(1.+dist2*.010);
  float lit = dot(N,normalize(toL))*at;
  float relief = dot(N.xy, normalize(vec2(-.6,.8)));
  vec3 col = uBase*(1.+relief*.16+(b.b-.5)*.05+(c.a-.5)*.035);
  col += uBase*uLampCol*lit*uLampOnWall;
  o = vec4(pow(max(col,0.), vec3(1./2.2)), 1.);
}`;

const LINE_VS = /* glsl */ `#version 300 es
layout(location=0) in vec2 aP;
uniform mat4 uVP;
out vec2 vP;
void main(){ vP=aP; gl_Position=uVP*vec4(aP,-.03,1.); }`;
const LINE_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP; out vec4 o;
uniform vec4 uInk; uniform vec4 uReach;
uniform sampler2D uNoise;
void main(){
  float grain = .55+.75*texture(uNoise, vP*.9).a;
  float k = smoothstep(uReach.y, uReach.x, vP.x*uReach.z);
  o = vec4(uInk.rgb, 1.)*uInk.a*grain*k;
}`;

/* ------------------------------------------------------------------- helpers */

type Mat = Float32Array;
type V3 = [number, number, number];

const multiply = (a: Mat, b: Mat): Mat => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
};

function perspective(fov: number, aspect: number, near: number, far: number): Mat {
  const t = 1 / Math.tan(fov / 2);
  return new Float32Array([
    t / aspect,
    0,
    0,
    0,
    0,
    t,
    0,
    0,
    0,
    0,
    (far + near) / (near - far),
    -1,
    0,
    0,
    (2 * far * near) / (near - far),
    0,
  ]);
}

function lookAt(eye: V3, at: V3): Mat {
  const z = norm([eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]]);
  const x = norm(crossV([0, 1, 0], z));
  const y = crossV(z, x);
  const d = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]);
}
const norm = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const crossV = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Tileable noise: rg = slope, b = height, a = second independent height. */
function noiseTexture(size = 160): Uint8Array {
  // A real PRNG: hashing the lattice index with sin() repeats visibly across tiles.
  let state = 0x9e3779b9;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const field = (octaves: number) => {
    const out = new Float32Array(size * size);
    let amp = 0.5;
    let cells = 5;
    for (let o = 0; o < octaves; o++) {
      const rnd = new Float32Array(cells * cells);
      for (let i = 0; i < rnd.length; i++) rnd[i] = random();
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * cells;
        const y0 = Math.floor(fy);
        const ty = fy - y0;
        const sy = ty * ty * (3 - 2 * ty);
        const r0 = (y0 % cells) * cells;
        const r1 = ((y0 + 1) % cells) * cells;
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * cells;
          const x0 = Math.floor(fx);
          const tx = fx - x0;
          const sx = tx * tx * (3 - 2 * tx);
          const c0 = x0 % cells;
          const c1 = (x0 + 1) % cells;
          const a = rnd[r0 + c0] + (rnd[r0 + c1] - rnd[r0 + c0]) * sx;
          const b = rnd[r1 + c0] + (rnd[r1 + c1] - rnd[r1 + c0]) * sx;
          out[y * size + x] += (a + (b - a) * sy) * amp;
        }
      }
      amp *= 0.52;
      cells *= 2;
    }
    return out;
  };
  const h = field(4);
  const g = field(5);
  const px = new Uint8Array(size * size * 4);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = h[y * size + ((x + 1) % size)] - h[y * size + ((x + size - 1) % size)];
      const dy = h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x];
      px[i * 4] = clamp(0.5 - dx * 4.2);
      px[i * 4 + 1] = clamp(0.5 - dy * 4.2);
      px[i * 4 + 2] = clamp((h[i] - 0.18) * 1.6);
      px[i * 4 + 3] = clamp((g[i] - 0.18) * 1.6);
    }
  return px;
}

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader error");
    return s;
  };
  const p = gl.createProgram()!;
  const shaders = [compile(gl.VERTEX_SHADER, vs), compile(gl.FRAGMENT_SHADER, fs)];
  for (const shader of shaders) gl.attachShader(p, shader);
  gl.linkProgram(p);
  // a shader lives as long as its program: flagged here, freed with it
  for (const shader of shaders) gl.deleteShader(shader);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link error");
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i)!.name;
    uniforms[name] = gl.getUniformLocation(p, name);
  }
  return { p, u: uniforms };
}

/* ------------------------------------------------------------------ renderer */

export interface WallMood {
  plaster: Rgb;
  ambient: Rgb;
  sun: Rgb;
  sunDir: V3;
  lamp: Rgb;
  lampOnWall: number;
  ink: readonly [number, number, number, number];
}

/** Morning in the courtyard, and the same wall under a lantern. */
export const DAY: Omit<WallMood, "plaster"> = {
  ambient: [0.5, 0.5, 0.52],
  sun: [0.62, 0.57, 0.48],
  sunDir: [-0.42, 0.52, 0.744],
  lamp: [0.95, 0.86, 0.7],
  lampOnWall: 0.1,
  ink: [0.2, 0.13, 0.09, 0.34],
};
export const NIGHT: Omit<WallMood, "plaster"> = {
  ambient: [0.075, 0.075, 0.09],
  sun: [0.03, 0.035, 0.05],
  sunDir: [-0.42, 0.52, 0.744],
  lamp: [3.3, 2.35, 1.35],
  lampOnWall: 1.15,
  ink: [0.85, 0.68, 0.46, 0.22],
};

export interface WallView {
  eye: V3;
  target: V3;
  lamp: V3;
  flip: number;
  hover?: { x: number; y: number; strength: number; radius: number };
  ripple?: { x: number; y: number; age: number; strength: number };
  ghost?: { x: number; y: number } | null;
}

export class WallRenderer {
  private gl: WebGL2RenderingContext;
  private tile: ReturnType<typeof program>;
  private wall: ReturnType<typeof program>;
  private line: ReturnType<typeof program>;
  private tileVao: WebGLVertexArrayObject;
  private tileBuf: WebGLBuffer;
  private tileIdx: WebGLBuffer;
  private wallVao: WebGLVertexArrayObject;
  private wallBuf: WebGLBuffer;
  private noise: WebGLTexture | null = null;
  private lineVao: WebGLVertexArrayObject;
  private lineBuf: WebGLBuffer;
  private indexCount = 0;
  private lineCount = 0;
  private lineReach: [number, number, number, number] = [0, 1, 1, 0];
  private vp: Mat = new Float32Array(16);
  private eye: V3 = [0, 0, 10];
  mood: WallMood;
  fov = 0.6;
  dpr = 1;

  constructor(
    private canvas: HTMLCanvasElement,
    mood: WallMood,
    { preserve = false } = {},
  ) {
    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: preserve,
    });
    if (!gl || gl.isContextLost()) throw new Error("WebGL2 is not available");
    this.gl = gl;
    this.mood = mood;
    this.tile = program(gl, TILE_VS, TILE_FS);
    this.wall = program(gl, WALL_VS, WALL_FS);
    this.line = program(gl, LINE_VS, LINE_FS);

    const tex = gl.createTexture();
    this.noise = tex;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 160, 160, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseTexture());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

    this.tileVao = gl.createVertexArray()!;
    this.tileBuf = gl.createBuffer()!;
    this.tileIdx = gl.createBuffer()!;
    gl.bindVertexArray(this.tileVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tileBuf);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.tileIdx);
    const table: [number, number, number][] = [
      [0, 3, 0],
      [1, 3, 3],
      [2, 1, 6],
      [3, 2, 7],
      [4, 2, 9],
      [5, 3, 11],
      [6, 4, 14],
    ];
    for (const [loc, size, off] of table) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE * 4, off * 4);
    }

    this.wallVao = gl.createVertexArray()!;
    this.wallBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.wallVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.wallBuf);
    const E = 160;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-E, -E, E, -E, E, E, -E, -E, E, E, -E, E]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.lineVao = gl.createVertexArray()!;
    this.lineBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.lineVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }

  setTiles(tiles: readonly WallTile[]) {
    const { vertices, indices } = buildMesh(tiles);
    const gl = this.gl;
    gl.bindVertexArray(this.tileVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tileBuf);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.indexCount = indices.length;
  }

  /** Pencil lines, fading between two x positions; `side` is -1 when mirrored. */
  setDraft(lines: Float32Array, solidAt = 0, goneAt = 1, side: 1 | -1 = 1) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    gl.bufferData(gl.ARRAY_BUFFER, lines, gl.STATIC_DRAW);
    this.lineCount = lines.length / 2;
    this.lineReach = [solidAt, goneAt, side, 0];
  }

  resize(dpr: number): boolean {
    this.dpr = dpr;
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width === w && this.canvas.height === h) return false;
    this.canvas.width = w;
    this.canvas.height = h;
    return true;
  }

  render(view: WallView) {
    const gl = this.gl;
    const m = this.mood;
    const { width, height } = this.canvas;
    this.eye = view.eye;
    this.vp = multiply(perspective(this.fov, width / Math.max(height, 1), 0.5, 220), lookAt(view.eye, view.target));
    gl.viewport(0, 0, width, height);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clearColor(m.plaster[0], m.plaster[1], m.plaster[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const light = (u: Record<string, WebGLUniformLocation | null>) => {
      gl.uniformMatrix4fv(u.uVP, false, this.vp);
      gl.uniform1i(u.uNoise, 0);
      gl.uniform3fv(u.uLamp, view.lamp);
      gl.uniform3fv(u.uLampCol, m.lamp as V3);
      if (u.uAmb) gl.uniform3fv(u.uAmb, m.ambient as V3);
      if (u.uSun) gl.uniform3fv(u.uSun, m.sun as V3);
      if (u.uSunDir) gl.uniform3fv(u.uSunDir, m.sunDir);
      if (u.uEye) gl.uniform3fv(u.uEye, view.eye);
    };

    gl.useProgram(this.wall.p);
    light(this.wall.u);
    gl.uniform3fv(this.wall.u.uBase, m.plaster as V3);
    gl.uniform1f(this.wall.u.uLampOnWall, m.lampOnWall);
    gl.bindVertexArray(this.wallVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    if (this.lineCount) {
      gl.useProgram(this.line.p);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniformMatrix4fv(this.line.u.uVP, false, this.vp);
      gl.uniform1i(this.line.u.uNoise, 0);
      const [r, g, b, a] = m.ink;
      gl.uniform4f(this.line.u.uInk, r, g, b, a);
      gl.uniform4fv(this.line.u.uReach, this.lineReach);
      gl.bindVertexArray(this.lineVao);
      gl.drawArrays(gl.LINES, 0, this.lineCount);
      gl.disable(gl.BLEND);
    }

    if (this.indexCount) {
      const { p, u } = this.tile;
      gl.useProgram(p);
      light(u);
      gl.uniform1f(u.uFlip, view.flip);
      gl.uniform1f(u.uWet, 1);
      const h = view.hover;
      gl.uniform4f(u.uHover, h?.x ?? 0, h?.y ?? 0, h?.strength ?? 0, h?.radius ?? 1);
      const k = view.ripple;
      gl.uniform4f(u.uRipple, k?.x ?? 0, k?.y ?? 0, k?.age ?? 0, k?.strength ?? 0);
      gl.uniform2f(u.uGhost, view.ghost?.x ?? 0, view.ghost?.y ?? 0);
      gl.uniform1f(u.uGhostOn, view.ghost ? 1 : 0);
      gl.bindVertexArray(this.tileVao);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
  }

  /** World point on the wall under a canvas position (CSS pixels). */
  unproject(px: number, py: number, view: Pick<WallView, "eye" | "target">): readonly [number, number] {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const t = Math.tan(this.fov / 2);
    const nx = ((px / w) * 2 - 1) * t * (w / h);
    const ny = (1 - (py / h) * 2) * t;
    const z = norm([view.eye[0] - view.target[0], view.eye[1] - view.target[1], view.eye[2] - view.target[2]]);
    const x = norm(crossV([0, 1, 0], z));
    const y = crossV(z, x);
    const d: V3 = [x[0] * nx + y[0] * ny - z[0], x[1] * nx + y[1] * ny - z[1], x[2] * nx + y[2] * ny - z[2]];
    const k = -view.eye[2] / d[2];
    return [view.eye[0] + d[0] * k, view.eye[1] + d[1] * k];
  }

  /** Canvas position (CSS pixels) of a world point, using the last frame. */
  project(x: number, y: number, z = 0): readonly [number, number] {
    const m = this.vp;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [((cx / cw + 1) / 2) * this.canvas.clientWidth, ((1 - cy / cw) / 2) * this.canvas.clientHeight];
  }

  /**
   * Gives back what this renderer made. The drawing surface itself is left alive:
   * the same canvas may be given a new renderer (React mounts effects twice while developing).
   */
  dispose() {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    gl.bindVertexArray(null);
    for (const made of [this.tile, this.wall, this.line]) gl.deleteProgram(made.p);
    for (const buffer of [this.tileBuf, this.tileIdx, this.wallBuf, this.lineBuf]) gl.deleteBuffer(buffer);
    for (const vao of [this.tileVao, this.wallVao, this.lineVao]) gl.deleteVertexArray(vao);
    gl.deleteTexture(this.noise);
  }
}
