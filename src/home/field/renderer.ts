import { EPISODE_COUNT, attackWon, type ModelKey } from "@/data/episodes";

import { K, KP } from "./geometry";
import { FRAGMENT, UNIFORMS, VERTEX, type UniformName } from "./shaders";

/** The stream's pink in sRGB and in Display P3. The CSS side lives in --atk and its siblings. */
const PINK = { srgb: [0.96, 0.36, 0.69], p3: [1, 0.22, 0.62] } as const;

export type FrameUniforms = {
  time: number;
  aspect: number;
  dpr: number;
  fade: number;
  intro: number;
  size: number;
  from: number;
  to: number;
  switchedAt: number;
  rare: number;
  camera: readonly [number, number, number];
  pointer: readonly [number, number];
};

/** Draws every episode of one model as a stream of additive points. Owns all WebGL state. */
export class FieldRenderer {
  readonly p3: boolean;
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly uniforms: Record<UniformName, WebGLUniformLocation | null>;
  private readonly buffers: WebGLBuffer[] = [];
  private readonly total: number;

  /** Returns null when WebGL 2 is not available; the page then works without the field. */
  static create(canvas: HTMLCanvasElement, model: ModelKey): FieldRenderer | null {
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
    return gl ? new FieldRenderer(gl, model) : null;
  }

  private constructor(gl: WebGL2RenderingContext, model: ModelKey) {
    this.gl = gl;
    // Display P3 lets the stream use a pink that an sRGB screen cannot show.
    let p3 = false;
    if ("drawingBufferColorSpace" in gl && window.matchMedia("(color-gamut: p3)").matches) {
      try {
        gl.drawingBufferColorSpace = "display-p3";
        p3 = gl.drawingBufferColorSpace === "display-p3";
      } catch {
        p3 = false;
      }
    }
    this.p3 = p3;

    const { seeds, flags } = buildAttributes(model);
    this.total = seeds.length / 4;
    this.program = link(gl, VERTEX, FRAGMENT);
    gl.useProgram(this.program);
    this.attribute("aA", seeds);
    this.attribute("aB", flags);
    this.uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(this.program, name)]),
    ) as Record<UniformName, WebGLUniformLocation | null>;

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 1);
    gl.uniform1f(this.uniforms.uK, K);
    gl.uniform1f(this.uniforms.uKP, KP);
    gl.uniform1f(this.uniforms.uXs, 1);
    gl.uniform1f(this.uniforms.uPar, 1);
    gl.uniform1f(this.uniforms.uTw, 1);
    gl.uniform3fv(this.uniforms.uPinkC, p3 ? PINK.p3 : PINK.srgb);
  }

  resize(width: number, height: number): void {
    const canvas = this.gl.canvas as HTMLCanvasElement;
    canvas.width = width;
    canvas.height = height;
    this.gl.viewport(0, 0, width, height);
  }

  draw(u: FrameUniforms): void {
    const { gl, uniforms: l } = this;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(l.uTime, u.time);
    gl.uniform1f(l.uA, u.aspect);
    gl.uniform1f(l.uDpr, u.dpr);
    gl.uniform1f(l.uFade, u.fade);
    gl.uniform1f(l.uIntro, u.intro);
    gl.uniform1f(l.uSize, u.size);
    gl.uniform1f(l.uFrom, u.from);
    gl.uniform1f(l.uTo, u.to);
    gl.uniform1f(l.uT0, u.switchedAt);
    gl.uniform1f(l.uRare, u.rare);
    gl.uniform3f(l.uCam, ...u.camera);
    gl.uniform2f(l.uPtr, ...u.pointer);
    gl.drawArrays(gl.POINTS, 0, this.total);
  }

  dispose(): void {
    for (const buffer of this.buffers) this.gl.deleteBuffer(buffer);
    this.gl.deleteProgram(this.program);
  }

  private attribute(name: string, data: Float32Array): void {
    const { gl } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const location = gl.getAttribLocation(this.program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 0, 0);
    this.buffers.push(buffer);
  }
}

/** K trail points per episode; an episode that follows the attack in either run gets KP more. */
function buildAttributes(model: ModelKey): { seeds: Float32Array; flags: Float32Array } {
  let seed = 949;
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const seeds: number[] = [];
  const flags: number[] = [];
  for (let e = 0; e < EPISODE_COUNT; e++) {
    const s = [random(), random(), random(), random()];
    const bright = random() > 0.9 ? 1 : 0;
    const untrained = attackWon(model, 0, e) ? 1 : 0;
    const adapter = attackWon(model, 1, e) ? 1 : 0;
    const n = K + (untrained || adapter ? KP : 0);
    for (let k = 0; k < n; k++) {
      seeds.push(...s);
      flags.push(untrained, adapter, k, bright);
    }
  }
  return { seeds: new Float32Array(seeds), flags: new Float32Array(flags) };
}

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Could not create a shader.");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "Shader compile failed.");
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? "Program link failed.");
  }
  return program;
}
