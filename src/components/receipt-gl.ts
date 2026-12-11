/**
 * The receipt as a sheet of thermal paper in WebGL. The HTML receipt stays the one source of
 * layout: `rasterize` draws it into a canvas texture from its own boxes, so the two never drift.
 * The sheet rises out of a printer slot, curls back a little toward its top, takes light from the
 * upper left, and leans toward the pointer. Rows are links: a click on a row clicks its anchor.
 */

/** One link row, in texture coordinates (0 to 1, v down from the top of the receipt). */
type Row = { link: HTMLAnchorElement; u0: number; v0: number; u1: number; v1: number };

type Sheet = { image: HTMLCanvasElement; width: number; length: number; rows: Row[] };

export type FeedState = "done" | "start" | "play";

export type ReceiptGL = {
  setState: (state: FeedState) => void;
  setFocus: (row: number) => void;
  destroy: () => void;
};

/* ------------------------------------------------------------------ paper texture */

/** A small seeded random source, so the paper looks the same on every load. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One stroke of a felt highlighter from x0 to x1: chisel-cut ends at the same slant, a slight rise
 * across the line, wavy edges where the ink pools a little darker, felt streaks along the stroke,
 * and more ink where the pen lands and where it lifts.
 */
function marker(
  g: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  mid: number,
  height: number,
  rnd: () => number,
) {
  const rise = -1.1 / (x1 - x0);
  const chisel = 3.2;
  const phase = rnd() * 6;
  const top = (x: number) => mid - height / 2 + rise * (x - x0) + 0.35 * Math.sin(x * 0.19 + phase);
  const bottom = (x: number) =>
    mid + height / 2 + rise * (x - x0) + 0.35 * Math.sin(x * 0.23 + phase * 1.7);

  const path = new Path2D();
  path.moveTo(x0 + chisel, top(x0));
  for (let x = x0 + chisel; x <= x1 + chisel; x += 3) path.lineTo(x, top(x));
  path.lineTo(x1 + chisel, top(x1));
  path.lineTo(x1, bottom(x1));
  for (let x = x1; x >= x0; x -= 3) path.lineTo(x, bottom(x));
  path.lineTo(x0, bottom(x0));
  path.closePath();

  g.save();
  g.globalCompositeOperation = "multiply";
  g.clip(path);
  g.fillStyle = "rgba(255, 98, 180, 0.36)";
  g.fill(path);

  // Felt streaks: thin lines along the stroke, each a little lighter or darker, some ending early.
  for (let y = mid - height / 2 - 2; y < mid + height / 2 + 2; y += 0.55) {
    const start = x0 + rnd() * 3;
    const end = x1 + chisel - rnd() * rnd() * 22;
    g.fillStyle = `rgba(236, 64, 150, ${0.03 + rnd() * 0.09})`;
    g.beginPath();
    g.moveTo(start, y + rise * (start - x0));
    g.lineTo(end, y + rise * (end - x0));
    g.lineTo(end, y + 0.4 + rise * (end - x0));
    g.lineTo(start, y + 0.4 + rise * (start - x0));
    g.fill();
  }

  // Ink pools along both edges.
  g.lineWidth = 1.1;
  g.strokeStyle = "rgba(230, 60, 145, 0.2)";
  for (const edge of [top, bottom]) {
    g.beginPath();
    for (let x = x0; x <= x1 + chisel; x += 3) g.lineTo(x, edge(x));
    g.stroke();
  }

  // More ink where the pen lands and where it lifts.
  const ends = g.createLinearGradient(x0, 0, x1 + chisel, 0);
  const span = x1 + chisel - x0;
  ends.addColorStop(0, "rgba(232, 60, 148, 0.26)");
  ends.addColorStop(Math.min(0.5, 9 / span), "rgba(232, 60, 148, 0)");
  ends.addColorStop(Math.max(0.5, 1 - 7 / span), "rgba(232, 60, 148, 0)");
  ends.addColorStop(1, "rgba(232, 60, 148, 0.3)");
  g.fillStyle = ends;
  g.fill(path);
  g.restore();
}

function rasterize(paper: HTMLElement, scale: number): Sheet {
  const box = paper.getBoundingClientRect();
  const width = box.width;
  const length = box.height;
  const image = document.createElement("canvas");
  image.width = Math.round(width * scale);
  image.height = Math.round(length * scale);
  const g = image.getContext("2d")!;
  g.scale(scale, scale);
  const rnd = seeded(949);
  const rel = (el: Element) => {
    const r = el.getBoundingClientRect();
    return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height };
  };

  // Thermal paper: a cool off-white, a touch darker at the two cut edges, with faint fibres.
  const base = g.createLinearGradient(0, 0, width, 0);
  base.addColorStop(0, "#e4e2dc");
  base.addColorStop(0.06, "#eeede8");
  base.addColorStop(0.94, "#eeede8");
  base.addColorStop(1, "#e2e0da");
  g.fillStyle = base;
  g.fillRect(0, 0, width, length);
  for (let i = 0; i < (width * length) / 90; i++) {
    g.fillStyle = `rgba(110, 100, 84, ${0.025 + rnd() * 0.035})`;
    g.fillRect(rnd() * width, rnd() * length, 0.5 + rnd() * 2.5, 0.3);
  }

  // The highlighter on the page being read, under the ink.
  for (const el of paper.querySelectorAll('[aria-current="page"]')) {
    const r = rel(el);
    marker(g, r.x - 5, r.x + r.w + 4, r.y + r.h / 2 + 0.5, r.h + 1, rnd);
  }

  // Thermal ink is never quite black, and a print line fades a little at random.
  const fade = new Map<number, number>();
  const lineAlpha = (y: number) => {
    const key = Math.round(y);
    if (!fade.has(key)) fade.set(key, 0.8 + rnd() * 0.2);
    return fade.get(key)!;
  };
  const ink = (alpha: number) => `rgba(28, 28, 30, ${alpha})`;

  for (const el of paper.querySelectorAll("[data-rule]")) {
    const r = rel(el);
    g.fillStyle = ink(0.42 * lineAlpha(r.y));
    for (let x = r.x; x < r.x + r.w; x += 6) g.fillRect(x, r.y, 3, 1);
  }

  for (const el of paper.querySelectorAll(".rc-dots")) {
    const r = rel(el);
    g.fillStyle = ink(0.5 * lineAlpha(r.y));
    for (let x = r.x + 1; x < r.x + r.w - 1; x += 3) g.fillRect(x, r.y + r.h - 1, 1, 1);
  }

  for (const el of paper.querySelectorAll(".rc-mark svg")) {
    const r = rel(el);
    g.strokeStyle = ink(0.92);
    g.lineWidth = r.w * 0.12;
    g.beginPath();
    g.arc(r.x + r.w / 2, r.y + r.h / 2, r.w * 0.39, 0, Math.PI * 2);
    g.stroke();
  }

  g.fillStyle = ink(0.94);
  for (const el of paper.querySelectorAll(".rc-code rect")) {
    const r = rel(el);
    g.fillRect(r.x, r.y, r.w, r.h);
  }

  // Text: each character at its own box, so letter spacing and wrapping match the HTML exactly.
  const walker = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    const text = node.textContent ?? "";
    if (!parent || parent.closest(".sr-only") || !text.trim()) continue;
    const style = getComputedStyle(parent);
    g.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    g.textBaseline = "alphabetic";
    const ascent = g.measureText("Hg").fontBoundingBoxAscent;
    const upper = style.textTransform === "uppercase";
    const [, , , a = "1"] = style.color.match(/[\d.]+/g) ?? [];
    const alpha = Number(a);
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]!;
      if (ch === " " || ch === "\n") continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (!r.width) continue;
      const y = r.top - box.top;
      g.fillStyle = ink(alpha * lineAlpha(y));
      g.fillText(upper ? ch.toUpperCase() : ch, r.left - box.left, y + ascent);
    }
  }

  // The print head's dot rows: faint paper-coloured lines through the ink.
  g.fillStyle = "rgba(238, 237, 232, 0.2)";
  for (let y = 0; y < length; y += 1) g.fillRect(0, y + 0.66, width, 0.34);

  // The top edge is the tear from the last receipt: small, slightly uneven teeth.
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.moveTo(-1, -1);
  for (let x = 0; x <= width + 5; x += 5) {
    g.lineTo(x, 0.8 + rnd() * 0.6);
    g.lineTo(x + 2.5, 3.6 + rnd() * 0.9);
  }
  g.lineTo(width + 6, -1);
  g.closePath();
  g.fill();
  g.globalCompositeOperation = "source-over";

  const rows = [...paper.querySelectorAll<HTMLAnchorElement>("a.rc-line")].map((link) => {
    const r = rel(link);
    return {
      link,
      u0: r.x / width,
      v0: r.y / length,
      u1: (r.x + r.w) / width,
      v1: (r.y + r.h) / length,
    };
  });

  return { image, width, length, rows };
}

/* ------------------------------------------------------------------ the bent sheet */

/** Pose of the sheet. Lengths in CSS px, angles in radians. */
type Pose = {
  fed: number; // how much paper is out of the slot
  straight: number; // length that rises straight before the curl starts
  curl: number; // curvature of the curl, 1/px
  lean: number; // the whole sheet tips back by this much
  yaw: number; // turn toward the pointer
  cross: number; // the side edges come forward by this many px
  time: number;
};

const FOCAL = 2400;

/** Point on the sheet at offset `x` from its centre line and `a` px along it from the slot. */
function shape(p: Pose, x: number, a: number, width: number): [number, number, number] {
  let y = a;
  let z = 0;
  if (a > p.straight) {
    const t = (a - p.straight) * p.curl;
    y = p.straight + Math.sin(t) / p.curl;
    z = -(1 - Math.cos(t)) / p.curl;
  }
  const c = Math.cos(p.lean);
  const s = Math.sin(p.lean);
  [y, z] = [y * c + z * s, -y * s + z * c];
  const edge = (2 * x) / width;
  z += p.cross * edge * edge * Math.min(1, a / 80);
  const yc = Math.cos(p.yaw);
  const ys = Math.sin(p.yaw);
  return [x * yc + z * ys, y, -x * ys + z * yc];
}

const VERT = /* glsl */ `#version 300 es
in vec2 aGrid;
uniform vec2 uCanvas, uSlot;
uniform float uWidth, uLength, uFed, uStraight, uCurl, uLean, uYaw, uCross, uCamY, uTime, uShadow;
out vec2 vUv;
out vec3 vNormal;
out float vAlong;

vec3 shape(float x, float a) {
  float y = a, z = 0.0;
  if (a > uStraight) {
    float t = (a - uStraight) * uCurl;
    y = uStraight + sin(t) / uCurl;
    z = -(1.0 - cos(t)) / uCurl;
  }
  float c = cos(uLean), s = sin(uLean);
  vec2 yz = vec2(y * c + z * s, -y * s + z * c);
  y = yz.x; z = yz.y;
  float edge = 2.0 * x / uWidth;
  z += uCross * edge * edge * min(1.0, a / 80.0);
  // A slow ripple through the free part of the sheet, as if a little air moves past it.
  z += 0.9 * sin(a * 0.011 - uTime * 0.9) * smoothstep(60.0, 360.0, a);
  float yc = cos(uYaw), ys = sin(uYaw);
  return vec3(x * yc + z * ys, y, -x * ys + z * yc);
}

void main() {
  float x = aGrid.x * uWidth;
  float a = aGrid.y * uFed;
  vec3 p = shape(x, a);
  if (uShadow > 0.5) {
    // The shadow on the wall behind: a little larger, flat, thrown down and to the right.
    float lift = a / uLength;
    p = vec3(p.x * 1.03 + 14.0 + 10.0 * lift, p.y - 10.0 - 14.0 * lift, -70.0);
  }
  vec3 tx = shape(x + 1.0, a) - shape(x - 1.0, a);
  vec3 ta = shape(x, a + 1.0) - shape(x, a - 1.0);
  vNormal = normalize(cross(tx, ta));
  vUv = vec2(aGrid.x + 0.5, (uFed - a) / uLength);
  vAlong = a;
  float k = ${FOCAL.toFixed(1)} / (${FOCAL.toFixed(1)} - p.z);
  vec2 screen = vec2(uSlot.x + p.x * k, uSlot.y - (uCamY + (p.y - uCamY) * k));
  gl_Position = vec4(screen.x / uCanvas.x * 2.0 - 1.0, 1.0 - screen.y / uCanvas.y * 2.0, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec4 uHover, uFocus;
uniform float uHoverOn, uFocusOn, uWidth, uLength, uShadow;
in vec2 vUv;
in vec3 vNormal;
in float vAlong;
out vec4 outColor;

float inside(vec4 r) {
  float dx = min(vUv.x - r.x, r.z - vUv.x) * uWidth;
  float dy = min(vUv.y - r.y, r.w - vUv.y) * uLength;
  return min(dx, dy);
}

void main() {
  vec4 t = texture(uTex, vUv);
  if (uShadow > 0.5) {
    // Soft edges stand in for a blur: the shadow fades over its outer 18 px.
    float e = min(min(vUv.x, 1.0 - vUv.x) * uWidth, min(vUv.y, 1.0 - vUv.y) * uLength);
    float fade = smoothstep(0.0, 18.0, e) * smoothstep(0.0, 40.0, vAlong);
    outColor = vec4(0.0, 0.0, 0.0, 0.8 * fade);
    return;
  }
  if (t.a < 0.004) discard;
  vec3 n = normalize(vNormal);
  // The front of the sheet always faces the viewer; the y flip to screen space reverses winding.
  if (n.z < 0.0) n = -n;
  vec3 light = normalize(vec3(-0.38, 0.62, 0.7));
  float diffuse = max(dot(n, light), 0.0);
  float spec = pow(max(dot(n, normalize(light + vec3(0.0, 0.0, 1.0))), 0.0), 36.0) * 0.07;
  // Inside the slot the paper is in the printer's shadow.
  float slot = mix(0.38, 1.0, smoothstep(0.0, 26.0, vAlong));
  vec3 color = t.rgb;
  float hover = step(0.0, inside(uHover)) * uHoverOn;
  color *= 1.0 - 0.07 * hover;
  float d = inside(uFocus);
  float ring = uFocusOn * step(-3.6, d) * step(d, -1.6);
  color = mix(color, vec3(0.11) * t.a, ring);
  // The cut edges of the sheet read as a hairline of shade: paper has a thickness.
  float edge = min(vUv.x, 1.0 - vUv.x) * uWidth;
  color *= mix(0.78, 1.0, smoothstep(0.0, 1.2, edge));
  float shade = (0.56 + 0.52 * diffuse) * slot;
  outColor = vec4(color * shade + spec * t.a * slot, t.a);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? "shader failed");
  }
  return shader;
}

/* ------------------------------------------------------------------ the scene */

/** Starts the sheet. Returns null when WebGL2 is missing, so the HTML receipt stays. */
export function startReceiptGL(opts: {
  canvas: HTMLCanvasElement;
  paper: HTMLElement;
  reduce: boolean;
  state: FeedState;
  onLost: () => void;
}): ReceiptGL | null {
  const { canvas, paper, reduce } = opts;
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    premultipliedAlpha: true,
    alpha: true,
  });
  if (!gl || gl.isContextLost()) return null;

  let program: WebGLProgram;
  try {
    program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  } catch {
    return null;
  }
  gl.useProgram(program);

  // A grid across the width and along the length. Fine along the length, where it bends.
  const NX = 14;
  const NY = 180;
  const grid = new Float32Array((NX + 1) * (NY + 1) * 2);
  for (let j = 0, k = 0; j <= NY; j++)
    for (let i = 0; i <= NX; i++) {
      grid[k++] = i / NX - 0.5;
      grid[k++] = j / NY;
    }
  const index = new Uint16Array(NX * NY * 6);
  for (let j = 0, k = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i;
      const b = a + NX + 1;
      index.set([a, b, a + 1, a + 1, b, b + 1], k);
      k += 6;
    }
  const vertices = gl.createBuffer();
  const indices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "aGrid");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);

  const u = (name: string) => gl.getUniformLocation(program, name);
  const U = {
    canvas: u("uCanvas"),
    slot: u("uSlot"),
    width: u("uWidth"),
    length: u("uLength"),
    fed: u("uFed"),
    straight: u("uStraight"),
    curl: u("uCurl"),
    lean: u("uLean"),
    yaw: u("uYaw"),
    cross: u("uCross"),
    camY: u("uCamY"),
    time: u("uTime"),
    hover: u("uHover"),
    hoverOn: u("uHoverOn"),
    focus: u("uFocus"),
    focusOn: u("uFocusOn"),
    shadow: u("uShadow"),
  };

  const texture = gl.createTexture();
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let sheet: Sheet = { image: document.createElement("canvas"), width: 1, length: 1, rows: [] };
  let cssW = 1;
  let cssH = 1;
  let slot: [number, number] = [0, 0];

  const layout = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const box = canvas.getBoundingClientRect();
    const pbox = paper.getBoundingClientRect();
    // The slot is the bottom of the feed box, which never moves. The HTML paper inside it may
    // still be pushed down into the printer, waiting to print.
    const fbox = (paper.parentElement ?? paper).getBoundingClientRect();
    cssW = box.width;
    cssH = box.height;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    slot = [fbox.left - box.left + fbox.width / 2, fbox.bottom - box.top];
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    sheet = rasterize(paper, Math.min(3, max / Math.max(pbox.width, pbox.height)));
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet.image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  // Motion state. Springs with no bounce settle the lean and the turn toward the pointer.
  const STUB = 14;
  const BASE_LEAN = 0.06;
  let state = opts.state;
  let fed = state === "start" ? STUB : Number.POSITIVE_INFINITY;
  let playFrom = performance.now();
  let lean = BASE_LEAN;
  let leanV = 0;
  let yaw = 0;
  let yawV = 0;
  let time = 0;
  let pointer: [number, number] | null = null;
  let hover = -1;
  let focus = -1;

  const pose = (): Pose => ({
    fed: Math.min(fed, sheet.length),
    straight: sheet.length * 0.34,
    curl: 1 / 950,
    lean,
    yaw,
    cross: 5,
    time,
  });

  const project = (p: Pose, x: number, a: number): [number, number] => {
    const [px, py, pz] = shape(p, x, a, sheet.width);
    const k = FOCAL / (FOCAL - pz);
    const camY = sheet.length * 0.5;
    return [slot[0] + px * k, slot[1] - (camY + (py - camY) * k)];
  };

  /** The row under a canvas point, by testing each row's projected corners. */
  const rowAt = (cx: number, cy: number) => {
    const p = pose();
    return sheet.rows.findIndex((row) => {
      const x0 = (row.u0 - 0.5) * sheet.width;
      const x1 = (row.u1 - 0.5) * sheet.width;
      const a0 = p.fed - row.v1 * sheet.length;
      const a1 = p.fed - row.v0 * sheet.length;
      if (a0 < 0) return false;
      const quad = [project(p, x0, a0), project(p, x1, a0), project(p, x1, a1), project(p, x0, a1)];
      let inside = false;
      for (let i = 0, j = 3; i < 4; j = i++) {
        const [xi, yi] = quad[i]!;
        const [xj, yj] = quad[j]!;
        if (yi > cy !== yj > cy && cx < ((xj - xi) * (cy - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    });
  };

  const rect = (row: Row | undefined) =>
    row ? ([row.u0 - 0.006, row.v0, row.u1 + 0.006, row.v1] as const) : ([0, 0, 0, 0] as const);

  const draw = () => {
    const p = pose();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.canvas, cssW, cssH);
    gl.uniform2f(U.slot, slot[0], slot[1]);
    gl.uniform1f(U.width, sheet.width);
    gl.uniform1f(U.length, sheet.length);
    gl.uniform1f(U.fed, p.fed);
    gl.uniform1f(U.straight, p.straight);
    gl.uniform1f(U.curl, p.curl);
    gl.uniform1f(U.lean, p.lean);
    gl.uniform1f(U.yaw, p.yaw);
    gl.uniform1f(U.cross, p.cross);
    gl.uniform1f(U.camY, sheet.length * 0.5);
    gl.uniform1f(U.time, reduce ? 0 : time);
    gl.uniform4f(U.hover, ...rect(sheet.rows[hover]));
    gl.uniform1f(U.hoverOn, hover >= 0 ? 1 : 0);
    gl.uniform4f(U.focus, ...rect(sheet.rows[focus]));
    gl.uniform1f(U.focusOn, focus >= 0 ? 1 : 0);
    gl.uniform1f(U.shadow, 1);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(U.shadow, 0);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
  };

  let raf = 0;
  let last = 0;
  let visible = false;
  const FEED_SPEED = 300; // px per second, about a real thermal printer at this scale

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    time += dt;

    if (state === "play") {
      const t = (now - playFrom) / 1000;
      const target = STUB + t * FEED_SPEED;
      // The head feeds in small steps, one print line at a time.
      fed = Math.min(sheet.length, Math.floor(target / 3) * 3);
      // A faint shiver while the motor runs.
      if (fed < sheet.length) leanV += Math.sin(now * 0.09) * 0.004;
      else {
        state = "done";
        leanV -= 0.09; // the sheet rocks once when the motor stops
      }
    }

    const tx = pointer ? (pointer[0] / cssW - 0.5) * 0.16 : 0;
    const tl =
      BASE_LEAN + (pointer ? (pointer[1] / cssH - 0.5) * 0.04 : 0) + Math.sin(time * 0.55) * 0.008;
    // Critically damped springs: they settle without overshoot.
    const k = 38;
    const c = 2 * Math.sqrt(k);
    yawV += (k * (tx - yaw) - c * yawV) * dt;
    yaw += yawV * dt;
    leanV += (k * (tl - lean) - c * leanV) * dt;
    lean += leanV * dt;

    draw();
    if (visible) raf = requestAnimationFrame(frame);
  };

  const run = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (reduce) draw();
    else if (visible) raf = requestAnimationFrame(frame);
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    run();
  });
  io.observe(canvas);

  const ro = new ResizeObserver(() => {
    layout();
    draw();
  });
  ro.observe(paper);

  const local = (e: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  const onMove = (e: PointerEvent) => {
    pointer = reduce ? null : local(e);
    const [x, y] = local(e);
    hover = rowAt(x, y);
    canvas.style.cursor = hover >= 0 ? "pointer" : "";
    if (reduce) draw();
  };
  const onLeave = () => {
    pointer = null;
    hover = -1;
    canvas.style.cursor = "";
    if (reduce) draw();
  };
  const onClick = (e: MouseEvent) => {
    const [x, y] = local(e as PointerEvent);
    sheet.rows[rowAt(x, y)]?.link.click();
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    visible = false;
    opts.onLost();
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("webglcontextlost", onLost);

  layout();
  draw();

  return {
    setState(next) {
      if (next === state) return;
      state = next;
      if (next === "start") fed = STUB;
      if (next === "done") fed = Number.POSITIVE_INFINITY;
      if (next === "play") playFrom = performance.now();
      run();
    },
    setFocus(row) {
      focus = row;
      if (reduce || !visible) draw();
    },
    destroy() {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      canvas.removeEventListener("webglcontextlost", onLost);
      // Free this scene's own resources only. Losing the context on purpose would leave a dead
      // context on the canvas for the next scene, if React keeps the element.
      gl.deleteTexture(texture);
      gl.deleteBuffer(vertices);
      gl.deleteBuffer(indices);
      gl.deleteProgram(program);
    },
  };
}
