// Adventure Map: The Forgotten Realm. The whole screen is a hand-drawn map. Regions are strands, quests are skills.
// Fog lifts from a region as its skills grow. Practice is a quest scroll, hints are the Mapmaker's notes,
// battles are a siege across the Still River, rewards fill the traveller's satchel, and the class charts an isle.
import { clear, el } from "../dom.js?v=202612252317";
import {
  callSign, CATEGORY_OF, esc, groupByStrand, groupStage, islandShape, likelyNext, loadCss, MESSAGES, pause, REWARDS,
  reduceMotion, sound, stageOf, strandKey, svgNode, worn,
} from "./core.js?v=202612252317";
import { compassRose, H, MISTY, realmSvg, REGIONS, travellerMark, W } from "./mapart.js?v=202612252317";
import { artImg } from "./art.js?v=202612252317";

const STAGE_WORDS = ["Shrouded", "Clearing", "Charted", "Fully charted"];
const EMBLEMS = {
  castle: `<path d="M-14 10v-14h6v4h4v-4h8v4h4v-4h6v14z M-3 10v-6h6v6" />`,
  peak: `<path d="M-16 10l10-18 6 8 6-12 10 22z"/>`,
  reed: `<path d="M-10 10q2-14 0-20M0 10q-2-16 2-22M10 10q2-12-2-18M-14 10h28"/>`,
  tree: `<path d="M0 12v-8M-9 4q0-16 9-18 9 2 9 18z"/>`,
  coin: `<circle r="11"/><circle r="7"/><path d="M-2-4h4v8h-4z"/>`,
  book: `<path d="M-12-8h11v18h-11zM1-8h11v18h-11z"/>`,
  tower: `<path d="M-6 12l2-20h8l2 20zM-7-8l7-10 7 10z"/>`,
};

let view = null, svgEl = null, stage = null, navBtns = {}, vb = null, anim = 0, pan = null;

function add(parent, ...kids) { parent.append(...kids.filter((k) => k !== null && k !== undefined && k !== false)); return parent; }
function emblem(name, size = 34) { return svgNode(`<svg class="emblem" viewBox="-18 -18 36 36" width="${size}" height="${size}" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">${EMBLEMS[name] || ""}</g></svg>`); }
function parchment(cls, ...kids) { return add(el("section", { class: `parch ${cls || ""}` }), ...kids); }
function ribbon(text, onClick, cls = "") { const b = el("button", { class: `ribbon ${cls}`, type: "button" }, el("span", {}, text)); b.addEventListener("click", () => { sound.play("seal"); onClick(); }); return b; }

function stagesFor(app) {
  const groups = groupByStrand(app.data.skills), out = {};
  for (const [k, list] of groups) out[k] = groupStage(list);
  return out;
}

// ------------------------------------------------------------------ the map camera

function fitVB() {
  const a = view.clientWidth / Math.max(1, view.clientHeight);
  let w = W, h = W / a;
  if (h > H) { h = H; w = H * a; }
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}
function clampVB(v) {
  const a = view.clientWidth / Math.max(1, view.clientHeight);
  const w = Math.max(320, Math.min(W, v.w)), h = w / a;
  return { x: Math.max(-40, Math.min(W - w + 40, v.x)), y: Math.max(-40, Math.min(H - h + 40, v.y)), w, h };
}
function setVB(v) { vb = clampVB(v); svgEl?.setAttribute("viewBox", `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`); }
function camera(to, ms = 750) {
  cancelAnimationFrame(anim);
  const from = { ...vb }, target = clampVB(to);
  if (reduceMotion() || ms <= 0) { setVB(target); return Promise.resolve(); }
  return new Promise((res) => {
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setVB({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, w: from.w + (target.w - from.w) * e, h: from.h + (target.h - from.h) * e });
      if (t < 1) anim = requestAnimationFrame(step); else res();
    };
    anim = requestAnimationFrame(step);
  });
}
function focusRegion(k, zoom = 2.3, offsetX = 0.18) {
  const R = k === "misty" ? MISTY : REGIONS[k];
  const a = view.clientWidth / Math.max(1, view.clientHeight);
  const w = W / zoom, h = w / a;
  const narrow = view.clientWidth < 760;
  return camera({ x: R.x - w / 2 + (narrow ? 0 : w * offsetX), y: R.y - h / 2 + (narrow ? h * 0.2 : 0), w, h });
}
function scalePx() { return Math.max(view.clientWidth / vb.w, view.clientHeight / vb.h); }

function drawMap(app) {
  const d = app.data, stages = stagesFor(app);
  const next = likelyNext(d.skills);
  const nk = next ? strandKey(next) : "B";
  const R = REGIONS[nk] || REGIONS.B;
  const start = [700, 640];
  const route = [start, [(start[0] + R.x) / 2, (start[1] + R.y) / 2 + 30], [R.x, R.y + 40]];
  const banner = worn("map", d.cosmetics, "a").color;
  const html = realmSvg({ stages, route, marker: [R.x + 30, R.y + 50], banner, look: d.rewards?.look ?? 0 });
  const keep = vb;
  clear(view).append(svgNode(html));
  svgEl = view.querySelector("svg");
  svgEl.setAttribute("preserveAspectRatio", "xMidYMid slice");
  setVB(keep || fitVB());
  svgEl.querySelectorAll(".hit").forEach((h) => {
    const k = h.dataset.region;
    const go = () => (k === "misty" ? misty(app) : selectRegion(app, k));
    h.addEventListener("click", (e) => { if (pan?.moved) return; e.stopPropagation(); go(); });
    h.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  });
}

function enablePan() {
  view.addEventListener("pointerdown", (e) => {
    if (!view.classList.contains("live")) return;
    pan = { x: e.clientX, y: e.clientY, vb: { ...vb }, moved: false, id: e.pointerId };
  });
  view.addEventListener("pointermove", (e) => {
    if (!pan || pan.id !== e.pointerId) return;
    const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (!pan.moved && Math.hypot(dx, dy) < 6) return;
    if (!pan.moved) { pan.moved = true; view.setPointerCapture(e.pointerId); view.classList.add("dragging"); }
    const s = scalePx();
    setVB({ ...pan.vb, x: pan.vb.x - dx / s, y: pan.vb.y - dy / s });
  });
  const end = () => { if (pan) { const p = pan; setTimeout(() => { if (pan === p) pan = null; }, 0); view.classList.remove("dragging"); } };
  view.addEventListener("pointerup", end); view.addEventListener("pointercancel", end);
  view.addEventListener("wheel", (e) => {
    if (!view.classList.contains("live")) return;
    e.preventDefault();
    const k = Math.exp(e.deltaY * 0.0015), rect = view.getBoundingClientRect(), s = scalePx();
    const mx = vb.x + (e.clientX - rect.left) / s, my = vb.y + (e.clientY - rect.top) / s;
    const w = vb.w * k;
    const r = w / vb.w;
    setVB({ x: mx - (mx - vb.x) * r, y: my - (my - vb.y) * r, w, h: vb.h * r });
  }, { passive: false });
}

// ------------------------------------------------------------------ entering

async function enter(app, root) {
  await loadCss("map");
  document.body.className = "w-map-body";
  clear(root);
  view = el("div", { class: "mp-view", "aria-label": "Map. Drag to move around, use the zoom buttons, or choose a region." });
  stage = el("main", { class: "mp-stage", id: "app", tabindex: "-1" });
  const nav = el("nav", { class: "mp-nav", "aria-label": "Traveller's menu" });
  navBtns = {};
  for (const [k, label] of [["home", "Map"], ["explore", "Quests"], ["battle", "Arena"], ["rewards", "Satchel"], ["goal", "The Isle"], ["me", "Traveller"]]) {
    const b = el("button", { class: "mp-tab", type: "button" }, label);
    b.addEventListener("click", () => { sound.play("rustle"); app.go(k === "battle" ? "battle-menu" : k); });
    navBtns[k] = b; nav.append(b);
  }
  root.append(el("div", { class: "w-map" }, view, nav, stage));
  vb = null;
  drawMap(app);
  enablePan();
  addEventListener("resize", onResize);
  sound.ambience("map");
}
function onResize() { if (view && vb) setVB(vb); }
function leave() { removeEventListener("resize", onResize); sound.stop(); view = null; svgEl = null; }

function screen(app, key, { live = false, dim = false, cls = "" } = {}) {
  for (const [k, b] of Object.entries(navBtns)) { if (k === key) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
  clear(stage);
  stage.className = `mp-stage ${cls}`;
  view.classList.toggle("live", live);
  view.classList.toggle("dim", dim);
  view.classList.remove("blurred");
  document.querySelectorAll(".mp-siege-wrap").forEach((x) => x.remove());
  const id = app.screenId;
  return () => app.screenId === id;
}

// ------------------------------------------------------------------ the map (home)

function home(app) {
  screen(app, "home", { live: true });
  drawMap(app);
  camera(fitVB(), 700);
  const d = app.data;
  const zoom = el("div", { class: "mp-zoom" },
    el("button", { type: "button", "aria-label": "Zoom in", onclick: () => camera({ x: vb.x + vb.w * 0.15, y: vb.y + vb.h * 0.15, w: vb.w * 0.7, h: vb.h * 0.7 }, 300) }, "+"),
    el("button", { type: "button", "aria-label": "Zoom out", onclick: () => camera({ x: vb.x - vb.w * 0.2, y: vb.y - vb.h * 0.2, w: vb.w * 1.4, h: vb.h * 1.4 }, 300) }, "−"),
    el("button", { type: "button", "aria-label": "Show the whole map", onclick: () => camera(fitVB(), 500) }, "⌂"));
  const notices = [];
  if (d.arena?.open) notices.push(parchment("notice", el("strong", {}, d.arena.open.started ? "Your scouting ride is half done" : "The Scouting Ride"), el("p", {}, d.arena.open.from_teacher ? "Your teacher asks you to ride out and scout again." : "Before your first quest, scout the realm to find where to begin."), ribbon(d.arena.open.started ? "Ride on" : "Ride out", () => app.go("placement"), "small")));
  if (d.arena?.results && d.arena.new_results) notices.push(parchment("notice", el("strong", {}, "Your scouting report is ready"), ribbon("Read it", () => app.go("placement-results"), "small")));
  const goal = d.goal ?? 0;
  const journey = parchment("journey",
    el("div", { class: "small-caps" }, "This week's journey"),
    el("div", { class: "trail", role: "img", "aria-label": goal >= 1 ? "This week's journey is complete" : "Progress on this week's journey" }, el("span", { style: `width:${Math.max(3, Math.round(goal * 100))}%` }), el("i", { style: `left:${Math.max(3, Math.round(goal * 100))}%` })),
    ribbon("Continue your journey", () => app.go("practice", { opts: { mode: "keep" }, meta: {} }), "big"));
  add(stage, zoom, el("div", { class: "notices" }, ...notices), journey);
}

function selectRegion(app, k) {
  sound.play("rustle");
  const R = REGIONS[k];
  const skills = app.data.skills.filter((s) => strandKey(s) === k);
  if (!skills.length) return;
  focusRegion(k);
  stage.querySelector(".region-panel")?.remove();
  stage.querySelector(".journey")?.classList.add("away");
  const st = groupStage(skills);
  const list = el("ol", { class: "quests" });
  for (const s of skills) {
    const ss = stageOf(s);
    list.append(el("li", {}, el("button", { class: "quest", type: "button", onclick: () => app.go("practice", { opts: { mode: "skill", skill_id: s.id }, meta: { strand: k, title: s.title } }) },
      el("span", { class: `seal s${ss}`, "aria-hidden": "true" }), el("span", { class: "qname" }, s.title), s.review_due ? el("span", { class: "again" }, "Revisit") : null, el("span", { class: "sr" }, STAGE_WORDS[ss]))));
  }
  const next = likelyNext(skills);
  const panel = parchment("region-panel",
    artImg(`map.vignette.${k}`, { alt: R.name, cls: "vignette" }),
    el("div", { class: "rp-head" }, emblem(R.emblem, 40), el("div", {}, el("h2", {}, R.name), el("div", { class: "small-caps" }, `${R.sub} · ${STAGE_WORDS[st]}`))),
    el("p", { class: "blurb" }, R.blurb), list,
    el("div", { class: "row" }, ribbon("Begin quest", () => app.go("practice", { opts: next ? { mode: "skill", skill_id: next.id } : { mode: "keep" }, meta: { strand: k, title: next?.title } })),
      el("button", { class: "w-btn ghost", type: "button", onclick: () => { panel.remove(); stage.querySelector(".journey")?.classList.remove("away"); camera(fitVB(), 600); } }, "Back to the map")));
  stage.append(panel);
  panel.querySelector(".quest")?.focus();
}

function misty(app) {
  focusRegion("misty", 2.4);
  stage.querySelector(".region-panel")?.remove();
  stage.append(parchment("region-panel", el("h2", {}, "The Misty East"), el("p", { class: "blurb" }, "No traveller has mapped these lands. New quests will be found here in a future age."),
    el("button", { class: "w-btn ghost", type: "button", onclick: () => { stage.querySelector(".region-panel")?.remove(); camera(fitVB(), 600); } }, "Back to the map")));
  void app;
}

// ------------------------------------------------------------------ quests (all regions)

function explore(app, arg) {
  if (arg?.strand) { home(app); setTimeout(() => selectRegion(app, arg.strand), 50); return; }
  screen(app, "explore", { dim: true });
  camera(fitVB(), 400);
  const groups = groupByStrand(app.data.skills);
  const book = parchment("questlog wide", el("h1", {}, "The Book of Quests"), el("p", { class: "blurb" }, "Every region of the realm and its quests. Choose one to set out."));
  const grid = el("div", { class: "qgrid" });
  for (const [k, skills] of groups) {
    const R = REGIONS[k] || { name: k, sub: "", emblem: "castle" }, st = groupStage(skills);
    const card = el("div", { class: "qcard" }, el("div", { class: "rp-head" }, emblem(R.emblem, 30), el("div", {}, el("h3", {}, R.name), el("div", { class: "small-caps" }, `${R.sub} · ${STAGE_WORDS[st]}`))));
    const ol = el("ol", { class: "quests compact" });
    for (const s of skills) { const ss = stageOf(s); ol.append(el("li", {}, el("button", { class: "quest", type: "button", onclick: () => app.go("practice", { opts: { mode: "skill", skill_id: s.id }, meta: { strand: k, title: s.title } }) }, el("span", { class: `seal s${ss}`, "aria-hidden": "true" }), el("span", { class: "qname" }, s.title), el("span", { class: "sr" }, STAGE_WORDS[ss])))); }
    card.append(ol, el("button", { class: "link", type: "button", onclick: () => app.go("explore", { strand: k }) }, "Show on the map"));
    grid.append(card);
  }
  book.append(grid, el("div", { class: "row" }, ribbon("Mathematics quests", () => app.go("practice", { opts: { mode: "keep", subject: "math" }, meta: { subject: "math" } }), "small"), ribbon("Language quests", () => app.go("practice", { opts: { mode: "keep", subject: "language" }, meta: { subject: "language" } }), "small")));
  stage.append(book);
}

// ------------------------------------------------------------------ the quest scroll (question frame)

function mapmakerNote(kind, body) {
  const n = el("aside", { class: `mm-note ${kind}` }, el("div", { class: "mm-label" }, kind === "good" ? "Well done, traveller" : kind === "info" ? "A note" : "The Mapmaker's note"), body);
  if (kind === "help") sound.play("rustle");
  return n;
}

function makeFrame(app, meta) {
  const placement = meta.kind === "placement";
  const alive = screen(app, placement ? "home" : "explore", { cls: "on-quest" });
  const k = meta.strand || (meta.subject === "language" ? "LB3" : (meta.skill_id && strandKey(app.data.skills.find((s) => s.id === meta.skill_id) || {})) || "B");
  const R = REGIONS[k] || REGIONS.B;
  view.classList.add("blurred");
  focusRegion(placement ? "C" : k in REGIONS ? k : "B", placement ? 1.4 : 2.6, 0);
  const title = el("h1", {}, placement ? "The Scouting Ride" : meta.title ? `Quest: ${meta.title}` : "A quest");
  const sub = el("div", { class: "small-caps" }, placement ? "Scouting the realm" : R.name);
  const em = emblem(placement ? "peak" : R.emblem, 44);
  const progress = el("div", { class: "milestones", role: "img", "aria-label": "Quest progress" });
  const host = el("div", { class: "q-host" });
  const statusEl = el("p", { class: "status", role: "status" });
  const seal = el("div", { class: "seal-fx", "aria-hidden": "true" });
  const scroll = el("div", { class: "scroll" },
    placement ? null : artImg(`map.vignette.${k}`, { alt: R.name, cls: "vignette" }),
    el("div", { class: "scroll-head" }, em, el("div", {}, sub, title), progress),
    placement ? el("p", { class: "blurb" }, "No notes from the Mapmaker on this ride, and you won't see if each answer is right. Do your best, and say so if you haven't learned something yet.") : el("p", { class: "blurb" }, R.blurb),
    statusEl, host, seal);
  stage.append(scroll, el("button", { class: "w-btn ghost small mp-leave", type: "button", onclick: () => app.go("home") }, placement ? "Rest and return later" : "Back to the map"));
  return {
    labels: { check: "Submit answer", hint: "Ask the Mapmaker", next: "Onward", finish: "Complete the quest", submit: "Submit answer", notYet: "I haven't learned this yet" },
    alive,
    status(t, err) { statusEl.textContent = t || ""; if (err) host.append(el("button", { class: "w-btn", type: "button", onclick: () => app.go("home") }, "Back to the map")); },
    setProgress(done, total) {
      if (progress.childElementCount !== total) { clear(progress); for (let i = 0; i < Math.min(total, 40); i++) progress.append(el("i")); }
      [...progress.children].forEach((c, i) => c.classList.toggle("on", i < Math.round(done * progress.childElementCount / Math.max(1, total))));
    },
    setQuestion(p) { statusEl.textContent = ""; clear(host).append(p); },
    questionHeader(q) { return el("div", { class: "q-skill small-caps" }, q.skill_title); },
    onSkill(q) { if (!meta.title && !placement) title.textContent = `Quest: ${q.skill_title}`; },
    help: mapmakerNote,
    effect(kind) {
      if (kind === "correct") {
        sound.play("seal");
        seal.classList.remove("go"); void seal.offsetWidth; seal.classList.add("go");
        const fogs = svgEl?.querySelector(`.f-${k}`);
        if (fogs) fogs.style.opacity = String(Math.max(0, Number(fogs.getAttribute("opacity") || 0.5) - 0.12)), fogs.setAttribute("opacity", fogs.style.opacity);
        view.classList.add("brighten"); setTimeout(() => view.classList.remove("brighten"), 900);
      } else if (kind === "saved") sound.play("rustle");
    },
  };
}

function roundDone(app, frame, { again }) {
  sound.play("horn");
  view.classList.remove("blurred");
  const scroll = stage.querySelector(".scroll");
  const done = parchment("complete", el("div", { class: "seal big", "aria-hidden": "true" }), el("h1", {}, "Quest complete!"),
    el("p", { class: "blurb" }, "The fog thins a little more over these lands. Onward, traveller."),
    el("div", { class: "row" }, ribbon("Another quest", again), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Back to the map")));
  scroll?.replaceWith(done);
  done.querySelector(".ribbon")?.focus();
}

// ------------------------------------------------------------------ the scouting ride (placement check)

function placementIntro(app) {
  screen(app, "home", { dim: true });
  camera(fitVB(), 500);
  const a = app.data.arena?.open;
  stage.append(parchment("center", el("div", { class: "small-caps" }, "Before your first quest"), el("h1", {}, "The Scouting Ride"),
    el("p", {}, a?.from_teacher ? "Your teacher asks you to scout the realm again." : "Ride across the realm and answer what you find. This shows where each of your quests should begin."),
    el("ul", {}, el("li", {}, "No notes from the Mapmaker on this ride, and you won't see if each answer is right. Just do your best."), el("li", {}, "If you haven't learned something yet, choose “I haven't learned this yet”. That's no shame."), el("li", {}, "It takes about one class period. You can rest and return: your place is kept.")),
    el("div", { class: "row" }, ribbon(a?.started ? "Ride on" : "Ride out", () => app.go("placement-run")), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Later"))));
}

function placementResults(app, res, justFinished) {
  screen(app, "home", { dim: true });
  view.classList.remove("blurred");
  const list = (items, empty) => items.length ? el("ul", {}, ...items.map((x) => el("li", {}, x.title))) : el("p", {}, empty);
  stage.append(parchment("center", el("div", { class: "small-caps" }, "Scouting report"), el("h1", {}, justFinished ? "The ride is done!" : "Your scouting report"),
    justFinished ? el("p", {}, "Your quests now begin in the right place for each skill.") : null,
    el("div", { class: "two" }, el("div", {}, el("h3", {}, "Skills you're strong in"), list(res.strong, "Keep going: these will grow!")), el("div", {}, el("h3", {}, "Skills to work on"), list(res.work_on, "Nothing here right now. Great work!"))),
    el("div", { class: "row" }, ribbon("Begin questing", () => app.go("practice", { opts: { mode: "keep" }, meta: {} })), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Back to the map"))));
}

// ------------------------------------------------------------------ arena: the siege of the Still River

function battleMenu(app) {
  screen(app, "battle", { dim: true });
  camera(fitVB(), 400);
  const d = app.data;
  stage.append(parchment("center wide", el("div", { class: "small-caps" }, "The Arena"), el("h1", {}, "The Siege of the Still River"),
    el("p", {}, "Two castles face each other across the river. Each round, both sides answer a question at their own level, so the contest is fair."),
    el("ul", {},
      el("li", {}, "Right on the first try, without the Mapmaker's note: your banner marches one step across the bridge."),
      el("li", {}, "Three steps in a row earns a Forced March: your next step counts twice."),
      el("li", {}, "Raise the Drawbridge: once per siege, before answering, to stop the other side's step that round."),
      el("li", {}, "First to reach the far castle wins. Names are made up for each siege; nobody sees who you are.")),
    el("div", { class: "two" },
      el("div", { class: "contest" }, el("h3", {}, "Against the Castle Guard"), el("p", {}, "The computer, at about your level."), ribbon("Lay siege", () => app.go("battle", "computer"), "small")),
      el("div", { class: `contest ${d.battles?.classmates ? "" : "off"}` }, el("h3", {}, "Against a classmate"), el("p", {}, d.battles?.classmates ? "Both of you choose this to be matched." : "Your teacher hasn't opened classmate sieges yet."), d.battles?.classmates ? ribbon("Find a rival", () => app.go("battle", "classmate"), "small") : null))));
}

function siegeSvg() {
  const steps = 5;
  let s = `<svg class="siege" viewBox="0 0 900 360" role="img" aria-label="The siege map: two castles and a bridge over the Still River">`;
  s += `<rect width="900" height="360" fill="#e9dcb8"/><path d="M420,0C440,80 400,160 430,240S460,330 440,360H500C520,320 490,260 510,180S480,60 500,0Z" fill="#3d6478" fill-opacity=".35" stroke="#3d6478" stroke-width="2"/>`;
  for (let i = 0; i < 40; i++) s += `<path d="M${440 + (i % 3) * 18},${i * 9 + 4}q5,-3 10,0" stroke="#3d6478" fill="none" stroke-opacity=".5"/>`;
  s += `<path d="M150,110H750" stroke="#6b4a2e" stroke-width="18" stroke-opacity=".25" stroke-linecap="round"/><path d="M150,250H750" stroke="#6b4a2e" stroke-width="18" stroke-opacity=".25" stroke-linecap="round"/>`;
  s += `<path d="M405,96h90v28h-90zM405,236h90v28h-90z" fill="#c9b48a" stroke="#3b2816" stroke-width="1.5"/>`;
  for (const y of [110, 250]) for (let i = 0; i <= steps; i++) { const x = 150 + (i * 600) / steps; s += `<circle cx="${x}" cy="${y}" r="9" fill="#efe4c4" stroke="#3b2816" stroke-width="1.5"/>`; }
  const castleAt = (x, flip, color) => `<g transform="translate(${x} 180) scale(${flip ? -1 : 1} 1)" stroke="#3b2816" stroke-width="1.6" fill="#efe4c4"><path d="M-60,70v-110h60v110z"/><rect x="-74" y="-70" width="28" height="140"/><path d="M-78,-70l18,-26 18,26z" fill="${color}"/><rect x="-10" y="-50" width="24" height="120"/><path d="M-14,-50l14,-22 14,22z" fill="${color}"/><path d="M-60,-40h60" stroke-dasharray="8 6"/><path d="M-36,70v-24a10,10 0 0 1 20,0v24" fill="#3b2816"/></g>`;
  s += castleAt(80, false, "#8e2f1f") + castleAt(820, true, "#2f5878");
  s += compassRose(450, 320, 26);
  return s + `<g class="markers"></g></svg>`;
}

function battleScreen(app) {
  const alive = screen(app, "battle", { dim: true, cls: "on-siege" });
  let leaveFn = () => {}, shieldFn = () => {}, msgFn = () => {};
  const wrap = el("div", { class: "siege-wrap" });
  wrap.append(svgNode(siegeSvg()));
  const signs = el("div", { class: "signs" }, el("div", { class: "me" }), el("div", { class: "them" }));
  const host = el("div", { class: "q-host" });
  const statusEl = el("p", { class: "status", role: "status" });
  const roundEl = el("div", { class: "small-caps" });
  const draw = el("button", { class: "w-btn ghost small", type: "button", onclick: () => shieldFn() }, "Raise the Drawbridge");
  const march = el("span", { class: "march" }, "Forced March");
  const notes = el("div", { class: "notes" }, ...MESSAGES.map((m, i) => el("button", { type: "button", class: "msg", onclick: () => msgFn(i) }, m)));
  const heard = el("div", { class: "heard", "aria-live": "polite" });
  const waitEl = el("p", { class: "status hidden" }, "Waiting for the other side…");
  const panel = parchment("siege-panel", el("div", { class: "row between" }, roundEl, el("div", { class: "row" }, march, draw)), statusEl, host, waitEl, heard, notes,
    el("button", { class: "link", type: "button", onclick: () => leaveFn() }, "Leave the siege"));
  stage.append(wrap, signs, panel);
  const banner = worn("map", app.data.cosmetics, "a").color;
  const markers = wrap.querySelector(".markers");
  const mine = svgNode(`<svg><g class="mk mine">${travellerMark(0, 0, banner, app.data.rewards?.look ?? 0)}</g></svg>`).firstElementChild;
  const theirs = svgNode(`<svg><g class="mk theirs">${travellerMark(0, 0, "#2f5878", 1)}</g></svg>`).firstElementChild;
  markers.append(mine, theirs);
  const place = (g, n, y, flip) => { const x = flip ? 750 - (n * 600) / 5 : 150 + (n * 600) / 5; g.setAttribute("transform", `translate(${x} ${y - 8}) scale(${flip ? -1 : 1} 1)`); };
  place(mine, 0, 110, false); place(theirs, 0, 250, true);
  return {
    labels: { check: "Submit answer", hint: "Ask the Mapmaker", next: "Onward", finish: "Onward", submit: "Submit answer", notYet: "" },
    alive,
    setQuestion(p) { statusEl.textContent = ""; clear(host).append(p); },
    questionHeader(q) { return el("div", { class: "q-skill small-caps" }, q.skill_title); },
    help: mapmakerNote,
    effect(kind) { if (kind === "correct") sound.play("seal"); },
    setProgress() {}, status(t) { statusEl.textContent = t; },
    onLeave(fn) { leaveFn = fn; }, onShield(fn) { shieldFn = fn; }, onMessage(fn) { msgFn = fn; },
    notice(t, fatal) { statusEl.textContent = t; if (fatal) host.append(el("button", { class: "w-btn", type: "button", onclick: () => app.go("battle-menu") }, "Back to the Arena")); },
    searching(on) { if (on) clear(host).append(el("p", {}, "Sending riders to find a rival… Your classmate needs to choose “Find a rival” too.")); else clear(host); },
    waiting(on) { waitEl.classList.toggle("hidden", !on); },
    render(st) {
      const v = st.view; if (!v) return;
      signs.querySelector(".me").textContent = callSign("map", v.me.sign);
      signs.querySelector(".them").textContent = callSign("map", v.them.sign) + (st.kind === "computer" ? " (Castle Guard)" : "");
      place(mine, v.me.progress, 110, false); place(theirs, v.them.progress, 250, true);
      roundEl.textContent = `Round ${v.round}${v.round_ms_left !== null && !v.winner ? ` · ${Math.ceil(v.round_ms_left / 1000)} s left` : ""}`;
      draw.disabled = v.me.shield_used || v.me.answered;
      draw.textContent = v.me.shield_up ? "Drawbridge raised" : v.me.shield_used ? "Drawbridge used" : "Raise the Drawbridge";
      wrap.classList.toggle("bridge-up", v.me.shield_up);
      march.classList.toggle("on", v.me.streak >= 2); march.textContent = v.me.streak >= 2 ? "Forced March ready" : "Forced March";
      clear(heard);
      for (const m of v.msgs.slice(-2)) heard.append(el("div", { class: m.mine ? "mine" : "" }, `${m.mine ? "You" : callSign("map", v.them.sign)}: “${MESSAGES[m.code]}”`));
    },
    roundResult(last) {
      if (last.me.result === "hit" && last.me.blocked) { wrap.classList.add("blocked-me"); setTimeout(() => wrap.classList.remove("blocked-me"), 900); }
      if (last.me.result === "hit" && !last.me.blocked) sound.play("horn");
    },
    finish(v, again) {
      const won = v.winner === "me", draw_ = v.winner === "draw";
      clear(host).append(el("div", { class: "result" }, el("h2", {}, won ? "The far castle is yours!" : draw_ ? "A stalemate on the bridge!" : "The other side holds the day"),
        el("p", {}, v.forfeit === "them" ? "The other side withdrew." : won ? "Your banner flies over the far keep." : draw_ ? "Both banners stand proud." : "Every question still counts as practice. Another siege?"),
        el("div", { class: "row" }, ribbon("Siege again", again, "small"), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("battle-menu") }, "Back to the Arena"))));
      draw.disabled = true;
    },
  };
}

// ------------------------------------------------------------------ satchel (rewards)

function itemArt(cat, item, locked) {
  if (locked) return `<svg viewBox="-20 -20 40 40" width="44" height="44" aria-hidden="true"><circle r="15" fill="none" stroke="#9a8460" stroke-dasharray="3 3"/><text y="6" text-anchor="middle" font-size="16" fill="#9a8460">?</text></svg>`;
  if (cat === "a") return `<svg viewBox="-20 -20 40 40" width="44" height="44" aria-hidden="true"><path d="M-10 18V-18" stroke="#3b2816" stroke-width="2"/><path d="M-10 -16h22l-6 8 6 8h-22z" fill="${item.color}" stroke="#3b2816"/></svg>`;
  const g = { brass: `<circle r="13" fill="#d7b56a" stroke="#3b2816"/><path d="M0-10l3 10-3 10-3-10z" fill="#8e2f1f"/>`, simple: `<circle r="13" fill="#efe4c4" stroke="#3b2816"/><path d="M0-10l3 10-3 10-3-10z" fill="#3b2816"/>`, star: `<path d="M0-16l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" fill="#b8892f" stroke="#3b2816"/>`, rose: compassRose(0, 0, 12), astrolabe: `<circle r="14" fill="none" stroke="#b8892f" stroke-width="2"/><ellipse rx="14" ry="5" fill="none" stroke="#3b2816" transform="rotate(30)"/><ellipse rx="14" ry="5" fill="none" stroke="#3b2816" transform="rotate(-30)"/><circle r="3" fill="#8e2f1f"/>`, key: `<circle cx="-8" r="6" fill="none" stroke="#3b2816" stroke-width="2.4"/><path d="M-2 0h16M8 0v5M12 0v4" stroke="#3b2816" stroke-width="2.4"/>`, lantern: `<path d="M-8-8h16v16h-16z" fill="#f6dc8a" stroke="#3b2816"/><path d="M-6-8l6-8 6 8M-9 8h18" fill="none" stroke="#3b2816" stroke-width="1.6"/>`, horn: `<path d="M-14 6c6-14 20-14 26-16l2 8c-8 0-14 4-20 12z" fill="#e9dcb8" stroke="#3b2816"/>`, shard: `<path d="M0-16l8 10-4 18-10-6-2-14z" fill="#9fd0e0" stroke="#3b2816"/>`, staff: `<path d="M-6 16L6-16" stroke="#6b4a2e" stroke-width="3"/><circle cx="6" cy="-16" r="3" fill="#b8892f"/>` }[item.glyph] || "";
  return `<svg viewBox="-20 -20 40 40" width="44" height="44" aria-hidden="true">${g}</svg>`;
}

function rewards(app) {
  screen(app, "rewards", { dim: true });
  const R = REWARDS.map, rw = app.data.rewards;
  let cos = JSON.parse(JSON.stringify(app.data.cosmetics || {}));
  cos.map = cos.map || {};
  const fig = el("div", { class: "trav-fig" });
  const redraw = () => { clear(fig).append(svgNode(`<svg viewBox="-60 -80 120 110" width="180" height="165" role="img" aria-label="Your traveller: ${esc(R.looks[rw.look])}">${travellerMark(0, 10, worn("map", cos, "a").color, rw.look)}</svg>`)); };
  redraw();
  const satchel = parchment("satchel wide", el("div", { class: "small-caps" }, "The traveller's satchel"), el("h1", {}, `${R.looks[rw.look]} of the Realm`),
    el("div", { class: "two" }, el("div", {}, fig, el("p", {}, rw.look < 2 ? `Keep questing to become a ${R.looks[rw.look + 1]}.` : "The most travelled of all."),
      el("div", { class: "small-caps" }, "Next treasure"), el("div", { class: "trail", role: "img", "aria-label": rw.unlocked >= rw.total ? "Every treasure found" : "Progress toward the next treasure" }, el("span", { style: `width:${Math.round(rw.toward * 100)}%` }), el("i", { style: `left:${Math.round(rw.toward * 100)}%` }))),
    el("div", { class: "items" })));
  const items = satchel.querySelector(".items");
  for (const cat of ["a", "b", "c"]) {
    const row = el("div", { class: "relics", role: "radiogroup", "aria-label": R.cats[cat] });
    const options = [0, ...Array.from({ length: 12 }, (_, i) => i + 1).filter((k) => CATEGORY_OF(k) === cat)];
    for (const k of options) {
      const item = k ? R.items[k] : R.base[cat], locked = k > rw.unlocked;
      const b = el("button", { class: `relic ${locked ? "locked" : ""}`, type: "button", role: "radio", "aria-checked": String((cos.map[cat] ?? 0) === k), disabled: locked, "aria-label": locked ? "Not found yet" : item.name });
      b.append(svgNode(itemArt(cat, item, locked)), el("span", {}, locked ? "Not found yet" : item.name));
      b.addEventListener("click", async () => {
        cos.map[cat] = k; row.querySelectorAll(".relic").forEach((x) => x.setAttribute("aria-checked", "false")); b.setAttribute("aria-checked", "true");
        sound.play("seal"); redraw();
        try { cos = await app.saveCosmetics(cos); cos.map = cos.map || {}; drawMap(app); } catch { /* kept for next time */ }
      });
      row.append(b);
    }
    items.append(el("h3", {}, R.cats[cat] + "s"), row);
  }
  stage.append(satchel);
}

function unlocked(app, n) {
  const item = REWARDS.map.items[n]; if (!item || !stage) return;
  sound.play("unlock");
  const t = parchment("toast", el("strong", {}, "Treasure found!"), el("p", {}, `${REWARDS.map.cats[CATEGORY_OF(n)]}: ${item.name}`),
    el("div", { class: "row" }, el("button", { class: "w-btn small", type: "button", onclick: () => { t.remove(); app.go("rewards"); } }, "Open the satchel"), el("button", { class: "w-btn ghost small", type: "button", onclick: () => t.remove() }, "Later")));
  document.querySelector(".w-map")?.append(t);
  setTimeout(() => t.remove(), 12000);
}

// ------------------------------------------------------------------ the unknown isle (class goal)

function isleSvg(stage_) {
  const I = islandShape();
  const names = ["Gull Point", "Mossfall", "The Weald", "Echo Caves", "Mirror Lake", "Thunder Ridge", "Old Camp", "Crown Peak"];
  let s = `<svg class="isle" viewBox="0 0 1000 660" role="img" aria-label="The Unknown Isle, ${stage_} of 8 regions charted"><defs><filter id="isle-fog" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="3" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="40" result="d"/><feGaussianBlur in="d" stdDeviation="10"/></filter><clipPath id="isle-c"><path d="${I.coast}"/></clipPath></defs>`;
  s += `<rect width="1000" height="660" fill="#e9dcb8"/>`;
  for (let k = 3; k >= 1; k--) s += `<path d="${I.coast}" transform="translate(${500 * (1 - (1 + k * 0.03))} ${330 * (1 - (1 + k * 0.05))}) scale(${1 + k * 0.03} ${1 + k * 0.05})" fill="none" stroke="#3d6478" stroke-opacity="${0.4 - k * 0.1}"/>`;
  s += `<path d="${I.coast}" fill="#efe4c4" stroke="#3b2816" stroke-width="2.4"/>`;
  const r = (seed) => { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); };
  const rnd = r(17);
  s += `<g clip-path="url(#isle-c)">`;
  I.marks.forEach(([x, y], k) => {
    const kind = k % 3;
    for (let i = 0; i < 8; i++) {
      const px = x + (rnd() - 0.5) * 140, py = y + (rnd() - 0.5) * 90;
      if (kind === 0) s += `<path d="M${px - 8},${py}l8,-16 8,16" fill="#efe4c4" stroke="#3b2816"/>`;
      else if (kind === 1) s += `<path d="M${px},${py}v-5M${px - 6},${py - 4}q6,-16 12,0z" fill="#66753c" fill-opacity=".6" stroke="#3b2816" stroke-width=".9"/>`;
      else s += `<path d="M${px - 8},${py}h16" stroke="#3d6478"/>`;
    }
  });
  s += `</g>`;
  I.regions.forEach((d, k) => { if (k >= stage_) s += `<path d="${d}" fill="#f2ead2" clip-path="url(#isle-c)" filter="url(#isle-fog)" opacity=".97"/>`; });
  I.marks.forEach(([x, y], k) => { s += `<text x="${x}" y="${y + 6}" text-anchor="middle" class="lbl" font-size="${k < stage_ ? 22 : 18}" font-style="italic" fill="${k < stage_ ? "#3b2816" : "#a8987a"}">${k < stage_ ? names[k] : "?"}</text>`; });
  return s + compassRose(900, 560, 50) + `</svg>`;
}

function goal(app) {
  screen(app, "goal", { dim: true });
  const g = app.data.class_goal || { stage: 0, fraction: 0, stages: 8 };
  const within = g.complete ? 1 : (g.fraction * g.stages) - Math.floor(g.fraction * g.stages);
  stage.append(parchment("isle-panel wide", el("div", { class: "small-caps" }, "Your class"), el("h1", {}, "Chart the Unknown Isle"), svgNode(isleSvg(Math.min(8, g.stage))),
    el("p", {}, g.complete ? "Your class has charted the whole isle together. A legendary voyage!" : "Every question anyone in your class finishes clears the fog from the next part of the isle."),
    g.complete ? null : el("div", { class: "small-caps" }, "Next region"),
    g.complete ? null : el("div", { class: "trail", role: "img", "aria-label": "Progress toward the next region" }, el("span", { style: `width:${Math.max(3, Math.round(within * 100))}%` }), el("i", { style: `left:${Math.max(3, Math.round(within * 100))}%` }))));
}

// ------------------------------------------------------------------ traveller (me)

function me(app) {
  screen(app, "me", { dim: true });
  const p = app.prefs();
  const opt = (name, value, label) => { const b = el("button", { class: "w-btn ghost small", type: "button", "aria-pressed": String(p[name] === value) }, label); b.addEventListener("click", () => { app.setPref(name, value); me(app); }); return b; };
  stage.append(parchment("center", el("div", { class: "small-caps" }, "The traveller"), el("h1", {}, "Settings"),
    el("p", {}, "You travel the Adventure Map. Your practice is the same in every world."),
    el("button", { class: "w-btn", type: "button", onclick: () => app.go("worlds") }, "Change world"),
    el("h3", {}, "Motion"), el("div", { class: "row" }, opt("motion", "auto", "Match my device"), opt("motion", "reduce", "Less motion"), opt("motion", "full", "Full motion")),
    el("h3", {}, "Sound"), el("div", { class: "row" }, opt("sound", false, "Off"), opt("sound", true, "On")),
    el("p", { class: "small" }, "Sounds are soft: parchment, seals, birds and wind."),
    el("hr"), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.signOut() }, "Log out")));
}

function updated(app, quiet) { if (!quiet && app.screen === "home") home(app); else if (view && !view.classList.contains("blurred")) drawMap(app); }

export default { enter, leave, home, explore, frame: makeFrame, roundDone, placementIntro, placementResults, battleMenu, battleScreen, rewards, goal, me, updated, unlocked };
void pause;
