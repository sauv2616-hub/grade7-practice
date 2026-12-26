// Effects every story game shares: sparks, soft glows, shockwaves, trails, bolts, speed lines and camera shake.
// They have no look of their own. Each world picks colours, sizes, shapes and how things fall.
import { T } from "../engine/stage.js?v=202612252100";
import { reduceMotion } from "../worlds/core.js?v=202612252100";

const C = new T.Color(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
export const V = (...q) => new T.Vector3(...q);
const SPRITE = `float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard;`;

/** Thousands of particles moved entirely by the graphics chip. fall: metres per second squared. */
export class Sparks {
  constructor(scene, { n = 1400, fall = 0, drag = 1.6, soft = 0, add = true, px = 1 } = {}) {
    this.n = n; this.i = 0; this.t = 0; const g = (this.g = new T.BufferGeometry()), A = (k, s) => { const q = new T.BufferAttribute(new Float32Array(n * s), s); q.setUsage(T.DynamicDrawUsage); g.setAttribute(k, q); return q; };
    this.p = A("position", 3); this.v = A("vel", 3); this.c = A("col", 3); this.l = A("life", 3); this.l.array.fill(-99);
    this.u = { t: { value: 0 }, px: { value: 700 } };
    this.m = new T.Points(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `attribute vec3 vel,col,life; uniform float t,px; varying vec3 c; varying float k; void main(){ float q=t-life.x; k=q<0.||q>life.y?0.:1.-q/life.y; float d=(1.-exp(-q*${drag.toFixed(2)}))/${drag.toFixed(2)}; vec3 p=position+vel*d; p.y-=${(fall / 2).toFixed(2)}*q*q; c=col; vec4 v=viewMatrix*vec4(p,1.); gl_Position=k>0.?projectionMatrix*v:vec4(2.,2.,2.,1.); gl_PointSize=min(life.z*px*${soft ? "(1.6-k)" : "(.35+.65*k)"}/max(-v.z,.3),${soft ? "420." : "90."}); }`,
      fragmentShader: `varying vec3 c; varying float k; void main(){ ${SPRITE} ${soft ? "float e=(1.-r*r); gl_FragColor=vec4(c,e*e*k*" + soft.toFixed(2) + ");" : "float e=1.-r; gl_FragColor=vec4(c*(e*e*2.2+smoothstep(.4,.0,r)*1.8)*k,e*k);"} }` }));
    this.m.frustumCulled = false; this.m.renderOrder = soft && !add ? 4 : 6; scene.add(this.m); void px;
  }
  /** at: where. o: { n, color, speed, dir, spread, size, life } */
  burst(at, { n = 20, color = "#ffffff", glow = 2, speed = 8, dir = null, spread = 1, size = 0.3, life = 0.8, box = 0 } = {}) {
    if (reduceMotion()) n = Math.ceil(n / 3); C.set(color).multiplyScalar(glow);
    for (let k = 0; k < n; k++) {
      const i = this.i; this.i = (i + 1) % this.n; a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.25 + Math.random() * 0.9) * (dir ? spread : 1)); if (dir) a.addScaledVector(dir, speed * (0.4 + Math.random() * 0.8));
      this.p.setXYZ(i, at.x + (Math.random() - 0.5) * box, at.y + (Math.random() - 0.5) * box, at.z + (Math.random() - 0.5) * box); this.v.setXYZ(i, a.x, a.y, a.z); const q = 0.6 + Math.random() * 0.7; this.c.setXYZ(i, C.r * q, C.g * q, C.b * q); this.l.setXYZ(i, this.t, life * (0.5 + Math.random() * 0.8), size * (0.5 + Math.random() * 0.9));
    }
    for (const q of [this.p, this.v, this.c, this.l]) q.needsUpdate = true;
  }
  tick(dt, cam, h) { this.t += dt; this.u.t.value = this.t; this.u.px.value = (h * 0.5) / Math.tan((cam.fov * Math.PI) / 360); }
}

/** Soft lights placed afresh every frame: item glow, eyes, engine light, lamps. */
export class Glows {
  constructor(scene, n = 160) {
    this.n = n; this.k = 0; const g = (this.g = new T.BufferGeometry()); this.p = new T.BufferAttribute(new Float32Array(n * 3), 3); this.c = new T.BufferAttribute(new Float32Array(n * 4), 4); for (const q of [this.p, this.c]) q.setUsage(T.DynamicDrawUsage); g.setAttribute("position", this.p); g.setAttribute("col", this.c); this.u = { px: { value: 700 } };
    this.m = new T.Points(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "attribute vec4 col; uniform float px; varying vec3 c; void main(){ c=col.rgb; vec4 v=viewMatrix*vec4(position,1.); v.xyz*=1.-min(.4,col.a*.32/max(length(v.xyz),.3)); gl_Position=projectionMatrix*v; gl_PointSize=min(col.a*px/max(-v.z,.3),420.); }", fragmentShader: `varying vec3 c; void main(){ ${SPRITE} float g=.05/(r*r*3.+.05)*smoothstep(1.,.25,r); gl_FragColor=vec4(c*g,1.); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  put(p, color, size, k = 1) { if (this.k >= this.n) return; C.set(color).multiplyScalar(k); this.p.setXYZ(this.k, p.x, p.y, p.z); this.c.setXYZW(this.k++, C.r, C.g, C.b, size); }
  tick(cam, h) { this.g.setDrawRange(0, this.k); this.p.needsUpdate = this.c.needsUpdate = true; this.k = 0; this.u.px.value = (h * 0.5) / Math.tan((cam.fov * Math.PI) / 360); }
}

/** Many copies of one model (all of its materials), placed afresh every frame. parts: [{ geo, mat }] */
export class Swarm {
  constructor(scene, parts, cap, { shadow = false, tint = false } = {}) {
    this.cap = cap; this.k = 0; this.ms = parts.map(({ geo, mat }) => { const m = new T.InstancedMesh(geo, mat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = shadow; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (tint) m.setColorAt(0, C.set("#fff")); scene.add(m); return m; });
  }
  put(m, color) { if (this.k >= this.cap) return; for (const q of this.ms) { q.setMatrixAt(this.k, m); if (color && q.instanceColor) q.setColorAt(this.k, color); } this.k++; }
  end() { for (const q of this.ms) { q.count = this.k; q.visible = this.k > 0; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; } this.k = 0; }
}

/** Shells of light that race outward. */
export class Shocks {
  constructor(scene, n = 8) { this.l = Array.from({ length: n }, () => { const m = new T.Mesh(Shocks.g ||= new T.SphereGeometry(1, 40, 26), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new T.Color() } }, vertexShader: "varying vec3 n,v; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-q.xyz; gl_Position=projectionMatrix*q; }", fragmentShader: "uniform float k; uniform vec3 c; varying vec3 n,v; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(c*k*(pow(f,5.)*1.6+pow(f,16.)*2.),1.); }" })); m.visible = false; m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return { m, t: 1, d: 1 }; }); this.i = 0; }
  go(at, r0, r1, color, d = 0.7, k = 1) { const q = this.l[this.i++ % this.l.length]; q.m.position.copy(at); q.m.material.uniforms.c.value.set(color).multiplyScalar(k); Object.assign(q, { t: 0, d, r0, r1 }); }
  tick(dt) { for (const q of this.l) { if (q.t >= q.d) { q.m.visible = false; continue; } q.t += dt; const e = Math.min(1, q.t / q.d); q.m.visible = true; q.m.scale.setScalar(q.r0 + (q.r1 - q.r0) * (1 - (1 - e) ** 3)); q.m.material.uniforms.k.value = (1 - e) ** 1.6; } }
}

/** A ribbon that always faces the camera. style: { color, tip, width, wave, dots } */
export class Trail {
  constructor(scene, n = 44) { this.n = n; this.pts = []; const g = (this.g = new T.BufferGeometry()), ix = []; this.p = new T.BufferAttribute(new Float32Array(n * 6), 3); this.p.setUsage(T.DynamicDrawUsage); g.setAttribute("position", this.p); const u = new Float32Array(n * 4); for (let i = 0; i < n; i++) { u.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute("uv", new T.BufferAttribute(u, 2)); g.setIndex(ix);
    this.u = { a: { value: new T.Color("#8cf") }, b: { value: new T.Color("#36f") }, k: { value: 1 }, t: { value: 0 }, w: { value: 0 }, d: { value: 0 } };
    this.m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: "varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }", fragmentShader: "uniform vec3 a,b; uniform float k,t,w,d; varying vec2 q; void main(){ float x=abs(q.y-.5)*2.; x+=w*sin(q.x*30.-t*14.)*.35; float e=pow(max(1.-x,0.),1.7); float s=mix(1.,smoothstep(.35,.6,sin(q.x*70.+t*9.)*.5+.5),d); gl_FragColor=vec4(mix(a,b,q.x)*e*pow(1.-q.x,1.6)*k*s,1.); }" })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m); this.width = 0.3; }
  style({ color, tip, width = 0.3, wave = 0, dots = 0, k = 1 }) { this.u.a.value.set(color).multiplyScalar(2.2); this.u.b.value.set(tip || color).multiplyScalar(1.4); this.u.w.value = wave; this.u.d.value = dots; this.u.k.value = k; this.width = width; }
  tick(p, cam, t, drift) { this.u.t.value = t; if (!this.pts.length) for (let i = 0; i < this.n; i++) this.pts.push(p.clone()); const q = this.pts.pop(); q.copy(p); this.pts.unshift(q); for (let i = 0; i < this.n; i++) { const s = this.pts[i]; if (drift && i) s.add(drift); a.copy(this.pts[Math.max(0, i - 1)]).sub(this.pts[Math.min(this.n - 1, i + 1)]); b.copy(cam.position).sub(s); c.crossVectors(a, b).normalize().multiplyScalar(this.width * (1 - (i / this.n) * 0.75)); this.p.setXYZ(i * 2, s.x + c.x, s.y + c.y, s.z + c.z); this.p.setXYZ(i * 2 + 1, s.x - c.x, s.y - c.y, s.z - c.z); } this.p.needsUpdate = true; }
}

/** Streaks that rush past the lens, showing speed. */
export function rush(n, box, color, { len = 0.05, seed = 4, k = 1 } = {}) {
  const o = [], e = []; let s = seed * 7919; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < n; i++) { const q = [R(), R(), R()]; o.push(...q, ...q); e.push(0, 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(o, 3)); g.setAttribute("e", new T.Float32BufferAttribute(e, 1)); const u = { cam: { value: V() }, vel: { value: V() }, k: { value: k }, c: { value: new T.Color(color) } };
  const m = new T.LineSegments(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute float e; uniform vec3 cam,vel; varying float a; void main(){ const float B=${box.toFixed(1)}; vec3 p=mod(position*B-cam,B)-B*.5; a=(1.-e)*smoothstep(B*.5,B*.22,length(p))*smoothstep(1.5,5.,length(p)); gl_Position=projectionMatrix*viewMatrix*vec4(cam+p+vel*e,1.); }`, fragmentShader: "uniform float k; uniform vec3 c; varying float a; void main(){ gl_FragColor=vec4(c*a*k,1.); }" })); m.frustumCulled = false; m.renderOrder = 5;
  m.userData.tick = (cam, vel, kk = 1) => { u.cam.value.copy(cam.position); u.vel.value.copy(vel).multiplyScalar(len); u.k.value = k * kk; }; return m;
}

/** Darts of light from the hero to a target. */
export class Bolts {
  constructor(scene, color, { r = 0.09, len = 1.6, n = 10 } = {}) { this.len = len; const g = new T.CapsuleGeometry(r, len, 4, 10).rotateX(Math.PI / 2); this.mat = new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(5) }); this.l = Array.from({ length: n }, () => { const m = new T.Mesh(g, this.mat); m.visible = false; m.frustumCulled = false; scene.add(m); return m; }); this.live = new Map(); }
  put(id, from, to, k, arc = 0) { let m = this.live.get(id); if (!m) { m = this.l.find((q) => !q.userData.id); if (!m) return null; m.userData.id = id; this.live.set(id, m); } m.position.lerpVectors(from, to, k); m.position.y += Math.sin(k * Math.PI) * arc; a.lerpVectors(from, to, Math.min(1.2, k + 0.05)); a.y += Math.sin(Math.min(1, k + 0.05) * Math.PI) * arc; m.lookAt(a); m.visible = true; m.userData.seen = true; return m.position; }
  end() { for (const [id, m] of this.live) { if (!m.userData.seen) { m.visible = false; m.userData.id = 0; this.live.delete(id); } m.userData.seen = false; } }
}

/** Camera shake that dies away; none with reduced motion. */
export class Shake {
  constructor() { this.k = 0; this.t = 0; }
  hit(k) { if (!reduceMotion()) this.k = Math.min(1, this.k + k); }
  tick(cam, dt) { this.t += dt * 34; this.k = Math.max(0, this.k - dt * 1.7); const q = this.k * this.k, t = this.t; if (q < 0.0005) return; cam.position.x += Math.sin(t * 1.1) * q * 0.55; cam.position.y += Math.sin(t * 1.37 + 2) * q * 0.45; cam.rotateZ(Math.sin(t * 0.83) * q * 0.05); }
}
/** The bubble round the hero when a guard is up. */
export function bubble(color, r = 1) { const u = { k: { value: 0 }, hit: { value: 0 }, t: { value: 0 }, c: { value: new T.Color(color) } }, m = new T.Mesh(new T.SphereGeometry(r, 40, 28), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "varying vec3 n,v,o; void main(){ o=position; vec4 q=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-q.xyz; gl_Position=projectionMatrix*q; }", fragmentShader: "uniform float k,hit,t; uniform vec3 c; varying vec3 n,v,o; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); float w=.5+.5*sin(o.y*22.+t*3.); gl_FragColor=vec4(c*(pow(f,5.)*(.34+.2*w)*k+(pow(f,2.)+.2*w)*hit*1.8),1.); }" })); m.renderOrder = 6; m.userData.u = u; return m; }
/** A flat glowing halo that faces the camera. */
export function halo(size, color, k = 1) { const u = { c: { value: new T.Color(color) }, k: { value: k } }, m = new T.Mesh(new T.PlaneGeometry(size, size), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: "varying vec2 q; void main(){ q=uv-.5; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy; gl_Position=projectionMatrix*c; }", fragmentShader: "uniform vec3 c; uniform float k; varying vec2 q; void main(){ float r=length(q)*2.; gl_FragColor=vec4(c*k*(.05/(r*r*6.+.05))*smoothstep(1.,.2,r),1.); }" })); m.frustumCulled = false; m.renderOrder = 6; m.userData.u = u; return m; }
