// 3D shapes as polygon meshes, a simple projection for drawing them, and views of block structures.
// Shared by the server (diagrams, checking views) and the browser (3D viewer). Keep this file plain JavaScript.

const SHAPES = {
  "cube": { kind: "prism", n: 4, rect: true },
  "rect-prism": { kind: "prism", n: 4, rect: true },
  "tri-prism": { kind: "prism", n: 3 },
  "pent-prism": { kind: "prism", n: 5 },
  "hex-prism": { kind: "prism", n: 6 },
  "sq-pyramid": { kind: "pyramid", n: 4 },
  "tri-pyramid": { kind: "pyramid", n: 3 },
  "pent-pyramid": { kind: "pyramid", n: 5 },
  "hex-pyramid": { kind: "pyramid", n: 6 },
  "cylinder": { kind: "prism", n: 28, round: true },
  "cone": { kind: "pyramid", n: 28, round: true },
};

/** Names and counts used in questions. */
export const SOLID_FACTS = {
  "cube": { name: "cube", faces: 6, edges: 12, vertices: 8, family: "prism", base: "square" },
  "rect-prism": { name: "rectangular prism", faces: 6, edges: 12, vertices: 8, family: "prism", base: "rectangle" },
  "tri-prism": { name: "triangular prism", faces: 5, edges: 9, vertices: 6, family: "prism", base: "triangle" },
  "pent-prism": { name: "pentagonal prism", faces: 7, edges: 15, vertices: 10, family: "prism", base: "pentagon" },
  "hex-prism": { name: "hexagonal prism", faces: 8, edges: 18, vertices: 12, family: "prism", base: "hexagon" },
  "sq-pyramid": { name: "square-based pyramid", faces: 5, edges: 8, vertices: 5, family: "pyramid", base: "square" },
  "tri-pyramid": { name: "triangular pyramid", faces: 4, edges: 6, vertices: 4, family: "pyramid", base: "triangle" },
  "pent-pyramid": { name: "pentagonal pyramid", faces: 6, edges: 10, vertices: 6, family: "pyramid", base: "pentagon" },
  "hex-pyramid": { name: "hexagonal pyramid", faces: 7, edges: 12, vertices: 7, family: "pyramid", base: "hexagon" },
  "cylinder": { name: "cylinder", faces: 3, edges: 2, vertices: 0, family: "cylinder", base: "circle" },
  "cone": { name: "cone", faces: 2, edges: 1, vertices: 1, family: "cone", base: "circle" },
};

const FILL = [232, 240, 253];

export function solidMesh(shape, dims = {}) {
  const s = SHAPES[shape] ?? SHAPES["cube"];
  const h = dims.h ?? 1.4, r = dims.r ?? 1, w = dims.w ?? (shape === "cube" ? 1.4 : 1.8), d = dims.d ?? 1.4;
  const base = [];
  for (let i = 0; i < s.n; i++) {
    if (s.rect) { const c = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]][i]; base.push(c); continue; }
    const a = (i / s.n) * Math.PI * 2 + Math.PI / s.n;
    base.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const H = shape === "cube" ? w : h;
  const bottom = base.map(([x, z]) => [x, -H / 2, z]);
  const faces = [];
  if (s.kind === "prism") {
    const top = base.map(([x, z]) => [x, H / 2, z]);
    faces.push({ v: bottom.slice().reverse() }, { v: top });
    for (let i = 0; i < s.n; i++) {
      const j = (i + 1) % s.n;
      faces.push({ v: [bottom[i], bottom[j], top[j], top[i]], thin: !!s.round });
    }
  } else {
    const apex = [0, H / 2, 0];
    faces.push({ v: bottom.slice().reverse() });
    for (let i = 0; i < s.n; i++) faces.push({ v: [bottom[i], bottom[(i + 1) % s.n], apex], thin: !!s.round });
  }
  // wind every face so its normal points outward
  return faces.map((f) => ({ ...f, v: f.v.slice().reverse() }));
}

/** heights[row][col]: row 0 is the back. Returns the visible cube faces. */
export function blocksMesh(heights) {
  const rows = heights.length, cols = heights[0]?.length ?? 0;
  const hAt = (r, c) => (r < 0 || c < 0 || r >= rows || c >= cols ? 0 : heights[r][c]);
  const faces = [];
  const ox = -cols / 2, oz = -rows / 2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (let k = 0; k < heights[r][c]; k++) {
    const x0 = ox + c, x1 = x0 + 1, y0 = k - 1, y1 = k, z0 = oz + r, z1 = z0 + 1; // z grows toward the front
    if (k === heights[r][c] - 1) faces.push({ v: [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]] });
    if (k === 0) faces.push({ v: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] });
    if (hAt(r + 1, c) <= k) faces.push({ v: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] });
    if (hAt(r - 1, c) <= k) faces.push({ v: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]] });
    if (hAt(r, c + 1) <= k) faces.push({ v: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]] });
    if (hAt(r, c - 1) <= k) faces.push({ v: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]] });
  }
  return faces;
}

/** Projects faces to 2D, sorted far to near, with simple shading. */
export function project(faces, yaw, pitch, W, H) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const rot = ([x, y, z]) => {
    const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    return [x1, y2, z2];
  };
  const all = faces.map((f) => ({ ...f, r: f.v.map(rot) }));
  let maxR = 0;
  for (const f of all) for (const p of f.r) maxR = Math.max(maxR, Math.hypot(p[0], p[1]));
  const scale = (Math.min(W, H) * 0.42) / (maxR || 1);
  const light = norm([0.4, 0.8, 0.6]);
  return all
    .map((f) => {
      const n = normal(f.r);
      const shade = 0.55 + 0.45 * Math.max(0, dot(n, light));
      const fill = `rgb(${FILL.map((c) => Math.round(c * shade)).join(",")})`;
      return { pts: f.r.map(([x, y]) => [+(W / 2 + x * scale).toFixed(1), +(H / 2 - y * scale).toFixed(1)]), depth: f.r.reduce((a, p) => a + p[2], 0) / f.r.length, fill, thin: f.thin, facing: n[2] };
    })
    .filter((f) => f.facing > -1e-6)
    .sort((a, b) => a.depth - b.depth);
}

function normal(v) {
  const a = sub(v[1], v[0]), b = sub(v[2], v[0]);
  return norm([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]);
}
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm(a) { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); }

/** Static SVG of a solid or block structure (for question diagrams). */
export function solidSvg(meshFaces, yaw = -0.6, pitch = 0.45, W = 320, H = 260) {
  const faces = project(meshFaces, yaw, pitch, W, H);
  const polys = faces.map((f) => `<polygon points="${f.pts.map((p) => p.join(",")).join(" ")}" fill="${f.fill}" stroke="#1f2a44" stroke-width="${f.thin ? 0.4 : 1.4}" stroke-linejoin="round"/>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="3D drawing">${polys}</svg>`;
}

/**
 * Views of a block structure as sets of shaded squares "col,row" (row 0 at the bottom of the drawing).
 * top: looking down, front at the bottom of the drawing. front: from the front. side: from the right side.
 */
export function viewsOf(heights) {
  const rows = heights.length, cols = heights[0]?.length ?? 0;
  const top = new Set(), front = new Set(), side = new Set();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (heights[r][c] > 0) top.add(`${c},${rows - 1 - r}`);
  for (let c = 0; c < cols; c++) { const m = Math.max(0, ...heights.map((row) => row[c])); for (let k = 0; k < m; k++) front.add(`${c},${k}`); }
  for (let r = 0; r < rows; r++) { const m = Math.max(0, ...heights[r]); for (let k = 0; k < m; k++) side.add(`${rows - 1 - r},${k}`); }
  return { top, front, side };
}

export function sameSet(a, b) {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

/** Shifts a set of "c,r" squares so its lowest-left square is at 0,0 (so position on the paper doesn't matter). */
export function normalizeCells(set) {
  const pts = [...set].map((k) => k.split(",").map(Number));
  if (!pts.length) return new Set();
  const mc = Math.min(...pts.map((p) => p[0])), mr = Math.min(...pts.map((p) => p[1]));
  return new Set(pts.map(([c, r]) => `${c - mc},${r - mr}`));
}
