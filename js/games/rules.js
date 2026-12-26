// The three game engines as pure rules: no drawing, no page. Every world plays exactly these, so no world has an easier path.
// Difficulty depends on the chapter (and eases after a failed attempt), never on a student's math or language level.
// Each engine is stepped with step(dt, input) and returns what happened as a list of events the world turns into light and sound.

export const KINDS = [null, "dodge", "puzzle", "defend", "dodge", "puzzle", "defend"];
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** A smooth wandering line, about -1 to 1. */
function wander(seed) { const R = rng(seed), p = Array.from({ length: 4 }, () => R() * 6.283), f = [0.0131, 0.0227, 0.0353, 0.0071]; return (s) => clamp((Math.sin(s * f[0] + p[0]) + Math.sin(s * f[1] + p[1]) * 0.8 + Math.sin(s * f[2] + p[2]) * 0.35 + Math.sin(s * f[3] + p[3]) * 0.5) / 1.75, -1, 1); }

// ------------------------------------------------------------------ Dodge
/** gap: how much room the safe line has each side. every: metres between obstacles. Values go from the start of the run to its end. */
export const DODGE = {
  1: { half: 56, speed: 21, gap: [2.9, 2.1], every: [16, 9.5], gates: 0.3, movers: 0, forks: 0 },
  4: { half: 58, speed: 25, gap: [2.6, 1.95], every: [15, 9.6], gates: 0.34, movers: 0.34, forks: 1 },
};
export const HERO_R = 0.62;
/**
 * Steering with the keys. A tap is a small nudge; holding builds up to full speed; letting go coasts gently to a stop, and
 * changing direction answers at once. Times are in seconds: tap = share of full speed at the start of a press, build = time to
 * reach full speed, press / turn / rest = how fast the hero follows (smaller is snappier).
 */
export const KEYS = { top: 0.88, tap: 0.3, build: 0.36, press: 0.08, turn: 0.05, rest: 0.08 };
function keySteer(vmax) {
  const axis = () => ({ held: 0, dir: 0 }), ax = axis(), ay = axis();
  const one = (a, k, v, dt, top) => { if (k !== a.dir) { a.dir = k; a.held = 0; } else if (k) a.held += dt; const b = Math.min(1, a.held / KEYS.build), want = k * top * (KEYS.tap + (1 - KEYS.tap) * b * (2 - b)), tau = !k ? KEYS.rest : v * k < -0.2 ? KEYS.turn : KEYS.press; return v + (want - v) * (1 - Math.exp(-dt / tau)); };
  return (S, kx, ky, dt) => { const d = kx && ky ? 0.8 : 1; S.vx = one(ax, kx, S.vx, dt, vmax * KEYS.top * d); S.vy = one(ay, ky, S.vy, dt, vmax * KEYS.top * 0.85 * d); };
}
/** flat: the hero stays on a surface (water, a slope) and only steers left and right; the obstacles are the same width across. */
export function makeDodge({ chapter = 1, flat = false, ease = 0, powers = {}, lives = 5, checkpoint = false, easy = false } = {}) {
  const D = DODGE[chapter], hx = flat ? 7.4 : 6.6, hy = flat ? 0 : 3.7, speed = D.speed * (1 - 0.3 * ease) * (easy ? 0.86 : 1), half = D.half * D.speed, len = half * 2, R = rng(chapter * 977 + 5), wx = wander(chapter * 31 + 1), wy = wander(chapter * 47 + 9);
  const line = (s) => { const k = Math.min(1, s / 120); return [wx(s) * hx * 0.78 * k, wy(s) * hy * 0.75 * k]; }, room = (s) => lerp(D.gap[0], D.gap[1], s / len) * (1 + 0.55 * ease) * (easy ? 1.15 : 1) * (flat ? 0.84 : 1.1);
  const haz = [], items = [], forks = []; let id = 0;
  const put = (s, x, y, r, o = {}) => haz.push({ id: id++, s, x, y: flat ? 0 : y, r, x0: x, y0: flat ? 0 : y, kind: "rock", amp: 0, ax: 1, ay: 0, w: 0, ph: 0, ...o });
  if (D.forks) for (const k of [0.3, 0.78]) forks.push({ s0: len * k, s1: len * k + 175, bold: R() < 0.5 ? -1 : 1 });
  const forkAt = (s) => forks.find((f) => s > f.s0 - 26 && s < f.s1 + 26);
  for (let s = 95; s < len - 55;) {
    const g = room(s), fk = forkAt(s), t = s / len; if (Math.abs(s - half) < 45) { s += 9; continue; } // a breath of open space around the checkpoint
    if (!fk) {
      const [px, py] = line(s), q = R();
      if (q < D.gates) { // a wall with one opening on the safe line
        if (flat) { for (const sd of [-1, 1]) for (let x = px + sd * (g + 1.15), n = 0; Math.abs(x) < hx + 1.6 && n < 5; x += sd * 2.35, n++) put(s + (R() - 0.5) * 1.4, x, 0, 1.0 + R() * 0.3, { gate: 1 }); }
        else for (let a = 0, n = 13; a < n; a++) { const an = (a / n) * 6.283 + R() * 0.2; for (const k of [g + 1.25, g + 3.5]) { const x = px + Math.cos(an) * k, y = py + Math.sin(an) * k * 0.92; if (Math.abs(x) < hx + 1.2 && Math.abs(y) < hy + 1.2) put(s + (R() - 0.5) * 2, x, y, 0.95 + R() * 0.35, { gate: 1 }); } }
      } else if (q < D.gates + D.movers) { // something that sweeps across, but never closes the safe line
        const sd = R() < 0.5 ? -1 : 1, r = 1.15 + R() * 0.25, reach = 2.6 + R() * 1.4, up = !flat && R() < 0.45;
        if (up) put(s, px + (R() - 0.5) * 2, py + sd * (g * 0.92 + r + reach), r, { kind: "mover", amp: reach, ax: 0, ay: 1, w: 1.5 + R() * 0.6, ph: R() * 6.28 });
        else put(s, px + sd * (g * 0.92 + r + reach), py, r, { kind: "mover", amp: reach, w: 1.5 + R() * 0.6, ph: R() * 6.28 });
        put(s + 3, px - sd * (g + 1.4 + R()), py + (R() - 0.5) * 2, 0.9 + R() * 0.4);
      } else for (let n = 0, m = flat ? 3 : 4; n < m; n++) for (let k = 0; k < 9; k++) { const r = 0.75 + R() * 0.75, x = (R() * 2 - 1) * (hx + 0.6), y = (R() * 2 - 1) * (hy + 0.6); if (Math.hypot(x - px, flat ? 0 : y - py) > g + r && (k > 6 || Math.hypot(x - px, flat ? 0 : y - py) < g + r + 2.8)) { put(s + (R() - 0.5) * 5, x, y, r); break; } }
    } else if (s > fk.s0 && s < fk.s1) { // two ways round: the bold side is tighter but richer
      for (const sd of [-1, 1]) { const bold = sd === fk.bold, c = sd * 4.1, room2 = bold ? 1.75 : 2.3, side = R() < 0.5 ? -1 : 1; put(s, clamp(c + side * (room2 + 0.8), -hx - 1, hx + 1), (R() - 0.5) * hy, bold ? 1.05 : 0.8); if (bold && !flat) put(s + 4, c, (R() < 0.5 ? -1 : 1) * (hy * 0.4 + 1.6), 0.9); }
    }
    s += lerp(D.every[0], D.every[1], t) * (1 + 0.5 * ease);
  }
  for (const f of forks) for (let s = f.s0; s < f.s1; s += 3.1) for (const y of flat ? [0] : [-hy * 0.8, 0, hy * 0.8]) put(s, Math.sin(s * 0.09) * 0.35, y, 0.95, { kind: "wall" });
  for (let s = 60; s < len - 40; s += 46 + R() * 20) { const fk = forkAt(s); for (let i = 0; i < 5; i++) { const q = s + i * 4.6; if (fk) { if (i < 4) items.push({ id: id++, s: q, x: fk.bold * 4.1, y: Math.sin(i) * hy * 0.2, kind: "spark" }); } else { const [x, y] = line(q); items.push({ id: id++, s: q, x, y, kind: "spark" }); } } }
  for (const k of [0.22, 0.43, 0.66, 0.9]) { const s = len * k, fk = forkAt(s), [x, y] = line(s); items.push({ id: id++, s, x: fk ? fk.bold * 4.1 : clamp(x + (R() < 0.5 ? -1.4 : 1.4), -hx, hx), y, kind: "mend" }); }
  haz.sort((a, b) => a.s - b.s); items.sort((a, b) => a.s - b.s);
  const vmax = 13.5 * (1 + 0.13 * (powers.speed || 0)), pull = 1.5 + 1.25 * (powers.magnet || 0), steer = keySteer(13.5 * (1 + 0.13 * (powers.speed || 0))), S = {
    type: "dodge", chapter, flat, hx, hy, len, half, haz, items, forks, line, room, speed, t: 0, s: checkpoint ? half : 0, x: 0, y: 0, vx: 0, vy: 0, pace: 1, lives, guard: powers.shield || 0, sparks: 0, safe: 0, checkpoint, over: null, vmax,
    get progress() { return clamp(S.s / len, 0, 1); },
    /** input: { x, y } where the hero should be (or null) and { kx, ky } from the keys. */
    step(dt, input = {}) {
      const ev = []; if (S.over) return ev; S.t += dt; S.safe = Math.max(0, S.safe - dt); S.pace += (1 - S.pace) * Math.min(1, dt * 1.6); const s0 = S.s; S.s += speed * S.pace * dt;
      const point = input.x !== undefined && input.x !== null && !input.kx && !input.ky; let wantX = 0, wantY = 0;
      if (!point) { steer(S, Math.sign(input.kx || 0), Math.sign(input.ky || 0), dt); wantX = S.vx; wantY = S.vy; } else { wantX = clamp((input.x - S.x) * 9, -vmax, vmax); wantY = clamp((input.y - S.y) * 9, -vmax, vmax); }
      if (easy) { const fk = forkAt(S.s + 12), [lx, ly] = fk ? [Math.sign(S.x || 1) * 4.1, 0] : line(S.s + speed * 0.4), near = haz.some((h) => !h.gone && h.s > S.s && h.s < S.s + speed * 0.75 && Math.hypot(h.x - S.x, h.y - S.y) < h.r + 1.5); if (near) { const h = point ? 0.6 : 0.35; wantX = lerp(wantX, clamp((lx - S.x) * 7, -vmax, vmax), h); wantY = lerp(wantY, clamp((ly - S.y) * 7, -vmax, vmax), h); } }
      const A = 120 * dt; S.vx += clamp(wantX - S.vx, -A, A); S.vy += clamp(wantY - S.vy, -A, A); S.x = clamp(S.x + S.vx * dt, -hx, hx); S.y = flat ? 0 : clamp(S.y + S.vy * dt, -hy, hy);
      for (const h of haz) {
        if (h.s < S.s - 12 || h.gone) continue; if (h.s > S.s + 130) break;
        if (h.amp) { const k = Math.sin(S.t * h.w + h.ph) * h.amp; h.x = h.x0 + h.ax * k; h.y = h.y0 + h.ay * k; }
        if (S.safe > 0) continue; const ds = h.s < S.s ? Math.max(0, s0 - h.s) : h.s - S.s, d = Math.hypot(h.x - S.x, h.y - S.y, ds);
        if (d < h.r + HERO_R * 0.86) { S.safe = 1.7; S.pace = 0.55; if (h.kind !== "wall") h.gone = true; else S.vx = Math.sign(S.x - h.x || 1) * vmax; if (S.guard > 0) { S.guard--; ev.push({ e: "guard", h }); } else { S.lives--; ev.push({ e: "hit", h }); if (S.lives <= 0) { S.over = "lost"; ev.push({ e: "lost" }); return ev; } } }
        else if (!h.passed && h.s <= S.s) { h.passed = true; if (d < h.r + 1.7) ev.push({ e: "near", h }); }
      }
      for (const i of items) {
        if (i.got || i.s < S.s - 6) continue; if (i.s > S.s + 40) break; const d = Math.hypot(i.x - S.x, i.y - S.y, (i.s - S.s) * 0.7);
        if (d < pull + 1.2 && i.s < S.s + 9) { const k = Math.min(1, dt * (6 + 3 * (powers.magnet || 0))); i.x += (S.x - i.x) * k; i.y += (S.y - i.y) * k; }
        if (d < 1.35) { i.got = true; if (i.kind === "mend") { if (S.lives < 5) S.lives++; else S.guard = Math.min(4, S.guard + 1); ev.push({ e: "mend", i }); } else { S.sparks++; ev.push({ e: "spark", i }); if (S.sparks % 15 === 0) { S.guard = Math.min(4, S.guard + 1); ev.push({ e: "charged" }); } } }
      }
      if (!S.checkpoint && S.s >= half) { S.checkpoint = true; S.guard = Math.max(S.guard, powers.shield || 0); ev.push({ e: "checkpoint" }); }
      if (S.s >= len) { S.over = "won"; ev.push({ e: "won" }); } return ev;
    },
    jump(to) { S.s = to === "end" ? len - speed * 5 : half - 2; S.checkpoint = to === "end"; },
  }; return S;
}

// ------------------------------------------------------------------ Puzzle
/** Directions: 0 up, 1 right, 2 down, 3 left. A straight piece joins r and r+2, a bend joins r and r+1. */
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const PUZZLE = {
  2: [{ w: 5, h: 4, colours: 1, live: true }, { w: 6, h: 4, colours: 1 }, { w: 6, h: 5, colours: 1 }, { w: 7, h: 5, colours: 1 }],
  5: [{ w: 6, h: 4, colours: 2, live: true }, { w: 7, h: 5, colours: 2, blocked: 3 }, { w: 7, h: 5, colours: 3, blocked: 3 }, { w: 8, h: 6, colours: 3, blocked: 5 }],
};
export const joins = (c) => (c.kind === "I" ? [c.rot % 4, (c.rot + 2) % 4] : c.kind === "L" ? [c.rot % 4, (c.rot + 1) % 4] : []);
const seg = (a, b) => ((a + 2) % 4 === b ? { kind: "I", rot: a % 2 } : { kind: "L", rot: (a + 1) % 4 === b ? a : b });
export function makeBoard(spec, seed) {
  const { w, h, colours } = spec, at = (x, y) => y * w + x;
  for (let tries = 0; ; tries++) {
    const R = rng(seed + tries * 7919), cells = new Array(w * h).fill(null), ends = [], rowsL = [...Array(h).keys()].sort(() => R() - 0.5), rowsR = [...Array(h).keys()].sort(() => R() - 0.5); let ok = true;
    for (let c = 0; c < colours && ok; c++) {
      const y0 = rowsL[c], y1 = rowsR[c], used = new Set(), path = [[0, y0]]; used.add(at(0, y0)); const min = w + Math.floor(h * (colours > 1 ? 0.4 : 1) * (0.6 + R() * 0.8)); if (cells[at(0, y0)] || cells[at(w - 1, y1)]) { ok = false; break; }
      let steps = 0; while (steps++ < 400) { const [x, y] = path.at(-1); if (x === w - 1 && y === y1 && path.length >= min) break; const o = [0, 1, 2, 3].filter((d) => { const a = x + DX[d], b = y + DY[d]; return a >= 0 && b >= 0 && a < w && b < h && !used.has(at(a, b)) && !cells[at(a, b)]; }); if (!o.length || (x === w - 1 && y === y1)) { if (path.length < 2) break; path.pop(); continue; } const d = o[Math.floor(R() * o.length)]; path.push([x + DX[d], y + DY[d]]); used.add(at(x + DX[d], y + DY[d])); }
      const e = path.at(-1); if (e[0] !== w - 1 || e[1] !== y1) { ok = false; break; }
      path.forEach(([x, y], i) => { const a = i ? dirTo(path[i], path[i - 1]) : 3, b = i < path.length - 1 ? dirTo(path[i], path[i + 1]) : 1; cells[at(x, y)] = { x, y, ...seg(a, b), path: c, order: i }; }); ends.push({ y0, y1, path });
    }
    if (!ok) continue;
    let left = spec.blocked || 0; const free = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!cells[at(x, y)]) free.push([x, y]); free.sort(() => R() - 0.5); if (free.length < left) continue;
    for (const [x, y] of free) cells[at(x, y)] = left-- > 0 ? { x, y, kind: "B", rot: 0, path: -1 } : { x, y, kind: R() < 0.55 ? "L" : "I", rot: Math.floor(R() * 4), path: -1 };
    for (const c of cells) { c.want = c.rot; if (c.path >= 0) c.rot = c.kind === "I" ? (R() < 0.8 ? c.want + 1 : c.want) % 2 : (c.want + (R() < 0.85 ? 1 + Math.floor(R() * 3) : 0)) % 4; }
    const b = { ...spec, cells, ends, at: (x, y) => cells[at(x, y)] }; if (!Array.from({ length: colours }, (_, c) => flow(b, c)).every((f) => f.ok)) return b;
  }
}
const dirTo = (a, b) => (b[1] < a[1] ? 0 : b[0] > a[0] ? 1 : b[1] > a[1] ? 2 : 3);
/** Follows the energy of one colour: the pieces it reaches, and whether it gets all the way to its own far end. */
export function flow(b, c) {
  let x = 0, y = b.ends[c].y0, from = 3; const cells = [];
  for (let n = 0; n < 200; n++) { const t = b.at(x, y), j = joins(t); if (!j.includes(from)) return { ok: false, cells, leak: { x, y, from } }; const out = j.find((d) => d !== from); cells.push({ x, y, from, out }); const a = x + DX[out], q = y + DY[out]; if (a === b.w) return { ok: q === b.ends[c].y1, cells, leak: q === b.ends[c].y1 ? null : { x: a, y: q, from: 3 } }; if (a < 0 || q < 0 || q >= b.h) return { ok: false, cells, leak: { x: a, y: q, from: (out + 2) % 4 } }; x = a; y = q; from = (out + 2) % 4; }
  return { ok: false, cells, leak: null };
}
export function makePuzzle({ chapter = 2, ease = 0, powers = {}, lives = 5, checkpoint = false, easy = false, seed = 0 } = {}) {
  const specs = PUZZLE[chapter], S = {
    type: "puzzle", chapter, t: 0, lives, guard: powers.shield || 0, hints: powers.focus || 0, checkpoint, over: null, n: checkpoint ? 2 : 0, count: specs.length, board: null, testing: 0, result: null,
    get progress() { return clamp((S.n + (S.over === "won" ? 1 : 0)) / specs.length, 0, 1); },
    load() { S.board = makeBoard(specs[S.n], chapter * 1000 + S.n * 101 + seed * 13); if (easy) S.board.live = true; let fix = Math.round(ease * 0.8 * S.board.ends[0].path.length); for (const c of S.board.cells.filter((q) => q.path >= 0).sort((a, b) => a.order - b.order)) if (fix-- > 0) { c.rot = c.want; c.lock = true; } S.testing = 0; S.result = null; },
    turn(x, y, d = 1) { const c = S.board.at(x, y); if (S.testing || S.over || !c || c.kind === "B" || c.lock) return false; c.rot = (c.rot + d + 4) % 4; return true; },
    /** Turns the next wrong piece the right way and holds it there. */
    hint() { if (S.hints <= 0 || S.testing || S.over) return null; const c = S.board.cells.filter((q) => q.path >= 0 && !q.lock && !same(q)).sort((a, b) => a.path - b.path || a.order - b.order)[0]; if (!c) return null; c.rot = c.want; c.lock = true; S.hints--; return c; },
    /** Sends the energy through. The answer comes as events while it travels. */
    test() { if (S.testing || S.over) return null; S.result = S.board.ends.map((_, c) => flow(S.board, c)); S.testing = 0.0001; S.span = Math.min(3.4, 0.5 + Math.max(...S.result.map((r) => r.cells.length)) * 0.13); return S.result; },
    step(dt) {
      const ev = []; S.t += dt; if (!S.testing || S.over) return ev; S.testing += dt; if (S.testing < S.span) return ev; S.testing = 0;
      if (S.result.every((r) => r.ok)) { ev.push({ e: "solved", n: S.n }); if (S.n === specs.length - 1) { S.over = "won"; ev.push({ e: "won" }); } else { S.n++; if (S.n === 2 && !S.checkpoint) { S.checkpoint = true; S.guard = Math.max(S.guard, powers.shield || 0); ev.push({ e: "checkpoint" }); } S.next = true; } }
      else { const leaks = S.result.map((r, c) => ({ c, ...r.leak })).filter((_, i) => !S.result[i].ok); if (S.guard > 0) { S.guard--; ev.push({ e: "guard", leaks }); } else { S.lives--; ev.push({ e: "hit", leaks }); if (S.lives <= 0) { S.over = "lost"; ev.push({ e: "lost" }); } } }
      return ev;
    },
    jump(to) { S.n = to === "end" ? specs.length - 1 : 2; S.checkpoint = true; S.load(); if (to === "end") for (const c of S.board.cells) if (c.path >= 0 && c.order > 0) c.rot = c.want; },
  }; const same = (c) => (c.kind === "I" ? c.rot % 2 === c.want % 2 : c.rot === c.want); S.right = same; S.load(); return S;
}

// ------------------------------------------------------------------ Defend
/** T: seconds to arrive. sway: how far it weaves. */
export const FOES = { drift: { T: 10.5, hp: 1, r: 0.9, sway: 0.05 }, weave: { T: 10, hp: 1, r: 0.85, sway: 0.3 }, dart: { T: 6.6, hp: 1, r: 0.7, sway: 0 }, brute: { T: 15.5, hp: 3, r: 1.5, sway: 0.03 }, split: { T: 11, hp: 1, r: 1.15, sway: 0.1 }, orb: { T: 6.4, hp: 1, r: 0.6, sway: 0.08 } };
export const DEFEND = {
  3: { half: 56, every: [1.6, 0.8], sides: 1, mix: [["drift", 1, 1], ["weave", 0.1, 0.9], ["dart", 0, 0.45], ["brute", 0, 0.32], ["split", 0, 0]], boss: false },
  6: { half: 50, every: [1.42, 0.92], sides: 2, mix: [["drift", 0.8, 0.6], ["weave", 0.7, 0.9], ["dart", 0.25, 0.6], ["brute", 0.2, 0.4], ["split", 0.1, 0.5]], boss: true },
};
export function makeDefend({ chapter = 3, ease = 0, powers = {}, lives = 5, checkpoint = false, easy = false } = {}) {
  const D = DEFEND[chapter], R = rng(chapter * 613 + 2), total = D.half * 2, slow = (1 + 0.45 * ease) * (easy ? 1.12 : 1), plan = [];
  for (let t = 1.2, n = 0; t < total - 4; n++) {
    const k = t / total, sum = D.mix.reduce((a, [, p, q]) => a + lerp(p, q, k), 0); let q = R() * sum, kind = "drift"; for (const [name, a, b] of D.mix) { q -= lerp(a, b, k); if (q <= 0) { kind = name; break; } }
    if (Math.abs(t - D.half) > 5.5) { const side = D.sides === 2 ? (k < 0.18 ? 0 : k < 0.32 ? 1 : R() < 0.5 ? 0 : 1) : 0, u = (R() * 2 - 1) * 0.92, v = R() * 1.5 - 0.5, row = n % 9 === 8 && kind === "drift" ? 3 : 1; for (let i = 0; i < row; i++) plan.push({ t: t + i * 0.32, kind, side, u: clamp(u + (i - (row - 1) / 2) * 0.4, -1, 1), v }); }
    t += lerp(D.every[0], D.every[1], k) * (1 + 0.75 * ease) * (0.8 + R() * 0.4);
  }
  const wait = 0.27 * (1 - 0.13 * (powers.speed || 0)); let next = 0, id = 1; const S = {
    type: "defend", chapter, sides: D.sides, t: checkpoint ? D.half : 0, total, foes: [], shots: [], drops: [], lives, guard: powers.shield || 0, checkpoint, over: null, cool: 0, boss: null, felled: 0, wait,
    get progress() { return clamp((S.t / total) * (D.boss ? 0.8 : 1) + (S.boss ? 0.2 * (S.boss.down / 3) : 0), 0, 1); },
    add(kind, o = {}) { const F = FOES[kind], f = { id: id++, kind, side: 0, u0: 0, v0: 0, u: 0, v: 0, d: 1, t: 0, T: F.T * slow, hp: F.hp, max: F.hp, r: F.r, sway: F.sway, ph: R() * 6.28, d0: 1, ...o }; S.foes.push(f); return f; },
    /** Fires at a foe, a drop, a boss part, or nothing (a miss still costs the wait). Returns the shot, or null while recharging. */
    fire(target, aim) { if (S.cool > 0 || S.over) return null; S.cool = wait; const d = target ? target.d ?? 0.6 : 1, sh = { id: id++, target: target || null, aim, t: 0, T: 0.13 + 0.3 * d }; S.shots.push(sh); return sh; },
    step(dt) {
      const ev = []; if (S.over) return ev; S.cool = Math.max(0, S.cool - dt); if (!S.boss) S.t += dt;
      while (next < plan.length && plan[next].t <= S.t) { const p = plan[next++]; const f = S.add(p.kind, { side: p.side, u0: p.u, v0: p.v }); place(f); ev.push({ e: "come", f }); }
      if (!S.checkpoint && S.t >= D.half) { S.checkpoint = true; S.guard = Math.max(S.guard, powers.shield || 0); ev.push({ e: "checkpoint" }); }
      for (const f of S.foes) { f.t += dt; place(f); if (f.d <= 0 && !f.dead) { f.dead = true; if (S.guard > 0) { S.guard--; ev.push({ e: "guard", f }); } else { S.lives--; ev.push({ e: "hit", f }); if (S.lives <= 0) { S.over = "lost"; ev.push({ e: "lost" }); return ev; } } } }
      for (const s of S.shots) { s.t += dt; if (s.t < s.T || s.done) continue; s.done = true; const f = s.target; if (!f || f.dead || f.got) continue;
        if (f.kind === "mend" || f.kind === "burst") { take(f, ev); continue; }
        if (f.part !== undefined) { if (!f.open) { ev.push({ e: "clang", f }); continue; } f.hp--; ev.push({ e: "wound", f }); if (f.hp <= 0) { f.dead = true; S.boss.down++; ev.push({ e: "part", f }); openNext(); if (S.boss.down === 3) { for (const q of S.foes) if (!q.dead) { q.dead = true; ev.push({ e: "fell", f: q }); } S.over = "won"; ev.push({ e: "won" }); return ev; } } continue; }
        f.hp--; if (f.hp > 0) { ev.push({ e: "wound", f }); continue; } f.dead = true; S.felled++; ev.push({ e: "fell", f });
        if (f.kind === "split") for (const q of [-1, 1]) S.add("dart", { side: f.side, u0: clamp(f.u + q * 0.35, -1, 1), v0: f.v, d0: f.d, T: FOES.dart.T * slow * 0.85 * Math.max(0.45, f.d), small: true });
        if (S.felled % 11 === 0) { const g = { id: id++, kind: S.lives < 5 && S.felled % 22 === 0 ? "mend" : S.felled % 22 === 0 ? "burst" : S.lives < 4 ? "mend" : "burst", side: f.side, u: f.u, v: f.v, d: Math.max(0.3, f.d), t: 0 }; S.drops.push(g); ev.push({ e: "drop", g }); } }
      for (const g of S.drops) { g.t += dt; if (g.got) continue; if (powers.magnet && g.t > 3.4 - powers.magnet) take(g, ev); else if (g.t > 7) { g.got = true; g.lost = true; } }
      if (S.boss) { const b = S.boss; b.t += dt; b.d = Math.max(0.62, 1.25 - b.t * 0.16); for (const p of b.parts) { p.d = b.d; if (p.now) p.open = (b.t - p.from) % 5.2 < 3.9; } b.next -= dt; if (b.next <= 0 && b.d < 0.75) { b.next = (2.5 - b.down * 0.25) * slow; const f = S.add("orb", { side: 0, u0: (R() - 0.5) * 1.5, v0: R() * 0.9 - 0.1, d0: b.d, T: FOES.orb.T * slow }); ev.push({ e: "come", f, boss: true }); } }
      S.foes = S.foes.filter((f) => !f.dead); S.shots = S.shots.filter((s) => !s.done); S.drops = S.drops.filter((g) => !g.got);
      if (S.t >= total - 1 && next >= plan.length && !S.foes.length) { if (D.boss && !S.boss) { const hp = Math.round(8 * (1 - 0.4 * ease)); S.boss = { t: 0, d: 1.25, down: 0, next: 3, parts: [-0.42, 0.42, 0].map((u, i) => ({ id: id++, part: i, u, v: i === 2 ? 0.42 : 0.1, d: 1.25, hp, max: hp, open: false, now: false, from: 0, r: 1.2 })) }; openNext(); ev.push({ e: "boss" }); } else if (!D.boss) { S.over = "won"; ev.push({ e: "won" }); } }
      return ev;
    },
    jump(to) { S.checkpoint = true; S.t = to === "end" ? total - 6 : D.half; while (next < plan.length && plan[next].t < S.t) next++; S.foes = []; },
  };
  if (checkpoint) while (next < plan.length && plan[next].t < S.t) next++;
  function place(f) { f.d = f.d0 * (1 - f.t / f.T); const k = f.d / f.d0; f.u = f.u0 * (0.12 + 0.88 * k) + Math.sin(f.t * 1.7 + f.ph) * f.sway * k; f.v = f.v0 * (0.1 + 0.9 * k) + Math.sin(f.t * 1.2 + f.ph * 2) * f.sway * 0.4 * k; }
  function openNext() { const p = S.boss.parts.find((q) => !q.dead); if (p) { p.now = true; p.from = S.boss.t - 5.2 + 1.3 + 3.9 * 0; } }
  function take(g, ev) { g.got = true; if (g.kind === "mend") { if (S.lives < 5) S.lives++; else S.guard = Math.min(4, S.guard + 1); ev.push({ e: "mend", g }); } else { ev.push({ e: "burst", g }); for (const f of S.foes) if (!f.dead && f.d < 0.75) { f.hp -= 2; if (f.hp <= 0) { f.dead = true; ev.push({ e: "fell", f }); } else ev.push({ e: "wound", f }); } } }
  return S;
}
export const makeGame = (o) => ({ dodge: makeDodge, puzzle: makePuzzle, defend: makeDefend })[KINDS[o.chapter]](o);
