// Deep Space: Galactic Command. The student stands on the bridge of their own ship, looking out at a galaxy.
// Planets are subjects, regions on them are strands, missions are skills. Hints come from the ship computer,
// battles are turn-based orbital duels, rewards upgrade the student's ship, and the class builds a station together.
import { clear, el } from "../dom.js";
import { createSpace } from "./spacegl.js";
import { drawGlyph, shipView } from "./ship3d.js";
import { artImg } from "./art.js";
import {
  callSign, CATEGORY_OF, esc, groupByStrand, groupStage, likelyNext, loadCss, MESSAGES, pause, REWARDS, reduceMotion,
  sound, stageOf, strandKey, svgNode, worn,
} from "./core.js";

// ------------------------------------------------------------------ the galaxy's names

const SYSTEMS = {
  math: { name: "The Calculus System", sub: "Mathematics", type: 1, c1: [0.1, 0.3, 0.78], c2: [0.45, 0.78, 1.0], sky: [0.16, 0.42, 0.72], ground: [0.16, 0.2, 0.32] },
  language: { name: "The Linguistic Nebula", sub: "Language", type: 2, c1: [0.36, 0.05, 0.32], c2: [1.0, 0.45, 0.82], sky: [0.55, 0.2, 0.52], ground: [0.26, 0.12, 0.26] },
};
const REGIONS = {
  B: { name: "Number Foundry", device: "Energy Reactor", verb: "Power up" },
  C: { name: "Algebra Spires", device: "Signal Decoder", verb: "Decode" },
  D: { name: "Data Relay Fields", device: "Sensor Array", verb: "Calibrate" },
  E: { name: "Geometry Crater", device: "Hull Fabricator", verb: "Fabricate" },
  F: { name: "Trade Port", device: "Cargo Exchange", verb: "Balance" },
  LB2: { name: "Lexicon Array", device: "Translation Matrix", verb: "Translate" },
  LB3: { name: "Syntax Station", device: "Comm Relay", verb: "Repair" },
};
const STAGE_WORDS = ["Uncharted", "Exploring", "Lighting up", "Fully lit"];
const STATION = ["Construction platform", "Docking bay", "Solar arrays", "Communication tower", "Habitation ring", "Science lab", "Hangar deck", "Observation dome", "Station complete"];

// ------------------------------------------------------------------ shared state for this world

let gl = null, shell = null, stage = null, navBtns = {}, offFrame = [], myShip = null;

function aspect() { return innerWidth / Math.max(1, innerHeight); }

function deckPlanets(app) {
  const a = aspect(), narrow = a < 0.95;
  const groups = groupByStrand(app.data.skills);
  const lit = (subject) => {
    const list = app.data.skills.filter((s) => s.subject === subject);
    return list.length ? Math.max(0.15, list.reduce((x, s) => x + stageOf(s), 0) / (list.length * 3)) : 0.15;
  };
  void groups;
  const giant = { x: narrow ? 0.12 : -a * 0.32, y: narrow ? -0.62 : -0.6, r: narrow ? 0.34 : 0.44, type: 0, c1: [0.3, 0.26, 0.36], c2: [0.95, 0.68, 0.45], lit: 1 };
  const math = { x: narrow ? -0.1 : -a * 0.17, y: narrow ? 0.2 : 0.14, r: narrow ? 0.1 : 0.12, type: 1, c1: SYSTEMS.math.c1, c2: SYSTEMS.math.c2, lit: lit("math") };
  const lang = { x: narrow ? 0.12 : a * 0.24, y: narrow ? 0.0 : 0.1, r: narrow ? 0.085 : 0.1, type: 2, c1: SYSTEMS.language.c1, c2: SYSTEMS.language.c2, lit: lit("language") };
  const unk = { x: narrow ? -0.12 : a * 0.06, y: narrow ? -0.12 : 0.32, r: narrow ? 0.04 : 0.045, type: 3, c1: [0.08, 0.1, 0.12], c2: [0.3, 0.62, 0.56], lit: 1 };
  return [giant, math, lang, unk];
}

/** A painted backdrop over the 3D scene, when the art plan has one for this place. */
function setBackdrop(key) {
  shell?.querySelector(".sp-backdrop")?.remove();
  const img = key ? artImg(key, { cls: "sp-backdrop" }) : null;
  if (img) shell.insertBefore(img, shell.children[1]);
}
function facilityNode(strand, lit) {
  const code = () => svgNode(facilitySvg(strand, lit));
  const img = artImg(`space.facility.${strand}`, { alt: (REGIONS[strand] || REGIONS.B).device, cls: `sp-facility art ${lit ? "lit" : ""}`, fallback: code });
  return img || code();
}

function setNav(active) {
  for (const [k, b] of Object.entries(navBtns)) {
    if (k === active) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  }
}

function newScreen(app, cls, navKey) {
  for (const f of offFrame) f(); offFrame = [];
  myShip?.destroy(); myShip = null;
  clear(stage);
  setBackdrop(null);
  stage.className = `sp-stage ${cls}`;
  setNav(navKey);
  const id = app.screenId;
  return { id, alive: () => app.screenId === id };
}

const ICONS = {
  home: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18 L6 6 H18 L21 18 Z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="14" cy="11" r="2.4" fill="currentColor"/><path d="M8 10l1 1" stroke="currentColor"/></svg>`,
  explore: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5.2" fill="none" stroke="currentColor" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="10" ry="3" fill="none" stroke="currentColor" stroke-width="1.2" transform="rotate(-20 12 12)"/></svg>`,
  battle: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>`,
  rewards: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13l8-2 9 1-9 2z M11 11l-3-5h3l4 5 M11 14l-3 5h3l4-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  goal: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="9" ry="9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="3 2"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6" stroke="currentColor" stroke-width="1.2"/></svg>`,
  me: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
};

function holo(cls, ...kids) { return el("section", { class: `holo ${cls || ""}` }, ...kids); }
function hudLabel(t) { return el("div", { class: "hud-label" }, t); }

// ------------------------------------------------------------------ backdrop decorations (ships drifting, the station)

function ambientLayer() {
  const layer = el("div", { class: "sp-ambient", "aria-hidden": "true" });
  layer.innerHTML = `
    <svg class="sp-freighter" viewBox="0 0 220 50"><g fill="#121826" stroke="#2c3850" stroke-width="1"><path d="M10 25 L40 12 H170 L205 20 L210 25 L205 30 L170 38 H40 Z"/><rect x="60" y="8" width="40" height="8"/><rect x="110" y="34" width="44" height="7"/></g><g fill="#ffe39a">${Array.from({ length: 12 }, (_, i) => `<rect x="${52 + i * 9}" y="22" width="3" height="2" opacity="${0.4 + (i % 3) * 0.2}"/>`).join("")}</g><circle cx="8" cy="25" r="4" fill="#6fe7ff" class="eng"/><circle class="blink r" cx="208" cy="25" r="1.6" fill="#ff5b5b"/></svg>
    <svg class="sp-shuttle a" viewBox="0 0 40 14"><path d="M2 7 L12 3 H30 L38 7 L30 11 H12 Z" fill="#1a2234" stroke="#33415e"/><circle cx="2" cy="7" r="2" fill="#7fd8ff" class="eng"/><circle class="blink g" cx="36" cy="7" r="1" fill="#6bff9a"/></svg>
    <svg class="sp-shuttle b" viewBox="0 0 40 14"><path d="M2 7 L12 3 H30 L38 7 L30 11 H12 Z" fill="#1a2234" stroke="#33415e"/><circle cx="2" cy="7" r="2" fill="#ffb86b" class="eng"/><circle class="blink r" cx="36" cy="7" r="1" fill="#ff6b6b"/></svg>`;
  return layer;
}

function stationSvg(stageN, { big = false } = {}) {
  // An orbital station that grows module by module with the class goal (0 to 8).
  const on = (k) => stageN >= k;
  const mod = (k, body) => `<g class="mod ${on(k) ? "built" : "planned"}">${body}</g>`;
  return `<svg class="sp-station ${big ? "big" : ""}" viewBox="-160 -120 320 240" role="img" aria-label="The class station: ${STATION[Math.min(8, stageN)]}">
    <defs><linearGradient id="st-m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d6b84"/><stop offset="1" stop-color="#1b2232"/></linearGradient>
    <linearGradient id="st-s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d3f86"/><stop offset="1" stop-color="#0b1a3c"/></linearGradient></defs>
    <g class="core"><rect x="-14" y="-40" width="28" height="80" rx="6" fill="url(#st-m)" stroke="#8fa3c4" stroke-width="1"/><rect x="-24" y="-12" width="48" height="24" rx="4" fill="url(#st-m)" stroke="#8fa3c4"/>
      ${Array.from({ length: 5 }, (_, i) => `<rect x="-8" y="${-32 + i * 13}" width="16" height="3" fill="#9ff0ff" opacity=".7"/>`).join("")}</g>
    ${mod(1, `<g><rect x="24" y="-6" width="40" height="12" fill="url(#st-m)" stroke="#8fa3c4"/><rect x="64" y="-12" width="16" height="24" rx="3" fill="#2b3448" stroke="#8fa3c4"/><circle cx="72" cy="0" r="4" fill="#ffd36b" class="pulse"/></g>`)}
    ${mod(2, `<g><rect x="-150" y="-30" width="70" height="20" fill="url(#st-s)" stroke="#7fa6ff"/><rect x="-150" y="10" width="70" height="20" fill="url(#st-s)" stroke="#7fa6ff"/><path d="M-80 -20H-24M-80 20H-24" stroke="#8fa3c4" stroke-width="3"/>${Array.from({ length: 6 }, (_, i) => `<path d="M${-145 + i * 11} -30v20M${-145 + i * 11} 10v20" stroke="#5b86e0" stroke-width=".6"/>`).join("")}</g>`)}
    ${mod(3, `<g><path d="M0 -40V-96" stroke="#8fa3c4" stroke-width="3"/><path d="M-16 -86a16 7 0 0 0 32 0" fill="none" stroke="#c9d6ee" stroke-width="2"/><circle cx="0" cy="-98" r="3" fill="#ff6b6b" class="blink"/></g>`)}
    ${mod(4, `<g class="spin"><ellipse cx="0" cy="0" rx="112" ry="34" fill="none" stroke="#9fb1d1" stroke-width="7" opacity=".85"/><ellipse cx="0" cy="0" rx="112" ry="34" fill="none" stroke="#ffe39a" stroke-width="1.4" stroke-dasharray="4 9"/></g>`)}
    ${mod(5, `<g><circle cx="-40" cy="52" r="16" fill="url(#st-m)" stroke="#8fa3c4"/><circle cx="-40" cy="52" r="8" fill="#6bfff0" opacity=".55" class="pulse"/><path d="M-14 36l-14 8" stroke="#8fa3c4" stroke-width="3"/></g>`)}
    ${mod(6, `<g><rect x="20" y="40" width="46" height="22" rx="4" fill="url(#st-m)" stroke="#8fa3c4"/><rect x="26" y="47" width="34" height="8" fill="#0b0f18"/><path d="M14 36l10 6" stroke="#8fa3c4" stroke-width="3"/></g>`)}
    ${mod(7, `<g><path d="M-14 -40a14 14 0 0 1 28 0" fill="#7fd8ff" opacity=".35" stroke="#c9f3ff"/><circle cx="0" cy="-48" r="6" fill="#bff4ff" opacity=".4"/></g>`)}
    ${mod(8, `<g><circle cx="0" cy="0" r="128" fill="none" stroke="#ffd36b" stroke-width="1" stroke-dasharray="2 6" opacity=".8"/><path d="M-6 -112l6-10 6 10z" fill="#ffd36b"/></g>`)}
  </svg>`;
}

// ------------------------------------------------------------------ entering and leaving

async function enter(app, root) {
  await loadCss("space");
  document.body.className = "w-space-body";
  clear(root);
  const canvas = el("canvas", { class: "sp-bg", "aria-hidden": "true" });
  stage = el("main", { class: "sp-stage", id: "app", tabindex: "-1" });
  const frameArt = el("div", { class: "sp-frame", "aria-hidden": "true" });
  frameArt.innerHTML = `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none"><defs><linearGradient id="sf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0a0e16"/><stop offset="1" stop-color="#1a2130"/></linearGradient></defs>
    <path d="M0 0H1000V34L930 60H70L0 34Z" fill="url(#sf)"/><path d="M70 60H930" stroke="#3c4b66" stroke-width="2"/>
    <path d="M0 0V1000H36L64 900V120L36 60Z" fill="url(#sf)" opacity=".92"/><path d="M1000 0V1000H964L936 900V120L964 60Z" fill="url(#sf)" opacity=".92"/>
    <path d="M64 120V900M936 120V900" stroke="#3c4b66" stroke-width="2"/>
    <path d="M0 1000V940L80 905H920L1000 940V1000Z" fill="#090c14"/><path d="M80 905H920" stroke="#46587a" stroke-width="2"/>
    <circle cx="500" cy="30" r="5" fill="#45e3ff" opacity=".8"/><circle cx="30" cy="500" r="4" fill="#ffb84d" opacity=".7"/><circle cx="970" cy="500" r="4" fill="#ffb84d" opacity=".7"/></svg>`;
  const nav = el("nav", { class: "sp-nav", "aria-label": "Ship controls" });
  navBtns = {};
  const items = [["home", "Bridge"], ["explore", "Missions"], ["battle", "Combat"], ["rewards", "Hangar"], ["goal", "Station"], ["me", "Me"]];
  for (const [k, label] of items) {
    const b = el("button", { class: "sp-navbtn", type: "button" });
    b.innerHTML = ICONS[k];
    b.append(el("span", {}, label));
    b.addEventListener("click", () => { sound.play("beep"); app.go(k === "battle" ? "battle-menu" : k === "explore" ? "explore" : k); });
    navBtns[k] = b; nav.append(b);
  }
  shell = el("div", { class: "w-space" }, canvas, ambientLayer(), frameArt, nav, stage);
  root.append(shell);
  gl = createSpace(canvas);
  gl.scene("deck", { planets: deckPlanets(app), ring: true, sunpos: [aspect() * 0.36, 0.34] });
  sound.ambience("space");
}

function leave() {
  for (const f of offFrame) f(); offFrame = [];
  myShip?.destroy(); myShip = null;
  gl?.destroy(); gl = null;
  sound.stop();
}

function shipOpts(app, extra = {}) {
  const c = app.data.cosmetics || {};
  return { look: app.data.rewards?.look ?? 0, paint: worn("space", c, "a"), engine: worn("space", c, "b"), insignia: worn("space", c, "c"), ...extra };
}

// ------------------------------------------------------------------ the bridge (home)

function home(app) {
  const scr = newScreen(app, "sp-home", "home");
  gl.scene("deck", { planets: deckPlanets(app), ring: true, sunpos: [aspect() * 0.36, 0.34], cam: { x: 0, y: 0, z: 1 } });
  const d = app.data;
  const head = el("div", { class: "sp-title" }, el("div", { class: "kicker" }, "Galactic Command"), el("h1", {}, "The Bridge"));
  // the student's ship outside the window, near the station
  const shipBox = el("div", { class: "sp-myship", "aria-hidden": "true" }, el("canvas", {}));
  const stationBox = el("div", { class: "sp-mini-station", "aria-hidden": "true" });
  stationBox.innerHTML = stationSvg(d.class_goal?.stage ?? 0);
  // planet targets
  const targets = el("div", { class: "sp-targets" });
  const mk = (i, key, locked) => {
    const sys = SYSTEMS[key];
    const b = el("button", { class: `sp-target ${locked ? "locked" : ""}`, type: "button", "aria-label": locked ? "The Uncharted Sector. Not open yet." : `${sys.name}, ${sys.sub}` },
      el("span", { class: "brackets", "aria-hidden": "true" }),
      el("span", { class: "tag" }, el("strong", {}, locked ? "The Uncharted Sector" : sys.name), el("small", {}, locked ? "Signal unknown" : sys.sub)));
    b.addEventListener("pointerenter", () => sound.play("beep"));
    b.addEventListener("click", () => (locked ? uncharted(app) : selectPlanet(app, i, key)));
    targets.append(b);
    return b;
  };
  const tMath = mk(1, "math"), tLang = mk(2, "language"), tUnk = mk(3, "math", true);
  const place = () => {
    for (const [i, b] of [[1, tMath], [2, tLang], [3, tUnk]]) {
      const p = gl.planetScreen(i); if (!p) continue;
      const r = Math.max(26, p.r * 1.25);
      b.style.left = `${p.x - r}px`; b.style.top = `${p.y - r}px`; b.style.width = b.style.height = `${r * 2}px`;
      b.classList.toggle("tag-left", p.x > innerWidth * 0.62);
    }
  };
  place();
  offFrame.push(gl.onFrame(place));
  // console along the bottom
  const goal = d.goal ?? 0;
  const consoleEl = el("div", { class: "sp-console" },
    holo("sp-panel small",
      hudLabel("Weekly flight log"),
      el("div", { class: "meter", role: "img", "aria-label": goal >= 1 ? "Weekly goal reached" : "Progress toward this week's goal" }, el("span", { style: `width:${Math.max(3, Math.round(goal * 100))}%` })),
      el("p", { class: "tiny" }, goal >= 1 ? "Weekly goal reached. Outstanding flying, Commander." : "Fly missions to fill this week's log.")),
    el("div", { class: "sp-continue" },
      el("button", { class: "sp-big", type: "button", onclick: () => { sound.play("select"); app.go("practice", { opts: { mode: "keep" }, meta: {} }); } }, el("span", {}, "Continue mission"), el("small", {}, "The ship computer picks what to practise next"))),
    holo("sp-panel small sp-alerts", hudLabel("Ship status"), ...alerts(app)),
  );
  stage.append(head, stationBox, shipBox, targets, consoleEl);
  myShip = shipView(shipBox.querySelector("canvas"), () => shipOpts(app, { size: 0.3 }), { yaw: -2.6, pitch: 0.35, spin: 0.04 });
  void scr;
}

function alerts(app) {
  const d = app.data, out = [];
  if (d.arena?.open) out.push(el("button", { class: "sp-alert warn", type: "button", onclick: () => app.go("placement") },
    el("strong", {}, d.arena.open.started ? "Survey scan paused" : "Survey scan needed"), el("span", {}, d.arena.open.from_teacher ? "Your teacher requested a new scan." : "Find the best place to start.")));
  if (d.arena?.results && d.arena.new_results) out.push(el("button", { class: "sp-alert", type: "button", onclick: () => app.go("placement-results") }, el("strong", {}, "Survey results ready"), el("span", {}, "See your strong areas.")));
  const due = d.skills.filter((s) => s.review_due).length;
  if (due) out.push(el("button", { class: "sp-alert", type: "button", onclick: () => app.go("practice", { opts: { mode: "keep" }, meta: {} }) }, el("strong", {}, "Systems check due"), el("span", {}, "Some mastered missions need a quick check.")));
  if (d.battles?.open?.status === "active") out.push(el("button", { class: "sp-alert", type: "button", onclick: () => app.go("battle-menu") }, el("strong", {}, "Battle in progress"), el("span", {}, "Return to combat.")));
  out.push(el("button", { class: "sp-alert quiet", type: "button", onclick: () => app.go("goal") }, el("strong", {}, "Class station"), el("span", {}, STATION[Math.min(8, d.class_goal?.stage ?? 0)])));
  return out;
}

function uncharted(app) {
  const panel = holo("sp-panel sp-float", hudLabel("The Uncharted Sector"),
    el("p", {}, "Long-range sensors pick up strange lights here, but no maps exist yet. New missions will open in this sector in a future update."),
    el("button", { class: "w-btn ghost", type: "button", onclick: () => panel.remove() }, "Close"));
  stage.append(panel);
  panel.querySelector("button").focus();
  void app;
}

async function selectPlanet(app, i, key) {
  sound.play("select");
  const p = deckPlanets(app)[i];
  gl.camera({ x: p.x * 0.55, y: p.y * 0.55, z: 1.35 }, 800);
  stage.querySelector(".sp-console")?.classList.add("dim");
  stage.querySelector(".sp-planet-panel")?.remove();
  const sys = SYSTEMS[key];
  const groups = groupByStrand(app.data.skills.filter((s) => s.subject === key));
  let chosen = null;
  const setCourse = el("button", { class: "w-btn primary set-course", type: "button", disabled: true }, "Set course");
  const list = el("div", { class: "region-list", role: "radiogroup", "aria-label": "Regions" });
  for (const [k, skills] of groups) {
    const R = REGIONS[k] || { name: k };
    const st = groupStage(skills);
    const b = el("button", { class: "region", type: "button", role: "radio", "aria-checked": "false" },
      el("span", { class: "rname" }, R.name),
      el("span", { class: "rsub" }, skills[0].strand.replace(/^[A-Z]\d?\.\s*/, "")),
      el("span", { class: `pips s${st}`, "aria-label": STAGE_WORDS[st] }, el("i"), el("i"), el("i")));
    b.addEventListener("click", () => {
      list.querySelectorAll(".region").forEach((x) => x.setAttribute("aria-checked", "false"));
      b.setAttribute("aria-checked", "true"); chosen = k; setCourse.disabled = false; sound.play("beep");
    });
    list.append(b);
  }
  const panel = holo("sp-panel sp-planet-panel", el("div", { class: "kicker" }, sys.sub), el("h2", {}, sys.name),
    el("p", { class: "tiny" }, "Choose a region to fly to. Regions light up as you master their missions."),
    list,
    el("div", { class: "row" }, setCourse,
      el("button", { class: "w-btn ghost", type: "button", onclick: () => { panel.remove(); gl.camera({ x: 0, y: 0, z: 1 }, 700); stage.querySelector(".sp-console")?.classList.remove("dim"); } }, "Back")),
    el("button", { class: "w-btn ghost small", type: "button", onclick: () => app.go("practice", { opts: { mode: "keep", subject: key }, meta: { subject: key } }) }, `Continue ${sys.sub.toLowerCase()} missions`));
  panel.classList.add(p.x < 0 ? "right" : "left");
  stage.append(panel);
  panel.querySelector(".region")?.focus();
  setCourse.addEventListener("click", async () => {
    sound.play("warp");
    panel.remove();
    stage.querySelector(".sp-console")?.remove();
    const skip = el("div", { class: "sp-skip" }, "Press any key to skip");
    stage.append(skip);
    gl.camera({ x: p.x, y: p.y, z: 3.2 }, 900);
    const t = pause(1300, true);
    gl.warp(1300);
    await t;
    gl.skipWarp = true;
    skip.remove();
    app.go("explore", { subject: key, strand: chosen });
  });
}

// ------------------------------------------------------------------ missions (explore)

function surfaceScene(subject, cam = { x: 0, y: 0, z: 1 }) {
  const sys = SYSTEMS[subject] || SYSTEMS.math;
  const skyPlanet = subject === "language"
    ? { x: aspect() * 0.22, y: 0.3, r: 0.24, type: 0, c1: [0.3, 0.26, 0.36], c2: [0.95, 0.68, 0.45] }
    : { x: aspect() * 0.24, y: 0.27, r: 0.2, type: 2, c1: SYSTEMS.language.c1, c2: SYSTEMS.language.c2 };
  gl.scene("surface", { planets: [skyPlanet], ring: true, sky: sys.sky, ground: sys.ground, cam });
  setBackdrop(`space.surface.${subject}`);
}

function facilitySvg(strand, lit) {
  const R = REGIONS[strand] || REGIONS.B;
  const top = {
    B: `<circle cx="200" cy="58" r="26" class="core-glow"/><circle cx="200" cy="58" r="16" fill="#0d1726" stroke="#9fe9ff" stroke-width="2"/><path d="M200 42v32M184 58h32" stroke="#9fe9ff" stroke-width="1.4"/>`,
    C: `<path d="M190 90 L200 20 L210 90 Z" fill="#141c2c" stroke="#9fe9ff"/><circle cx="200" cy="22" r="5" class="core-glow"/><path d="M200 22 m-20 0 a20 20 0 0 1 40 0" fill="none" stroke="#9fe9ff" opacity=".6"/>`,
    D: `<path d="M170 70 a30 30 0 0 1 60 -20" fill="none" stroke="#9fe9ff" stroke-width="3"/><path d="M200 60 l18 -22" stroke="#9fe9ff" stroke-width="2"/><circle cx="218" cy="38" r="5" class="core-glow"/>`,
    E: `<path d="M160 90 L180 40 L220 40 L240 90" fill="#141c2c" stroke="#9fe9ff"/><path d="M180 40 L200 18 L220 40" fill="none" stroke="#9fe9ff"/><rect x="190" y="52" width="20" height="20" class="core-glow" rx="2"/>`,
    F: `<path d="M150 90V30H160V90M160 34H250" stroke="#9fe9ff" stroke-width="3" fill="none"/><rect x="232" y="40" width="22" height="18" fill="#141c2c" stroke="#ffd36b"/><circle cx="243" cy="49" r="4" class="core-glow"/>`,
    LB2: `<g fill="none" stroke="#ff9ee0" stroke-width="2">${[0, 1, 2].map((i) => `<rect x="${172 + i * 20}" y="${36 - i * 6}" width="14" height="${50 + i * 12}" rx="2"/>`).join("")}</g><circle cx="200" cy="26" r="7" class="core-glow"/>`,
    LB3: `<path d="M200 90V20" stroke="#ff9ee0" stroke-width="3"/><path d="M178 34a26 12 0 0 0 44 0" fill="none" stroke="#ff9ee0" stroke-width="2"/><circle cx="200" cy="18" r="6" class="core-glow"/>`,
  }[strand] || "";
  return `<svg class="sp-facility ${lit ? "lit" : ""}" viewBox="0 0 400 160" role="img" aria-label="${esc(R.device)}">
    <defs><linearGradient id="fm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4760"/><stop offset="1" stop-color="#0b1019"/></linearGradient></defs>
    <path d="M0 160V122Q200 98 400 122V160Z" fill="#06080d"/>
    <path d="M40 122a40 30 0 0 1 80 0Z" fill="url(#fm)" stroke="#5b6f93"/><path d="M280 122a46 34 0 0 1 92 0Z" fill="url(#fm)" stroke="#5b6f93"/>
    <rect x="160" y="88" width="80" height="34" fill="url(#fm)" stroke="#5b6f93"/>
    ${[56, 74, 92, 296, 316, 336, 356].map((x) => `<rect x="${x}" y="110" width="5" height="3" fill="#ffd98a" opacity=".8"/>`).join("")}
    <path class="conduit" d="M120 118 H160 M240 118 H280 M200 122 V150 M60 150 H340" fill="none" stroke-width="3"/>
    ${top}
    <circle class="beacon" cx="80" cy="92" r="2.5" fill="#ff6b6b"/><circle class="beacon" cx="326" cy="88" r="2.5" fill="#6bff9a"/>
  </svg>`;
}

function explore(app, arg) {
  if (!arg || !arg.strand) return starChart(app);
  const scr = newScreen(app, "sp-explore", "explore");
  const subject = arg.subject || (arg.strand.startsWith("L") ? "language" : "math");
  surfaceScene(subject);
  const sys = SYSTEMS[subject], R = REGIONS[arg.strand] || { name: arg.strand, device: "Device", verb: "Repair" };
  const skills = app.data.skills.filter((s) => strandKey(s) === arg.strand);
  const fac = facilityNode(arg.strand, groupStage(skills) >= 2);
  const list = el("div", { class: "mission-list" });
  for (const s of skills) {
    const st = stageOf(s);
    const b = el("button", { class: "mission", type: "button" },
      el("span", { class: "mname" }, s.title),
      el("span", { class: "mdev" }, `${R.verb} the ${R.device.toLowerCase()}`),
      s.review_due ? el("span", { class: "chip" }, "Systems check") : null,
      el("span", { class: `pips s${st}`, "aria-label": STAGE_WORDS[st] }, el("i"), el("i"), el("i")));
    b.addEventListener("click", () => { sound.play("select"); app.go("practice", { opts: { mode: "skill", skill_id: s.id }, meta: { strand: arg.strand, subject, title: s.title } }); });
    list.append(b);
  }
  stage.append(
    el("div", { class: "sp-title" }, el("div", { class: "kicker" }, sys.name), el("h1", {}, R.name)),
    holo("sp-panel sp-missions", hudLabel("Mission board"), list,
      el("div", { class: "row" },
        el("button", { class: "w-btn primary", type: "button", onclick: () => app.go("practice", { opts: { mode: "keep", subject }, meta: { subject, strand: arg.strand } }) }, `Continue ${sys.sub.toLowerCase()} missions`),
        el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Return to bridge"))),
    fac);
  void scr;
}

function starChart(app) {
  newScreen(app, "sp-chart", "explore");
  gl.scene("deck", { planets: deckPlanets(app), ring: true, sunpos: [aspect() * 0.36, 0.34], cam: { x: 0, y: -0.05, z: 0.8 } });
  const grid = el("div", { class: "chart-grid" });
  for (const subject of ["math", "language"]) {
    const sys = SYSTEMS[subject];
    const groups = groupByStrand(app.data.skills.filter((s) => s.subject === subject));
    const col = holo("sp-panel", el("div", { class: "kicker" }, sys.sub), el("h2", {}, sys.name));
    for (const [k, skills] of groups) {
      const R = REGIONS[k] || { name: k }, st = groupStage(skills);
      col.append(el("button", { class: "region", type: "button", onclick: () => app.go("explore", { subject, strand: k }) },
        el("span", { class: "rname" }, R.name), el("span", { class: "rsub" }, skills[0].strand.replace(/^[A-Z]\d?\.\s*/, "")),
        el("span", { class: `pips s${st}`, "aria-label": STAGE_WORDS[st] }, el("i"), el("i"), el("i"))));
    }
    grid.append(col);
  }
  stage.append(el("div", { class: "sp-title" }, el("div", { class: "kicker" }, "Navigation"), el("h1", {}, "Star chart")), grid);
}

// ------------------------------------------------------------------ the question frame (missions, survey scans, combat)

function helpBox(kind, body) {
  // The ship computer: a small hologram with a waveform, then the help itself.
  const wrap = el("div", { class: `sp-help ${kind}` });
  const av = el("div", { class: "computer", "aria-hidden": "true" });
  av.innerHTML = `<svg viewBox="0 0 60 40"><circle cx="30" cy="20" r="14" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".6"/><path class="wave" d="M8 20 Q14 10 20 20 T32 20 T44 20 T56 20" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
  wrap.append(av, el("div", {}, el("div", { class: "who" }, kind === "good" ? "Ship computer: confirmed" : kind === "info" ? "Ship computer" : "Ship computer: guidance"), body));
  if (kind === "help") sound.play("soft");
  return wrap;
}

function makeFrame(app, meta) {
  const scr = newScreen(app, `sp-mission ${meta.kind}`, meta.kind === "battle" ? "battle" : meta.kind === "placement" ? "home" : "explore");
  const strand = meta.strand || (meta.subject === "language" ? "LB3" : "B");
  const placement = meta.kind === "placement";
  if (placement) gl.scene("deck", { planets: deckPlanets(app), ring: true, cam: { x: 0, y: 0.05, z: 0.9 } });
  else surfaceScene(meta.subject || (strand.startsWith("L") ? "language" : "math"));
  const R = REGIONS[strand] || REGIONS.B;
  const fac = placement ? null : facilityNode(strand, false);
  const cells = el("div", { class: "cells", role: "img", "aria-label": "Mission progress" });
  const title = el("h1", {}, placement ? "Survey scan" : meta.title ? `${R.verb} the ${R.device.toLowerCase()}` : "Mission");
  const sub = el("div", { class: "kicker" }, placement ? "Calibrating your navigation" : R.name);
  const host = el("div", { class: "q-host" });
  const statusEl = el("p", { class: "sp-status", role: "status" });
  const panel = holo("sp-panel sp-qpanel", el("div", { class: "mhead" }, el("div", {}, sub, title), cells), statusEl, host);
  if (placement) panel.prepend(el("div", { class: "scanline", "aria-hidden": "true" }));
  const leaveBtn = el("button", { class: "w-btn ghost small sp-leave", type: "button", onclick: () => app.go("home") }, placement ? "Pause scan" : "Return to bridge");
  stage.append(panel, leaveBtn);
  if (fac) stage.append(fac);
  return {
    labels: { check: "Check", hint: "Ask the ship computer", next: "Next", finish: "Finish mission", submit: "Submit", notYet: "I haven't learned this yet" },
    alive: scr.alive,
    status(t, err) { statusEl.textContent = t || ""; statusEl.classList.toggle("err", !!err); if (err) host.append(el("button", { class: "w-btn", type: "button", onclick: () => app.go("home") }, "Return to bridge")); },
    setProgress(done, total) {
      if (cells.childElementCount !== total) { clear(cells); for (let i = 0; i < Math.min(total, 40); i++) cells.append(el("i")); }
      [...cells.children].forEach((c, i) => c.classList.toggle("on", i < Math.round(done * cells.childElementCount / Math.max(1, total))));
    },
    setQuestion(p) { statusEl.textContent = ""; clear(host).append(p); },
    questionHeader(q) { return el("div", { class: "q-skill" }, placement ? `Scanning: ${q.skill_title}` : q.skill_title); },
    onSkill(q) { if (!meta.title) title.textContent = `${R.verb} the ${R.device.toLowerCase()}`; void q; },
    help: helpBox,
    effect(kind) {
      if (kind === "correct") { sound.play("surge"); gl.pulse(1); fac?.classList.add("surge"); setTimeout(() => fac?.classList.remove("surge"), 1400); panel.classList.add("ok"); setTimeout(() => panel.classList.remove("ok"), 900); }
      else if (kind === "miss") { panel.classList.add("amber"); setTimeout(() => panel.classList.remove("amber"), 900); }
      else if (kind === "saved") sound.play("beep");
    },
    fac,
  };
}

function roundDone(app, frame, { again }) {
  frame.fac?.classList.add("lit");
  gl.pulse(1.2);
  const box = holo("sp-panel sp-complete", el("div", { class: "kicker" }, "Mission log"), el("h2", {}, "Mission complete"),
    el("p", {}, "The facility is running again. Great flying, Commander."),
    el("div", { class: "row" },
      el("button", { class: "w-btn primary", type: "button", onclick: again }, "Next mission"),
      el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Return to bridge")));
  stage.querySelector(".sp-qpanel")?.replaceWith(box);
  box.querySelector("button").focus();
}

// ------------------------------------------------------------------ survey scan (placement check)

function placementIntro(app) {
  newScreen(app, "sp-intro", "home");
  gl.scene("deck", { planets: deckPlanets(app), ring: true, cam: { x: 0, y: 0.05, z: 0.9 } });
  const a = app.data.arena?.open;
  stage.append(holo("sp-panel sp-center",
    el("div", { class: "kicker" }, "Ship computer"), el("h1", {}, "Survey scan"),
    el("p", {}, a?.from_teacher ? "Your teacher has asked for a new survey scan." : "Before your first missions, the ship computer runs a quick scan to find the best place for you to start."),
    el("ul", {},
      el("li", {}, "No hints during the scan, and you won't see if each answer is right. Just do your best."),
      el("li", {}, "If you haven't learned something yet, choose “I haven't learned this yet”. That's fine."),
      el("li", {}, "It takes about one class period. You can pause and come back: your place is saved.")),
    el("div", { class: "row" },
      el("button", { class: "w-btn primary", type: "button", onclick: () => app.go("placement-run") }, a?.started ? "Resume scan" : "Begin scan"),
      el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Later"))));
  stage.querySelector("button").focus();
}

function placementResults(app, res, justFinished) {
  newScreen(app, "sp-intro", "home");
  gl.scene("deck", { planets: deckPlanets(app), ring: true, cam: { x: 0, y: 0, z: 1 } });
  const list = (items, empty) => items.length ? el("ul", { class: "res-list" }, ...items.map((x) => el("li", {}, x.title))) : el("p", { class: "tiny" }, empty);
  stage.append(holo("sp-panel sp-center",
    el("div", { class: "kicker" }, "Survey complete"), el("h1", {}, justFinished ? "Scan complete!" : "Survey results"),
    justFinished ? el("p", {}, "Your missions now start in the right place for each skill.") : null,
    el("div", { class: "two" },
      el("div", {}, el("h3", {}, "Strong in"), list(res.strong, "Keep flying: these will grow!")),
      el("div", {}, el("h3", {}, "To work on"), list(res.work_on, "Nothing here right now. Great work!"))),
    el("div", { class: "row" },
      el("button", { class: "w-btn primary", type: "button", onclick: () => app.go("practice", { opts: { mode: "keep" }, meta: {} }) }, "Start missions"),
      el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Return to bridge"))));
}

// ------------------------------------------------------------------ combat

function orbitScene(cam) {
  gl.scene("deck", { planets: [{ x: 0, y: -1.55, r: 1.25, type: 1, c1: [0.12, 0.3, 0.7], c2: [0.45, 0.78, 1.0], lit: 0.6 }], ring: false, sunpos: [aspect() * 0.38, 0.36], cam: cam || { x: 0, y: 0, z: 1 } });
}

function battleMenu(app) {
  newScreen(app, "sp-combat-menu", "battle");
  orbitScene();
  const d = app.data;
  const resume = d.battles?.open;
  stage.append(el("div", { class: "sp-title" }, el("div", { class: "kicker" }, "Combat"), el("h1", {}, "Orbital duels")),
    el("div", { class: "combat-cards" },
      holo("sp-panel", el("h2", {}, "Training simulation"), el("p", {}, "Duel the ship computer. It flies at about your level."),
        el("button", { class: "w-btn primary", type: "button", onclick: () => app.go("battle", "computer") }, "Launch simulation")),
      holo(`sp-panel ${d.battles?.classmates ? "" : "off"}`, el("h2", {}, "Squadron challenge"),
        el("p", {}, d.battles?.classmates ? "Duel a classmate. You'll each see questions at your own level, so it's a fair fight." : "Your teacher hasn't opened classmate duels yet."),
        d.battles?.classmates ? el("button", { class: "w-btn primary", type: "button", onclick: () => app.go("battle", "classmate") }, "Find a classmate") : null)),
    holo("sp-panel sp-rules", hudLabel("Rules of engagement"), el("ul", {},
      el("li", {}, "Each round you both answer a question at your own level."),
      el("li", {}, "Right on the first try (no hint): your cannons hit. Wrong: the ship computer helps you, but no hit."),
      el("li", {}, "Three hits in a row charges the Burst Cannon: the next hit counts double."),
      el("li", {}, "Shield Pulse: once per battle, raise it before answering to block a hit."),
      el("li", {}, "Five hits wins. Call signs are made up for each battle; nobody sees your name.")),
      resume ? el("p", { class: "tiny" }, "You had a battle open. Starting a new one ends it.") : null));
}

function battleScreen(app) {
  const scr = newScreen(app, "sp-battle", "battle");
  orbitScene({ x: 0, y: 0.02, z: 1 });
  let leaveFn = () => {}, shieldFn = () => {}, msgFn = () => {};
  const mine = el("div", { class: "duelist me" }, el("canvas", { "aria-hidden": "true" }), el("div", { class: "sign" }), el("div", { class: "hull", role: "img" }));
  const theirs = el("div", { class: "duelist them" }, el("canvas", { "aria-hidden": "true" }), el("div", { class: "sign" }), el("div", { class: "hull", role: "img" }));
  const fx = el("div", { class: "fx", "aria-hidden": "true" });
  const host = el("div", { class: "q-host" });
  const statusEl = el("p", { class: "sp-status", role: "status" });
  const shieldBtn = el("button", { class: "ability shield", type: "button", onclick: () => shieldFn() }, el("span", { class: "ic", "aria-hidden": "true" }, "◎"), "Shield Pulse");
  const burst = el("div", { class: "ability burst", "aria-label": "Burst Cannon" }, el("span", { class: "ic", "aria-hidden": "true" }, "✶"), "Burst Cannon");
  const comms = el("div", { class: "comms" }, ...MESSAGES.map((m, i) => el("button", { type: "button", class: "msg", onclick: () => msgFn(i) }, m)));
  const log = el("div", { class: "comms-log", "aria-live": "polite" });
  const roundEl = el("div", { class: "round" });
  const tactical = holo("sp-panel sp-tactical", el("div", { class: "mhead" }, el("div", {}, el("div", { class: "kicker" }, "Tactical display"), roundEl), el("div", { class: "abilities" }, burst, shieldBtn)), statusEl, host);
  const waitEl = el("div", { class: "sp-wait hidden", role: "status" }, "Waiting for the other ship…");
  stage.append(el("div", { class: "arena" }, mine, fx, theirs), tactical, waitEl, el("div", { class: "comms-wrap" }, log, comms),
    el("button", { class: "w-btn ghost small sp-leave", type: "button", onclick: () => leaveFn() }, "Leave battle"));
  let theirLook = Math.floor(Math.random() * 3);
  const views = [
    shipView(mine.querySelector("canvas"), () => shipOpts(app, { size: 0.36, thrust: 0.6 }), { yaw: 0.25, pitch: 0.18, spin: 0 }),
    shipView(theirs.querySelector("canvas"), () => ({ look: theirLook, paint: { color: "#8a3b3b", color2: "#e9d3c8" }, engine: { color: "#ff7a45" }, insignia: { glyph: null }, size: 0.36, thrust: 0.6 }), { yaw: Math.PI - 0.25, pitch: 0.18, spin: 0 }),
  ];
  offFrame.push(() => views.forEach((v) => v.destroy()));
  const hull = (elx, left) => {
    clear(elx); for (let i = 0; i < 5; i++) elx.append(el("i", { class: i < left ? "on" : "" }));
    elx.setAttribute("aria-label", `Hull: ${left} of 5 sections`);
  };
  hull(mine.querySelector(".hull"), 5); hull(theirs.querySelector(".hull"), 5);
  function shoot(from, blocked, double) {
    if (reduceMotion()) return;
    const bolt = el("i", { class: `bolt ${from} ${blocked ? "blocked" : ""}` });
    fx.append(bolt);
    if (double) setTimeout(() => fx.append(el("i", { class: `bolt ${from} ${blocked ? "blocked" : ""}` })), 160);
    sound.play("laser");
    setTimeout(() => fx.querySelectorAll(".bolt").forEach((b) => b.remove()), 1200);
    const target = from === "me" ? theirs : mine;
    setTimeout(() => { target.classList.add(blocked ? "shielded" : "hit"); setTimeout(() => target.classList.remove("hit", "shielded"), 700); }, 520);
  }
  const frameApi = {
    labels: { check: "Fire", hint: "Ask the ship computer", next: "Continue", finish: "Continue", submit: "Fire", notYet: "" },
    alive: scr.alive,
    setQuestion(p) { statusEl.textContent = ""; clear(host).append(p); },
    questionHeader(q) { return el("div", { class: "q-skill" }, q.skill_title); },
    help: helpBox,
    effect(kind) { if (kind === "miss") { tactical.classList.add("amber"); setTimeout(() => tactical.classList.remove("amber"), 800); } },
    setProgress() {},
    status(t) { statusEl.textContent = t; },
    onLeave(fn) { leaveFn = fn; }, onShield(fn) { shieldFn = fn; }, onMessage(fn) { msgFn = fn; },
    notice(t, fatal) {
      statusEl.textContent = t;
      if (fatal) host.append(el("div", { class: "row" }, el("button", { class: "w-btn", type: "button", onclick: () => app.go("battle-menu") }, "Back to combat")));
    },
    searching(on) {
      if (on) { clear(host).append(el("div", { class: "searching" }, el("div", { class: "radar", "aria-hidden": "true" }), el("p", {}, "Scanning for a classmate's ship…"), el("p", { class: "tiny" }, "This can take a minute. Your classmate needs to choose “Find a classmate” too."))); theirs.classList.add("hidden-ship"); }
      else { clear(host); theirs.classList.remove("hidden-ship"); }
    },
    waiting(on) { waitEl.classList.toggle("hidden", !on); },
    render(st) {
      const v = st.view; if (!v) return;
      mine.querySelector(".sign").textContent = callSign("space", v.me.sign);
      theirs.querySelector(".sign").textContent = callSign("space", v.them.sign) + (st.kind === "computer" ? " (computer)" : "");
      theirLook = v.them.sign[1] % 3;
      hull(mine.querySelector(".hull"), 5 - v.them.progress);
      hull(theirs.querySelector(".hull"), 5 - v.me.progress);
      roundEl.textContent = `Round ${v.round}`;
      shieldBtn.disabled = v.me.shield_used || v.me.answered;
      shieldBtn.classList.toggle("active", v.me.shield_up);
      mine.classList.toggle("shield-up", v.me.shield_up);
      burst.classList.toggle("charged", v.me.streak >= 2);
      clear(log);
      for (const m of v.msgs.slice(-3)) log.append(el("div", { class: m.mine ? "mine" : "theirs" }, `${m.mine ? "You" : callSign("space", v.them.sign)}: ${MESSAGES[m.code] || ""}`));
      if (v.round_ms_left !== null && !v.winner) roundEl.textContent = `Round ${v.round} · ${Math.ceil(v.round_ms_left / 1000)} s`;
    },
    roundResult(last) {
      if (last.me.result === "hit") shoot("me", last.me.blocked, last.me.burst);
      setTimeout(() => { if (last.them.result === "hit") shoot("them", last.them.blocked, last.them.burst); }, last.me.result === "hit" ? 700 : 0);
    },
    finish(v, again) {
      const won = v.winner === "me", draw = v.winner === "draw";
      if (won) theirs.classList.add("down"); else if (!draw) mine.classList.add("down");
      sound.play(won ? "unlock" : "soft");
      clear(host).append(el("div", { class: "result" },
        el("h2", {}, won ? "Victory!" : draw ? "A draw!" : "Defeated, this time"),
        el("p", {}, v.forfeit === "them" ? "The other ship left the battle." : won ? "Your aim was true, Commander." : draw ? "Both ships still flying. Well matched!" : "Every question you answered still counts as practice. Try again?"),
        el("div", { class: "row" }, el("button", { class: "w-btn primary", type: "button", onclick: again }, "Battle again"), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("battle-menu") }, "Back to combat"))));
      shieldBtn.disabled = true;
    },
  };
  return frameApi;
}

// ------------------------------------------------------------------ hangar (rewards)

function rewards(app) {
  newScreen(app, "sp-hangar", "rewards");
  orbitScene({ x: 0, y: -0.2, z: 1.4 });
  const R = REWARDS.space, d = app.data, rw = d.rewards;
  let cos = JSON.parse(JSON.stringify(d.cosmetics || {}));
  cos.space = cos.space || {};
  const shipBox = el("div", { class: "hangar-ship" }, el("canvas", { "aria-label": "Your ship. Drag or use the arrow keys to turn it.", role: "img" }));
  const view = shipView(shipBox.querySelector("canvas"), () => ({ ...shipOpts(app), paint: worn("space", cos, "a"), engine: worn("space", cos, "b"), insignia: worn("space", cos, "c"), size: 0.42 }), { interactive: true, yaw: 0.8, pitch: 0.3, spin: 0.2 });
  offFrame.push(() => view.destroy());
  const panel = holo("sp-panel sp-hangar-panel",
    el("div", { class: "kicker" }, "Hangar Bay 07"), el("h1", {}, `Your ${R.looks[rw.look]}`),
    el("p", { class: "tiny" }, rw.look < 2 ? `Keep flying missions to upgrade to the ${R.looks[rw.look + 1]}.` : "The finest ship in the fleet."),
    hudLabel("Next upgrade"),
    el("div", { class: "meter", role: "img", "aria-label": rw.unlocked >= rw.total ? "Every upgrade unlocked" : "Progress toward the next upgrade" }, el("span", { style: `width:${Math.round(rw.toward * 100)}%` })));
  for (const cat of ["a", "b", "c"]) {
    const row = el("div", { class: "swatches", role: "radiogroup", "aria-label": R.cats[cat] });
    const options = [0, ...Array.from({ length: 12 }, (_, i) => i + 1).filter((k) => CATEGORY_OF(k) === cat)];
    for (const k of options) {
      const item = k ? R.items[k] : R.base[cat];
      const locked = k > rw.unlocked;
      const b = el("button", { class: `swatch ${locked ? "locked" : ""}`, type: "button", role: "radio", "aria-checked": String((cos.space[cat] ?? 0) === k), disabled: locked, title: locked ? "Locked" : item.name, "aria-label": locked ? `Locked ${R.cats[cat].toLowerCase()}` : item.name });
      const sw = el("canvas", { width: "44", height: "44", "aria-hidden": "true" });
      const g = sw.getContext("2d");
      if (locked) { g.fillStyle = "#1a2030"; g.fillRect(0, 0, 44, 44); g.fillStyle = "#56627a"; g.font = "20px sans-serif"; g.textAlign = "center"; g.fillText("?", 22, 30); }
      else if (item.glyph) { g.fillStyle = "#0b1220"; g.fillRect(0, 0, 44, 44); drawGlyph(g, item.glyph, 22, 22, 14, [159, 233, 255]); }
      else if (item.glyph === null) { g.fillStyle = "#0b1220"; g.fillRect(0, 0, 44, 44); g.strokeStyle = "#56627a"; g.beginPath(); g.moveTo(10, 34); g.lineTo(34, 10); g.stroke(); }
      else { g.fillStyle = item.color; g.fillRect(0, 0, 44, 44); if (item.color2) { g.fillStyle = item.color2; g.fillRect(0, 30, 44, 6); } }
      b.append(sw, el("span", {}, locked ? "Locked" : item.name));
      b.addEventListener("click", async () => {
        cos.space[cat] = k;
        row.querySelectorAll(".swatch").forEach((x) => x.setAttribute("aria-checked", "false"));
        b.setAttribute("aria-checked", "true"); sound.play("select"); view.redraw();
        try { cos = await app.saveCosmetics(cos); cos.space = cos.space || {}; } catch { /* kept locally until next time */ }
      });
      row.append(b);
    }
    panel.append(hudLabel(R.cats[cat]), row);
  }
  const found = d.skills.filter((s) => s.mastered);
  const disc = holo("sp-panel sp-discoveries", hudLabel("Discoveries"),
    found.length ? el("ul", {}, ...found.map((s) => el("li", {}, `World ${s.code.replace(/^[A-Z]-/, "")}: ${s.title}`))) : el("p", { class: "tiny" }, "Master a mission to discover your first world."));
  stage.append(shipBox, panel, disc);
}

function unlocked(app, n) {
  const R = REWARDS.space, item = R.items[n];
  if (!item || !stage) return;
  sound.play("unlock");
  const toast = holo("sp-panel sp-toast", el("div", { class: "kicker" }, "Upgrade unlocked"), el("strong", {}, `${R.cats[CATEGORY_OF(n)]}: ${item.name}`),
    el("button", { class: "w-btn small", type: "button", onclick: () => { toast.remove(); app.go("rewards"); } }, "See it in the hangar"),
    el("button", { class: "w-btn ghost small", type: "button", onclick: () => toast.remove() }, "Later"));
  document.querySelector(".w-space")?.append(toast);
  setTimeout(() => toast.remove(), 12000);
}

// ------------------------------------------------------------------ class station (class goal)

function goal(app) {
  newScreen(app, "sp-goal", "goal");
  orbitScene({ x: 0, y: 0.05, z: 1 });
  const g = app.data.class_goal || { stage: 0, fraction: 0, stages: 8 };
  const st = Math.min(8, g.stage);
  const within = g.complete ? 1 : (g.fraction * g.stages) - Math.floor(g.fraction * g.stages);
  const box = el("div", { class: "goal-station" }); box.innerHTML = stationSvg(st, { big: true });
  stage.append(el("div", { class: "sp-title" }, el("div", { class: "kicker" }, "Your class"), el("h1", {}, "The class station")), box,
    holo("sp-panel sp-goal-panel",
      hudLabel("Now built"), el("p", { class: "big" }, STATION[st]),
      g.complete ? el("p", {}, "The station is complete! Your whole class built this together.") : el("p", {}, `Every mission anyone in your class flies helps build the next section: ${STATION[st + 1] || "the final touches"}.`),
      g.complete ? null : el("div", { class: "meter", role: "img", "aria-label": "Progress toward the next section" }, el("span", { style: `width:${Math.max(3, Math.round(within * 100))}%` }))));
}

// ------------------------------------------------------------------ me

function me(app) {
  newScreen(app, "sp-me", "me");
  gl.scene("deck", { planets: deckPlanets(app), ring: true, cam: { x: -0.1, y: 0.1, z: 0.85 } });
  const p = app.prefs();
  const opt = (name, value, label, cur) => {
    const b = el("button", { class: "w-btn ghost small", type: "button", "aria-pressed": String(cur === value) }, label);
    b.addEventListener("click", () => { app.setPref(name, value); me(app); });
    return b;
  };
  stage.append(holo("sp-panel sp-center",
    el("div", { class: "kicker" }, "Commander"), el("h1", {}, "Settings"),
    hudLabel("World"), el("p", {}, "You're in Deep Space. Your practice is the same in every world."),
    el("button", { class: "w-btn", type: "button", onclick: () => app.go("worlds") }, "Change world"),
    hudLabel("Motion"), el("div", { class: "row" }, opt("motion", "auto", "Match my device", p.motion), opt("motion", "reduce", "Less motion", p.motion), opt("motion", "full", "Full motion", p.motion)),
    hudLabel("Sound"), el("div", { class: "row" }, opt("sound", false, "Off", p.sound), opt("sound", true, "On", p.sound)),
    el("p", { class: "tiny" }, "Sound is quiet and off unless you turn it on."),
    el("hr"),
    el("button", { class: "w-btn ghost", type: "button", onclick: () => app.signOut() }, "Log out")));
}

function updated(app, quiet) {
  if (quiet) return;
  if (app.screen === "home") home(app);
}

export default { enter, leave, home, explore, frame: makeFrame, roundDone, placementIntro, placementResults, battleMenu, battleScreen, rewards, goal, me, updated, unlocked };
void likelyNext;
