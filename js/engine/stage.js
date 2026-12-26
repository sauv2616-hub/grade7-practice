// The shared 3D stage behind every world: renderer, air (fog with a direction and a height), film-style finishing
// (bloom, light shafts, colour grade, soft focus), camera glides, labels pinned to things in the scene, and
// automatic detail. Each world brings its own scene, light, colours and screens; nothing here decides a look.
import * as T from "../../vendor/three/three.module.js?v=202612252143";
import { reduceMotion } from "../worlds/core.js?v=202612252143";

export { T };
const v3 = (a) => (a.isVector3 ? a.clone() : new T.Vector3(...a));
const f = (n) => { const s = String(+(+n).toFixed(5)); return /[.e]/.test(s) ? s : s + ".0"; };
const vec = (c) => { const k = c.isColor ? c : new T.Color(c); return `vec3(${f(k.r)},${f(k.g)},${f(k.b)})`; };

// ------------------------------------------------------------------ air
/**
 * Sets how distance fades. Written into three's own fog code before any material is built, so every material agrees.
 * up / mid / down: colour looking up, level, down. density: how fast things fade. sun: direction of the glow,
 * glow: its colour, focus: how tight. deep: extra darkness per metre below y0. lift: fog that thins with height.
 */
export function setAir(o) {
  const a = { density: 0.02, focus: 6, y0: 0, deep: 0, lift: 0, maxFog: 1, start: 0, ...o };
  const glsl = `
vec3 airColor(vec3 d, float y){
  vec3 c = d.y > 0. ? mix(${vec(a.mid)}, ${vec(a.up)}, pow(min(d.y*1.15,1.), .75)) : mix(${vec(a.mid)}, ${vec(a.down)}, pow(min(-d.y*1.3,1.), .7));
  float g = max(dot(d, ${`normalize(vec3(${a.sun.map(f).join(",")}))`}), 0.);
  c += ${vec(a.glow)} * (pow(g, ${f(a.focus)}) + .25*pow(g, ${f(a.focus / 4)}));
  return c * exp(min(y - ${f(a.y0)}, 0.) * ${f(a.deep)});
}
float airAmount(float dist, float y){
  float k = ${f(a.density)} * ${a.lift ? `exp(-max(y - ${f(a.y0)}, 0.) * ${f(a.lift)})` : "1."};
  float x = max(dist - ${f(a.start)}, 0.) * k; return min(1. - exp(-x*x*.6 - x*.5), ${f(a.maxFog)});
}`;
  T.ShaderChunk.fog_pars_vertex = "#ifdef USE_FOG\nvarying vec3 vAir;\n#endif";
  T.ShaderChunk.fog_vertex = "#ifdef USE_FOG\nvAir = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif";
  T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;\nuniform float fogNear;\nvarying vec3 vAir;\n${glsl}\n#endif`;
  T.ShaderChunk.fog_fragment = `#ifdef USE_FOG\nfloat airD = length(vAir); vec3 airV = vAir / max(airD, .001);
float airK = airAmount(airD * fogNear, cameraPosition.y + vAir.y*.5);
#ifdef AIR_ADD\ngl_FragColor.rgb *= 1. - airK;\n#else\ngl_FragColor.rgb = mix(gl_FragColor.rgb, airColor(airV, cameraPosition.y + vAir.y*.25) * fogColor, airK);\n#endif\n#endif`;
  return glsl;
}
/** A dome that shows the air colour (and anything the world adds in extra). */
export function airDome(glsl, extra = "", uniforms = {}, r = 400) {
  const m = new T.Mesh(new T.SphereGeometry(r, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position.z = gl_Position.w*.99999; }",
    fragmentShader: `varying vec3 vD; ${glsl}\n${Object.entries(uniforms).map(([k, u]) => `uniform ${u.value?.isTexture ? "sampler2D" : u.value?.isVector3 || u.value?.isColor ? "vec3" : "float"} ${k};`).join("")}
void main(){ vec3 d = normalize(vD); vec3 c = airColor(d, cameraPosition.y); ${extra} gl_FragColor = vec4(c, 1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}

// ------------------------------------------------------------------ finishing
const QUAD_V = "varying vec2 uv_; void main(){ uv_ = uv; gl_Position = vec4(position.xy, 0., 1.); }";
class Finish {
  constructor(r) {
    this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3)); g.setAttribute("uv", new T.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    this.quad = new T.Mesh(g); this.quad.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.quad);
    const mat = (fs, u) => new T.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: "varying vec2 uv_;" + fs, uniforms: u, depthTest: false, depthWrite: false });
    this.down = mat(`uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(vec2 o){ vec3 c = texture2D(t, uv_+o*px).rgb; return min(c, vec3(24.)); }
float w(vec3 c){ return first > .5 ? 1./(1.+max(c.r,max(c.g,c.b))) : 1.; }
void main(){ vec3 a=s(vec2(-1,-1)),b=s(vec2(1,-1)),c=s(vec2(-1,1)),d=s(vec2(1,1)),e=s(vec2(0)); vec3 f=s(vec2(-2,0)),g=s(vec2(2,0)),h=s(vec2(0,-2)),i=s(vec2(0,2));
float wa=w(a),wb=w(b),wc=w(c),wd=w(d),we=w(e)*1.5; float o=.5; gl_FragColor=vec4((a*wa+b*wb+c*wc+d*wd+e*we+(f+g+h+i)*o*w(e))/(wa+wb+wc+wd+we+4.*o*w(e)),1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
    this.up = mat(`uniform sampler2D t, base; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.);
for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=texture2D(t, uv_+vec2(x,y)*px).rgb*w; }
gl_FragColor=vec4(mix(texture2D(base,uv_).rgb, c/16., k),1.); }`, { t: { value: null }, base: { value: null }, px: { value: new T.Vector2() }, k: { value: 0.6 } });
    this.rays = mat(`uniform sampler2D t; uniform vec2 sun; uniform float len, seed; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 d=(sun-uv_)*len/28.; vec2 p=uv_+d*h(uv_+seed); vec3 c=vec3(0.); float w=1.,sum=0.; for(int i=0;i<28;i++){ vec3 s=texture2D(t,clamp(p,0.,1.)).rgb; c+=max(s-.35,0.)*w; sum+=w; w*=.955; p+=d; } gl_FragColor=vec4(min(c/sum,vec3(8.)),1.); }`, { t: { value: null }, sun: { value: new T.Vector2(0.5, 1) }, len: { value: 0.8 }, seed: { value: 0 } });
    this.out = mat(`uniform sampler2D scene, bloom, soft, soft2, rayT; uniform float bloomK, rayK, focusBlur, dim, exposure, contrast, sat, vig, grain, time, fade, aspect; uniform vec3 fadeC, lo, hi, rayC, dimC; uniform vec2 split;
vec3 aces(vec3 v){ v = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537, b=v*(.983729*v+.432951)+.238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.); }
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 c0=uv_-.5; vec3 c=texture2D(scene,uv_).rgb;
 if(split.x>0.){ vec2 o=c0*dot(c0,c0)*split.x; c.r=texture2D(scene,uv_-o).r; c.b=texture2D(scene,uv_+o).b; }
 if(focusBlur>0.) c=mix(c, mix(texture2D(soft,uv_).rgb, texture2D(soft2,uv_).rgb, focusBlur*.8), min(focusBlur*1.6,1.));
 c=mix(c, texture2D(bloom,uv_).rgb, bloomK); c+=texture2D(rayT,uv_).rgb*rayC*rayK;
 c*=exposure; c=mix(c, c*dimC, dim); vec2 q=c0*vec2(mix(1.,aspect,.45),1.); c*=mix(1., smoothstep(.95,.12,length(q)), vig);
 c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=mix(c, c*c*(3.-2.*c), contrast); c+=lo*(1.-l)*(1.-l)+hi*l*l;
 c=mix(c, fadeC, fade); c=mix(12.92*c, 1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055, step(.0031308,c));
 c+=(h(gl_FragCoord.xy+fract(time)*513.)-.5)*grain; gl_FragColor=vec4(c,1.); }`, {
      scene: { value: null }, bloom: { value: null }, soft: { value: null }, soft2: { value: null }, rayT: { value: null }, bloomK: { value: 0.08 }, rayK: { value: 0 }, rayC: { value: new T.Color(1, 1, 1) }, focusBlur: { value: 0 },
      dim: { value: 0 }, dimC: { value: new T.Color(0.3, 0.3, 0.3) }, exposure: { value: 1 }, contrast: { value: 0.2 }, sat: { value: 1 }, vig: { value: 0.6 }, grain: { value: 0.03 }, time: { value: 0 }, fade: { value: 0 }, fadeC: { value: new T.Color(0) }, lo: { value: new T.Color(0) }, hi: { value: new T.Color(0) }, split: { value: new T.Vector2(0, 0) }, aspect: { value: 1.6 } });
    this.mips = []; this.ups = [];
  }
  size(w, h, samples) {
    this.free(); const o = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    this.main = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples });
    let x = w, y = h; for (let i = 0; i < 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.mips.push(new T.WebGLRenderTarget(x, y, o)); if (i < 5) this.ups.push(new T.WebGLRenderTarget(x, y, o)); }
    this.rayRT = new T.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), o); this.out.uniforms.aspect.value = w / h;
  }
  free() { for (const t of [this.main, this.rayRT, ...this.mips, ...this.ups]) t?.dispose(); this.mips = []; this.ups = []; }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  draw(scene, cam, time) {
    const r = this.r, u = this.out.uniforms; r.setRenderTarget(this.main); r.render(scene, cam);
    const info = { tris: r.info.render.triangles, calls: r.info.render.calls };
    let src = this.main.texture, w = this.main.width, h = this.main.height;
    this.mips.forEach((m, i) => { const d = this.down.uniforms; d.t.value = src; d.px.value.set(1 / w, 1 / h); d.first.value = i ? 0 : 1; this.pass(this.down, m); src = m.texture; w = m.width; h = m.height; });
    for (let i = 4; i >= 0; i--) { const p = this.up.uniforms; p.t.value = i === 4 ? this.mips[5].texture : this.ups[i + 1].texture; p.base.value = this.mips[i].texture; const s = i === 4 ? this.mips[5] : this.ups[i + 1]; p.px.value.set(1 / s.width, 1 / s.height); this.pass(this.up, this.ups[i]); }
    if (u.rayK.value > 0.001) { this.rays.uniforms.t.value = this.mips[1].texture; this.rays.uniforms.seed.value = time % 1; this.pass(this.rays, this.rayRT); }
    u.scene.value = this.main.texture; u.bloom.value = this.ups[0].texture; u.soft.value = this.mips[1].texture; u.soft2.value = this.ups[2].texture; u.rayT.value = this.rayRT.texture; u.time.value = time;
    this.pass(this.out, null); return info;
  }
}

// ------------------------------------------------------------------ the stage
const ease = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
const SCALES = [1.5, 1.25, 1.1, 0.95, 0.8, 0.65];

/** Creates the stage inside host. Returns null when the browser can't draw 3D (the world then runs on a plain backdrop). */
export function createStage(host, opts = {}) {
  const canvas = document.createElement("canvas"); canvas.className = "stage"; canvas.setAttribute("aria-hidden", "true"); host.prepend(canvas);
  let r;
  try { r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false }); } catch (e) { console.warn("No 3D here:", e?.message); canvas.remove(); return null; }
  r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.info.autoReset = true;
  r.shadowMap.enabled = opts.shadows !== false; r.shadowMap.type = T.PCFShadowMap;
  const fin = new Finish(r), scene = new T.Scene(), camera = new T.PerspectiveCamera(opts.fov || 40, 1, opts.near || 0.1, opts.far || 500);
  scene.fog = new T.Fog(0xffffff, 1, 2);
  const S = {
    canvas, renderer: r, scene, camera, fin, look: fin.out.uniforms, time: 0, dt: 0, tier: opts.tier || 0, alive: true, info: {}, fps: 60,
    pos: new T.Vector3(0, 0, 10), at: new T.Vector3(), fov: opts.fov || 40, shift: [0, 0], sway: opts.sway ?? 0.12, lean: opts.lean ?? 0.35, sun: null, speed: 1,
  };
  const ticks = new Set(), pins = new Set(); let move = null, raf = 0, last = 0, shiftNow = [0, 0], mouse = [0, 0], mouseNow = [0, 0], lost = false;
  const lookAnim = new Map();

  function size() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; if (!w || !h) return;
    const k = Math.min(devicePixelRatio || 1, SCALES[S.tier]); r.setPixelRatio(k); r.setSize(w, h, false);
    fin.size(canvas.width, canvas.height, S.tier < 4 ? 4 : 0); camera.aspect = w / h; S.w = w; S.h = h; S.narrow = w / h < 0.95;
  }
  S.resize = size;
  S.onTick = (fn) => { ticks.add(fn); return () => ticks.delete(fn); };
  /** Glides to a view: { pos, at, fov, via }. Resolves when it arrives. ms 0 or reduced motion: cut with a short fade. */
  S.glide = (to, ms = 1800) => new Promise((res) => {
    move?.res(); move = null;
    const pos = v3(to.pos), at = v3(to.at), fov = to.fov || opts.fov || 40; if (to.shift) S.shift = to.shift;
    if (ms <= 0 || reduceMotion()) { S.pos.copy(pos); S.at.copy(at); S.fov = fov; shiftNow = [...S.shift]; kick(); res(); return; }
    const mid = to.via ? v3(to.via) : null;
    move = { p0: S.pos.clone(), a0: S.at.clone(), f0: S.fov, pos, at, fov, mid, t: 0, ms, res }; kick();
  });
  S.skip = () => { if (move) move.t = move.ms; };
  S.moving = () => !!move;
  /** Eases finishing settings, e.g. { dim: .5, focusBlur: .4 }. */
  S.tune = (o, ms = 900) => { for (const [k, v] of Object.entries(o)) { const u = S.look[k]; if (!u) continue; if (ms <= 0 || reduceMotion()) { u.value = v; lookAnim.delete(k); } else lookAnim.set(k, { a: u.value, b: v, t: 0, ms }); } kick(); };
  /** Pins a page element to a point (or object) in the scene. */
  S.pin = (node, target, o = {}) => { const p = { node, target, o, v: new T.Vector3() }; pins.add(p); node.style.position = "absolute"; node.style.left = node.style.top = "0"; kick(); return () => pins.delete(p); };
  S.unpinAll = () => pins.clear();
  S.project = (p) => { const v = v3(p).project(camera); return { x: (v.x * 0.5 + 0.5) * S.w, y: (-v.y * 0.5 + 0.5) * S.h, front: v.z < 1 }; };

  function place() {
    const taken = []; // labels that would land on one another step apart, to the nearest free spot above or below
    for (const p of pins) {
      if (!p.node.isConnected) { pins.delete(p); continue; }
      if (p.target.isObject3D) p.target.getWorldPosition(p.v); else p.v.copy(p.target);
      if (p.o.dy) p.v.y += p.o.dy;
      p.v.project(camera); const front = p.v.z < 1; let x = (p.v.x * 0.5 + 0.5) * S.w, y = (-p.v.y * 0.5 + 0.5) * S.h;
      const on = front && (p.o.clamp || (x > -40 && x < S.w + 40 && y > -40 && y < S.h + 40));
      if (p.o.clamp) { const m = p.o.clamp; const w = p.node.offsetWidth, h = p.node.offsetHeight, ax = p.o.ax ?? 0.5, ay = p.o.ay ?? 0.5; x = Math.max((m[3] ?? 12) + w * ax, Math.min(S.w - (m[1] ?? 12) - w * (1 - ax), x)); y = Math.max((m[0] ?? 12) + h * ay, Math.min(S.h - (m[2] ?? 12) - h * (1 - ay), y));
        if (on && w) { const l = x - w * ax, y0 = y; const t0 = y - h * ay, lo = m[0] ?? 12, hi = S.h - (m[2] ?? 12) - h, free = (t) => !taken.some((r) => l < r[2] + 6 && l + w > r[0] - 6 && t < r[3] + 4 && t + h > r[1] - 4);
          const tp = [t0, ...taken.flatMap((r) => [r[1] - h - 5, r[3] + 5])].filter((t) => t >= lo - 1 && t <= hi + 1 && free(t)).sort((u, v) => Math.abs(u - t0) - Math.abs(v - t0))[0] ?? t0; const want = tp + h * ay - y0; p.n = p.n === undefined ? want : p.n + (want - p.n) * 0.25; y = y0 + p.n; taken.push([l, tp, l + w, tp + h]); } }
      p.node.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${-(p.o.ax ?? 0.5) * 100}%,${-(p.o.ay ?? 0.5) * 100}%)`;
      p.node.style.visibility = on ? "visible" : "hidden";
    }
  }
  const tmp = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  let hist = [], settle = 0;
  function frame(now) {
    raf = 0; if (!S.alive || lost) return; const calm = reduceMotion();
    const raw = last ? now - last : 16; last = now; const dt = Math.min(raw, 100) / 1000;
    if (S.mode) return modeFrame(raw, dt);
    S.dt = calm ? 0 : dt * S.speed; S.time += S.dt;
    if (move) {
      move.t += Math.min(raw, 50 + move.ms * 0.08); const t = Math.min(1, move.t / move.ms), e = ease(t);
      if (move.mid) { const a = (1 - e) * (1 - e), b = 2 * e * (1 - e), c = e * e; S.pos.set(0, 0, 0).addScaledVector(move.p0, a).addScaledVector(move.mid, b).addScaledVector(move.pos, c); } else S.pos.lerpVectors(move.p0, move.pos, e);
      S.at.lerpVectors(move.a0, move.at, ease(Math.min(1, t * 1.12))); S.fov = move.f0 + (move.fov - move.f0) * e;
      if (t >= 1) { const m = move; move = null; m.res(); }
    }
    easeLook(raw);
    const q = 1 - Math.exp(-dt * 2.2); for (let i = 0; i < 2; i++) { mouseNow[i] += (mouse[i] - mouseNow[i]) * q; shiftNow[i] += (S.shift[i] - shiftNow[i]) * (1 - Math.exp(-dt * 3)); }
    camera.position.copy(S.pos); tmp.subVectors(S.at, S.pos).normalize(); right.crossVectors(tmp, up).normalize();
    if (!calm) { camera.position.addScaledVector(right, mouseNow[0] * S.lean + Math.sin(S.time * 0.23) * S.sway).addScaledVector(up, -mouseNow[1] * S.lean * 0.6 + Math.sin(S.time * 0.31 + 1) * S.sway * 0.7); }
    camera.lookAt(S.at); camera.fov = S.narrow ? Math.min(78, S.fov * 1.45) : S.fov;
    if (shiftNow[0] || shiftNow[1]) camera.setViewOffset(S.w, S.h, shiftNow[0] * S.w * (S.narrow ? 0 : 1), shiftNow[1] * S.h, S.w, S.h); else camera.clearViewOffset();
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    for (const fn of ticks) fn(S.time, S.dt);
    if (S.sun) { tmp.copy(S.sun).project(camera); const facing = tmp.z < 1 ? Math.max(0, 1 - Math.max(0, Math.max(Math.abs(tmp.x), Math.abs(tmp.y)) - 1) * 0.9) : 0; fin.rays.uniforms.sun.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5); S.look.rayK.value = facing * (S.rays ?? 0.5) * (1 - S.look.dim.value * 0.7); }
    place(); S.info = fin.draw(scene, camera, S.time + 0.1);
    if (raw < 250 && !document.hidden) watch(raw);
    if (!calm || move || lookAnim.size || settle-- > 0) kick();
  }
  const easeLook = (raw) => { for (const [k, a] of lookAnim) { a.t += Math.min(raw, 100); const t = Math.min(1, a.t / a.ms), e = t * t * (3 - 2 * t); S.look[k].value = a.a + (a.b - a.a) * e; if (t >= 1) lookAnim.delete(k); } };
  /** A story game: its own scene and camera on the same renderer and film finish. The home scene waits, untouched. */
  function modeFrame(raw, dt) {
    const m = S.mode, c = m.camera; S.time += dt; easeLook(raw); m.frame(Math.min(dt, 0.05), S.time);
    if (S.mode === m) {
      c.aspect = S.w / S.h; c.updateProjectionMatrix(); c.updateMatrixWorld();
      if (m.sun) { tmp.copy(m.sun).project(c); const f = tmp.z < 1 ? Math.max(0, 1 - Math.max(0, Math.max(Math.abs(tmp.x), Math.abs(tmp.y)) - 1) * 0.9) : 0; fin.rays.uniforms.sun.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5); S.look.rayK.value = f * (m.rays ?? 0.5); } else S.look.rayK.value = 0;
      S.info = fin.draw(m.scene, c, S.time + 0.1); if (raw < 250 && !document.hidden) watch(raw);
    }
    kick();
  }
  /** mode: { scene, camera, frame(dt, time), sun, rays, shadows }. Null goes home. */
  S.setMode = (m) => {
    const old = S.mode; S.mode = m; last = 0; hist = [];
    if (m && !old) S.keep = { auto: r.shadowMap.autoUpdate, look: Object.fromEntries(Object.entries(S.look).filter(([, u]) => typeof u.value === "number" || u.value?.isColor || u.value?.isVector2).map(([k, u]) => [k, u.value.clone ? u.value.clone() : u.value])) };
    if (m) { r.shadowMap.autoUpdate = !!m.shadows; r.shadowMap.needsUpdate = true; } else if (S.keep) { r.shadowMap.autoUpdate = S.keep.auto; r.shadowMap.needsUpdate = true; lookAnim.clear(); for (const [k, v] of Object.entries(S.keep.look)) if (k !== "aspect") { if (v?.isColor || v?.isVector2) S.look[k].value.copy(v); else S.look[k].value = v; } S.keep = null; }
    kick();
  };
  /** Draws a game's scene once, unseen, so its shaders and textures are ready and the first moments don't stutter. */
  S.warm = (m) => {
    const hid = []; m.scene.traverse((o) => { if (!o.visible && !o.isLight) { hid.push(o); o.visible = true; } }); const c = m.camera; c.aspect = S.w / S.h; c.updateProjectionMatrix(); c.updateMatrixWorld(); const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = !!m.shadows; r.shadowMap.needsUpdate = true;
    fin.draw(m.scene, c, S.time + 0.1); hid.forEach((o) => (o.visible = false)); r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = true; if (!S.mode) fin.draw(scene, S.camera, S.time + 0.1); hist = []; kick();
  };
  // Detail drops a step when frames stay slow. If a step makes no difference, the slowness is a frame cap (battery saver, a busy
  // browser), so the sharpness goes back and stays unless things get clearly worse than that cap.
  let before = 0, cap = 0;
  function watch(ms) {
    hist.push(ms); if (hist.length < 90) return; const s = [...hist].sort((a, b) => a - b), mid = s[45]; hist = []; S.fps = 1000 / mid;
    if (before && mid > before * 0.9) { cap = mid; before = 0; S.tier--; size(); opts.onTier?.(S.tier); return; }
    before = 0; if (mid > Math.max(21, cap * 1.35) && S.tier < SCALES.length - 1) { before = mid; S.tier++; size(); opts.onTier?.(S.tier); }
  }
  function kick() { if (!raf && S.alive && !document.hidden) raf = requestAnimationFrame(frame); }
  S.kick = (n = 4) => { settle = Math.max(settle, n); kick(); };
  const onVis = () => { last = 0; hist = []; kick(); }, onMouse = (e) => { if (e.pointerType === "touch") return; mouse = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1]; };
  const ro = new ResizeObserver(() => { size(); if (S.time > 0 && !document.hidden) { cancelAnimationFrame(raf); frame(performance.now()); } S.kick(); }); ro.observe(host);
  document.addEventListener("visibilitychange", onVis); addEventListener("pointermove", onMouse, { passive: true });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; }); canvas.addEventListener("webglcontextrestored", () => { lost = false; size(); kick(); });
  S.destroy = () => {
    S.alive = false; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener("visibilitychange", onVis); removeEventListener("pointermove", onMouse); ticks.clear(); pins.clear(); move?.res();
    scene.traverse((o) => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) if (m) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose?.(); } o.dispose?.(); });
    scene.environment?.dispose?.(); fin.free(); r.dispose(); r.forceContextLoss?.(); canvas.remove();
  };
  /** Draws once right now and returns the average cost in ms (for checks). */
  S.cost = (n = 30) => { const gl = r.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { for (const fn of ticks) fn(S.time + i / 60, 1 / 60); fin.draw(scene, camera, S.time); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; };
  size(); kick(); globalThis.__stage = S; return S;
}

// ------------------------------------------------------------------ loading
/** Loads files with one progress figure. base: folder of the world's files. */
export function createLoader(base, version = "") {
  let done = 0, total = 0, onP = () => {}, gl = null; const q = version ? `?v=${version}` : "";
  const track = (p) => { total++; return p.finally(() => { done++; onP(done / total); }); };
  const tl = new T.TextureLoader();
  return {
    progress(fn) { onP = fn; },
    glb: (name) => track((async () => {
      if (!gl) gl = Promise.all([import("../../vendor/three/GLTFLoader.js?v=202612252143"), import("../../vendor/three/meshopt_decoder.module.js?v=202612252143")]).then(([a, b]) => { const l = new a.GLTFLoader(); l.setMeshoptDecoder(b.MeshoptDecoder); return l; });
      return (await gl).loadAsync(`${base}${name}${q}`);
    })()),
    tex: (name, { srgb = false, repeat = 0, aniso = 8 } = {}) => track(tl.loadAsync(`${base}${name}${q}`).then((t) => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat); } t.anisotropy = aniso; return t; })),
  };
}

// ------------------------------------------------------------------ helpers worlds use
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Smooth noise in 3D, about -1 to 1. */
export const noise3 = (() => {
  const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const w = (t) => t * t * t * (t * (t * 6 - 15) + 10), L = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = w(x - X), b = w(y - Y), c = w(z - Z); return L(L(L(h(X, Y, Z), h(X + 1, Y, Z), a), L(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), a), b), L(L(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), a), L(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), a), b), c); };
})();
export function fbm3(x, y, z, o = 4) { let t = 0, a = 0.5; for (let i = 0; i < o; i++) { t += noise3(x, y, z) * a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return t; }
/** Adds shader code to a built-in material. where: { common_v, vertex, common_f, color, light } snippets. */
export function patch(mat, uniforms, w, key) {
  const old = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    old?.call(mat, s, r); Object.assign(s.uniforms, uniforms);
    if (w.common_v) s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + w.common_v);
    if (w.vertex) s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + w.vertex);
    if (w.after_v) s.vertexShader = s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n" + w.after_v);
    if (w.common_f) s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + w.common_f);
    if (w.color) s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n" + w.color);
    if (w.rough) s.fragmentShader = s.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + w.rough);
    if (w.glow) s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + w.glow);
    if (w.light) s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", w.light + "\n#include <opaque_fragment>");
  };
  mat.customProgramCacheKey = () => key || JSON.stringify(w).length + (w.light || w.vertex || w.color || "").slice(0, 60); return mat;
}
/** Paints rock, sand and so on by world position from three sides, so large shapes need no unwrapping. */
export function triplanar(mat, { map, normal, scale = 0.25, normalK = 1, tint2 = null, uniforms = {}, color = "", light = "", common = "", rough = "", own = false }, key) {
  if (own) mat.userData.own = true; // painted by its own shape, for rocks that tumble
  return patch(mat, { tMap: { value: map }, tNor: { value: normal }, ...uniforms }, {
    common_v: "varying vec3 vWp; varying vec3 vWn;" + (own ? "varying mat3 vRot;" : ""),
    after_v: own ? "mat3 ro_=mat3(modelMatrix);\n#ifdef USE_INSTANCING\nro_=ro_*mat3(instanceMatrix);\n#endif\nvRot=mat3(normalize(ro_[0]),normalize(ro_[1]),normalize(ro_[2])); vWp=transformed*length(ro_[0]); vWn=objectNormal;" : "vec4 wp_=vec4(transformed,1.); vec3 wn_=objectNormal;\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_; wn_=mat3(instanceMatrix)*wn_;\n#endif\nvWp=(modelMatrix*wp_).xyz; vWn=normalize(mat3(modelMatrix)*wn_);",
    common_f: `varying vec3 vWp; varying vec3 vWn; uniform sampler2D tMap, tNor; ${own ? "varying mat3 vRot;" : ""} ${common}
vec4 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z; }`,
    color: `vec3 tw=pow(abs(normalize(vWn)),vec3(5.)); tw/=tw.x+tw.y+tw.z; vec3 tp=vWp*${f(scale)}; vec3 tc=tri(tMap,tp,tw).rgb*.7+tri(tMap,tp*.23+.37,tw).rgb*.3; diffuseColor.rgb*=tc; ${color}`,
    rough, light,
  }, key);
}
/** The bumps that go with triplanar(): call after it. */
export function triNormals(mat, k = 1) {
  const old = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => { old(s, r); s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", `{ vec3 nx=texture2D(tNor,tp.zy).xyz*2.-1., ny=texture2D(tNor,tp.xz).xyz*2.-1., nz=texture2D(tNor,tp.xy).xyz*2.-1.; vec3 N=normalize(vWn);
vec3 nn=normalize(vec3(0.,nx.y,nx.x)*tw.x*${f(k)}+vec3(ny.x,0.,ny.y)*tw.y*${f(k)}+vec3(nz.x,nz.y,0.)*tw.z*${f(k)}+N); normal=normalize((viewMatrix*vec4(${mat.userData.own ? "vRot*nn" : "nn"},0.)).xyz)*(gl_FrontFacing?1.:-1.); }`); };
  return mat;
}
/** Soft round sprites that drift: specks, dust, embers, stars near the camera. */
export function motes(n, box, { size = 14, color = 0xffffff, alpha = 0.5, rise = 0.05, wander = 0.3, seed = 3, twinkle = 0, max = 60 } = {}) {
  const R = rng(seed), p = new Float32Array(n * 3), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set([(R() - 0.5) * box[0], (R() - 0.5) * box[1], (R() - 0.5) * box[2]], i * 3); s.set([0.3 + Math.pow(R(), 3) * 1.7, R() * 6.28], i * 2); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("s", new T.BufferAttribute(s, 2));
  const u = { t: { value: 0 }, sz: { value: size }, col: { value: new T.Color(color) }, a: { value: alpha }, c: { value: new T.Vector3() } };
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
    vertexShader: `attribute vec2 s; uniform float t,sz; uniform vec3 c; varying float k; void main(){ vec3 b=vec3(${box.map(f).join(",")}); vec3 q=position; q.y+=t*${f(rise)}*(.5+s.x*.5); q+=vec3(sin(t*.3+s.y),sin(t*.23+s.y*2.),cos(t*.27+s.y))*${f(wander)}; q=mod(q-c+b*.5,b)-b*.5+c; vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; gl_PointSize=min(sz*s.x*projectionMatrix[1][1]*8./max(d,.2),${f(max)}); k=(1.-smoothstep(.3,.5,length((q-c)/b)))*smoothstep(.2,1.2,d)*(1.-${f(twinkle)}*(.5+.5*sin(t*2.+s.y*7.))); gl_Position=projectionMatrix*v; }`,
    fragmentShader: "uniform vec3 col; uniform float a; varying float k; void main(){ float r=length(gl_PointCoord-.5); float x=smoothstep(.5,0.,r); gl_FragColor=vec4(col*x*x*k*a,1.); }" }));
  m.frustumCulled = false; m.userData.tick = (time, cam) => { u.t.value = time; u.c.value.copy(cam.position); }; return m;
}
/** A beam of light in dusty air (cone from the origin along -Y, length 1 before scaling). */
export function beam(len, r0, r1, color, k = 1, softness = 2, fadeTop = 0) {
  const top = fadeTop ? `(1.-smoothstep(${f(1 - fadeTop)},1.,h))` : "1.";
  const g = new T.CylinderGeometry(r0, r1, len, 48, 1, true).translate(0, -len / 2, 0), u = { col: { value: new T.Color(color) }, k: { value: k }, t: { value: 0 } };
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u,
    vertexShader: "varying vec3 n,v; varying float h; varying vec3 w; void main(){ h=uv.y; vec4 q=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-q.xyz); w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*q; }",
    fragmentShader: `uniform vec3 col; uniform float k,t; varying vec3 n,v,w; varying float h; void main(){ float e=pow(abs(dot(normalize(n),normalize(v))),${f(softness)}); float d=.85+.15*sin(w.x*3.+t*.6)*sin(w.y*2.3-t*.4+w.z*3.1); gl_FragColor=vec4(col*k*e*pow(max(h,0.),1.7)*${top}*d*.5,1.); }` }));
  m.userData.u = u; return m;
}
