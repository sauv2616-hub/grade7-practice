// Deep Space backdrop: one small WebGL shader draws the galaxy (stars, nebula, lit planets with rings,
// city lights and atmospheres), planet surfaces and the orbit view. Built for school Chromebooks:
// rendered at reduced resolution, capped at 30 frames a second, paused when the tab is hidden,
// a single still frame when motion is reduced, and a simple 2D drawing if WebGL isn't available.
import { reduceMotion } from "./core.js";

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 u_res; uniform float u_time; uniform float u_scene;
uniform vec3 u_cam; uniform float u_warp; uniform float u_pulse; uniform vec3 u_sky; uniform vec3 u_ground;
uniform vec4 u_p[4]; uniform vec3 u_c1[4]; uniform vec3 u_c2[4]; uniform float u_lit[4]; uniform float u_ring;
uniform vec2 u_sunpos;

float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p = fract(p*vec3(0.1031,0.1030,0.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm3(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n3(p); p*=2.03; a*=0.5; } return s; }
float n2(vec2 x){ vec2 i=floor(x); vec2 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm2(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.02+vec2(1.7,9.2); a*=0.5; } return s; }

vec3 starLayer(vec2 uv, float scale, float seed){
  vec2 g = uv*scale; vec2 id = floor(g); vec2 f = fract(g)-0.5;
  float h = h21(id+seed);
  if (h < 0.92) return vec3(0.0);
  vec2 off = vec2(h21(id+3.1+seed), h21(id+7.7+seed))-0.5;
  vec2 d = f-off*0.7;
  float br = (h-0.92)/0.08;
  float s = smoothstep(0.05*br+0.012, 0.0, length(d));
  float tw = 0.75+0.25*sin(u_time*(0.6+h*2.5)+h*60.0);
  vec3 tint = mix(vec3(1.0,0.82,0.65), vec3(0.7,0.85,1.0), h21(id+1.3));
  return tint*s*br*tw*1.4;
}

vec3 stars(vec2 uv){
  vec3 c = vec3(0.0);
  if (u_warp > 0.01) {
    for (int k=0;k<6;k++){ float t=float(k)/6.0; vec2 w = uv*(1.0-t*0.18*u_warp); c += (starLayer(w,38.0,0.0)+starLayer(w*1.3,70.0,5.0))*(1.0-t); }
    return c*0.6 + vec3(0.1,0.3,0.6)*u_warp*0.25*smoothstep(0.0,0.8,length(uv));
  }
  return starLayer(uv,38.0,0.0)+starLayer(uv*1.3,70.0,5.0)*0.7+starLayer(uv*0.7,22.0,9.0)*1.2;
}

vec3 nebula(vec2 uv){
  float n = fbm2(uv*1.4+vec2(u_time*0.004,0.0));
  float n2 = fbm2(uv*2.6-n*1.6+4.0);
  vec3 col = mix(vec3(0.04,0.01,0.10), vec3(0.62,0.08,0.40), smoothstep(0.42,0.92,n));
  col += vec3(0.25,0.08,0.55)*smoothstep(0.5,0.9,n2)*0.8;
  col += vec3(0.05,0.35,0.6)*smoothstep(0.62,0.95,n2)*0.5;
  float mask = smoothstep(0.32,0.82,n);
  return col*mask;
}

// A lit sphere. type: 0 gas giant, 1 ocean world with cities, 2 magenta world, 3 uncharted, 4 sky planet
vec4 planet(vec2 uv, vec4 P, vec3 c1, vec3 c2, float lit, vec3 sun){
  vec2 d = (uv-P.xy)/P.z; float r2 = dot(d,d); float rr = sqrt(r2);
  vec3 col = vec3(0.0); float a = 0.0;
  float edge = 1.6/(u_res.y*P.z*u_cam.z);
  if (rr < 1.0) {
    vec3 n = vec3(d, sqrt(max(0.0,1.0-r2)));
    float diff = max(dot(n, sun), 0.0);
    float t = u_time*0.012*(1.0+P.w*0.25);
    vec3 q = vec3(n.x*cos(t)-n.z*sin(t), n.y, n.x*sin(t)+n.z*cos(t));
    vec3 surf;
    if (P.w < 0.5) {
      float b = q.y*7.0+fbm3(q*2.5)*1.6;
      surf = mix(c1, c2, 0.5+0.5*sin(b*2.6));
      surf *= 0.8+0.35*fbm3(q*vec3(2.0,9.0,2.0));
    } else if (P.w < 1.5) {
      float land = fbm3(q*2.3+7.0);
      vec3 sea = mix(c1*0.45, c1, smoothstep(0.25,0.53,land));
      vec3 ground = mix(vec3(0.20,0.42,0.33), vec3(0.55,0.5,0.38), smoothstep(0.55,0.74,land));
      surf = mix(sea, ground, smoothstep(0.52,0.545,land));
      float cl = fbm3(q*3.6+vec3(t*3.0,0.0,0.0));
      surf = mix(surf, vec3(0.95), smoothstep(0.56,0.82,cl)*0.75);
      float city = smoothstep(0.53,0.56,land)*smoothstep(0.66,0.86,n3(q*52.0));
      col += vec3(1.0,0.72,0.32)*city*(1.0-smoothstep(0.0,0.22,dot(n,sun)))*lit*1.6;
      col += vec3(0.3,0.9,1.0)*city*0.25*lit;
    } else if (P.w < 2.5) {
      float sw = fbm3(q*2.0+fbm3(q*3.0+t)*1.6);
      surf = mix(c1, c2, smoothstep(0.3,0.8,sw));
      surf += vec3(0.5,0.12,0.35)*smoothstep(0.68,0.9,sw);
      col += vec3(1.0,0.5,0.85)*smoothstep(0.86,0.95,n3(q*30.0))*(1.0-diff)*lit;
    } else if (P.w < 3.5) {
      float f = fbm3(q*3.0);
      surf = mix(c1, c2, f)*0.45;
      float lights = smoothstep(0.83,0.9,n3(q*24.0));
      col += vec3(0.35,1.0,0.8)*lights*(0.4+0.6*sin(u_time*1.7+q.x*30.0));
    } else {
      float b = q.y*5.0+fbm3(q*2.0)*2.0;
      surf = mix(c1, c2, 0.5+0.5*sin(b*2.0));
    }
    col += surf*(0.035+1.15*diff);
    float rim = pow(1.0-n.z, 3.0);
    col += c2*rim*0.7*smoothstep(-0.1,0.4,dot(n,sun));
    a = 1.0-smoothstep(1.0-edge, 1.0, rr);
  }
  float glow = rr > 1.0 ? exp(-(rr-1.0)*7.0) : 0.0;
  float side = 0.25+0.75*max(dot(normalize(vec3(d,0.001)), sun), 0.0);
  col += c2*glow*0.6*side;
  return vec4(col, a);
}

vec4 ring(vec2 uv, vec4 P, vec3 sun){
  vec2 d = (uv-P.xy)/P.z; float c = cos(-0.32), s = sin(-0.32);
  vec2 rd = vec2(c*d.x-s*d.y, s*d.x+c*d.y);
  vec2 e = vec2(rd.x, rd.y/0.2); float rho = length(e);
  if (rho < 1.3 || rho > 2.35) return vec4(0.0);
  float band = 0.55+0.25*sin(rho*58.0)+0.35*(fbm2(vec2(rho*24.0,1.0))-0.5);
  float al = smoothstep(1.3,1.42,rho)*smoothstep(2.35,2.15,rho)*clamp(band,0.0,1.0);
  al *= 1.0-0.85*smoothstep(0.035,0.0,abs(rho-1.86));
  // the planet's shadow falls across the ring on the side away from the sun
  float shade = 1.0;
  vec2 sd = normalize(sun.xy);
  float along = dot(d, -sd); float across = abs(d.x*sd.y-d.y*sd.x);
  if (along > 0.0 && across < 1.0) shade = 0.25;
  vec3 col = vec3(0.86,0.78,0.64)*(0.55+0.45*band)*shade;
  return vec4(col, al*0.85*(rd.y < 0.0 ? 1.0 : -1.0));
}

void main(){
  vec2 uv = (gl_FragCoord.xy-0.5*u_res)/u_res.y;
  vec3 sun = normalize(vec3(0.75, 0.45, 0.45));
  vec3 col = vec3(0.004,0.006,0.02);
  vec2 wv = uv/u_cam.z + u_cam.xy;           // world position for planets
  vec2 sv = uv/(0.7+0.3*u_cam.z) + u_cam.xy*0.25;  // stars move less (far away)

  if (u_scene < 0.5 || u_scene > 1.5) {
    // ---------------- deck (0) and orbit (2): open space
    col += nebula(sv*0.9+vec2(-0.6,-0.1))*0.85;
    col += stars(sv);
    // a distant sun with a soft glare
    vec2 sp = u_sunpos - u_cam.xy*0.3;
    float sd = length(uv-sp);
    col += vec3(1.0,0.9,0.72)*(exp(-sd*9.0)*0.9 + smoothstep(0.012,0.0,sd)*2.0 + exp(-sd*2.2)*0.07);
    for (int i=0;i<4;i++){
      if (u_p[i].z <= 0.0) continue;
      if (i == 0 && u_ring > 0.5) {
        vec4 rg = ring(wv, u_p[0], sun);
        if (rg.w < 0.0) col = mix(col, rg.rgb, -rg.w);           // back half of the ring
        vec4 pl = planet(wv, u_p[0], u_c1[0], u_c2[0], u_lit[0], sun);
        col = mix(col+pl.rgb*(1.0-pl.a), pl.rgb, pl.a);
        if (rg.w > 0.0) col = mix(col, rg.rgb, rg.w);            // front half
      } else {
        vec4 pl = planet(wv, u_p[i], u_c1[i], u_c2[i], u_lit[i], sun);
        col = mix(col+pl.rgb*(1.0-pl.a), pl.rgb, pl.a);
      }
    }
  } else {
    // ---------------- surface (1): an alien landscape under a big planet
    float y = uv.y;
    vec3 sky = mix(u_sky*0.22, u_sky, smoothstep(-0.2,0.55,y));
    sky = mix(u_ground*0.9+vec3(0.35,0.18,0.12), sky, smoothstep(-0.28,0.12,y));
    col = sky + stars(sv)*smoothstep(0.05,0.45,y)*0.7;
    vec4 rg = ring(wv, u_p[0], sun);
    if (rg.w < 0.0) col = mix(col, rg.rgb, -rg.w*0.8);
    vec4 pl = planet(wv, u_p[0], u_c1[0], u_c2[0], 1.0, sun);
    col = mix(col+pl.rgb*(1.0-pl.a)*0.6, pl.rgb*0.9+sky*0.1, pl.a);
    if (rg.w > 0.0) col = mix(col, rg.rgb, rg.w*0.8);
    // three ranges of mountains, the farther ones hazier
    for (int i=2;i>=0;i--){
      float fi = float(i);
      float x = uv.x*(1.0+fi*0.5)+u_cam.x*(0.15+fi*0.12)+fi*13.0;
      float ridge = 1.0-abs(fbm2(vec2(x*1.6,fi*3.0))*2.0-1.0);
      float h = -0.16+fi*0.07+(ridge-0.5)*(0.34-fi*0.08)+(fbm2(vec2(x*6.0,fi))-0.5)*0.04;
      if (y < h) {
        float shade = 0.5+0.5*smoothstep(h-0.25,h,y);
        vec3 rock = mix(u_ground*0.35, u_ground, shade);
        float haze = 0.08+fi*0.28;
        col = mix(rock, sky, haze);
        // glowing seams in the nearest range
        if (i == 0) col += vec3(0.5,0.9,1.0)*smoothstep(0.93,0.97,n2(vec2(x*30.0,y*40.0)))*0.25*(0.6+0.4*sin(u_time*1.3+x*9.0));
      }
    }
    // ground plane
    if (y < -0.3) {
      float g = smoothstep(-0.5,-0.3,y);
      col = mix(u_ground*0.18, col, g*0.6);
    }
  }
  // energy surge after a correct answer: a soft bloom from the bottom
  col += u_c2[0]*u_pulse*0.35*smoothstep(0.7,-0.5,uv.y);
  // vignette
  col *= 1.0-0.35*dot(uv*0.9,uv*0.9);
  gl_FragColor = vec4(pow(col, vec3(0.9)), 1.0);
}
`;

const SCENES = { deck: 0, surface: 1, orbit: 2 };

export function createSpace(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, powerPreference: "low-power", preserveDrawingBuffer: false });
  const st = {
    scene: 0, planets: [], ring: 0, sky: [0.15, 0.35, 0.6], ground: [0.2, 0.15, 0.25], sunpos: [0.55, 0.32],
    cam: { x: 0, y: 0, z: 1 }, camFrom: null, camTo: null, camT0: 0, camMs: 0,
    warp: 0, pulse: 0, t0: performance.now(), scale: 0.8, frames: [], listeners: new Set(), raf: 0, last: 0, alive: true,
  };
  let prog = null, U = {};

  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (vs && fs) {
      prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); prog = null; }
    }
    if (prog) {
      gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      for (const n of ["u_res", "u_time", "u_scene", "u_cam", "u_warp", "u_pulse", "u_sky", "u_ground", "u_p", "u_c1", "u_c2", "u_lit", "u_ring", "u_sunpos"]) U[n] = gl.getUniformLocation(prog, n);
    }
  }
  const ctx2d = prog ? null : canvas.getContext("2d");

  function size() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    const s = prog ? st.scale : Math.min(1, devicePixelRatio || 1);
    const W = Math.max(2, Math.round(w * s)), H = Math.max(2, Math.round(h * s));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  }

  function camNow(now) {
    if (!st.camTo) return st.cam;
    const t = Math.min(1, (now - st.camT0) / Math.max(1, st.camMs));
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    st.cam = { x: st.camFrom.x + (st.camTo.x - st.camFrom.x) * e, y: st.camFrom.y + (st.camTo.y - st.camFrom.y) * e, z: st.camFrom.z + (st.camTo.z - st.camFrom.z) * e };
    if (t >= 1) st.camTo = null;
    return st.cam;
  }

  function drawGL(now) {
    size();
    gl.viewport(0, 0, canvas.width, canvas.height);
    const t = (now - st.t0) / 1000;
    const idle = reduceMotion() ? { x: 0, y: 0 } : { x: Math.sin(t * 0.07) * 0.012, y: Math.cos(t * 0.05) * 0.008 };
    const c = camNow(now);
    gl.uniform2f(U.u_res, canvas.width, canvas.height);
    gl.uniform1f(U.u_time, reduceMotion() ? 10 : t);
    gl.uniform1f(U.u_scene, st.scene);
    gl.uniform3f(U.u_cam, c.x + idle.x, c.y + idle.y, c.z);
    gl.uniform1f(U.u_warp, st.warp);
    gl.uniform1f(U.u_pulse, st.pulse);
    gl.uniform3fv(U.u_sky, st.sky); gl.uniform3fv(U.u_ground, st.ground);
    gl.uniform1f(U.u_ring, st.ring);
    gl.uniform2fv(U.u_sunpos, st.sunpos);
    const P = new Float32Array(16), C1 = new Float32Array(12), C2 = new Float32Array(12), LIT = new Float32Array(4);
    st.planets.slice(0, 4).forEach((p, i) => { P.set([p.x, p.y, p.r, p.type], i * 4); C1.set(p.c1, i * 3); C2.set(p.c2, i * 3); LIT[i] = p.lit ?? 1; });
    gl.uniform4fv(U.u_p, P); gl.uniform3fv(U.u_c1, C1); gl.uniform3fv(U.u_c2, C2); gl.uniform1fv(U.u_lit, LIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Fallback without WebGL: a calm painted sky with the same planets.
  function draw2D() {
    size();
    const w = canvas.width, h = canvas.height, g = ctx2d;
    const sky = g.createLinearGradient(0, 0, 0, h);
    if (st.scene === 1) { sky.addColorStop(0, rgb(st.sky, 0.6)); sky.addColorStop(0.7, rgb(st.sky)); sky.addColorStop(1, rgb(st.ground)); }
    else { sky.addColorStop(0, "#03040c"); sky.addColorStop(1, "#090616"); }
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.fillStyle = "#fff";
    for (let i = 0; i < 260; i++) { g.globalAlpha = 0.3 + r() * 0.7; g.fillRect(r() * w, r() * h * (st.scene === 1 ? 0.6 : 1), 1.2, 1.2); }
    g.globalAlpha = 1;
    const c = st.cam;
    for (const p of st.planets) {
      const x = w / 2 + (p.x - c.x) * c.z * h, y = h / 2 - (p.y - c.y) * c.z * h, R = p.r * c.z * h;
      const gr = g.createRadialGradient(x - R * 0.35, y - R * 0.35, R * 0.1, x, y, R);
      gr.addColorStop(0, rgb(p.c2)); gr.addColorStop(0.6, rgb(p.c1)); gr.addColorStop(1, "#02030a");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
    }
    if (st.scene === 1) {
      g.fillStyle = rgb(st.ground, 0.9);
      g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.62 + Math.sin(x * 0.01) * h * 0.05 + Math.sin(x * 0.033) * h * 0.02);
      g.lineTo(w, h); g.fill();
    }
  }
  function rgb(a, k = 1) { return `rgb(${a.map((v) => Math.round(Math.min(1, v * k) * 255)).join(",")})`; }

  function frame(now) {
    if (!st.alive) return;
    st.raf = 0;
    const animating = !reduceMotion() || st.camTo || st.warp > 0;
    const minGap = 1000 / 30;
    if (now - st.last >= minGap - 2) {
      const t0 = performance.now();
      if (prog) drawGL(now); else draw2D();
      st.last = now;
      if (prog && animating) adapt(performance.now() - t0);
      st.pulse *= 0.9; if (st.pulse < 0.01) st.pulse = 0;
      for (const fn of st.listeners) fn(st.cam);
    }
    if (animating && !document.hidden) st.raf = requestAnimationFrame(frame);
  }
  // Keeps it smooth on slow computers: lower the resolution if frames take too long.
  function adapt(ms) {
    st.frames.push(ms);
    if (st.frames.length < 20) return;
    const avg = st.frames.reduce((a, b) => a + b, 0) / st.frames.length;
    st.frames = [];
    if (avg > 22 && st.scale > 0.4) st.scale = Math.max(0.4, st.scale - 0.08);
    else if (avg < 8 && st.scale < 1) st.scale = Math.min(1, st.scale + 0.05);
  }
  function kick() { if (!st.raf && st.alive) st.raf = requestAnimationFrame(frame); }
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener("visibilitychange", onVis);
  const onResize = () => kick();
  window.addEventListener("resize", onResize);

  const api = {
    webgl: !!prog,
    scene(name, opts = {}) {
      st.scene = SCENES[name] ?? 0;
      if (opts.planets) st.planets = opts.planets;
      if (opts.sky) st.sky = opts.sky;
      if (opts.ground) st.ground = opts.ground;
      if (opts.sunpos) st.sunpos = opts.sunpos;
      st.ring = opts.ring ? 1 : 0;
      if (opts.cam) { st.cam = { x: 0, y: 0, z: 1, ...opts.cam }; st.camTo = null; }
      kick();
    },
    camera(to, ms = 700) {
      const target = { ...st.cam, ...to };
      if (reduceMotion() || ms <= 0) { st.cam = target; st.camTo = null; kick(); return; }
      st.camFrom = { ...st.cam }; st.camTo = target; st.camT0 = performance.now(); st.camMs = ms; kick();
    },
    async warp(ms = 1300) {
      if (reduceMotion()) return;
      const t0 = performance.now();
      await new Promise((res) => {
        const step = () => {
          const t = (performance.now() - t0) / ms;
          st.warp = t < 1 ? Math.sin(Math.min(1, t) * Math.PI) * 1.8 : 0;
          kick();
          if (t < 1 && st.alive && !api.skipWarp) requestAnimationFrame(step); else { st.warp = 0; api.skipWarp = false; res(); }
        };
        step();
      });
    },
    skipWarp: false,
    pulse(v = 1) { st.pulse = v; kick(); },
    /** Where a planet appears on screen, in CSS pixels. */
    planetScreen(i) {
      const p = st.planets[i]; if (!p) return null;
      const w = canvas.clientWidth, h = canvas.clientHeight, c = st.cam;
      return { x: w / 2 + (p.x - c.x) * c.z * h, y: h / 2 - (p.y - c.y) * c.z * h, r: p.r * c.z * h };
    },
    onFrame(fn) { st.listeners.add(fn); return () => st.listeners.delete(fn); },
    destroy() {
      st.alive = false; if (st.raf) cancelAnimationFrame(st.raf);
      document.removeEventListener("visibilitychange", onVis); window.removeEventListener("resize", onResize);
      st.listeners.clear();
    },
    kick,
  };
  return api;
}
