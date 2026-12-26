// Draws the three kinds of story game in a world's own scene. The rules live in rules.js; the models, places, colours and movement
// come from the world's skin (space.js, sea.js, wizard.js, forest.js). Nothing here decides what a world looks like.
import { patch, rng, T } from "../engine/stage.js?v=202612252156";
import { reduceMotion } from "../worlds/core.js?v=202612252156";
import { bubble, Glows, halo, Shake, Shocks, Sparks, Trail, V } from "./fx.js?v=202612252156";
import { flow } from "./rules.js?v=202612252156";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (dt, k) => 1 - Math.exp(-dt * k);
export { clamp, damp, ss };
/** Ice: bright rims, cloudy inside, sharp glints. */
export const iceMat = (tint = "#a8dcff") => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color(tint) }, warm: { value: 0 } }, vertexShader: "varying vec3 n,v,o; void main(){ o=position; vec4 q=modelViewMatrix*instOr()*vec4(position,1.); n=normalMatrix*normal; v=-q.xyz; gl_Position=projectionMatrix*q; }".replace("instOr()*", ""), fragmentShader: "uniform vec3 c; uniform float warm; varying vec3 n,v,o; void main(){ vec3 N=normalize(n),V=normalize(v); float f=1.-abs(dot(N,V)); vec3 L=normalize(vec3(-.4,.7,.6)); float s=pow(max(dot(reflect(-L,N),V),0.),40.); float g=.5+.5*sin(o.y*9.+o.x*13.); vec3 k=mix(c,vec3(1.,.72,.42),warm*.7); gl_FragColor=vec4(k*(.10+.18*g+.95*pow(f,1.6))+vec3(1.)*s*1.6,.34+.5*f); }" });
const M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), E = new T.Euler(), P = V(), P2 = V(), Sc = V(), UP = V(0, 1, 0), Z = V(0, 0, 1);

class View {
  constructor(S, o) {
    this.S = S; this.o = o; this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(50, 1, 0.1, 2500); this.calm = reduceMotion(); this.t = 0; this.intro = 0; this.end = 0; this.over = null; this.ticks = []; this.R = rng(o.chapter * 71 + 3);
    this.sparks = new Sparks(this.scene, { n: 1800, drag: 1.4 }); this.smoke = new Sparks(this.scene, { n: 260, drag: 1.1, soft: 0.34, add: false }); this.glows = new Glows(this.scene, 220); this.shocks = new Shocks(this.scene, 8); this.shake = new Shake(); this.flash = new T.PointLight("#fff", 0, 60, 1.6); this.scene.add(this.flash);
    this.hit = "#ff8a4a"; this.guardC = "#7fd0ff"; this.mendC = "#8fffb0"; this.sparkC = "#ffe08a"; this.bits = "#c9b8a8"; this.dustC = "#77706a"; this.heroIn = new T.Group(); this.hero = new T.Group(); this.hero.add(this.heroIn); this.scene.add(this.hero); this.trails = []; this.tails = [];
  }
  onTick(f) { this.ticks.push(f); }
  /** The bubble that shows a guard is up. */
  ward(r, color = this.guardC, y = 0) { this.guardC = color; this.bub = bubble(color, r); this.bub.position.y = y; this.hero.add(this.bub); }
  addTrail(at, style) { const t = new Trail(this.scene, style.n || 40); t.style(style); this.trails.push(t); this.tails.push(at); }
  light(p, color, k) { this.flash.position.copy(p); this.flash.color.set(color); this.flash.intensity = k; }
  boom(p, { size = 1, color = this.hit, bits = this.bits, dust = this.dustC, shake = 0.3 } = {}) {
    this.sparks.burst(p, { n: 34 * size, color, glow: 4, speed: 13 * size, size: 0.34 * size, life: 0.8 }); this.sparks.burst(p, { n: 16, color: bits, glow: 0.9, speed: 8 * size, size: 0.42 * size, life: 1.1 }); this.smoke.burst(p, { n: 7, color: dust, glow: 0.35, speed: 3 * size, size: 2 * size, life: 1.5 }); this.shocks.go(p, 0.3 * size, 3.6 * size, color, 0.55); this.shake.hit(shake); this.light(p, color, 90 * size);
  }
  base(dt, t) {
    const h = this.S.h || 700; this.flash.intensity *= Math.exp(-dt * 7); for (const f of this.ticks) f(t, dt, this); this.sparks.tick(dt, this.camera, h); this.smoke.tick(dt, this.camera, h); this.shocks.tick(dt);
    if (this.bub) { const u = this.bub.material.uniforms; u.t.value = t; u.k.value += ((this.G.guard > 0 && !this.over ? 0.55 + 0.12 * this.G.guard : 0) - u.k.value) * damp(dt, 6); u.hit.value *= Math.exp(-dt * 4); this.bub.visible = u.k.value + u.hit.value > 0.01; }
    this.shake.tick(this.camera, dt); this.camera.updateMatrixWorld(); this.glows.tick(this.camera, h);
  }
  dispose() { const seen = new Set(); this.scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } }); this.gone?.(); }
}

// ------------------------------------------------------------------ Dodge
export class DodgeView extends View {
  constructor(S, o) { super(S, o); this.cam = { back: 8.6, up: 2.1, ahead: 17, fov: 60, follow: 0.62, look: 0.5 }; this.path = (s) => V(0, 0, -s); this.kinds = {}; this.bank = 1; this.frames = Array.from({ length: 8 }, () => ({ p: V(), r: V(), u: V(), f: V() })); this.fi = 0; this.far = 175; this.lost = 0; this.vel = V(); }
  /** The place and directions of the route at a distance s. */
  at(s) { const F = this.frames[this.fi++ % 8]; F.p.copy(this.path(s)); F.f.copy(this.path(s + 1.5)).sub(this.path(s - 1.5)).normalize(); F.r.crossVectors(F.f, UP).normalize(); F.u.crossVectors(F.r, F.f); return F; }
  point(s, x, y, out = V()) { const F = this.at(s); return out.copy(F.p).addScaledVector(F.r, x).addScaledVector(F.u, y); }
  begin(G) { this.G = G; }
  event(ev) {
    const G = this.G;
    for (const e of ev) {
      const p = e.h ? this.point(e.h.s, e.h.x, e.h.y) : this.hero.position.clone();
      if (e.e === "hit") { this.boom(p, { size: 1.25, shake: 0.75 }); this.lurch = 1; }
      else if (e.e === "guard") { this.boom(p, { size: 1, color: this.guardC, shake: 0.4 }); if (this.bub) this.bub.material.uniforms.hit.value = 1; this.lurch = 0.5; }
      else if (e.e === "near") { this.sparks.burst(p.lerp(this.hero.position, 0.5), { n: 6, color: this.sparkC, glow: 2, speed: 5, size: 0.16, life: 0.4 }); this.shake.hit(0.12); }
      else if (e.e === "spark") this.sparks.burst(this.hero.position, { n: 8, color: this.sparkC, glow: 3, speed: 5, size: 0.2, life: 0.45 });
      else if (e.e === "mend" || e.e === "charged") { const c = e.e === "mend" ? this.mendC : this.guardC; this.sparks.burst(this.hero.position, { n: 30, color: c, glow: 3, speed: 7, size: 0.26, life: 0.8 }); this.shocks.go(this.hero.position, 0.6, 3, c, 0.6); if (this.bub) this.bub.material.uniforms.hit.value = 0.6; }
      else if (e.e === "checkpoint") { this.shocks.go(this.hero.position, 1, 16, this.guardC, 1.3, 0.8); this.sparks.burst(this.hero.position, { n: 50, color: this.guardC, glow: 3, speed: 14, size: 0.3, life: 1 }); }
      else if (e.e === "won") { this.over = "won"; this.shocks.go(this.hero.position, 1, 24, this.sparkC, 1.6); }
      else if (e.e === "lost") this.over = "lost";
      this.onEvent?.(e, p);
    } void G;
  }
  frame(dt, t, live) {
    const G = this.G; this.t += dt; this.intro = Math.min(1, this.intro + dt / 3.2); if (this.over) { this.end += dt; if (this.over === "won") G.s += G.speed * dt * (1 + Math.min(1.2, this.end * 0.6)) * (this.stopS ? clamp((this.stopS - G.s) / 40, 0, 1) : 1); else { this.lost = Math.min(1, this.lost + dt * 0.8); G.s += G.speed * dt * (1 - this.lost) * 0.5; } G.vx *= 0.95; G.vy *= 0.95; if (this.over === "won") { G.x *= 1 - dt * 1.2; G.y *= 1 - dt * 1.2; } }
    const F = this.at(G.s), h = this.hero; P.copy(h.position); h.position.copy(F.p).addScaledVector(F.r, G.x).addScaledVector(F.u, G.y - (this.over === "lost" ? this.lost * this.lost * 3 : 0)); this.vel.copy(h.position).sub(P).divideScalar(Math.max(dt, 0.001)); if (this.vel.length() > 200) this.vel.set(0, 0, 0);
    h.quaternion.setFromRotationMatrix(M.makeBasis(F.r, F.u, P2.copy(F.f).negate())); this.lurch = Math.max(0, (this.lurch || 0) - dt * 1.4); const b = this.bank, k = damp(dt, 14), w = this.lurch * this.lurch;
    this.heroIn.rotation.set(this.heroIn.rotation.x + (G.vy * 0.035 * b - this.heroIn.rotation.x) * k, this.heroIn.rotation.y + (-G.vx * 0.03 * b - this.heroIn.rotation.y) * k, this.heroIn.rotation.z + (-G.vx * 0.058 * b + Math.sin(t * 27) * w * 0.5 + this.lost * 1.2 - this.heroIn.rotation.z) * k);
    this.heroTick?.(dt, t, G); this.heroIn.visible = !(G.safe > 0 && G.safe < 1.5 && !this.over && Math.sin(t * 34) > 0.45 && !this.calm);
    // hazards near enough to see
    for (const l of Object.values(this.kinds)) l.used = 0;
    for (const q of G.haz) { if (q.s < G.s - 14 || q.gone) continue; if (q.s > G.s + this.far) break; const K = this.kinds[q.gate ? "gate" : q.kind] || this.kinds.rock, v = K[q.id % K.length], F2 = this.at(q.s), grow = this.calm ? 1 : ss(this.far, this.far - 30, q.s - G.s); P.copy(F2.p).addScaledVector(F2.r, q.x).addScaledVector(F2.u, q.y + (v.lift || 0) * q.r); const sp = v.spin ? t * v.spin * (0.5 + ((q.id * 37) % 10) / 10) : 0;
      if (v.pose) v.pose(Q, q, t, F2); else if (G.flat || v.upright) { Q.setFromRotationMatrix(M.makeBasis(F2.r, F2.u, P2.copy(F2.f).negate())); Q.multiply(Q2.setFromAxisAngle(UP, q.id * 2.4 + sp)); if (v.roll) Q.multiply(Q2.setFromAxisAngle(Z, t * v.roll + q.id)); } else Q.setFromEuler(E.set(q.id * 1.7 + sp, q.id * 2.9 + sp * 0.7, q.id)); Sc.setScalar((q.r / (v.unit || 1)) * grow); if (v.stretch) Sc.multiply(v.stretch); v.swarm.put(M.compose(P, Q, Sc), v.color?.(q)); v.each?.(P, q, t, this); }
    for (const l of Object.values(this.kinds)) for (const v of l) if (!v.shared) v.swarm.end();
    for (const i of G.items) { if (i.got || i.s < G.s - 6) continue; if (i.s > G.s + 120) break; const F2 = this.at(i.s); P.copy(F2.p).addScaledVector(F2.r, i.x).addScaledVector(F2.u, i.y + (G.flat ? 0.9 : 0) + Math.sin(t * 2.4 + i.id) * 0.12); const I = this.items?.[i.kind]; if (I) { Q.setFromEuler(E.set(I.tilt || 0, t * 2 + i.id, 0)); Sc.setScalar(I.size * (i.kind === "mend" ? 1 + 0.1 * Math.sin(t * 5) : 1)); I.swarm.put(M.compose(P, Q, Sc)); } this.glows.put(P, i.kind === "mend" ? this.mendC : this.sparkC, i.kind === "mend" ? 3.2 : 1.7, i.kind === "mend" ? 0.8 : 0.5); }
    if (this.items) for (const I of Object.values(this.items)) I.swarm.end();
    this.trails.forEach((tr, i) => { tr.tick(this.heroIn.localToWorld(P.copy(this.tails[i])), this.camera, t); tr.u.k.value = 1 - this.lost; });
    // camera: behind and a little above, leaning into turns; it swoops in at the start and swings wide at the end
    const c = this.cam, e = 1 - ss(0, 1, this.intro), cam = this.camera, won = this.over === "won" ? ss(0.2, 3.6, this.end) : 0, back = c.back * (1 + e * 2.2) + won * (c.wide || 9), F3 = this.at(G.s - back * (1 - won * 0.35)); this.kx = (this.kx ?? 0) + (G.x - (this.kx ?? 0)) * damp(dt, 9); this.ky = (this.ky ?? 0) + (G.y - (this.ky ?? 0)) * damp(dt, 9);
    cam.position.copy(F3.p).addScaledVector(F3.r, this.kx * c.follow + e * -5 + won * (c.side || 7)).addScaledVector(F3.u, this.ky * c.follow + c.up + e * 5 + won * (c.rise ?? 1.5)); const F4 = this.at(G.s + c.ahead * (1 - won * 0.4)); P.copy(F4.p).addScaledVector(F4.r, this.kx * c.look).addScaledVector(F4.u, this.ky * c.look + (c.lift || 0)); if (this.goal && won) P.lerp(this.goal, won * 0.75); cam.up.copy(F3.u); cam.lookAt(P); cam.rotateZ(this.calm ? 0 : G.vx * -0.0045 * b); cam.fov = (this.S.narrow ? 1.25 : 1) * (c.fov + e * 6 + (this.calm ? 0 : (G.pace - 1) * 12) + won * 4);
    this.tick?.(t, dt, G); this.base(dt, t); void live;
  }
}

/** Things strewn along the route that are reused as the hero passes. place(i, R) gives { s, x, y, size, rot }, s within the span. */
export function scenery(v, swarm, n, span, place, { ahead = 260, spin = 0, onPath = true } = {}) {
  const R = rng(n * 13 + span), l = Array.from({ length: n }, (_, i) => { const o = place(i, R); return { ...o, q: new T.Quaternion().setFromEuler(new T.Euler(...(o.rot || [R() * 6.28, R() * 6.28, R() * 6.28]))), sv: o.scale ? V(...o.scale) : V(o.size, o.size, o.size), w: spin * (R() - 0.5), ax: V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), lap: -1, p: V() }; }), cap = v.G?.len;
  void cap; v.onTick((t) => { const s0 = v.G.s - 30; for (const o of l) { const lap = Math.ceil((s0 - o.s) / span); if (lap !== o.lap) { o.lap = lap; o.at = o.s + lap * span; if (onPath) { const F = v.at(o.at); o.p.copy(F.p).addScaledVector(F.r, o.x).addScaledVector(F.u, o.y); if (o.turn) o.q.setFromRotationMatrix(M.makeBasis(F.r, F.u, P2.copy(F.f).negate())).multiply(Q2.setFromEuler(E.set(...o.rot))); } else o.p.set(o.x, o.y, -o.at); if (o.ground) o.p.y = o.ground(o.p.x, o.p.z) + o.y; } if (o.at > v.G.s + ahead || (v.maxS && o.at > v.maxS)) continue; Q.copy(o.q); if (o.w) Q.multiply(Q2.setFromAxisAngle(o.ax, t * o.w)); swarm.put(M.compose(o.p, Q, o.sv)); } swarm.end(); });
}

// ------------------------------------------------------------------ Puzzle
const PLUG = [0, 1, 2]; void PLUG;
/** The light inside a pipe, cable, rune or stream. k: how full, c: its colour. style: extra shader for the world. */
export function coreMat(style = "", off = "#101418") {
  const u = { k: { value: 0 }, c: { value: new T.Color("#fff") }, t: { value: 0 }, off: { value: new T.Color(off) } };
  return new T.ShaderMaterial({ uniforms: u, vertexShader: "varying vec2 q; varying vec3 n,v; void main(){ q=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }", fragmentShader: `uniform float k,t; uniform vec3 c,off; varying vec2 q; varying vec3 n,v; void main(){ float f=max(dot(normalize(n),normalize(v)),0.); float p=.65+.35*sin(q.x*12.-t*9.); vec3 o=off*(.4+.6*f)+vec3(.5)*pow(f,40.)*.15; vec3 l=c*(1.1+2.4*pow(f,2.))*p+vec3(1.)*pow(f,6.)*.9; vec3 col=mix(o,l,k); ${style} gl_FragColor=vec4(col,1.); }` });
}
export const armGeo = (kind, r, { flat = 1, seg = 18, side = 12, z = 0 } = {}) => { const c = kind === "I" ? new T.LineCurve3(V(0, 0.5, 0), V(0, -0.5, 0)) : new (class extends T.Curve { getPoint(t, o = V()) { const a = Math.PI + (Math.PI / 2) * t; return o.set(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5, 0); } })(), g = new T.TubeGeometry(c, seg, r, side); g.scale(1, 1, flat); g.translate(0, 0, z); g.computeVertexNormals(); return g; };
/** Marks that tell the colours apart without colour. */
export function signTex(i, ink = "#fff") { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); x.strokeStyle = x.fillStyle = ink; x.lineWidth = 11; x.lineJoin = "round"; x.beginPath(); if (i === 0) x.arc(64, 64, 34, 0, 7); else if (i === 1) { x.moveTo(64, 24); x.lineTo(102, 92); x.lineTo(26, 92); x.closePath(); } else { x.moveTo(64, 22); x.lineTo(104, 64); x.lineTo(64, 106); x.lineTo(24, 64); x.closePath(); } x.stroke(); x.beginPath(); x.arc(64, i === 1 ? 72 : 64, 9, 0, 7); x.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }

export class PuzzleView extends View {
  constructor(S, o) { super(S, o); this.colours = ["#5ad0ff", "#ffb03a", "#e07bff"]; this.cells = []; this.sel = null; this.board = new T.Group(); this.scene.add(this.board); this.old = []; this.cams = () => ({ pos: [0, 0, 12], at: [0, 0, 0], fov: 45 }); this.pos = V(); this.focus = V(); this.fov = 50; this.first = true; this.ring = this.makeRing(); this.board.add(this.ring); this.done = 0; }
  makeRing() { const s = new T.Shape(), r = 0.49, q = 0.09; for (const [a, k] of [[s, 1]]) { a.moveTo(-r + q, -r); a.lineTo(r - q, -r); a.lineTo(r, -r + q); a.lineTo(r, r - q); a.lineTo(r - q, r); a.lineTo(-r + q, r); a.lineTo(-r, r - q); a.lineTo(-r, -r + q); a.closePath(); void k; } const h = new T.Path(), i = r - 0.035; h.moveTo(-i + q, -i); h.lineTo(-i, -i + q); h.lineTo(-i, i - q); h.lineTo(-i + q, i); h.lineTo(i - q, i); h.lineTo(i, i - q); h.lineTo(i, -i + q); h.lineTo(i - q, -i); h.closePath(); s.holes.push(h); const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: new T.Color(3, 3, 3), transparent: true, depthTest: false, side: T.DoubleSide })); m.renderOrder = 8; m.visible = false; return m; }
  begin(G) { this.G = G; this.load(); }
  /** Where a square sits: skins may bend the board round a tank or lay it on the ground. */
  cellAt(x, y, b, out) { return out.makeTranslation(x - (b.w - 1) / 2, (b.h - 1) / 2 - y, 0); }
  load() {
    const b = this.G.board; for (const c of this.cells) this.old.push({ g: c.g, t: 0 }); this.cells = []; for (const g of this.endG || []) this.old.push({ g, t: 0 }); this.endG = []; const K = new T.Matrix4();
    for (const c of b.cells) { const g = new T.Group(); this.cellAt(c.x, c.y, b, K); K.decompose(g.position, g.quaternion, g.scale); g.userData.s = g.scale.x; const p = this.piece(c.kind, c); g.add(p.g); this.board.add(g); const o = { c, g, turn: p.turn || p.g, mats: p.mats || [], rot: c.rot, born: (c.x * 0.7 + c.y) * 0.045, k: 0, want: 0, col: 0 }; o.turn.rotation.z = -c.rot * Math.PI / 2; this.cells.push(o); }
    b.ends.forEach((e, i) => { for (const [x, y, far] of [[-1, e.y0, 0], [b.w, e.y1, 1]]) { const g = new T.Group(); this.cellAt(x, y, b, K); K.decompose(g.position, g.quaternion, g.scale); g.userData.s = g.scale.x; const p = this.end_(far, i, this.colours[i]); g.add(p.g); this.board.add(g); g.userData.p = p; g.userData.c = i; g.userData.far = far; this.endG.push(g); } });
    this.boardT = 0; this.flowOf = null; this.pick(null); this.cam_ = this.cams(this.G.n, b); if (this.first) { this.pos.set(...this.cam_.pos); this.focus.set(...this.cam_.at); this.fov = this.cam_.fov; this.first = false; }
  }
  pick(c) { this.sel = c; }
  /** The square under the pointer (page position from -1 to 1), or null. */
  under(nx, ny) { const S = this.S; let best = null, bd = 1e9; for (const o of this.cells) { if (o.c.kind === "B") continue; P.setFromMatrixPosition(o.g.matrixWorld).project(this.camera); const d = Math.hypot((P.x - nx) * S.w * 0.5, (P.y - ny) * S.h * 0.5); if (d < bd) { bd = d; best = o; } } if (!best) return null; P2.setFromMatrixPosition(best.g.matrixWorld); const r = best.g.scale.x * 0.62, px = (S.h * 0.5 * r) / Math.tan((this.camera.fov * Math.PI) / 360) / this.camera.position.distanceTo(P2); return bd < px * 1.05 ? best : null; }
  cell(x, y) { return this.cells.find((o) => o.c.x === x && o.c.y === y); }
  move(dx, dy) { const b = this.G.board; let { x, y } = this.sel?.c || { x: 0, y: b.ends[0].y0 }; if (this.sel) for (let n = 0; n < b.w; n++) { x = clamp(x + dx, 0, b.w - 1); y = clamp(y + dy, 0, b.h - 1); if (b.at(x, y).kind !== "B") break; } this.pick(this.cell(x, y)); return this.sel; }
  world(o, z = 0.2) { return o.g.localToWorld(V(0, 0, z)); }
  turned(o) { this.sparks.burst(this.world(o), { n: 7, color: this.sparkC, glow: 2, speed: 2.4, size: 0.12, life: 0.35 }); }
  locked(c) { const o = this.cell(c.x, c.y); if (o) { this.sparks.burst(this.world(o), { n: 24, color: this.guardC, glow: 3, speed: 4, size: 0.18, life: 0.7 }); this.shocks.go(this.world(o), 0.1, 1.3, this.guardC, 0.5); } }
  event(ev) {
    for (const e of ev) {
      if (e.e === "hit" || e.e === "guard") for (const l of e.leaks || []) { const o = this.cell(clamp(l.x, 0, this.G.board.w - 1), clamp(l.y, 0, this.G.board.h - 1)); if (!o) continue; const p = this.world(o, 0.3); this.boom(p, { size: 0.7, color: e.e === "hit" ? this.hit : this.guardC, shake: 0.55 }); this.leak = { p, t: 1.6 }; }
      else if (e.e === "solved") { this.done = e.n + 1; for (const g of this.endG) if (g.userData.far) { const p = g.getWorldPosition(V()); this.shocks.go(p, 0.3, 5, this.colours[g.userData.c], 1); this.sparks.burst(p, { n: 60, color: this.colours[g.userData.c], glow: 3, speed: 8, size: 0.24, life: 1.1 }); } this.solved?.(e.n); this.hold = 1.3; }
      else if (e.e === "won") this.over = "won"; else if (e.e === "lost") this.over = "lost"; this.onEvent?.(e);
    }
  }
  frame(dt, t) {
    const G = this.G; this.t += dt; this.intro = Math.min(1, this.intro + dt / 2.6); if (this.over) this.end += dt; if (this.hold > 0) this.hold -= dt; else if (G.next) { G.next = false; G.load(); this.load(); } this.boardT += dt;
    // what is lit: during a test the energy runs along; on the first board of a chapter it also shows how far it gets
    for (const o of this.cells) o.want = 0; let front = 0; const fs = G.testing || this.hold > 0 || (this.over === "won") ? G.result : G.board.live ? G.board.ends.map((_, c) => flow(G.board, c)) : null;
    if (fs) { const n = Math.max(...fs.map((f) => f.cells.length)); front = G.testing ? (G.testing / G.span) * (n + 0.5) : 99; fs.forEach((f, c) => f.cells.forEach((q, i) => { const o = this.cell(q.x, q.y); if (!o) return; if (i < front) { o.want = G.testing || this.hold > 0 || this.over ? 1 : 0.34; o.col = c; } if (G.testing && Math.floor(front) === i && o.k < 0.5) this.sparks.burst(this.world(o, 0.25), { n: 3, color: this.colours[c], glow: 3, speed: 2, size: 0.16, life: 0.4 }); })); }
    for (const o of this.cells) {
      const want = -o.c.rot * Math.PI / 2; let d = want - o.turn.rotation.z; d = Math.atan2(Math.sin(d), Math.cos(d)); o.turn.rotation.z += d * damp(dt, 20); const lift = Math.min(1, Math.abs(d) * 1.2); o.turn.position.z = lift * 0.12; o.k += (o.want - o.k) * damp(dt, o.want > o.k ? 16 : 5); for (const m of o.mats) { m.uniforms.k.value = o.k; m.uniforms.t.value = t; if (o.want) m.uniforms.c.value.set(this.colours[o.col]); } if (o.k > 0.6 && o.want === 1) this.glows.put(this.world(o, 0.15), this.colours[o.col], 1.5 * o.g.userData.s, 0.22 * o.k);
      const b = ss(0, 0.5, this.boardT - 0.15 - o.born); o.g.scale.setScalar(o.g.userData.s * (this.calm ? 1 : 0.02 + 0.98 * b)); if (o.c.lock) this.glows.put(this.world(o, 0.1), this.guardC, 0.7, 0.18);
    }
    for (const g of this.endG) { const on = g.userData.far ? ((G.testing || this.hold > 0 || this.over === "won") && fs?.[g.userData.c]?.ok && front >= fs[g.userData.c].cells.length ? 1 : 0.06) : 1; const p = g.userData.p; p.k = (p.k ?? 0) + (on - (p.k ?? 0)) * damp(dt, 6); for (const m of p.mats || []) { m.uniforms.k.value = p.k; m.uniforms.t.value = t; m.uniforms.c.value.set(this.colours[g.userData.c]); } this.glows.put(g.getWorldPosition(P), this.colours[g.userData.c], 2.2 * g.userData.s, 0.42 * p.k); }
    this.old = this.old.filter((o) => { o.t += dt; const k = 1 - ss(0, 0.6, o.t); o.g.scale.setScalar(Math.max(0.001, k * o.g.userData.s)); o.g.position.z -= dt * 2; if (k > 0) return true; o.g.removeFromParent(); return false; });
    if (this.leak && (this.leak.t -= dt) > 0) { if (Math.random() < 0.6) this.sparks.burst(this.leak.p, { n: 3, color: this.hit, glow: 3, speed: 5, size: 0.16, life: 0.5 }); }
    if (this.sel && !this.over) { this.ring.visible = true; this.ring.position.lerp(P.copy(this.sel.g.position), damp(dt, 26)); this.ring.quaternion.copy(this.sel.g.quaternion); this.ring.scale.setScalar(this.sel.g.userData.s * (1 + 0.015 * Math.sin(t * 5))); this.ring.translateZ(0.2 * this.sel.g.userData.s - (this.ring.userData.z || 0)); this.ring.userData.z = 0; } else this.ring.visible = false;
    const c = this.over === "won" && this.finaleCam ? this.finaleCam : this.cam_, e = 1 - ss(0, 1, this.intro), k = damp(dt, this.over ? 0.9 : 2.2), w = this.S.narrow ? 1.5 : 1; this.pos.lerp(P.set(...c.pos), k); this.focus.lerp(P2.set(...c.at), k); this.fov += (c.fov - this.fov) * k; const cam = this.camera; cam.position.copy(this.pos).sub(this.focus).multiplyScalar(w * (1 + e * (this.pull ?? 0.9))).add(this.focus); if (!this.calm) { cam.position.x += Math.sin(t * 0.21) * 0.22; cam.position.y += Math.sin(t * 0.27 + 1) * 0.16; } cam.up.set(0, 1, 0); cam.lookAt(this.focus); cam.fov = this.fov;
    this.tick?.(t, dt, G); this.base(dt, t);
  }
}

// ------------------------------------------------------------------ Defend
export class DefendView extends View {
  constructor(S, o) {
    super(S, o); this.kinds = {}; this.cam = { pos: [0, 4, 12], at: [0, 2, -20], fov: 55 }; this.map = (side, u, v, d, out) => out.set(u * 20, v * 8, -d * 90); this.muzzle = V(0, 0, -1); this.aim = V(0, 0, -40); this.target = null; this.boltsArc = 0; this.pos_ = new Map(); this.kick = 0; this.ret = this.makeReticle(); this.scene.add(this.ret); this.yaw = 0; this.pitch = 0;
  }
  makeReticle() { const u = { c: { value: new T.Color("#fff") }, t: { value: 0 }, lock: { value: 0 }, load: { value: 1 } }; const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, vertexShader: "varying vec2 q; void main(){ q=uv*2.-1.; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*c; }", fragmentShader: "uniform vec3 c; uniform float t,lock,load; varying vec2 q; float ln(float d,float w){ return smoothstep(w,w*.3,abs(d)); } void main(){ float r=length(q), a=atan(q.y,q.x); float s=ln(r-.82,.035)*step(.25,abs(sin(a*2.+t*(.4+lock)))); s+=ln(r-.62,.025)*step(a,6.2832*load-3.1416); s+=ln(min(abs(q.x),abs(q.y)),.03)*step(.9,r)*step(r,1.); s+=smoothstep(.09,.05,r); float dk=smoothstep(.12,.0,abs(r-.82))*.35; gl_FragColor=vec4(c*2.4*s,max(s,dk)); }" })); m.renderOrder = 9; m.frustumCulled = false; return m; }
  begin(G) { this.G = G; }
  whereIs(f, out) { if (f.part !== undefined) return this.boss.part(f.part, out); return this.map(f.side || 0, f.u, f.v, f.d, out); }
  /** Finds what the pointer (or the last arrow key) is aiming at. */
  seek(nx, ny, reach) {
    const G = this.G, S = this.S, l = [...(G.boss ? G.boss.parts.filter((p) => !p.dead && p.now) : []), ...G.foes, ...G.drops]; let best = null, bd = reach; for (const f of l) { this.whereIs(f, P); P2.copy(P); P.project(this.camera); if (P.z > 1) continue; const size = ((f.r || 1) * S.h * 0.5) / Math.tan((this.camera.fov * Math.PI) / 360) / this.camera.position.distanceTo(P2), d = Math.max(0, Math.hypot((P.x - nx) * S.w * 0.5, (P.y - ny) * S.h * 0.5) - size) + f.d * 14; if (d < bd) { bd = d; best = f; } } return best;
  }
  next(dir) { const G = this.G, l = [...(G.boss ? G.boss.parts.filter((p) => !p.dead && p.now) : []), ...G.foes.filter((f) => f.d < 0.96), ...G.drops].map((f) => { this.whereIs(f, P).project(this.camera); return { f, x: P.x }; }).sort((a, b) => a.x - b.x); if (!l.length) return null; let i = l.findIndex((q) => q.f === this.target); if (i < 0) { const near = [...l].sort((a, b) => a.f.d - b.f.d)[0]; i = l.indexOf(near); } else i = (i + dir + l.length) % l.length; return (this.target = l[i].f); }
  nearest() { const G = this.G, l = [...G.foes, ...G.drops, ...(G.boss ? G.boss.parts.filter((p) => !p.dead && p.now && p.open) : [])]; return (this.target = l.sort((a, b) => a.d - b.d)[0] || null); }
  shoot() { this.kick = 1; const p = this.heroIn.localToWorld(P.copy(this.muzzle)); this.sparks.burst(p, { n: 7, color: this.shotC, glow: 4, speed: 6, size: 0.2, life: 0.25 }); this.light(p, this.shotC, 30); }
  event(ev) {
    for (const e of ev) {
      const f = e.f || e.g, p = f ? this.whereIs(f, V()) : null;
      if (e.e === "fell") { this.boom(p, { size: 0.6 + (f.r || 1) * 0.55, shake: f.kind === "brute" ? 0.4 : 0.16 }); this.fell?.(f, p); }
      else if (e.e === "wound") { this.sparks.burst(p, { n: 16, color: this.shotC, glow: 4, speed: 9, size: 0.26, life: 0.45 }); this.shake.hit(0.1); f.flash = 1; }
      else if (e.e === "clang") { this.sparks.burst(p, { n: 10, color: "#ffffff", glow: 2, speed: 10, size: 0.18, life: 0.35 }); }
      else if (e.e === "hit") { this.boom(p, { size: 1.6, shake: 0.9 }); this.struck?.(p, true); }
      else if (e.e === "guard") { this.boom(p, { size: 1.1, color: this.guardC, shake: 0.4 }); this.struck?.(p, false); if (this.bub) this.bub.material.uniforms.hit.value = 1; }
      else if (e.e === "part") { this.boom(p, { size: 3, shake: 0.9 }); this.boss.broke(f.part, p); }
      else if (e.e === "burst") { this.shocks.go(this.hero.position, 2, 60, this.sparkC, 1.1, 1.4); this.shake.hit(0.5); this.sparks.burst(p, { n: 50, color: this.sparkC, glow: 3, speed: 16, size: 0.3, life: 0.9 }); }
      else if (e.e === "mend") { this.sparks.burst(p, { n: 34, color: this.mendC, glow: 3, speed: 8, size: 0.28, life: 0.9 }); this.struck?.(p, false, true); }
      else if (e.e === "checkpoint") { this.shocks.go(this.hero.position, 1, 30, this.guardC, 1.5, 0.8); }
      else if (e.e === "boss") this.boss.show(); else if (e.e === "won") { this.over = "won"; if (this.boss?.on) this.boss.fall?.(); } else if (e.e === "lost") this.over = "lost"; this.onEvent?.(e, p);
    }
  }
  frame(dt, t, live) {
    const G = this.G; this.t += dt; this.intro = Math.min(1, this.intro + dt / 3); if (this.over) this.end += dt; for (const l of Object.values(this.kinds)) l.n = 0;
    for (const f of G.foes) { const K = this.kinds[f.kind] || this.kinds.drift; this.whereIs(f, P); f.flash = Math.max(0, (f.flash || 0) - dt * 4); const grow = this.calm ? 1 : ss(1, 0.93, f.d / Math.max(0.01, f.d0)); if (K.pose) K.pose(Q, f, t); else { const k = this.map(f.side, f.u * 0.9, f.v * 0.8, Math.max(-0.1, f.d - 0.05), P2); M.lookAt(P, k, UP); Q.setFromRotationMatrix(M).multiply(Q2.setFromAxisAngle(Z, (K.roll ? t * K.roll : Math.sin(t * 2 + f.ph) * 0.25) + f.ph)); } Sc.setScalar((f.r / K.unit) * grow * (1 + f.flash * 0.22) * (K.big ?? 1.6)); K.swarm.put(M.compose(P, Q, Sc)); K.each?.(P, f, t, this); }
    for (const K of new Set(Object.values(this.kinds))) K.swarm.end();
    for (const g of G.drops) { this.whereIs(g, P); P.y += Math.sin(t * 3 + g.id) * 0.3; const c = g.kind === "mend" ? this.mendC : this.sparkC; this.glows.put(P, c, 5, 1); if (this.items) { Q.setFromEuler(E.set(0.3, t * 2, 0)); Sc.setScalar(1.3); this.items[g.kind]?.swarm.put(M.compose(P, Q, Sc)); } } if (this.items) for (const I of Object.values(this.items)) I.swarm.end();
    for (const s of G.shots) { const to = s.target ? this.whereIs(s.target, P2) : s.aim; if (!s.from) { s.from = this.heroIn.localToWorld(this.muzzle.clone()); s.end = V(); } if (s.target && !s.target.dead) s.end.copy(to); else if (!s.target) s.end.copy(to); const p = this.bolts.put(s.id, s.from, s.end, Math.min(1, s.t / s.T), this.boltsArc); if (p) this.glows.put(p, this.shotC, 1.7, 0.8); } this.bolts.end();
    if (this.target && (this.target.dead || this.target.got || (this.target.part !== undefined && !this.target.now))) this.target = null;
    // aim: at the locked foe, or wherever the pointer is
    if (this.target) this.whereIs(this.target, this.aim); else if (live) this.aim.set(live.nx, live.ny, 0.5).unproject(this.camera).sub(this.camera.position).normalize().multiplyScalar(this.reach || 70).add(this.camera.position);
    const r = this.ret, u = r.material.uniforms; r.position.lerp(this.aim, damp(dt, 22)); r.visible = !this.over && this.intro > 0.4; const dist = this.camera.position.distanceTo(r.position); r.scale.setScalar(dist * 0.042 * (this.target ? 1.15 : 1) + (this.target ? (this.target.r || 1) * 0.9 : 0)); u.t.value = t; u.c.value.set(this.target ? this.lockC || "#ffd24a" : "#ffffff"); u.lock.value = this.target ? 2 : 0; u.load.value = 1 - G.cool / G.wait;
    this.kick = Math.max(0, this.kick - dt * 6); this.heroAim?.(this.aim, dt, t); if (this.bossTick) this.bossTick(t, dt, G.boss);
    const c = this.cam, cam = this.camera, e = 1 - ss(0, 1, this.intro), won = this.over === "won" ? ss(0.3, 4, this.end) : 0, f = this.fin || c, k = 1.0; P.copy(this.aim).project(cam); const ax = this.over || this.calm ? 0 : clamp(P.x, -1, 1), ay = this.over || this.calm ? 0 : clamp(P.y, -1, 1); this.yaw += (ax - this.yaw) * damp(dt, 2); this.pitch += (ay - this.pitch) * damp(dt, 2);
    const mix = (a, b, i) => a[i] + (b[i] - a[i]) * won; cam.position.set(mix(c.pos, f.pos, 0), mix(c.pos, f.pos, 1), mix(c.pos, f.pos, 2)); P.set(mix(c.at, f.at, 0), mix(c.at, f.at, 1), mix(c.at, f.at, 2)); P2.copy(cam.position).sub(P).multiplyScalar(1 + e * (this.pull ?? 0.8)).add(P); cam.position.copy(P2); cam.position.x += this.yaw * (c.sway ?? 0.8); cam.position.y += e * (c.high ?? 5) - this.pitch * 0.3; P.x += this.yaw * (c.turn ?? 5) * k; P.y += this.pitch * (c.turn ?? 5) * 0.4; cam.up.set(0, 1, 0); cam.lookAt(P); cam.fov = (c.fov + ((f.fov ?? c.fov) - c.fov) * won) * (this.S.narrow ? 1.3 : 1);
    this.tick?.(t, dt, G); this.base(dt, t);
  }
}

// ------------------------------------------------------------------ helpers for skins
/** Splits a model file into its numbered kits: { 0: [{ geo, mat, m }], ... } with this world's materials. */
export function kitsOf(gltf, remat = {}) {
  const out = {}, mats = {}; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (!o.isMesh) return; const [, k, m] = o.name.match(/^kit(\d+)_(\w+)/) || [0, 0, "x"]; const mat = (mats[m] ||= remat[m] ? remat[m](o.material) : o.material); (out[k] ||= []).push({ geo: o.geometry, mat, m }); }); out.mats = mats; return out;
}
export function group(parts, { shadow = true } = {}) { const g = new T.Group(); for (const p of parts || []) { const m = new T.Mesh(p.geo, p.mat); m.castShadow = shadow; m.receiveShadow = shadow; m.userData.m = p.m; g.add(m); } return g; }
export const lamp = (color, k) => () => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k) });
export { halo, patch };
