/**
 * The application's wall under a film camera.
 *
 * Each frame is the sum of several exposures taken while the shutter is open. Between two of them the pieces move on,
 * the lens and the lantern shift by a hair: what comes out has motion blur, soft focus and soft shadows, as light
 * through a lens has. It is slow for an application and quick enough for a film, on an ordinary graphics card.
 */
import { buildMesh, type Rgb, STRIDE, type WallTile } from "@/lib/wall/pattern";
import type { WallMood } from "@/lib/wall/renderer";
import { ADD_FS, DEVELOP_FS, LINE_FS, SCREEN_VS, TILE_FS, TILE_VS, WALL_FS, WALL_VS } from "./shaders";

type V3 = readonly [number, number, number];
type Mat = Float32Array;

/** Everything that can change from one moment to the next. */
export interface Moment {
  eye: V3;
  aim: V3;
  /** height of the picture, in radians */
  view: number;
  /** opening of the lens in units of the wall: 0 keeps everything sharp */
  lens: number;
  /** the light of the application's own wall: DAY, or NIGHT */
  mood: Omit<WallMood, "plaster">;
  lamp: V3;
  /** how strongly the lamp burns: 1 is the application's own */
  power: number;
  exposure: number;
  /** darkness of the corners, 0 to 1 */
  edge: number;
  /** strength of the pencil lines */
  ink: number;
  /** seconds since the first piece came loose; negative while the wall is whole */
  fall: number;
  spread: number;
  /** pieces that move on their own: each has its place and its turn */
  props: { mesh: string; at: V3; turn: number; axis: V3; size: number }[];
}

interface Mesh {
  vao: WebGLVertexArrayObject;
  count: number;
}
type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

const norm = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function multiply(a: Mat, b: Mat): Mat {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

/** The camera as a matrix, moved on its lens by `shift` and by less than a pixel for smooth edges. */
function through(m: Moment, aspect: number, shift: readonly [number, number], jitter: readonly [number, number]): Mat {
  const z = norm([m.eye[0] - m.aim[0], m.eye[1] - m.aim[1], m.eye[2] - m.aim[2]]);
  const x = norm(cross([0, 1, 0], z));
  const y = cross(z, x);
  const eye: V3 = [0, 1, 2].map((i) => m.eye[i] + x[i] * shift[0] + y[i] * shift[1]) as unknown as V3;
  const far = Math.hypot(m.eye[0] - m.aim[0], m.eye[1] - m.aim[1], m.eye[2] - m.aim[2]);
  const dot = (a: V3) => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2]);
  const see = new Float32Array([
    x[0],
    y[0],
    z[0],
    0,
    x[1],
    y[1],
    z[1],
    0,
    x[2],
    y[2],
    z[2],
    0,
    dot(x),
    dot(y),
    dot(z),
    1,
  ]);
  const t = 1 / Math.tan(m.view / 2);
  const [near, back] = [0.3, 260];
  // the picture is sheared back, so that what lies at the distance of the aim stays in place: the plane of focus
  const sx = (-shift[0] / far) * (t / aspect) - jitter[0];
  const sy = (-shift[1] / far) * t - jitter[1];
  const lens = new Float32Array(16);
  lens.set([
    t / aspect,
    0,
    0,
    0,
    0,
    t,
    0,
    0,
    sx,
    sy,
    (back + near) / (near - back),
    -1,
    0,
    0,
    (2 * back * near) / (near - back),
    0,
  ]);
  return multiply(lens, see);
}

/** Where a place of the wall is in the picture, and how many pixels one unit of the wall takes there. */
export function onScreen(m: Moment, [x, y, z]: V3, width: number, height: number) {
  const see = through(m, width / height, [0, 0], [0, 0]);
  const [px, py, , w] = [0, 1, 2, 3].map((r) => see[r] * x + see[4 + r] * y + see[8 + r] * z + see[12 + r]);
  return {
    x: ((px / w + 1) / 2) * width,
    y: ((1 - py / w) / 2) * height,
    unit: height / (2 * Math.tan(m.view / 2) * w),
  };
}

function placed(at: V3, axis: V3, turn: number, size: number): Mat {
  const [x, y, z] = norm(axis);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const o = 1 - c;
  const k = size;
  return new Float32Array([
    ...[(o * x * x + c) * k, (o * x * y + z * s) * k, (o * z * x - y * s) * k, 0],
    ...[(o * x * y - z * s) * k, (o * y * y + c) * k, (o * y * z + x * s) * k, 0],
    ...[(o * z * x + y * s) * k, (o * y * z - x * s) * k, (o * z * z + c) * k, 0],
    ...[at[0], at[1], at[2], 1],
  ]);
}
const STILL = placed([0, 0, 0], [1, 0, 0], 0, 1);

/** Points spread evenly over a disc, the same ones for every frame: a still camera gives a still picture. */
const disc = (i: number, n: number): readonly [number, number] => {
  const r = Math.sqrt((i + 0.5) / n);
  const a = i * 2.399963;
  return [r * Math.cos(a), r * Math.sin(a)];
};
/** Halton's sequence: steps through the shutter and the pixel without ever making a pattern. */
const halton = (i: number, base: number) => {
  let [f, r, n] = [1, 0, i + 1];
  while (n > 0) {
    f /= base;
    r += f * (n % base);
    n = Math.floor(n / base);
  }
  return r;
};

/** Tileable noise: rg = slope, b = height, a = second independent height. The application's own recipe. */
function noise(size = 160): Uint8Array {
  let state = 0x9e3779b9;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const field = (octaves: number) => {
    const out = new Float32Array(size * size);
    for (let o = 0, share = 0.5, cells = 5; o < octaves; o++, share *= 0.52, cells *= 2) {
      const lattice = Float32Array.from({ length: cells * cells }, random);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const [fx, fy] = [(x / size) * cells, (y / size) * cells];
          const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
          const at = (i: number, j: number) => lattice[((y0 + j) % cells) * cells + ((x0 + i) % cells)];
          const [sx, sy] = [smooth(fx - x0), smooth(fy - y0)];
          const top = at(0, 0) + (at(1, 0) - at(0, 0)) * sx;
          const low = at(0, 1) + (at(1, 1) - at(0, 1)) * sx;
          out[y * size + x] += (top + (low - top) * sy) * share;
        }
    }
    return out;
  };
  const [h, g] = [field(4), field(5)];
  const px = new Uint8Array(size * size * 4);
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = h[y * size + ((x + 1) % size)] - h[y * size + ((x + size - 1) % size)];
      const dy = h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x];
      px.set([byte(0.5 - dx * 4.2), byte(0.5 - dy * 4.2), byte((h[i] - 0.18) * 1.6), byte((g[i] - 0.18) * 1.6)], i * 4);
    }
  return px;
}

export class FilmWall {
  private gl: WebGL2RenderingContext;
  private meshes = new Map<string, Mesh>();
  private lines: Mesh | null = null;
  private plane: Mesh;
  private tile: Program;
  private wall: Program;
  private line: Program;
  private add: Program;
  private develop: Program;
  private frame: { fbo: WebGLFramebuffer; texture: WebGLTexture };
  private sum: { fbo: WebGLFramebuffer; texture: WebGLTexture };
  private noise: WebGLTexture;

  constructor(
    private canvas: HTMLCanvasElement,
    private plaster: Rgb,
  ) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("this browser cannot draw the wall");
    this.gl = gl;
    this.tile = this.program(TILE_VS, TILE_FS);
    this.wall = this.program(WALL_VS, WALL_FS);
    this.line = this.program(WALL_VS, LINE_FS);
    this.add = this.program(SCREEN_VS, ADD_FS);
    this.develop = this.program(SCREEN_VS, DEVELOP_FS);
    const e = 220;
    this.plane = this.flat(new Float32Array([-e, -e, e, -e, e, e, -e, -e, e, e, -e, e]));
    this.noise = this.texture(gl.RGBA, 160, 160, gl.UNSIGNED_BYTE, noise(), gl.REPEAT, true);
    this.frame = this.target(true);
    this.sum = this.target(false);
  }

  private program(vs: string, fs: string): Program {
    const gl = this.gl;
    const p = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      gl.attachShader(p, shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "program");
    const u: Program["u"] = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i)!;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  private texture(
    format: number,
    w: number,
    h: number,
    type: number,
    data: Uint8Array | null,
    wrap: number,
    mips = false,
  ) {
    const gl = this.gl;
    const made = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, gl.RGBA, type, data);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mips ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return made;
  }

  private target(deep: boolean) {
    const gl = this.gl;
    const { width, height } = this.canvas;
    const texture = this.texture(gl.RGBA16F, width, height, gl.HALF_FLOAT, null, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (deep) {
      const depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, depth);
    }
    return { fbo, texture };
  }

  private flat(points: Float32Array): Mesh {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return { vao, count: points.length / 2 };
  }

  /** Pieces drawn together. The mesh called "wall" is the one that falls; the others are placed by `props`. */
  lay(name: string, tiles: readonly WallTile[], shape?: Parameters<typeof buildMesh>[1]) {
    const gl = this.gl;
    const { vertices, indices } = buildMesh(tiles, shape);
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    [3, 3, 1, 2, 2, 3, 4].reduce((at, size, place) => {
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, STRIDE * 4, at * 4);
      return at + size;
    }, 0);
    gl.bindVertexArray(null);
    this.meshes.set(name, { vao, count: indices.length });
  }

  draft(lines: Float32Array) {
    this.lines = this.flat(lines);
  }

  /** One frame: `at(0)` is the moment the shutter opens, `at(1)` the moment it closes. */
  render(at: (open: number) => Moment, exposures: number, seed: number) {
    const gl = this.gl;
    const { width, height } = this.canvas;
    gl.viewport(0, 0, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sum.fbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (let i = 0; i < exposures; i++) {
      const m = at(halton(i, 2));
      const [lx, ly] = disc(i, exposures);
      const jitter = [(2 * halton(i, 3) - 1) / width, (2 * halton(i, 5) - 1) / height] as const;
      this.expose(
        m,
        through(m, width / height, [lx * m.lens, ly * m.lens], jitter),
        disc((i * 7) % exposures, exposures),
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sum.fbo);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(this.add.p);
      gl.uniform1f(this.add.u.uShare, 1 / exposures);
      this.screen(this.frame.texture);
      gl.disable(gl.BLEND);
    }
    const { exposure, edge } = at(0.5);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.develop.p);
    gl.uniform1f(this.develop.u.uExposure, exposure);
    gl.uniform1f(this.develop.u.uEdge, edge);
    gl.uniform1f(this.develop.u.uSeed, (seed * 61.7) % 997);
    gl.uniform2f(this.develop.u.uSize, width, height);
    this.screen(this.sum.texture);
    gl.finish();
  }

  private screen(texture: WebGLTexture) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private expose(m: Moment, vp: Mat, flicker: readonly [number, number]) {
    const gl = this.gl;
    // a flame is not a point: a little of its size is in every shadow
    const lamp: V3 = [m.lamp[0] + flicker[0] * 0.32, m.lamp[1] + flicker[1] * 0.32, m.lamp[2]];
    const { mood } = m;
    const light = ({ p, u }: Program) => {
      gl.useProgram(p);
      gl.uniformMatrix4fv(u.uVP, false, vp);
      gl.uniform1i(u.uNoise, 0);
      gl.uniform3fv(u.uLamp, lamp);
      gl.uniform3f(u.uLampCol, mood.lamp[0] * m.power, mood.lamp[1] * m.power, mood.lamp[2] * m.power);
      gl.uniform3fv(u.uAmb, mood.ambient);
      gl.uniform3fv(u.uSun, mood.sun);
      gl.uniform3fv(u.uSunDir, mood.sunDir);
      gl.uniform3fv(u.uEye, m.eye);
      return u;
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame.fbo);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    const wall = light(this.wall);
    gl.uniform1f(wall.uDepth, -0.05);
    gl.uniform3fv(wall.uBase, this.plaster);
    gl.uniform1f(wall.uLampOnWall, mood.lampOnWall);
    gl.bindVertexArray(this.plane.vao);
    gl.drawArrays(gl.TRIANGLES, 0, this.plane.count);

    if (this.lines && m.ink > 0) {
      const line = light(this.line);
      gl.uniform1f(line.uDepth, -0.03);
      const [r, g, b, a] = mood.ink;
      gl.uniform4f(line.uInk, r, g, b, a * m.ink);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(this.lines.vao);
      gl.drawArrays(gl.LINES, 0, this.lines.count);
      gl.disable(gl.BLEND);
    }

    const tile = light(this.tile);
    gl.uniform1f(tile.uSpread, m.spread);
    const draw = (mesh: Mesh | undefined, model: Mat, fall: number) => {
      if (!mesh) return;
      gl.uniformMatrix4fv(tile.uModel, false, model);
      gl.uniform1f(tile.uFall, fall);
      gl.bindVertexArray(mesh.vao);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    };
    gl.uniform1i(tile.uShadow, 0);
    draw(this.meshes.get("wall"), STILL, m.fall);
    if (m.fall > 0) {
      // each place on the wall is darkened once, however many pieces pass before the lamp
      gl.uniform1i(tile.uShadow, 1);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL, 0, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.depthMask(false);
      draw(this.meshes.get("wall"), STILL, m.fall);
      gl.depthMask(true);
      gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.BLEND);
      gl.uniform1i(tile.uShadow, 0);
    }
    for (const prop of m.props) draw(this.meshes.get(prop.mesh), placed(prop.at, prop.axis, prop.turn, prop.size), -1);
    gl.bindVertexArray(null);
  }
}
