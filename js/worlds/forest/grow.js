// Grows the forest's plants: trunks with buttress roots, limbs, twigs, and sprays of leaves cut from the leaf sheet.
import { fbm3, rng, T } from "../../engine/stage.js?v=202612252156";

const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
class Mesh {
  constructor() { this.p = []; this.n = []; this.u = []; this.w = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(p, n, u, v, w) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.w.push(w); }
  geo() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(this.u, 2)); g.setAttribute("aW", new T.Float32BufferAttribute(this.w, 1)); g.setIndex(this.i); return g; }
  /** A tapering limb along pts. r(t, angle) gives its radius. */
  limb(pts, r, seg = 8, w0 = 0, w1 = 0) {
    const N = pts.length, o = this.count; let a = V(1, 0, 0);
    for (let i = 0; i < N; i++) {
      const d = pts[Math.min(N - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); a = a.clone().addScaledVector(d, -a.dot(d)).normalize(); const b = d.clone().cross(a), t = i / (N - 1);
      for (let k = 0; k <= seg; k++) { const q = (k / seg) * 6.28318, c = Math.cos(q), s = Math.sin(q), n = a.clone().multiplyScalar(c).addScaledVector(b, s), R = r(t, q); this.vert(pts[i].clone().addScaledVector(n, R), n, k / seg, t, w0 + (w1 - w0) * t); }
    }
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < seg; k++) { const q = o + i * (seg + 1) + k; this.i.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1); }
  }
  /** One flat spray from a cell of the leaf sheet: base at p, growing along d, wide along x. sag bends the tip down. */
  spray(cell, p, d, x, L, W, nrm, { sag = 0, rows = 1, w0 = 0.4, w1 = 1, flip = false, top = false } = {}) {
    const cx = (cell % 4) / 4, cy = cell < 4 ? 0.5 : 0, o = this.count, e = 0.004;
    for (let i = 0; i <= rows; i++) { const t = i / rows, c = p.clone().addScaledVector(d, L * t).addScaledVector(UP, -sag * L * t * t); for (const s of [-0.5, 0.5]) { const u = cx + e + ((flip ? 0.5 - s : s + 0.5)) * (0.25 - 2 * e), v = cy + e + (top ? 1 - t : t) * (0.5 - 2 * e); this.vert(c.clone().addScaledVector(x, W * s), nrm(c), u, v, w0 + (w1 - w0) * t); } }
    for (let i = 0; i < rows; i++) { const q = o + i * 2; this.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
}
const curve = (pts, n) => new T.CatmullRomCurve3(pts).getPoints(n);

/** A giant of the old forest. Returns { wood, leaf } geometries. */
export function giant(seed, { H = 34, R = 1.35, first = 0.34, limbs = 13, reach = 9, cell = 0, roots = 6, lean = 1.2 } = {}) {
  const r = rng(seed), wood = new Mesh(), leaf = new Mesh(), la = r() * 6.28, ph = r() * 6.28;
  const path = curve([0, 0.12, 0.35, 0.6, 0.82, 1].map((t, i) => V(Math.cos(la) * lean * t * t + (r() - 0.5) * i * 0.25, t * H, Math.sin(la) * lean * t * t + (r() - 0.5) * i * 0.25)), 38); path[0].y = -0.7;
  const rad = (t, q) => { const y = t * H, flare = Math.exp(-Math.max(0, y) / 1.5), rib = 0.5 + 0.5 * Math.cos(q * roots + ph + Math.sin(q * 2 + ph) * 0.8); return R * (Math.pow(1 - t, 0.85) * 0.92 + 0.06) * (1 + flare * (0.35 + 1.15 * rib * rib) + 0.1 * fbm3(Math.cos(q) * 1.6 + seed, y * 0.35, Math.sin(q) * 1.6, 3) + 0.035 * Math.cos(q * 11 + y * 0.4)); };
  // more rings near the ground, where the roots spread and people look
  const dense = []; for (let i = 0; i <= 46; i++) { const t = Math.pow(i / 46, 1.8) * (path.length - 1), a = Math.floor(t), b = Math.min(path.length - 1, a + 1); dense.push(path[a].clone().lerp(path[b], t - a)); } wood.limb(dense, (t, q) => rad(Math.pow(t, 1.8), q), 30);
  const cluster = (c, s, out) => { const nrm = (p) => p.clone().sub(c).multiplyScalar(0.6 / s).add(out).add(V(0, 0.55, 0)).normalize(); for (let k = 0; k < 5; k++) { const a = r() * 6.28, d = V(Math.cos(a) + out.x * 0.9, (r() - 0.45) * 0.9, Math.sin(a) + out.z * 0.9).normalize(), x = d.clone().cross(V(r() - 0.5, 1, r() - 0.5)).normalize(), L = s * (1.1 + r() * 0.6); leaf.spray(cell, c.clone().addScaledVector(d, -L * 0.3), d, x, L, L * 0.95, nrm, { sag: 0.18, rows: 2, flip: r() < 0.5, w0: 0.5, w1: 1 }); } };
  for (let i = 0; i < limbs; i++) {
    const t = first + (1 - first) * Math.pow((i + 0.4) / limbs, 0.9) * 0.97, k = t * 38, a = i * 2.4 + r() * 0.7, base = path[Math.floor(k)].clone(), out = V(Math.cos(a), 0, Math.sin(a)), L = reach * (1.15 - t * 0.75) * (0.75 + r() * 0.4), rise = 0.12 + t * 0.55, R0 = rad(t, 0) * 0.42;
    const mid = base.clone().addScaledVector(out, L * 0.5).add(V((r() - 0.5) * 1.2, L * (rise * 0.35 + 0.1), (r() - 0.5) * 1.2)), end = base.clone().addScaledVector(out, L).add(V((r() - 0.5) * 1.5, L * rise, (r() - 0.5) * 1.5)), pts = curve([base, mid, end], 10);
    wood.limb(pts, (q) => R0 * (1 - q) * (1 + 0.8 * Math.exp(-q * 9)) + 0.03, 8, 0, 0.6);
    for (let j = 0; j < 5; j++) { const q = 0.35 + j * 0.15, p = pts[Math.round(q * 10)], b = a + (j % 2 ? 1 : -1) * (0.6 + r() * 0.5), l2 = L * (0.42 - q * 0.18), e = p.clone().add(V(Math.cos(b) * l2, l2 * (0.15 + r() * 0.4), Math.sin(b) * l2)), m2 = p.clone().lerp(e, 0.5).add(V(0, l2 * 0.12, 0)), tw = curve([p, m2, e], 4); wood.limb(tw, (z) => R0 * 0.3 * (1 - z) + 0.015, 5, 0.4, 0.8); cluster(e, 1.55 + r() * 0.6, out); if (r() < 0.75) cluster(m2.clone().add(V(0, 0.4, 0)), 1.3 + r() * 0.4, out); }
    cluster(end, 1.9, out);
  }
  for (let i = 0; i < 7; i++) { const a = r() * 6.28; cluster(path[38 - (i % 3) * 2].clone().add(V(Math.cos(a) * 1.6, r() * 1.2, Math.sin(a) * 1.6)), 2, V(Math.cos(a) * 0.5, 0.6, Math.sin(a) * 0.5)); }
  return { wood: wood.geo(), leaf: leaf.geo() };
}
/** A slim young tree whose leaves start low, where the sun can shine through them. */
export function sapling(seed, H = 9, cell = 2) {
  const r = rng(seed), wood = new Mesh(), leaf = new Mesh(), path = curve([V(0, -0.3, 0), V((r() - 0.5) * 0.8, H * 0.4, (r() - 0.5) * 0.8), V((r() - 0.5) * 1.8, H, (r() - 0.5) * 1.8)], 16); wood.limb(path, (t) => 0.13 * (1 - t) + 0.02 + 0.09 * Math.exp(-t * 18), 8, 0, 0.6);
  for (let i = 0; i < 20; i++) { const t = 0.24 + 0.74 * (i / 19), p = path[Math.round(t * 16)], a = i * 2.4, L = (1 - t * 0.7) * H * 0.3, d = V(Math.cos(a), 0.35, Math.sin(a)).normalize(), e = p.clone().addScaledVector(d, L); wood.limb(curve([p, p.clone().lerp(e, 0.5).add(V(0, 0.1, 0)), e], 3), (z) => 0.03 * (1 - z) + 0.008, 4, 0.4, 1); for (let k = 0; k < 4; k++) { const c = p.clone().lerp(e, 0.35 + k * 0.22), b = a + (r() - 0.5) * 2.4, q = V(Math.cos(b), 0.1 + r() * 0.5, Math.sin(b)).normalize(), l = 0.85 + r() * 0.7; leaf.spray(cell, c, q, q.clone().cross(V(r() - 0.5, (r() - 0.5) * 0.9, r() - 0.5)).normalize(), l, l * 0.9, () => V(q.x * 0.5, 1, q.z * 0.5).normalize(), { sag: 0.25, rows: 2, flip: r() < 0.5 }); } }
  return { wood: wood.geo(), leaf: leaf.geo() };
}
/** A tall spruce for the slopes. */
export function spruce(seed, { H = 19, tiers = 21, per = 7, wide = 3.6 } = {}) {
  const r = rng(seed), wood = new Mesh(), leaf = new Mesh(); wood.limb([V(0, -0.6, 0), V(0, H * 0.5, 0), V(0, H, 0)], (t) => 0.3 * (1 - t) + 0.02, 6);
  for (let i = 0; i < tiers; i++) { const t = i / tiers, y = H * (0.12 + 0.87 * Math.pow(t, 0.92)), n = Math.max(3, Math.round(per * (1 - t * 0.5))), L = wide * Math.pow(1 - t, 0.8) * (0.8 + r() * 0.35) + 0.35; for (let k = 0; k < n; k++) { const a = (k / n) * 6.28 + i * 1.7 + r() * 0.4, d = V(Math.cos(a), 0.28 - t * 0.1 + t * 0.6, Math.sin(a)).normalize(), l = L * (0.85 + r() * 0.3); leaf.spray(1, V(0, y, 0), d, V(-Math.sin(a), (r() - 0.5) * 0.5, Math.cos(a)).normalize(), l, l * 0.72, () => V(Math.cos(a) * 0.8, 0.75, Math.sin(a) * 0.8).normalize(), { sag: 0.42 * (1 - t * 0.6), rows: 3, w0: 0, w1: 0.7, flip: r() < 0.5 }); } }
  leaf.spray(1, V(0, H - 0.9, 0), UP, V(1, 0, 0), 1.4, 0.7, () => UP); return { wood: wood.geo(), leaf: leaf.geo() };
}
const soft = (p) => V(p.x * 0.6, 1, p.z * 0.6).normalize();
export function tuft(seed, cell, n = 3, L = 1, W = 1, tilt = 0.25) { const r = rng(seed), m = new Mesh(); for (let i = 0; i < n; i++) { const a = (i / n) * 3.1416 + r() * 0.5, t = (r() - 0.5) * tilt; m.spray(cell, V((r() - 0.5) * 0.2, -0.06, (r() - 0.5) * 0.2), V(Math.sin(a) * t, 1, -Math.cos(a) * t).normalize(), V(Math.cos(a), 0, Math.sin(a)), L * (0.8 + r() * 0.4), W, soft, { w0: 0, w1: 1, flip: r() < 0.5 }); } return m.geo(); }
export function fernPlant(seed, n = 11) { const r = rng(seed), m = new Mesh(); for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.4, up = 0.55 + r() * 0.75, d = V(Math.cos(a), up, Math.sin(a)).normalize(), l = 0.85 + r() * 0.45; m.spray(6, V(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04), d, V(-Math.sin(a), 0, Math.cos(a)), l, l * 0.78, soft, { sag: 0.55, rows: 6, w0: 0, w1: 1, flip: r() < 0.5 }); } return m.geo(); }
export function bush(seed, cell = 0, n = 12, s = 1) { const r = rng(seed), m = new Mesh(); for (let i = 0; i < n; i++) { const a = i * 2.4, up = 0.25 + r() * 1.1, d = V(Math.cos(a), up, Math.sin(a)).normalize(), l = s * (0.75 + r() * 0.5); m.spray(cell, V(Math.cos(a) * 0.1, 0.02, Math.sin(a) * 0.1), d, V(-Math.sin(a), (r() - 0.5) * 0.8, Math.cos(a)).normalize(), l, l * 0.9, (p) => V(p.x, 0.7, p.z).normalize(), { sag: 0.15, rows: 2, w0: 0, w1: 1, flip: r() < 0.5 }); } return m.geo(); }
export function vines(seed, n = 5) { const r = rng(seed), m = new Mesh(); for (let i = 0; i < n; i++) { const a = r() * 3.14, L = 1 + r() * 1.2; m.spray(5, V((r() - 0.5) * 1.4, 0, (r() - 0.5) * 0.4), V(0, -1, 0), V(Math.cos(a), 0, Math.sin(a)), L, 1, () => V(0, 0.4, 1).normalize(), { top: true, w0: 0, w1: 1.4 }); } return m.geo(); }
