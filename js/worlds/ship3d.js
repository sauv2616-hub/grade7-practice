// The student's ship in Deep Space: a small 3D model drawn with plain canvas (no library), so it can be turned
// around in the hangar and shown in battles. Three ship classes (Scout, Explorer, Voyager) built from simple parts,
// flat-shaded with one light, painted in the student's chosen colours, with glowing engines and blinking lights.
import { reduceMotion } from "./core.js";

// ------------------------------------------------------------------ building blocks (x forward, y up, z right)

function mesh() { return { v: [], f: [], engines: [], lights: [], decal: null }; }
function add(m, verts, faces, tag) {
  const o = m.v.length; m.v.push(...verts);
  for (const f of faces) m.f.push({ i: f.map((k) => k + o), tag });
}
/** A tapered box along x: cross-section (w0, h0) at x0 to (w1, h1) at x1, centred at (y, z). */
function taper(m, x0, x1, w0, h0, w1, h1, tag, y = 0, z = 0, y1 = y) {
  const v = [
    [x0, y - h0, z - w0], [x0, y + h0, z - w0], [x0, y + h0, z + w0], [x0, y - h0, z + w0],
    [x1, y1 - h1, z - w1], [x1, y1 + h1, z - w1], [x1, y1 + h1, z + w1], [x1, y1 - h1, z + w1],
  ];
  add(m, v, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], tag);
}
/** A flat slab from an outline in the x-z plane, at height y, thickness t. */
function slab(m, pts, y, t, tag, edgeTag = tag) {
  const n = pts.length;
  const top = pts.map(([x, z]) => [x, y + t, z]), bot = pts.map(([x, z]) => [x, y - t, z]);
  const o = m.v.length; m.v.push(...top, ...bot);
  m.f.push({ i: top.map((_, k) => o + k), tag });
  m.f.push({ i: bot.map((_, k) => o + n + (n - 1 - k)), tag });
  for (let k = 0; k < n; k++) { const a = k, b = (k + 1) % n; m.f.push({ i: [o + n + a, o + n + b, o + b, o + a], tag: edgeTag }); }
}
/** A vertical fin from an outline in the x-y plane, at z, thickness t. */
function fin(m, pts, z, t, tag) {
  const n = pts.length;
  const L = pts.map(([x, y]) => [x, y, z - t]), R = pts.map(([x, y]) => [x, y, z + t]);
  const o = m.v.length; m.v.push(...L, ...R);
  m.f.push({ i: L.map((_, k) => o + (n - 1 - k)), tag });
  m.f.push({ i: R.map((_, k) => o + n + k), tag });
  for (let k = 0; k < n; k++) { const a = k, b = (k + 1) % n; m.f.push({ i: [o + a, o + b, o + n + b, o + n + a], tag }); }
}
/** A cylinder along x. */
function cyl(m, x0, x1, y, z, r, tag, sides = 8, capTag = "dark", r1 = r) {
  const o = m.v.length;
  for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2; m.v.push([x0, y + Math.cos(a) * r, z + Math.sin(a) * r]); }
  for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2; m.v.push([x1, y + Math.cos(a) * r1, z + Math.sin(a) * r1]); }
  for (let k = 0; k < sides; k++) { const a = k, b = (k + 1) % sides; m.f.push({ i: [o + a, o + sides + a, o + sides + b, o + b], tag }); }
  m.f.push({ i: Array.from({ length: sides }, (_, k) => o + k), tag: capTag });
  m.f.push({ i: Array.from({ length: sides }, (_, k) => o + sides + (sides - 1 - k)), tag });
}

function mirrorZ(pts) { return pts.map(([x, z]) => [x, -z]).reverse(); }

// ------------------------------------------------------------------ the three ship classes

function scout() {
  const m = mesh();
  taper(m, -1.0, 0.35, 0.26, 0.18, 0.22, 0.17, "hull");
  taper(m, 0.35, 1.25, 0.22, 0.17, 0.03, 0.04, "hull", 0, 0, -0.03);
  taper(m, 0.05, 0.75, 0.12, 0.08, 0.04, 0.03, "glass", 0.2, 0, 0.17);
  const w = [[-0.75, 0.22], [0.25, 0.22], [-0.35, 1.05], [-0.78, 1.08]];
  slab(m, w, -0.02, 0.03, "hull", "trim"); slab(m, mirrorZ(w), -0.02, 0.03, "hull", "trim");
  slab(m, [[-0.62, 0.95], [-0.38, 0.95], [-0.32, 1.08], [-0.78, 1.08]], -0.02, 0.035, "trim");
  slab(m, mirrorZ([[-0.62, 0.95], [-0.38, 0.95], [-0.32, 1.08], [-0.78, 1.08]]), -0.02, 0.035, "trim");
  fin(m, [[-0.95, 0.15], [-0.55, 0.15], [-0.85, 0.55], [-1.02, 0.55]], 0, 0.025, "trim");
  cyl(m, -1.12, -0.7, -0.02, 0.3, 0.11, "dark", 8, "engine");
  cyl(m, -1.12, -0.7, -0.02, -0.3, 0.11, "dark", 8, "engine");
  m.engines.push([-1.14, -0.02, 0.3, 0.12], [-1.14, -0.02, -0.3, 0.12]);
  m.lights.push([-0.6, -0.02, 1.08, "#ff4d4d"], [-0.6, -0.02, -1.08, "#4dff88"], [-1.0, 0.56, 0, "#ffffff"]);
  m.decal = [-0.45, 0.02, 0.62];
  return m;
}

function explorer() {
  const m = mesh();
  taper(m, -1.25, 0.2, 0.3, 0.22, 0.27, 0.2, "hull");
  taper(m, 0.2, 1.35, 0.27, 0.2, 0.05, 0.05, "hull", 0, 0, -0.04);
  taper(m, 0.0, 0.8, 0.15, 0.09, 0.05, 0.04, "glass", 0.24, 0, 0.21);
  taper(m, -1.0, -0.2, 0.18, 0.06, 0.16, 0.05, "trim", 0.27);
  const w = [[-0.95, 0.26], [0.05, 0.26], [-0.5, 0.95], [-1.0, 0.95]];
  slab(m, w, 0.0, 0.035, "hull", "trim"); slab(m, mirrorZ(w), 0.0, 0.035, "hull", "trim");
  for (const z of [1.02, -1.02]) {
    cyl(m, -1.25, 0.15, 0.0, z, 0.13, "trim", 8, "engine", 0.1);
    taper(m, 0.15, 0.45, 0.09, 0.09, 0.02, 0.02, "hull", 0, z);
    m.engines.push([-1.27, 0, z, 0.13]);
  }
  fin(m, [[-1.2, 0.2], [-0.7, 0.2], [-1.0, 0.7], [-1.24, 0.7]], 0, 0.03, "trim");
  cyl(m, -1.36, -1.05, -0.02, 0, 0.16, "dark", 10, "engine");
  m.engines.push([-1.38, -0.02, 0, 0.17]);
  fin(m, [[-0.2, 0.25], [-0.12, 0.25], [-0.14, 0.62], [-0.18, 0.62]], 0, 0.01, "dark");
  m.lights.push([-0.8, 0, 1.17, "#ff4d4d"], [-0.8, 0, -1.17, "#4dff88"], [-1.2, 0.72, 0, "#ffffff"], [-0.16, 0.63, 0, "#ffd36b"]);
  m.decal = [-0.55, 0.04, 0.6];
  return m;
}

function voyager() {
  const m = mesh();
  taper(m, -1.45, 0.1, 0.34, 0.26, 0.32, 0.24, "hull");
  taper(m, 0.1, 1.5, 0.32, 0.24, 0.07, 0.06, "hull", 0, 0, -0.05);
  taper(m, 0.15, 0.95, 0.17, 0.1, 0.05, 0.04, "glass", 0.28, 0, 0.24);
  taper(m, -1.2, -0.1, 0.22, 0.07, 0.2, 0.06, "trim", 0.31);
  // ring around the middle (twelve segments)
  const R = 0.78, segs = 12;
  for (let k = 0; k < segs; k++) {
    const a0 = (k / segs) * Math.PI * 2, a1 = ((k + 1) / segs) * Math.PI * 2;
    const p = (a, r, x) => [x, Math.cos(a) * r, Math.sin(a) * r];
    const v = [p(a0, R, -0.62), p(a1, R, -0.62), p(a1, R, -0.42), p(a0, R, -0.42), p(a0, R - 0.08, -0.62), p(a1, R - 0.08, -0.62), p(a1, R - 0.08, -0.42), p(a0, R - 0.08, -0.42)];
    add(m, v, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 3, 7, 4], [1, 5, 6, 2]], k % 2 ? "trim" : "hull");
  }
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const y = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5;
    taper(m, -0.56, -0.48, 0.03, 0.03, 0.03, 0.03, "dark", y, z);
    taper(m, -0.55, -0.49, Math.abs(Math.sin(a)) * 0.24 + 0.03, Math.abs(Math.cos(a)) * 0.24 + 0.03, Math.abs(Math.sin(a)) * 0.24 + 0.03, Math.abs(Math.cos(a)) * 0.24 + 0.03, "dark", y * 1.0, z * 1.0);
  }
  const w = [[-1.3, 0.3], [-0.7, 0.3], [-1.05, 1.25], [-1.4, 1.3]];
  slab(m, w, -0.05, 0.03, "hull", "trim"); slab(m, mirrorZ(w), -0.05, 0.03, "hull", "trim");
  slab(m, [[-0.2, 0.3], [0.3, 0.3], [0.0, 0.7], [-0.25, 0.7]], -0.04, 0.02, "glass");
  slab(m, mirrorZ([[-0.2, 0.3], [0.3, 0.3], [0.0, 0.7], [-0.25, 0.7]]), -0.04, 0.02, "glass");
  for (const [y, z] of [[0, 0], [0.18, 0.2], [0.18, -0.2], [-0.18, 0.2], [-0.18, -0.2]]) {
    cyl(m, -1.62, -1.3, y, z, z === 0 ? 0.15 : 0.09, "dark", 8, "engine");
    m.engines.push([-1.64, y, z, z === 0 ? 0.16 : 0.1]);
  }
  fin(m, [[-1.4, 0.24], [-0.9, 0.24], [-1.2, 0.8], [-1.44, 0.8]], 0, 0.03, "trim");
  m.lights.push([-1.4, -0.05, 1.3, "#ff4d4d"], [-1.4, -0.05, -1.3, "#4dff88"], [-1.42, 0.82, 0, "#ffffff"], [0, 0.78, 0, "#ffd36b"]);
  m.decal = [-1.0, 0.0, 0.75];
  return m;
}

const MESHES = [scout(), explorer(), voyager()];

// ------------------------------------------------------------------ drawing

function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function shade(rgb, k, add = 0) { return `rgb(${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * k + add)))).join(",")})`; }

/**
 * Draws a ship. opts: { look 0-2, paint {color, color2}, engine {color}, insignia {glyph}, yaw, pitch, roll, t, cx, cy, scale, thrust }
 */
export function drawShip(g, opts) {
  const m = MESHES[Math.max(0, Math.min(2, opts.look || 0))];
  const { yaw = 0.6, pitch = 0.25, roll = 0, cx, cy, scale } = opts;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const tr = ([x, y, z]) => {
    // roll about x, yaw about y, pitch (camera tilt) about the screen's x axis
    let y1 = y * cr - z * sr, z1 = y * sr + z * cr, x1 = x;
    const x2 = x1 * cyw + z1 * syw, z2 = -x1 * syw + z1 * cyw;
    const y3 = y1 * cp - z2 * sp, z3 = y1 * sp + z2 * cp;
    const f = 6 / (6 - z3);
    return [cx + x2 * scale * f, cy - y3 * scale * f, z3, x2, y3];
  };
  const P = m.v.map(tr);
  const light = [-0.35, 0.75, 0.55]; const ll = Math.hypot(...light); light.forEach((v, i) => (light[i] = v / ll));
  const base = hex(opts.paint?.color || "#8a96a8"), trim = hex(opts.paint?.color2 || "#e9eef5");
  const colorOf = { hull: base, trim, glass: [120, 225, 255], dark: [40, 44, 54], engine: [24, 26, 32] };
  const faces = [];
  for (const f of m.f) {
    const p = f.i.map((k) => P[k]);
    // normal in view space (y up, z toward the viewer), turned to face the viewer
    const a = p[0], b = p[1], c = p[2];
    const u = [b[3] - a[3], b[4] - a[4], b[2] - a[2]], v = [c[3] - a[3], c[4] - a[4], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const nl = Math.hypot(...n) || 1; n = n.map((x) => x / nl);
    if (n[2] < 0) n = n.map((x) => -x);
    const d = Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
    const depth = p.reduce((s, q) => s + q[2], 0) / p.length;
    faces.push({ p, tag: f.tag, d, depth });
  }
  faces.sort((a, b) => a.depth - b.depth);
  g.lineJoin = "round";
  for (const f of faces) {
    const rgb = colorOf[f.tag] || base;
    const emissive = f.tag === "glass" ? 40 : 0;
    const k = f.tag === "glass" ? 0.55 + 0.5 * f.d : 0.32 + 0.85 * f.d;
    g.beginPath(); g.moveTo(f.p[0][0], f.p[0][1]); for (let i = 1; i < f.p.length; i++) g.lineTo(f.p[i][0], f.p[i][1]); g.closePath();
    g.fillStyle = shade(rgb, k, emissive); g.fill();
    g.strokeStyle = "rgba(10,14,24,.45)"; g.lineWidth = Math.max(0.6, scale / 140); g.stroke();
    if (f.tag === "hull" && f.d > 0.75) { g.strokeStyle = "rgba(255,255,255,.06)"; g.stroke(); }
  }
  // insignia on the wing
  if (opts.insignia?.glyph && m.decal) {
    const [x, y] = tr(m.decal);
    drawGlyph(g, opts.insignia.glyph, x, y, scale * 0.13, trim);
  }
  // engines and lights glow on top
  const t = opts.t ?? 0;
  g.save(); g.globalCompositeOperation = "lighter";
  const eng = hex(opts.engine?.color || "#5aa9ff");
  for (const e of m.engines) {
    const [x, y] = tr(e); const r = e[3] * scale * (1.6 + (opts.thrust ?? 0.4) + 0.15 * Math.sin(t * 13 + e[2] * 9));
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(0.25, `rgba(${eng.join(",")},.85)`); gr.addColorStop(1, `rgba(${eng.join(",")},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (const [lx, ly, lz, col] of m.lights) {
    const on = reduceMotion() || Math.sin(t * 3 + lx * 5) > -0.2;
    if (!on) continue;
    const [x, y] = tr([lx, ly, lz]); const r = scale * 0.06;
    const c = hex(col);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(0.3, `rgba(${c.join(",")},.8)`); gr.addColorStop(1, `rgba(${c.join(",")},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

export function drawGlyph(g, glyph, x, y, r, rgb = [255, 255, 255]) {
  g.save(); g.translate(x, y);
  g.strokeStyle = `rgba(${rgb.join(",")},.95)`; g.fillStyle = `rgba(${rgb.join(",")},.95)`; g.lineWidth = Math.max(1, r / 5);
  g.beginPath();
  if (glyph === "comet") { g.arc(r * 0.35, -r * 0.2, r * 0.32, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(r * 0.1, -r * 0.05); g.lineTo(-r, r * 0.6); g.moveTo(r * 0.2, r * 0.05); g.lineTo(-r * 0.7, r * 0.75); g.stroke(); }
  else if (glyph === "moons") { g.arc(-r * 0.35, 0, r * 0.4, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(r * 0.45, -r * 0.2, r * 0.28, 0, Math.PI * 2); g.stroke(); }
  else if (glyph === "ring") { g.arc(0, 0, r * 0.45, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(0, 0, r, r * 0.3, -0.3, 0, Math.PI * 2); g.stroke(); }
  else if (glyph === "crest") { g.moveTo(0, -r); g.lineTo(r * 0.8, -r * 0.4); g.lineTo(r * 0.55, r * 0.7); g.lineTo(0, r); g.lineTo(-r * 0.55, r * 0.7); g.lineTo(-r * 0.8, -r * 0.4); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(0, -r * 0.5); g.lineTo(r * 0.2, 0); g.lineTo(0, r * 0.5); g.lineTo(-r * 0.2, 0); g.closePath(); g.fill(); }
  g.restore();
}

/**
 * A live ship view in a canvas: slow turn, drag to rotate (mouse or touch), arrow keys too.
 * getOpts() returns the current look/paint/engine/insignia. Returns { destroy, setFacing }.
 */
export function shipView(canvas, getOpts, { interactive = false, yaw = 0.7, pitch = 0.28, spin = 0.12, bob = true } = {}) {
  let alive = true, raf = 0, rot = yaw, tilt = pitch, drag = null, last = 0;
  const t0 = performance.now();
  const g = canvas.getContext("2d");
  function draw(now) {
    if (!alive) return;
    raf = 0;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const t = (now - t0) / 1000;
    if (!drag && !reduceMotion()) rot += spin * Math.min(0.05, (now - last) / 1000);
    last = now;
    const o = getOpts();
    drawShip(g, { ...o, yaw: rot, pitch: tilt, roll: bob && !reduceMotion() ? Math.sin(t * 0.8) * 0.05 : 0, t, cx: w / 2, cy: h / 2 + (bob && !reduceMotion() ? Math.sin(t * 1.1) * h * 0.012 : 0), scale: Math.min(w, h * 1.6) * (o.size ?? 0.34) });
    if (!reduceMotion() || drag) raf = requestAnimationFrame(draw);
  }
  const kick = () => { if (!raf && alive) raf = requestAnimationFrame(draw); };
  if (interactive) {
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, r: rot, p: tilt }; canvas.setPointerCapture(e.pointerId); kick(); });
    canvas.addEventListener("pointermove", (e) => { if (!drag) return; rot = drag.r + (e.clientX - drag.x) * 0.012; tilt = Math.max(-0.6, Math.min(0.9, drag.p + (e.clientY - drag.y) * 0.008)); kick(); });
    const end = () => { drag = null; kick(); };
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
    canvas.tabIndex = 0;
    canvas.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") rot -= 0.2; else if (e.key === "ArrowRight") rot += 0.2; else if (e.key === "ArrowUp") tilt = Math.max(-0.6, tilt - 0.1); else if (e.key === "ArrowDown") tilt = Math.min(0.9, tilt + 0.1); else return;
      e.preventDefault(); kick(); draw(performance.now());
    });
  }
  const onResize = () => kick();
  window.addEventListener("resize", onResize);
  kick();
  return {
    destroy() { alive = false; if (raf) cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); },
    redraw: () => { kick(); },
    setFacing(y, p) { rot = y; if (p !== undefined) tilt = p; kick(); },
  };
}
