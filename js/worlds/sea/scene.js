// Deep Sea: the place itself. A research sub hangs over a trench, framed by black rock, with one warm lamp.
// Places (zones) sit on ledges down both walls; each wakes from dark rock to full reef as its skills grow.
import { aftermath } from "../../games/after.js?v=202612252317";
import { dock } from "../../games/dock.js?v=202612252317";
import { airDome, beam, createLoader, createStage, fbm3, motes, patch, rng, setAir, T, triNormals, triplanar } from "../../engine/stage.js?v=202612252317";

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bend = (z) => Math.sin(z * 0.035) * 7;
/** Sea floor height: a winding trench with stepped walls. */
export function floorAt(x, z) {
  const d = Math.abs(x - bend(z)), n = fbm3(x * 0.045, 3.1, z * 0.045, 4);
  const w = d + n * 9, wall = smooth(9, 21, w) * 17 + smooth(25, 34, w) * 14 + smooth(40, 60, w) * 30;
  return -36 + wall + fbm3(x * 0.16, 9, z * 0.16, 4) * 2.6;
}
export const ZONES = {
  B: { x: -23, z: -14 }, C: { x: 23, z: -26 }, D: { x: -24, z: -42 }, E: { x: 22, z: -58 }, F: { x: -23, z: -74 },
  LB2: { x: 24, z: -6 }, LB3: { x: -24, z: -96 },
};
for (const q of Object.values(ZONES)) { q.x += bend(q.z); q.y = floorAt(q.x, q.z); q.at = new T.Vector3(q.x, q.y + 1.5, q.z); }

const CAUSTIC = `float caus(vec2 p, float t){ mat2 m=mat2(1.6,1.2,-1.2,1.6); float a=1.; for(int i=0;i<3;i++){ p=m*p*.62+vec2(t*.17,-t*.13); a=min(a,length(fract(p+.35*sin(p.yx*2.+t*.6))-.5)); } return pow(1.-a,7.)*2.4; }`;

/** Joins simple shapes into one mesh, each with its own flat colour. */
function join(parts) {
  const P = [], N = [], C = [], k = new T.Color();
  for (const [g0, color] of parts) { const g = g0.index ? g0.toNonIndexed() : g0; for (const v of g.attributes.position.array) P.push(v); for (const v of g.attributes.normal.array) N.push(v); if (color === null) { for (const v of g.attributes.color.array) C.push(v); continue; } k.set(color); for (let i = 0; i < g.attributes.position.count; i++) C.push(k.r, k.g, k.b); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); return g;
}
/** A swimming body along +X from rings [x, half height, half width, y]. */
function bodyGeo(rings, seg = 14) {
  const p = [], idx = []; for (const [x, h, w, y = 0] of rings) for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(x, y + Math.sin(a) * h, Math.cos(a) * w); }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + ((i + 1) % seg), c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const finGeo = (pts, rot) => { const s = new T.Shape(pts.map((q) => new T.Vector2(...q))); const g = new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }); if (rot) g.rotateX(rot); return g; };

function school(n, spread, size, seed) {
  const R = rng(seed), body = bodyGeo([[0.5, 0.01, 0.01], [0.4, 0.07, 0.04], [0.2, 0.13, 0.065], [-0.05, 0.13, 0.06], [-0.3, 0.06, 0.03], [-0.42, 0.03, 0.012]], 8);
  const g = join([[body, "#b9d6de"], [finGeo([[-0.4, 0], [-0.62, 0.17], [-0.55, 0], [-0.62, -0.17]]), "#7fa3ad"], [finGeo([[0.12, 0.11], [-0.12, 0.2], [-0.16, 0.1]]), "#7fa3ad"]]);
  const u = { t: { value: 0 } }, m = patch(new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.32 }), u, {
    common_v: "uniform float t; attribute vec2 q;", vertex: "float sw=sin(t*(7.+q.y*3.)+q.x+position.x*5.)*(.02+.11*smoothstep(.3,-.6,position.x)); transformed.z+=sw; transformed.xyz+=vec3(sin(t*.7+q.x)*.5,sin(t*.5+q.x*2.)*.35,cos(t*.6+q.x*3.)*.5);" }, "seafish");
  const im = new T.InstancedMesh(g, m, n), q = new Float32Array(n * 2), M = new T.Matrix4();
  for (let i = 0; i < n; i++) { const a = R() * 6.283, r = Math.pow(R(), 0.6), s = size * (0.7 + R() * 0.6); M.compose(new T.Vector3((R() - 0.5) * spread[0], Math.sin(a) * r * spread[1], Math.cos(a) * r * spread[2]), new T.Quaternion().setFromEuler(new T.Euler(0, (R() - 0.5) * 0.35, (R() - 0.5) * 0.2)), new T.Vector3(s, s, s)); im.setMatrixAt(i, M); q.set([R() * 6.28, R()], i * 2); }
  g.setAttribute("q", new T.InstancedBufferAttribute(q, 2)); im.frustumCulled = false; im.userData.u = u; return im;
}

function jelly(size, color) {
  const u = { t: { value: 0 }, col: { value: new T.Color(color) }, k: { value: 1 } }, G = new T.Group();
  const pts = []; for (let i = 0; i <= 22; i++) { const a = (i / 22) * 1.75; pts.push(new T.Vector2(Math.sin(a) * (1 + 0.05 * i / 22), Math.cos(a) * 0.72)); }
  const pulse = "float ph=t*1.5; float pu=sin(ph-(.7-p.y)*1.6); p.xz*=1.+pu*.13*smoothstep(.8,-.2,p.y); p.y+=pu*.05;";
  const mk = (g, v, fr) => new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: `uniform float t; varying vec3 n,v; varying vec3 o; varying float d; void main(){ vec3 p=position; o=position; ${v} vec4 q=modelViewMatrix*vec4(p,1.); n=normalMatrix*normal; v=-q.xyz; d=length(q.xyz); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `uniform vec3 col; uniform float k,t; varying vec3 n,v,o; varying float d; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); ${fr} gl_FragColor=vec4(c*k*exp(-d*.022),1.); }` }));
  G.add(mk(new T.LatheGeometry(pts, 48), pulse, "float a=atan(o.z,o.x); float rib=pow(abs(sin(a*8.)),24.)*.35; float core=smoothstep(.55,.0,length(o.xz))*smoothstep(-.1,.6,o.y); vec3 c=col*(pow(f,2.2)*1.1+.05+rib*.35*smoothstep(.75,.0,o.y)+core*.35);"));
  const rib = (n, r, len, w, amp) => { const P = [], I = [], NN = [], seg = 26; for (let j = 0; j < n; j++) { const a = (j / n) * 6.283 + (n < 9 ? 0.3 : 0), b = P.length / 3; for (let i = 0; i <= seg; i++) { const y = -0.05 - (i / seg) * len * (0.75 + 0.25 * Math.sin(j * 5.1)), ww = w * (1 - i / seg * 0.8); for (const s of [-1, 1]) { P.push(Math.cos(a) * r - Math.sin(a) * ww * s, y, Math.sin(a) * r + Math.cos(a) * ww * s); NN.push(Math.cos(a), 0, Math.sin(a)); } if (i < seg) { const k = b + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(NN, 3)); g.setIndex(I);
    return mk(g, `float h=-p.y; p.x+=sin(t*1.1-h*1.5+position.z*3.)*h*${amp}; p.z+=cos(t*.9-h*1.3+position.x*3.)*h*${amp}; p.xz*=1.+sin(t*1.5-1.)*.1;`, "vec3 c=col*.32*exp(o.y*.45);"); };
  G.add(rib(26, 0.95, 3.6, 0.012, "0.09"), rib(5, 0.22, 2.4, 0.09, "0.07")); G.scale.setScalar(size); G.userData.u = u; return G;
}

/** A closed fin: a list of [front x, back x, span z, height y], given a rounded thickness. */
function loftFin(rows, thick) {
  const p = [], idx = [], n = 12; rows.forEach(([f, k, z, y], r) => { const t = thick * (1 - (r / rows.length) * 0.85); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, u = 0.5 + 0.5 * Math.cos(a); p.push(k + (f - k) * u, y + Math.sin(a) * t * (0.25 + 0.75 * Math.sqrt(u)), z); } });
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A blue whale, 19 units long, nose along +X: flat head, pleated throat, slim tail, broad flukes. */
let whaleG = null;
function whale() {
  const L = 150, N = 88, P = [], C = [], I = [], sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const wide = [[0, 0.1], [0.03, 0.62], [0.09, 1.02], [0.2, 1.34], [0.36, 1.42], [0.5, 1.22], [0.66, 0.78], [0.8, 0.4], [0.92, 0.2], [1, 0.16]], top = [[0, 0.06], [0.04, 0.26], [0.12, 0.5], [0.2, 0.84], [0.36, 1.18], [0.55, 1.02], [0.72, 0.68], [0.88, 0.42], [1, 0.2]], low = [[0, 0.1], [0.04, 0.6], [0.12, 1.14], [0.24, 1.5], [0.36, 1.42], [0.52, 1.05], [0.7, 0.62], [0.86, 0.36], [1, 0.18]];
  const at = (t, x) => { let i = 0; while (i < t.length - 2 && x > t[i + 1][0]) i++; const [a, b] = [t[i], t[i + 1]]; return a[1] + (b[1] - a[1]) * sm(0, 1, (x - a[0]) / (b[0] - a[0])) * 0.5 + (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))) * 0.5; };
  for (let i = 0; i <= L; i++) { const u = i / L, x = 9.5 - u * 19; for (let j = 0; j < N; j++) { const a = (j / N) * 6.2832, c = Math.cos(a), s = Math.sin(a), w = at(wide, u), h = s > 0 ? at(top, u) : at(low, u); let y = s * h, z = Math.sign(c) * Math.pow(Math.abs(c), 0.85) * w;
    const throat = sm(0.01, 0.06, u) * (1 - sm(0.42, 0.55, u)) * sm(0.12, -0.35, s), pl = Math.sin(a * 22) * 0.034 * throat; y *= 1 + pl; z *= 1 + pl;
    const lip = Math.exp(-Math.pow((s + 0.02 - u * 0.5) * 11, 2)) * (1 - sm(0.17, 0.22, u)); z *= 1 - lip * 0.05; y += Math.exp(-Math.pow(c * 6, 2)) * (s > 0 ? 1 : 0) * (0.1 * sm(0.02, 0.1, u) * (1 - sm(0.2, 0.24, u)) + 0.14 * Math.exp(-Math.pow((u - 0.2) * 40, 2)));
    P.push(x, y, z); const mott = fbm3(x * 1.5, y * 2.2, z * 2.2) * 0.5 + 0.5, k = 0.55 + mott * 0.62 - lip * 0.3 + throat * 0.12 * (pl > 0 ? 1 : -1.6); C.push(0.24 * k, 0.36 * k, 0.45 * k); } }
  for (let i = 0; i < L; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N), c = a + N, d = b + N; I.push(a, c, b, b, c, d); }
  const body = new T.BufferGeometry(); body.setAttribute("position", new T.Float32BufferAttribute(P, 3)); body.setAttribute("color", new T.Float32BufferAttribute(C, 3)); body.setIndex(I); body.computeVertexNormals();
  const parts = [body]; for (const s of [-1, 1]) {
    const pec = loftFin([[4.7, 3.3, 1.0 * s, -0.7], [4.4, 3.1, 1.6 * s, -0.86], [3.8, 2.8, 2.4 * s, -1.0], [3.0, 2.3, 3.2 * s, -1.12], [2.1, 1.75, 3.9 * s, -1.2], [1.4, 1.35, 4.3 * s, -1.24]], 0.2);
    const flk = loftFin([[-8.7, -9.75, 0, 0.02], [-8.9, -10.0, 0.5 * s, 0.04], [-9.25, -10.3, 1.2 * s, 0.06], [-9.75, -10.5, 2.0 * s, 0.07], [-10.3, -10.75, 2.7 * s, 0.08], [-10.95, -11.05, 3.25 * s, 0.08]], 0.17); parts.push(pec, flk); }
  parts.push(loftFin([[-4.3, -5.6, 0, 0], [-4.9, -5.75, 0.3, 0], [-5.5, -5.9, 0.55, 0], [-5.95, -6.0, 0.68, 0]], 0.09).rotateX(-Math.PI / 2).translate(0, 0.58, 0));
  const g = (whaleG = join(parts.map((q, i) => [q, i ? "#6b7f8c" : null]))); return swim(g);
}
function swim(g) {
  const u = { t: { value: 0 } }, m = new T.Mesh(g, patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide }), u, { common_v: "uniform float t;", vertex: "transformed.y+=sin(t*.55+position.x*.22)*.55*smoothstep(3.,-10.,position.x)*(1.+smoothstep(-6.,-10.,position.x)); transformed.y+=sin(t*.5)*.35*smoothstep(1.6,4.3,abs(position.z))*step(0.,position.x);" }, "seawhale"));
  m.userData.u = u; return m;
}

/** The research sub. One loaded model serves both subs; each gets its own paint. Nose points along -Z. Kits 1 and 2 are parts a student earns. */
function makeSub(src) {
  const G = new T.Group(), k = src.scene.clone(), own = {}; G.add(k);
  k.traverse((o) => { if (!o.isMesh) return; const [, kit, m] = o.name.match(/^kit(\d)_(\w+)/) || [0, 0, "dark"]; o.userData.kit = +kit; o.castShadow = m !== "glass" && m !== "light"; const M = (own[m] ||= o.material.clone()); o.material = M;
    if (m === "light") own[m] = o.material = new T.MeshBasicMaterial({ color: new T.Color(9, 6.2, 3.4) }); if (m === "glass") { M.transparent = true; M.opacity = 0.26; M.roughness = 0.04; M.envMapIntensity = 5; M.depthWrite = false; } if (m === "inside") { M.emissive = new T.Color("#ff9c4a"); M.emissiveIntensity = 0.16; } if (m === "steel" || m === "dark") M.envMapIntensity = 1.8; });
  G.userData.paint = own.paint; G.userData.lights = own.light; G.userData.refit = (n) => k.traverse((o) => { if (o.isMesh) o.visible = o.userData.kit <= n; }); G.userData.refit(0); own.paint.color.set("#d9571b"); return G;
}

function station(src) {
  const G = src.scene, own = {}; G.traverse((o) => { if (!o.isMesh) return; const [, kit, m] = o.name.match(/^kit(\d)_(\w+)/); o.userData.kit = +kit; if (m === "light") o.material = own.light ||= new T.MeshBasicMaterial({ color: new T.Color(3.4, 2.1, 0.9) }); else o.material.envMapIntensity = 1.4; });
  const tip = new T.Mesh(new T.SphereGeometry(0.2, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(6, 0.8, 0.4) })); tip.position.y = 15.5; G.add(tip); G.userData.tip = tip;
  /** n of 8 parts stand on the sea bed. The first is always there. */
  G.userData.grow = (n) => { const k = Math.max(1, Math.min(8, n)); G.traverse((o) => { if (o.userData.kit !== undefined) o.visible = o.userData.kit < k; }); tip.scale.setScalar(k > 4 ? 1 : 0); }; return G;
}

// ------------------------------------------------------------------ reef life
/** Four growth forms: tube sponges with open lips, branching coral, brain coral, and lacy sea fans. */
function coralGeos() {
  const R = rng(21), tube = [], branch = [], up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < 6; i++) {
    const h = 0.55 + R() * 1.0, w = 0.075 + R() * 0.05, pts = [[0.55, 0], [0.8, 0.12], [1, 0.4], [1.12, 0.75], [1.3, 0.95], [1.22, 1], [0.95, 0.97], [0.75, 0.8], [0.6, 0.5]].map(([r, y]) => new T.Vector2(r * w, y * h)), g = new T.LatheGeometry(pts, 11), P = g.attributes.position, lx = (R() - 0.5) * 0.7, lz = (R() - 0.5) * 0.7, a = R() * 6.28, r = 0.08 + R() * 0.24;
    for (let k = 0; k < P.count; k++) { const y = P.getY(k), f = y * y * 0.5, n = 1 + 0.16 * fbm3(P.getX(k) * 22, y * 9 + i * 5, P.getZ(k) * 22, 2); P.setXYZ(k, P.getX(k) * n + lx * f + Math.cos(a) * r, y, P.getZ(k) * n + lz * f + Math.sin(a) * r); }
    g.computeVertexNormals(); tube.push([g, "#ffffff"]);
  }
  const grow = (p, d, len, w, k) => { const e = p.clone().addScaledVector(d, len), g = new T.CylinderGeometry(w * 0.72, w, len * 1.06, 5, 1, true).translate(0, len / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(up, d)).translate(p.x, p.y, p.z); branch.push([g, "#ffffff"]); if (!k) { branch.push([new T.IcosahedronGeometry(w * 0.95, 0).translate(e.x, e.y, e.z), "#ffffff"]); return; } const n = k > 1 ? 3 : 2; for (let i = 0; i < n; i++) grow(e, d.clone().add(new T.Vector3((R() - 0.5) * 1.7, 0.35, (R() - 0.5) * 1.7)).normalize(), len * (0.62 + R() * 0.25), w * 0.7, k - 1); };
  for (let i = 0; i < 2; i++) grow(new T.Vector3((R() - 0.5) * 0.2, 0, (R() - 0.5) * 0.2), new T.Vector3((R() - 0.5) * 0.9, 1, (R() - 0.5) * 0.9).normalize(), 0.36, 0.075, 3);
  const brain = new T.IcosahedronGeometry(0.5, 9), Q = brain.attributes.position, v = new T.Vector3();
  for (let i = 0; i < Q.count; i++) { v.fromBufferAttribute(Q, i); const n = 1 + 0.12 * fbm3(v.x * 3, v.y * 3, v.z * 3, 2) + 0.035 * Math.sin(fbm3(v.x * 4, v.y * 4, v.z * 4, 2) * 46); Q.setXYZ(i, v.x * n * 1.15, v.y * n * 0.8 + 0.22, v.z * n * 1.15); }
  const at = new Map(), nn = []; brain.computeVertexNormals(); const BN = brain.attributes.normal; for (let i = 0; i < Q.count; i++) { const k = [Q.getX(i), Q.getY(i), Q.getZ(i)].map((q) => q.toFixed(4)).join(); if (!at.has(k)) at.set(k, new T.Vector3()); nn.push(at.get(k).add(v.fromBufferAttribute(BN, i))); } nn.forEach((q, i) => { v.copy(q).normalize(); BN.setXYZ(i, v.x, v.y, v.z); });
  const fan = new T.PlaneGeometry(1.7, 1.6, 8, 8).translate(0, 0.8, 0), F = fan.attributes.position; for (let i = 0; i < F.count; i++) F.setZ(i, 0.22 * F.getX(i) ** 2 + 0.1 * Math.sin(F.getY(i) * 3)); fan.computeVertexNormals();
  return [join(tube), join(branch), join([[brain, "#ffffff"]]), fan];
}
/** The lacy pattern of a sea fan, drawn once. */
function fanTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d"), R = rng(77); x.scale(2, 2); x.strokeStyle = "#fff"; x.lineCap = "round";
  const go = (px, py, a, len, w) => { if (w < 0.55 || py < 14 || px < 14 || px > 498 || Math.hypot((px - 256) * 1.15, 512 - py) > 385 + R() * 105) return; const ex = px + Math.cos(a) * len, ey = py + Math.sin(a) * len; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo((px + ex) / 2 + (R() - 0.5) * len * 0.3, (py + ey) / 2, ex, ey); x.stroke(); const n = 2; for (let i = 0; i < n; i++) go(ex, ey, a + (R() - 0.5) * 0.5 + (i - 0.5) * 0.62, len * (0.78 + R() * 0.18), w * (0.66 + R() * 0.08)); };
  go(256, 512, -Math.PI / 2, 92, 9); go(256, 505, -2.25, 84, 7); go(256, 505, -0.9, 84, 7); go(256, 505, -1.95, 92, 7); go(256, 505, -1.2, 92, 7); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t;
}
const PALETTES = { B: ["#b8462c", "#c98a3f", "#a33f63"], C: ["#5f8f45", "#93a84a", "#3d8f7b"], D: ["#7d4a9e", "#b0497a", "#5a55a8"], E: ["#2f8fa3", "#58a89c", "#4468b0"], F: ["#bf9440", "#b86b34", "#a89a72"], LB2: ["#b85d80", "#ad4852", "#c79a7c"], LB3: ["#4aa396", "#7da356", "#3f86b8"] };

export async function buildSea(host, { version = "", onProgress, stages = {}, onTier } = {}) {
  const st = createStage(host, { fov: 42, near: 0.15, far: 420, sway: 0.16, lean: 0.5, onTier }); if (!st) return null;
  const { scene } = st, load = createLoader("assets/sea/", version); load.progress(onProgress || (() => {}));
  const air = setAir({ up: "#2f9fd0", mid: "#052c44", down: "#01070d", glow: "#2c86b4", sun: [-0.12, 0.62, -0.78], focus: 5, density: 0.0165, start: 3, y0: -4, deep: 0.035 });
  const sky = { t: { value: 0 } };
  scene.add(airDome(air, "float sh=.5+.5*sin(atan(d.x+.12,-d.z)*26.+sin(t*.12)*2.)*sin(atan(d.x+.12,-d.z)*11.-t*.09); c*=1.+sh*.35*smoothstep(.05,.7,d.y); c+=vec3(.25,.6,.75)*pow(max(dot(d,normalize(vec3(-.12,.62,-.78))),0.),40.)*1.6;", sky));
  const [rd, rn, sd, sn, ...rocks] = await Promise.all([load.tex("dark_rock_d.jpg?v=202612252317", { srgb: true, repeat: 1 }), load.tex("dark_rock_n.jpg?v=202612252317", { repeat: 1 }), load.tex("coral_mud_01_d.jpg?v=202612252317", { srgb: true, repeat: 1 }), load.tex("coral_mud_01_n.jpg?v=202612252317", { repeat: 1 }), ...["namaqualand_boulder_02.glb?v=202612252317", "namaqualand_boulder_04.glb?v=202612252317", "rock_face_01.glb?v=202612252317", "rock_face_02.glb?v=202612252317"].map((n) => load.glb(n))]);
  void sn;
  // light: one cold source above, faint fill, and the lamp
  scene.add(new T.HemisphereLight("#3f9fc4", "#021018", 0.75)); const top = new T.DirectionalLight("#79cdf0", 1.5); top.position.set(-12, 60, -40); scene.add(top);
  // the trench
  const tu = { t: { value: 0 }, sMap: { value: sd } }, wet = { map: rd, normal: rn, scale: 0.16, uniforms: tu, common: `uniform float t; uniform sampler2D sMap; ${CAUSTIC}`, color: "float fl=smoothstep(.62,.9,vWn.y); diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.62,.74,.8), texture2D(sMap,vWp.xz*.13).rgb*vec3(.75,.9,.95), fl*.75);", light: "outgoingLight+=diffuseColor.rgb*vec3(.5,1.,1.1)*caus(vWp.xz*.22+vWp.y*.05,t)*smoothstep(.1,.8,vWn.y)*smoothstep(-34.,2.,vWp.y)*.9;" };
  const rockMat = triNormals(triplanar(new T.MeshStandardMaterial({ roughness: 0.92 }), wet, "searock"), 0.9);
  const W = 170, D = 190, nx = 250, nz = 260, g = new T.PlaneGeometry(W, D, nx, nz).rotateX(-Math.PI / 2).translate(0, 0, -62), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), y = floorAt(x, z), s = y > -30 ? smooth(1.2, 4, Math.abs(floorAt(x + 1, z) - floorAt(x - 1, z))) : 0; P.setXYZ(i, x + s * fbm3(x * 0.2, y * 0.2, z * 0.2, 3) * 3, y, z + s * fbm3(x * 0.2 + 40, y * 0.2, z * 0.2, 3) * 3); }
  g.computeVertexNormals(); const ground = new T.Mesh(g, rockMat); ground.receiveShadow = true; scene.add(ground);
  // boulders and faces
  const R = rng(5), geos = rocks.map((r) => { let m; r.scene.updateMatrixWorld(true); r.scene.traverse((o) => { if (o.isMesh && (!m || o.geometry.attributes.position.count > m.geometry.attributes.position.count)) m = o; }); return m.geometry.clone().applyMatrix4(m.matrixWorld); });
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
  const scatter = (gi, n, fn) => { const im = new T.InstancedMesh(geos[gi], rockMat, n); for (let i = 0; i < n; i++) { const [x, y, z, s, tilt = 0.5] = fn(i); M.compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set((R() - 0.5) * tilt, R() * 6.28, (R() - 0.5) * tilt)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s)); im.setMatrixAt(i, M); } im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };
  const ledge = () => { const s = R() < 0.5 ? -1 : 1, z = 6 - R() * 118, x = bend(z) + s * (12 + R() * 26); return [x, z]; };
  scatter(0, 34, () => { const [x, z] = ledge(), s = 0.6 + R() * R() * 2.2; return [x, floorAt(x, z) + s * 0.4, z, s]; }); scatter(1, 34, () => { const [x, z] = ledge(), s = 0.5 + R() * R() * 2; return [x, floorAt(x, z) + s * 0.4, z, s]; });
  // the black frame close to the camera, and tall stacks in the distance
  const frame = [[-6.9, -3.2, 7, [1.2, 1.5, 1]], [-7.7, 2.6, 6.6, [1.1, 1.5, 1]], [-6.2, 5.9, 6, [1.6, 0.8, 1]], [6.6, -4.2, 7.4, [1.5, 0.9, 1]], [7.6, 5.4, 6, [1.3, 1, 1]], [-1.4, 7.1, 5.4, [2, 0.6, 1]], [8.6, 0.8, 5.4, [0.9, 1.5, 1]]];
  const lens = scatter(1, frame.length, (i) => [...frame[i], 0.7]); const stacks = [[-15, -20, -88, [2.4, 7, 2.4]], [13, -24, -104, [3, 9, 3]], [30, -8, -84, [2.6, 6, 2.6]], [-34, -4, -64, [2.6, 6, 2.6]]]; scatter(3, stacks.length, (i) => [...stacks[i], 0.25]);
  // shafts of light
  const shafts = []; for (let i = 0; i < 9; i++) { const b = beam(74, 0.8 + R() * 1.6, 4 + R() * 4, "#3fb4e0", 0.15 + R() * 0.18, 1.6, 0.45); b.position.set(-26 + i * 6.4 + R() * 3, 40, -34 - R() * 46); b.rotation.set(0.32, 0, (R() - 0.5) * 0.16 + 0.08); b.userData.k = b.userData.u.k.value; scene.add(b); shafts.push(b); }
  // the sub
  const sub = new T.Group(), subModel = await load.glb("sub.glb?v=202612252317"), hull = makeSub(subModel); sub.add(hull); sub.position.set(5, 0.2, 1.2); sub.rotation.y = 0.5; scene.add(sub);
  const lamp = new T.SpotLight("#ffd9a0", 1500, 0, 0.36, 0.6, 1.8); lamp.position.set(0, 0.82, -0.8); lamp.target.position.set(0, -3.6, -14); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0006; lamp.shadow.camera.near = 1; sub.add(lamp, lamp.target);
  const cone = beam(26, 0.12, 8.4, "#ffcf94", 0.34, 1.5); cone.position.copy(lamp.position); cone.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(0, -4.4, -13.2).normalize()); sub.add(cone);
  const rim = new T.PointLight("#a8e6ff", 210, 0, 2), kick = new T.PointLight("#ffb77a", 16, 0, 2); rim.position.set(-3.4, 4.6, -1.5); kick.position.set(-1.2, 0.6, -2.4); sub.add(rim, kick);
  // life
  const schools = [[260, [9, 2.4, 3], 0.42, 11, (t) => [-6 + Math.sin(t * 0.07) * 15, 1.5 + Math.sin(t * 0.11) * 2, -20 + Math.cos(t * 0.07) * 8]], [420, [15, 4, 5], 0.6, 12, (t) => [6 + Math.cos(t * 0.045) * 22, 6 + Math.sin(t * 0.06) * 2.5, -50 + Math.sin(t * 0.045) * 14]], [70, [4, 1, 1.6], 0.24, 13, (t) => [2 + Math.sin(t * 0.13 + 2) * 6, -1.4 + Math.sin(t * 0.2) * 0.8, -4 + Math.cos(t * 0.13 + 2) * 4]]].map(([n, sp, s, seed, path]) => { const m = school(n, sp, s, seed); scene.add(m); return { m, path }; });
  const jellies = [[-6.4, 2.6, -5, 0.62, "#8fe9ff"], [-9.5, 5, -13, 0.95, "#7fd0ff"], [-3.4, 5.2, -17, 0.55, "#b9f0ff"], [8.6, 4.2, -14, 0.8, "#9ff0e0"], [11, -2, -22, 1.2, "#7fd0ff"], [-13, -3, -30, 1.4, "#8fe9ff"], [2, -8, -34, 1.5, "#9ff0e0"]].map(([x, y, z, s, c], i) => { const j = jelly(s, c); j.position.set(x, y, z); j.rotation.set(0.2 * Math.sin(i * 2), 0, 0.25 * Math.cos(i * 3)); scene.add(j); return { j, x, y, z, i }; });
  const big = whale(); big.scale.setScalar(1.7); scene.add(big);
  const base = station(await load.glb("station.glb?v=202612252317")); { const x = 17 + bend(-80), z = -80; base.position.set(x, floorAt(x, z) + 5.4, z); base.scale.setScalar(0.95); } scene.add(base); const glow = new T.PointLight("#ffb45e", 300, 0, 2); glow.position.copy(base.position).add(new T.Vector3(-3, 5, 7)); scene.add(glow);
  const specks = motes(1500, [44, 26, 44], { size: 9, color: "#9fdcf0", alpha: 0.42, rise: -0.06, wander: 0.5, max: 26 }), bubbles = motes(70, [10, 22, 10], { size: 15, color: "#cfefff", alpha: 0.5, rise: 1.1, wander: 0.25, seed: 9, max: 22 }); scene.add(specks, bubbles);
  // reefs
  const kinds = coralGeos(), reefs = {}, lace = fanTexture();
  for (const [key, z] of Object.entries(ZONES)) {
    const r = rng(key.charCodeAt(key.length - 1) * 31 + key.length), u = { grow: { value: 0 }, wake: { value: 0 }, t: { value: 0 } }, G = new T.Group(), pal = PALETTES[key];
    kinds.forEach((geo, k) => { const n = [30, 30, 16, 26][k], gg = geo.clone(), at = new Float32Array(n), im = new T.InstancedMesh(gg, patch(new T.MeshStandardMaterial({ vertexColors: k < 3, roughness: 0.7, side: T.DoubleSide, ...(k === 3 ? { alphaMap: lace, alphaTest: 0.4 } : {}) }), u, { common_v: "attribute float born; uniform float grow,t; varying float lift; varying vec3 vOb;", vertex: `lift=position.y; vOb=position; transformed*=smoothstep(born,born+.22,grow); transformed.xz+=vec2(sin(t*.9+born*20.+position.y),cos(t*.7+born*14.))*position.y*${k === 3 ? ".09" : ".012"};`, common_f: "uniform float wake; varying float lift; varying vec3 vOb;", color: "vec3 pq=vOb*34.; pq+=1.7*sin(pq.yzx*.61+vec3(0.,2.,4.))+.8*sin(pq.zxy*1.37); float po=sin(pq.x)*sin(pq.y)+sin(pq.z)*.5; diffuseColor.rgb*=(.3+.85*smoothstep(0.,.9,lift))*(.72+.42*smoothstep(-.7,.8,po)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,1.12,.8),.5+.5*sin(vOb.y*5.+vOb.x*3.));", glow: "totalEmissiveRadiance+=(diffuseColor.rgb+vec3(.02,.09,.1))*wake*(.09+1.1*pow(smoothstep(.35,1.35,lift),2.));" }, "seacoral" + k), n), c = new T.Color();
      for (let i = 0; i < n; i++) { let a, d, x, zz, tries = 0; do { a = r() * 6.283; d = Math.sqrt(r()) * 8; x = z.x + Math.cos(a) * d; zz = z.z + Math.sin(a) * d; } while (++tries < 14 && Math.abs(floorAt(x + 0.6, zz) - floorAt(x - 0.6, zz)) + Math.abs(floorAt(x, zz + 0.6) - floorAt(x, zz - 0.6)) > 1.1); if (tries >= 14) { M.makeScale(0, 0, 0); im.setMatrixAt(i, M); continue; } const s = (0.6 + r() * r() * 1.5) * (k === 2 ? 0.9 : 1.15); M.compose(new T.Vector3(x, floorAt(x, zz) - 0.12, zz), Q.setFromEuler(E.set((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4)), new T.Vector3(s, s, s)); im.setMatrixAt(i, M); im.setColorAt(i, c.set(pal[Math.floor(r() * 3)]).multiplyScalar(0.55 + r() * 0.5)); at[i] = (d / 8) * 0.5 + r() * 0.28; }
      gg.setAttribute("born", new T.InstancedBufferAttribute(at, 1)); im.frustumCulled = false; G.add(im); });
    scene.add(G); reefs[key] = { u, G, z, col: new T.Color(pal[1]).lerp(new T.Color("#bfeaff"), 0.45) };
  }
  const reefLights = [0, 1].map(() => { const l = new T.PointLight("#ffffff", 0, 0, 2); scene.add(l); return l; }), byDist = Object.values(reefs);
  /** stage 0 dark, 1 first life, 2 growing, 3 full reef. */
  function setZone(key, stage, ms = 0) { const q = reefs[key]; if (!q) return; q.to = [0.12, 0.45, 0.75, 1.1][stage]; q.wk = [0.02, 0.2, 0.5, 1][stage]; if (!ms) { q.u.grow.value = q.to; q.u.wake.value = q.wk; } }
  for (const k of Object.keys(ZONES)) setZone(k, stages[k] ?? 0);

  // the hero jellyfish: a real model that swims, near the lens. The drawn one stays if the file is missing.
  let mixer = null;
  try {
    const j = await load.glb("jelly-moon.glb?v=202612252317"), H = new T.Group(); H.add(j.scene);
    j.scene.traverse((o) => { if (!o.isMesh) return; o.frustumCulled = false; o.material = o.material.clone(); Object.assign(o.material, { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, roughness: 0.3, metalness: 0, emissive: new T.Color("#2f8fb0"), emissiveMap: o.material.map, emissiveIntensity: 0.55 }); });
    mixer = new T.AnimationMixer(j.scene); if (j.animations[0]) mixer.clipAction(j.animations[0]).play();
    const slot = jellies[0]; scene.remove(slot.j); H.scale.setScalar(0.95); H.position.copy(slot.j.position); H.rotation.copy(slot.j.rotation); H.userData.u = { t: { value: 0 } }; slot.j = H; scene.add(H);
  } catch (e) { console.warn("Jellyfish model missing, using the drawn one:", e?.message); }
  const env = new T.PMREMGenerator(st.renderer), es = new T.Scene(); es.add(airDome(air, "", {}, 50)); scene.environment = env.fromScene(es, 0.04).texture; scene.environmentIntensity = 0.55; env.dispose();
  Object.assign(st.look.bloomK, { value: 0.11 }); st.look.vig.value = 0.85; st.look.contrast.value = 0.35; st.look.sat.value = 1.08; st.look.grain.value = 0.035; st.look.exposure.value = 1.15; st.look.lo.value.set(0, 0.004, 0.009); st.look.split.value.set(0.012, 0); st.look.dimC.value.set(0.16, 0.24, 0.3); st.look.rayC.value.set(0.55, 0.9, 1); st.sun = new T.Vector3(-14, 62, -100); st.rays = 0.9;
  const a = new T.Vector3(), b = new T.Vector3();
  const place = (m, path, t) => { a.set(...path(t)); b.set(...path(t + 0.6)); m.position.copy(a); b.sub(a); m.rotation.set(0, Math.atan2(-b.z, b.x), Math.asin(Math.max(-0.4, Math.min(0.4, b.y / (b.length() || 1))))); };
  st.onTick((t, dt) => {
    lens.visible = st.pos.y < 6 && st.pos.z > 11; sky.t.value = tu.t.value = t; specks.userData.tick(t, st.camera); bubbles.material.uniforms.t.value = t; bubbles.material.uniforms.c.value.set(-4, 0, -6);
    for (const s of schools) { s.m.userData.u.t.value = t; place(s.m, s.path, t + 20); }
    for (const q of jellies) { q.j.userData.u.t.value = t + q.i * 1.7; q.j.position.y = q.y + Math.sin(t * 0.22 + q.i) * 0.7; q.j.position.x = q.x + Math.sin(t * 0.09 + q.i * 2) * 0.8; }
    mixer?.update(dt); big.userData.u.t.value = t; place(big, (k) => [-46 + ((k * 1.1 + 34) % 120), 9 + Math.sin(k * 0.05) * 2, -74 + Math.sin(k * 0.02) * 6], t);
    shafts.forEach((s, i) => (s.userData.u.k.value = s.userData.k * (0.65 + 0.35 * Math.sin(t * 0.21 + i * 1.9)))); cone.userData.u.t.value = t; base.userData.tip.visible = t % 2.4 < 1.5;
    hull.position.y = Math.sin(t * 0.55) * 0.09; hull.rotation.z = Math.sin(t * 0.4) * 0.025; hull.rotation.x = Math.sin(t * 0.33) * 0.02;
    for (const q of Object.values(reefs)) { q.u.t.value = t; const e = 1 - Math.exp(-(dt || 1) * 0.9); q.u.grow.value += (q.to - q.u.grow.value) * e; q.u.wake.value += (q.wk - q.u.wake.value) * e; q.d = Math.hypot(q.z.x - st.at.x, q.z.z - st.at.z) + Math.hypot(q.z.x - st.pos.x, q.z.z - st.pos.z); }
    byDist.sort((m, n) => m.d - n.d); reefLights.forEach((l, i) => { const q = byDist[i]; l.position.set(q.z.x - Math.sign(q.z.x) * 2.5, q.z.y + 4.2, q.z.z + 3); l.color.copy(q.col); l.intensity = q.u.wake.value * 150; });
  });
  /** The student's own sub: paint, lamp colour, and how far it has been refitted (0, 1, 2). */
  function setSub({ paint, lampColor, look = 0 }) { hull.userData.refit(look); hull.userData.lights.color.set(lampColor).multiplyScalar(8); hull.userData.paint?.color.set(paint); lamp.color.set(lampColor); cone.userData.u.col.value.set(lampColor); }
  /** Other sub, for contests. */
  let other = null; function showOther(on, look = 0) { if (on && !other) { other = makeSub(subModel); other.userData.refit(1); scene.add(other); } if (!other) return; other.visible = on; other.userData.paint.color.set(["#2d6f86", "#8a8f3a", "#8a4a6a"][look % 3]); other.position.copy(sub.position).add(a.set(-5.6, 0.3, -1.2)); other.rotation.y = -0.5; }
  /** A ring of light that travels out from the sub: the answer to a right answer. */
  const ring = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, col: { value: new T.Color("#5fe0d0") } }, vertexShader: "varying vec3 n,v; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-q.xyz; gl_Position=projectionMatrix*q; }", fragmentShader: "uniform float k; uniform vec3 col; varying vec3 n,v; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(col*k*pow(f,5.),1.); }" })); ring.visible = false; scene.add(ring);
  let pulse = -1; st.onTick((t, dt) => { if (pulse < 0) return; pulse += dt; const e = pulse / 1.9; ring.visible = e < 1; ring.scale.setScalar(1 + e * 30); ring.material.uniforms.k.value = Math.max(0, 1 - e) * 1.6; if (e >= 1) pulse = -1; });
  function ping(from) { ring.position.copy(from || sub.position); pulse = 0; }
  const now = { paint: "#d9571b", lamp: "#ffd9a0", look: 0 }, kit = { air, geos, kinds, lace, tex: { rd, rn, sd }, CAUSTIC, rockMat, wet, tu, school, jelly, whale: () => swim(whaleG), makeSub, subModel, base, env: scene.environment, now };
  Object.assign(st, { kit, hull, stationAt: base.position, floorAt }); return Object.assign(st, { setStory: aftermath("sea", st), kit, wear: dock({ st, world: "sea", hull, base: (w) => setSub({ paint: w.colour || now.paint, lampColor: now.lamp }) }), showOther, ping, setGoal: base.userData.grow, stationAt: base.position, sub, hull, lamp, cone, zones: ZONES, setZone, get HOME() { return st.narrow ? { pos: [1.2, 1.6, 15], at: [2.2, -0.6, -12], fov: 42 } : { pos: [0.2, 1.5, 14.2], at: [0.4, -0.5, -12], fov: 42 }; } });
}
