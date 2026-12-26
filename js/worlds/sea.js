// Deep Sea: the student pilots a research sub over an unmapped trench. Subjects are expeditions, strands are places on
// the trench walls, skills are the living things there. A place goes from bare rock to full reef as its skills grow.
// Questions are read off a solid chart sheet in the sub's instrument frame while the sea goes dim and quiet behind it.
import { duelNote, hasNews, lobbyBody } from "./duel.js?v=202612252156";
import { clear, el } from "../dom.js?v=202612252156";
import { homeStory } from "../games/panel.js?v=202612252156";
import { outfit } from "../games/story.js?v=202612252156";
import { callSign, CATEGORY_OF, groupByStrand, groupStage, likelyNext, loadCss, MESSAGES, pause, reduceMotion, REWARDS, sound, stageOf, strandKey, worn } from "./core.js?v=202612252156";

const PLACES = {
  B: { name: "Number Shelf", about: "Integers, fractions and percents" }, C: { name: "Pattern Gardens", about: "Patterns, algebra and coding" }, D: { name: "Data Hollow", about: "Graphs, averages and chance" },
  E: { name: "The Shape Caves", about: "Shapes, area and volume" }, F: { name: "Merchant's Wreck", about: "Money and budgets" },
  LB2: { name: "Word Reef", about: "Words, reading and spelling" }, LB3: { name: "The Sentence Deep", about: "Sentences, grammar and punctuation" },
};
const GROWTH = ["Bare rock", "First life", "Growing", "Full reef"];
const GLYPHS = { nautilus: "M16 4a12 12 0 1 0 12 12h-6a6 6 0 1 1-6-6zm0 9a3 3 0 1 0 3 3", anchor: "M16 4a3 3 0 1 0 .1 0M16 10v18M9 14h14M5 20c1 6 6 8 11 8s10-2 11-8", manta: "M2 15c7-1 9-6 14-6s7 5 14 6c-7 1-9 7-13 7l-1 7-1-7c-4 0-6-6-13-7", star: "M16 2l3.4 10.6L30 16l-10.6 3.4L16 30l-3.4-10.6L2 16l10.6-3.4z" };

const BASE_EXPOSURE = 1.15; // the scene's own setting; the chart view is brightened so the far places read
let S = null, root = null, hud = null, tags = null, last = "", opened = false;
const add = (p, ...k) => { p.append(...k.flat().filter((x) => x !== null && x !== undefined && x !== false)); return p; };
const btn = (text, on, cls = "") => el("button", { class: `w-btn ${cls}`, type: "button", onclick: () => { sound.play("clunk"); on(); } }, text);
const listOf = (app, k) => groupByStrand(app.data.skills).get(k) || [];
const stagesOf = (app) => Object.fromEntries([...groupByStrand(app.data.skills)].map(([k, l]) => [k, groupStage(l)]));
const growth = (n) => el("span", { class: `growth g${n}`, "aria-hidden": "true" }, el("i"), el("i"), el("i"));

async function enter(app, host) {
  document.body.className = "w-sea"; clear(host);
  root = el("div", { class: "sea" }); tags = el("div", { class: "sea-tags" }); hud = el("div", { class: "sea-hud" });
  const bar = el("i"), load = el("div", { class: "sea-load", role: "status" }, el("strong", {}, "Deep Sea"), el("span", {}, "Flooding the ballast tanks"), el("div", { class: "bar" }, bar));
  host.append(root); await loadCss("sea"); root.append(load);
  try {
    const { buildSea } = await import("./sea/scene.js?v=202612252156");
    S = await buildSea(root, { stages: stagesOf(app), onProgress: (f) => (bar.style.width = `${Math.round(f * 100)}%`) });
  } catch (e) { console.error(e); S = null; }
  root.classList.toggle("no3d", !S); root.append(tags, hud); look(app); S?.setGoal(app.data.class_goal?.stage || 0); sound.ambience("sea"); load.remove();
  if (S && !opened && !reduceMotion()) { opened = true; await opening(); } else if (S) S.glide(S.HOME, 0);
}
/** The first dive: from the light near the surface, down past the whale, to the sub. Any key or click skips it. */
async function opening() {
  const card = el("div", { class: "sea-title" }, el("h1", {}, "Deep Sea"), el("p", {}, "Nobody has mapped this water yet."), el("button", { class: "w-btn ghost small", type: "button" }, "Skip"));
  root.append(card); const skip = () => S?.skip(); addEventListener("keydown", skip); addEventListener("pointerdown", skip); card.querySelector("button").addEventListener("click", skip);
  S.look.fade.value = 1; await S.glide({ pos: [-10, 26, 6], at: [-14, 34, -60], fov: 50 }, 0); S.tune({ fade: 0 }, 1600);
  await S.glide({ ...S.HOME, via: [-16, 6, -8] }, 7500);
  removeEventListener("keydown", skip); removeEventListener("pointerdown", skip); card.classList.add("gone"); setTimeout(() => card.remove(), 700);
}
function leave() { sound.stop(); S?.destroy(); S = null; root = hud = tags = null; last = ""; }

/** Clears the screen's instruments and moves the camera. view: null keeps it where it is. */
function show(app, name, view, { dim = 0, blur = 0, ms = 2100, shift = [0, 0] } = {}) {
  if (!hud) return; clear(hud); clear(tags); S?.unpinAll(); hud.className = `sea-hud s-${name}`; S?.tune({ exposure: BASE_EXPOSURE * ({ chart: 1.8, zone: 1.4, ask: 1.4 }[name] || 1) }, 1200); S?.showOther(false);
  if (S) { S.tune({ dim, focusBlur: blur }, 900); S.shift = shift; if (view) S.glide(view, last === name && name !== "zone" ? 900 : ms); S.speed = dim ? 0.45 : 1; } last = name;
}
function tag(target, node, o) { tags.append(node); if (S) S.pin(node, target, o); return node; }
function look(app) { S?.setSub({ paint: worn("sea", app.data.cosmetics, "a").color, lampColor: worn("sea", app.data.cosmetics, "b").color, look: app.data.rewards?.look || 0 }); }
const homeBtn = (app, t = "Back to the sub") => btn(t, () => app.go("home"), "ghost small back");
const dive = (app, opts, meta = {}) => app.go("practice", { opts, meta });

// ------------------------------------------------------------------ home: the sub over the trench
function home(app) {
  const d = app.data; show(app, "home", S?.HOME); const next = likelyNext(d.skills), wk = Math.round((d.goal ?? 0) * 10);
  const subjects = [["math", "Math expedition"], ["language", "Language expedition"]].filter(([s]) => d.skills.some((k) => k.subject === s));
  const place = { math: [-9, -4.4, -10], language: [10.2, -5.2, -7] };
  for (const [s, name] of subjects) tag(S ? new S.pos.constructor(...place[s]) : null, el("button", { class: `beacon ${s}`, type: "button", onclick: () => { sound.play("ping"); app.go("explore", s); } }, el("i", { class: "sea-dot", "aria-hidden": "true" }), el("strong", {}, name), el("span", {}, "Choose where to dive")), { clamp: [90, 16, 190, 16] });
  if (S) tag(S.stationAt.clone().add(new S.pos.constructor(0, 9, 0)), el("button", { class: "beacon quiet", type: "button", onclick: () => app.go("goal") }, el("i", { class: "sea-dot", "aria-hidden": "true" }), el("strong", {}, "Class station")), { clamp: [80, 16, 260, 16] });
  add(hud, el("nav", { class: "rail", "aria-label": "Sub controls" },
    btn("Contests", () => app.go("battle-menu"), `key ${hasNews(d) ? "has-news" : ""}`), btn("Refit the sub", () => app.go("rewards"), "key"), S ? null : btn("Class station", () => app.go("goal"), "key"), btn("Crew cabin", () => app.go("me"), "key")),
    el("section", { class: "console" }, el("div", { class: "next" }, el("h1", {}, next ? PLACES[strandKey(next)]?.name || "The trench" : "The trench"), el("p", {}, next ? `Next on the chart: ${next.title}` : "Pick a place to dive."),
      el("div", { class: "line", role: "img", "aria-label": d.goal >= 1 ? "This week's dive line is complete" : "This week's dive line so far" }, ...Array.from({ length: 10 }, (_, i) => el("i", { class: i < wk ? "on" : "" })))),
      next ? btn("Dive", () => dive(app, { mode: "keep" }), "primary dive") : null));
  const door = homeStory(app, { world: "sea" }); if (door) hud.append(door); S?.setStory?.(d.story?.done || [], 0, outfit("sea", d.story?.wearing).colour);
  const a = d.arena;
  if (a?.open) add(hud, el("aside", { class: "signal" }, el("strong", {}, a.open.started ? "Your sounding is half done" : "Take a sounding first"), el("p", {}, a.open.from_teacher ? "Your teacher has asked for a new sounding." : "It finds the right depth for you to start."), btn(a.open.started ? "Continue" : "Start", () => app.go("placement"), "small")));
  else if (a?.results && a.new_results) add(hud, el("aside", { class: "signal" }, el("strong", {}, "Your sounding is in"), btn("Read it", () => app.go("placement-results"), "small")));
  else { const n = duelNote(app, btn, "signal"); if (n) hud.append(n); }
}

// ------------------------------------------------------------------ expeditions, places and skills
function explore(app, arg) {
  if (PLACES[arg]) return zone(app, arg);
  const subj = arg === "language" ? "language" : arg === "math" ? "math" : null, groups = [...groupByStrand(app.data.skills)].filter(([, l]) => !subj || l[0].subject === subj);
  const lang = subj === "language"; show(app, "chart", lang ? { pos: [-2, 24, 20], at: [0, -26, -46], fov: 52 } : { pos: [0, 27, 16], at: [0, -24, -42], fov: 52 });
  add(hud, el("header", { class: "head" }, homeBtn(app), el("h1", {}, lang ? "Language expedition" : subj ? "Math expedition" : "The whole trench")), S ? null : el("div", { class: "plain-list" }));
  for (const [k, l] of groups) {
    const p = PLACES[k] || { name: l[0].strand, about: "" }, g = groupStage(l);
    const b = el("button", { class: `place g${g}`, type: "button", onclick: () => { sound.play("ping"); zone(app, k); } }, growth(g), el("strong", {}, p.name), el("span", {}, p.about), l.some((s) => s.review_due) ? el("em", {}, "Something here needs a second look") : null);
    if (S?.zones[k]) tag(S.zones[k].at, b, { dy: 4, ay: 1, clamp: [150, 14, 100, 14] }); else (hud.querySelector(".plain-list") || hud).append(b);
  }
  add(hud, el("footer", { class: "foot" }, btn(lang ? "Dive anywhere in Language" : subj ? "Dive anywhere in Math" : "Dive anywhere", () => dive(app, { mode: "keep", subject: subj || undefined }), "primary")));
}
function zoneView(k, near = 1) { const z = S?.zones[k]; if (!z) return null; const s = -Math.sign(z.x); return { pos: [z.x + s * 8 * near, z.y + 3.1 * near, z.z + 10 * near], at: [z.x - s * 0.5, z.y + 2.2, z.z - 2], fov: 46 }; }
function zone(app, k) {
  const l = listOf(app, k), p = PLACES[k]; show(app, "zone", zoneView(k), { shift: S && !S.narrow ? [0.17, 0] : [0, 0] });
  add(hud, el("section", { class: "sea-chart" }, el("div", { class: "head" }, btn("Back to the chart", () => app.go("explore", k[0] === "L" ? "language" : "math"), "ghost small back"), el("h1", {}, p.name), el("p", {}, p.about)),
    el("ul", { class: "finds" }, ...l.map((s) => { const n = stageOf(s); return el("li", {}, el("button", { class: `find g${n}`, type: "button", onclick: () => { sound.play("ping"); dive(app, { mode: "skill", skill_id: s.id }, { skill: s }); } }, growth(n), el("strong", {}, s.title), el("span", {}, s.review_due ? "Needs a second look" : GROWTH[n]))); })),
    btn("Dive here", () => { const s = likelyNext(l); if (s) dive(app, { mode: "skill", skill_id: s.id }, { skill: s }); }, "primary")));
}

// ------------------------------------------------------------------ the question screen
const helpBox = (kind, body) => el("div", { class: `sea-help h-${kind}` }, el("div", { class: "help-tab" }, { good: "Found it", help: "From the dive computer", info: "Check your answer" }[kind] || "Note"), body);
function sheet(headLeft, headRight) {
  const status = el("p", { class: "status", role: "status" }), host = el("div", { class: "q-host" }), box = el("main", { class: "sheet" }, el("div", { class: "bezel" }, headLeft, headRight), el("div", { class: "paper" }, status, host));
  return { status, host, box };
}
function frame(app, meta) {
  const id = app.screenId, placing = meta.kind === "placement", sk = meta.skill || app.data.skills.find((s) => s.id === meta.skill_id) || null, prog = el("div", { class: "lamps", role: "img", "aria-label": "How far through this dive you are" }), title = el("strong", {}, placing ? "Taking a sounding" : "Dive");
  let at = sk ? strandKey(sk) : null; const view = (k) => (k && zoneView(k, 1.15)) || S?.HOME;
  show(app, "ask", view(at), { dim: 0.5, blur: 0.4, ms: 2200 }); const q = sheet(el("div", {}, title, prog), btn(placing ? "Pause the sounding" : "Surface", () => app.go("home"), "ghost small")); hud.append(q.box);
  if (sk) title.textContent = PLACES[at]?.name || "Dive";
  return {
    host: q.host, labels: { check: "Check", hint: "Hint", next: "Next question", finish: "Finish the dive", submit: "Save my answer", notYet: "I haven't learned this yet" },
    alive: () => app.screenId === id && !!hud,
    status(t, err) { q.status.textContent = t || ""; if (err) q.host.append(btn("Back to the sub", () => app.go("home"))); },
    setProgress(done, total) { if (prog.childElementCount !== Math.min(total, 40)) { clear(prog); for (let i = 0; i < Math.min(total, 40); i++) prog.append(el("i")); } const n = prog.childElementCount; [...prog.children].forEach((c, i) => c.classList.toggle("on", i < Math.round((done * n) / Math.max(1, total)))); },
    setQuestion(p) { q.status.textContent = ""; clear(q.host).append(p); q.box.querySelector(".paper").scrollTop = 0; if (innerWidth < 700) scrollTo(0, 0); },
    questionHeader: (x) => el("div", { class: "q-skill" }, x.skill_title),
    onSkill(x) { const s = app.data.skills.find((y) => y.title === x.skill_title); if (!s) return; const k = strandKey(s); title.textContent = PLACES[k]?.name || "Dive"; if (k !== at) { at = k; if (S) S.glide(view(k), 2600); } },
    help: helpBox,
    effect(kind) {
      if (kind === "correct") { sound.play("ping"); const z = S?.zones[at]; S?.ping(z?.at); if (S) { S.tune({ dim: 0.18 }, 350); setTimeout(() => app.screenId === id && S?.tune({ dim: 0.5 }, 1500), 900); if (z) { const n = groupStage(listOf(app, at)); S.setZone(at, Math.min(3, n + 1), 1); setTimeout(() => S?.setZone(at, n, 1), 2600); } } q.box.classList.remove("lit"); void q.box.offsetWidth; q.box.classList.add("lit"); }
      else if (kind === "saved" || kind === "hint") sound.play("clunk");
    },
  };
}
function roundDone(app, f, { again }) {
  sound.play("whale"); S?.tune({ dim: 0, focusBlur: 0, exposure: BASE_EXPOSURE * 1.6 }, 1600); if (S) S.speed = 1; clear(tags); hud.className = "sea-hud s-done";
  clear(hud).append(el("section", { class: "console done" }, el("div", { class: "next" }, el("h1", {}, "The light reaches a little further"), el("p", {}, "Every question you finished helps this place come alive.")), el("div", { class: "row" }, btn("Dive again", again, "primary"), btn("Back to the sub", () => app.go("home"), "ghost")))); hud.querySelector(".primary").focus();
}

// ------------------------------------------------------------------ the sounding (placement check)
function placementIntro(app) {
  const a = app.data.arena?.open; show(app, "card", S && { pos: [5.5, 3.4, 9.5], at: [3.4, -5, -12], fov: 46 }, { dim: 0.35, blur: 0.15 });
  add(hud, el("section", { class: "sea-card" }, el("h1", {}, "Take a sounding"), el("p", {}, a?.from_teacher ? "Your teacher has asked for a new sounding." : "Before a dive, a sub measures the water below. These questions find the right depth for you to start each skill."),
    el("ul", {}, el("li", {}, "There are no hints, and you won't see if each answer is right. Just do your best."), el("li", {}, "If you haven't learned something yet, say so. That's perfectly fine."), el("li", {}, "It takes about one class period. You can stop and come back: your place is kept.")),
    el("div", { class: "row" }, btn(a?.started ? "Continue" : "Start the sounding", () => app.go("placement-run"), "primary"), btn("Later", () => app.go("home"), "ghost"))));
}
function placementResults(app, res, done) {
  show(app, "card", S && { pos: [0, 16, 20], at: [0, -22, -46], fov: 50 }, { dim: 0.3, blur: 0.15 }); const list = (x, none) => (x?.length ? el("ul", {}, ...x.map((s) => el("li", {}, s.title))) : el("p", {}, none));
  add(hud, el("section", { class: "sea-card wide" }, el("h1", {}, done ? "Sounding complete" : "Your sounding"), done ? el("p", {}, "Your dives now start at the right place for each skill.") : null, el("div", { class: "two" }, el("div", {}, el("h2", {}, "Strong water"), list(res?.strong, "Keep going: these will grow.")), el("div", {}, el("h2", {}, "Worth exploring next"), list(res?.work_on, "Nothing here right now. Great work!"))),
    el("div", { class: "row" }, btn("Dive", () => dive(app, { mode: "keep" }), "primary"), btn("Back to the sub", () => app.go("home"), "ghost"))));
}

// ------------------------------------------------------------------ contests between two subs
const DUEL = { pos: [1.6, 1.4, 12.5], at: [2.2, -1.6, -4], fov: 46 };
function battleMenu(app) {
  const on = app.data.battles?.classmates; show(app, "card", S && DUEL, { dim: 0.2 }); S?.showOther(true, 1);
  add(hud, el("section", { class: "sea-card wide low" }, homeBtn(app), el("h1", {}, "Two subs, one trench"), el("p", {}, "Each round, both pilots answer a question picked for them. A right answer on the first try, with no hint, lights one of your beacons. First to light five wins."),
    el("ul", {}, el("li", {}, "Three in a row charges a flare: your next beacon counts twice."), el("li", {}, "Silt cloud: once per contest, use it before you answer to block the other sub's beacon that round."), on ? el("li", {}, "Live battle: you and a classmate play at the same moment. You both need to press the button.") : null, on ? el("li", {}, "Pick a classmate: type their student number. You each answer five in your own time.") : null),
    el("div", { class: "row" }, btn("Against the computer", () => app.go("battle", "computer"), "primary"), on ? btn("Live battle", () => app.go("battle", "classmate")) : null, btn(on ? "Pick a classmate" : "Past battles", () => app.go("battle-lobby"), hasNews(app.data) ? "has-news" : ""))));
}
function battleLobby(app) {
  show(app, "card", S && DUEL, { dim: 0.3 }); S?.showOther(true, 1);
  add(hud, el("section", { class: "sea-card wide low lobby" }, btn("Back", () => app.go("battle-menu"), "ghost small back"), el("h1", {}, app.data.battles?.classmates ? "Pick a classmate" : "Past battles"), lobbyBody(app, btn)));
}
function battleScreen(app, turns) {
  const id = app.screenId; let onLeave = () => {}, onShield = () => {}, onMsg = () => {}; show(app, "duel", S && DUEL, { dim: 0.25 }); if (turns) hud.classList.add("turns"); S?.showOther(true, 1); const V = S?.pos.constructor;
  const crew = (c) => el("div", { class: `crew ${c}` }, el("strong", {}), el("div", { class: "five", role: "img" }), el("p", { class: "say" })), me = crew("me"), them = crew("them"), round = el("strong", {}, "Contest"), flare = el("span", { class: "flare" }, "Flare"), silt = el("button", { class: "w-btn small sh", type: "button", onclick: () => onShield() }, "Silt cloud"), wait = el("p", { class: "status hidden", role: "status" }, "Waiting for the other sub…");
  const q = sheet(el("div", {}, round, flare), el("div", { class: "row" }, silt, el("button", { class: "w-btn ghost small", type: "button", onclick: () => onLeave() }, "Leave"))); q.box.querySelector(".paper").append(wait);
  add(hud, el("div", { class: "crews" }, me, them), q.box, el("div", { class: "says", role: "group", "aria-label": "Send a message" }, ...MESSAGES.map((m, i) => el("button", { type: "button", onclick: () => onMsg(i) }, m))));
  const five = (c, n) => { const b = c.querySelector(".five"); clear(b); for (let i = 0; i < 5; i++) b.append(el("i", { class: i < n ? "on" : "" })); b.setAttribute("aria-label", `${n} of 5 beacons lit`); }; five(me, 0); five(them, 0);
  const flash = (c, r) => { if (r.result !== "hit") return; c.classList.add(r.blocked ? "blocked" : "hit"); if (S && !r.blocked) S.ping(c === me ? S.sub.position : new V().copy(S.sub.position).add(new V(-5.6, 0.3, -1.2))); sound.play(r.blocked ? "clunk" : "ping"); setTimeout(() => c.classList.remove("hit", "blocked"), 1100); };
  return {
    labels: { check: "Check", hint: "Hint", next: "Continue", finish: "Continue", submit: "Check", notYet: "" }, alive: () => app.screenId === id && !!hud,
    setQuestion(p) { q.status.textContent = ""; clear(q.host).append(p); }, questionHeader: (x) => el("div", { class: "q-skill" }, x.skill_title), help: helpBox, effect() {}, setProgress() {}, status(t) { q.status.textContent = t || ""; },
    put(n) { q.status.textContent = ""; clear(q.host).append(n); }, onLeave(f) { onLeave = f; }, onShield(f) { onShield = f; }, onMessage(f) { onMsg = f; },
    notice(t, fatal) { q.status.textContent = t; if (fatal) q.host.append(btn("Back to contests", () => app.go("battle-menu"))); },
    searching(on) { clear(q.host); if (on) q.host.append(el("p", {}, "Listening for a classmate's sub. They need to press “Live battle” too.")); them.classList.toggle("away", on); }, waiting(on) { wait.classList.toggle("hidden", !on); },
    render(st) {
      const v = st.view; if (!v) return; me.querySelector("strong").textContent = v.me.name || callSign("sea", v.me.sign); them.querySelector("strong").textContent = (v.them.name || callSign("sea", v.them.sign)) + (st.kind === "computer" ? " (computer)" : ""); five(me, v.me.progress); five(them, v.them.progress);
      round.textContent = v.title || `Round ${v.round}${v.round_ms_left !== null && !v.winner ? `, ${Math.ceil(v.round_ms_left / 1000)} seconds left` : ""}`; silt.disabled = v.me.shield_used || v.me.answered; silt.textContent = v.me.shield_up ? "Silt is up" : v.me.shield_used ? "Silt used" : "Silt cloud"; flare.classList.toggle("on", v.me.streak >= 2); flare.textContent = v.me.streak >= 2 ? "Flare ready" : "";
      for (const [c, mine] of [[me, true], [them, false]]) { const m = [...v.msgs].reverse().find((x) => !!x.mine === mine); c.querySelector(".say").textContent = m ? MESSAGES[m.code] || "" : ""; }
    },
    roundResult(r) { flash(me, r.me); setTimeout(() => flash(them, r.them), 650); },
    finish(v, again) { const won = v.winner === "me", draw = v.winner === "draw"; sound.play(won ? "whale" : "clunk"); silt.disabled = true; clear(q.host).append(el("div", { class: "result" }, el("h2", {}, won ? "Your beacons light the trench" : draw ? "Both subs light it together" : "The other sub got there first"), el("p", {}, v.forfeit === "them" ? "The other pilot had to leave." : won ? "Well piloted." : draw ? "You were perfectly matched." : "Every question you answered still counts as practice."), el("div", { class: "row" }, btn("Go again", again, "primary"), btn("Back to contests", () => app.go("battle-menu"), "ghost")))); },
  };
}

// ------------------------------------------------------------------ refit (rewards), station (class goal), cabin (me)
const emblem = (g) => (g ? el("span", { class: "emblem", html: `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${GLYPHS[g]}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>` }) : null);
function rewards(app) {
  const rw = app.data.rewards || { unlocked: 0, toward: 0, look: 0 }, R = REWARDS.sea; let cos = structuredClone(app.data.cosmetics || {}); cos.sea ||= {};
  show(app, "refit", S && { pos: [0.4, 1.2, 7.5], at: [4.8, 0, 0.9], fov: 40 }, { shift: S && !S.narrow ? [-0.15, 0] : [0, 0] }); const mark = el("div", { class: "mark" }), draw = () => { S?.setSub({ paint: worn("sea", cos, "a").color, lampColor: worn("sea", cos, "b").color, look: rw.look }); clear(mark); const e = emblem(worn("sea", cos, "c").glyph); if (e) mark.append(e); }; if (S) tag(S.sub.position, mark, { dy: 0.05 });
  const panel = el("section", { class: "sea-chart refit" }, el("div", { class: "head" }, homeBtn(app), el("h1", {}, R.looks[rw.look] || R.looks[0]), el("p", {}, "Finishing questions brings new parts aboard, right or wrong.")), rw.unlocked < 12 ? el("div", { class: "gauge", role: "img", "aria-label": "Progress toward the next part" }, el("i", { style: `width:${Math.max(3, Math.round(rw.toward * 100))}%` })) : null);
  for (const c of ["a", "b", "c"]) {
    const row = el("div", { class: "parts", role: "radiogroup", "aria-label": R.cats[c] });
    for (const k of [0, ...Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => CATEGORY_OF(n) === c)]) {
      const it = k ? R.items[k] : R.base[c], locked = k > rw.unlocked, b = el("button", { class: "part", type: "button", role: "radio", disabled: locked, "aria-checked": String((cos.sea[c] ?? 0) === k), "aria-label": locked ? "Not aboard yet" : it.name }, el("i", { style: it.color && !locked ? `background:${it.color}` : "" }, !locked && it.glyph ? emblem(it.glyph) : null), el("span", {}, locked ? "Not yet" : it.name));
      b.addEventListener("click", async () => { cos.sea[c] = k; row.querySelectorAll(".part").forEach((x) => x.setAttribute("aria-checked", String(x === b))); sound.play("clunk"); draw(); try { cos = structuredClone(await app.saveCosmetics(cos)); cos.sea ||= {}; } catch { /* stays for this visit */ } }); row.append(b);
    }
    add(panel, el("h2", {}, R.cats[c]), row);
  }
  hud.append(panel); draw();
}
function unlocked(app, n) { const it = REWARDS.sea.items[n]; if (!it || !root) return; sound.play("unlock"); const t = el("aside", { class: "signal toast", role: "status" }, el("strong", {}, "New part aboard"), el("p", {}, it.name), el("div", { class: "row" }, btn("See it", () => { t.remove(); app.go("rewards"); }, "small"), btn("Later", () => t.remove(), "ghost small"))); root.append(t); setTimeout(() => t.remove(), 12000); }
function goal(app) {
  const g = app.data.class_goal || { stage: 0, fraction: 0, stages: 8 }, p = S?.stationAt, w = g.complete ? 1 : g.fraction * g.stages - Math.floor(g.fraction * g.stages); show(app, "goal", p && { pos: [p.x - 15, p.y + 7, p.z + 24], at: [p.x + 2, p.y + 3.5, p.z], fov: 44, via: [2, 6, -40] }, { ms: 3200 }); S?.setGoal(g.stage);
  add(hud, el("section", { class: "console" }, el("div", { class: "next" }, el("h1", {}, g.complete ? "The station is finished" : "Your class is building a station"), el("p", {}, g.complete ? "Your class built all of it together." : "Every question anyone in your class finishes helps build the next part."), g.complete ? null : el("div", { class: "gauge", role: "img", "aria-label": "Progress on the next part of the station" }, el("i", { style: `width:${Math.max(3, Math.round(w * 100))}%` }))), btn("Back to the sub", () => app.go("home"), "ghost")));
}
function me(app) {
  const p = app.prefs(), opt = (k, v, t) => { const b = el("button", { class: "w-btn small", type: "button", "aria-pressed": String(p[k] === v) }, t); b.addEventListener("click", () => { app.setPref(k, v); S?.kick(); me(app); }); return b; };
  show(app, "card", S && { pos: [8.3, 1.6, 8.6], at: [4.3, 0.1, -0.3], fov: 42 }, { dim: 0.35, blur: 0.1 });
  add(hud, el("section", { class: "sea-card" }, homeBtn(app), el("h1", {}, `Pilot ${app.data.number}`), el("h2", {}, "Motion"), el("div", { class: "row" }, opt("motion", "auto", "Match my device"), opt("motion", "reduce", "Less"), opt("motion", "full", "Full")), el("h2", {}, "Sound"), el("div", { class: "row" }, opt("sound", false, "Off"), opt("sound", true, "On")), el("hr"), el("p", {}, "Your practice is the same in every world."), el("div", { class: "row" }, btn("Change world", () => app.go("worlds")), btn("Log out", () => app.signOut(), "ghost")), el("p", {}, el("a", { class: "credits-link", href: "credits.html" }, "Credits"))));
}
function updated(app, quiet) { if (!root) return; look(app); if (S) { for (const [k, n] of Object.entries(stagesOf(app))) S.setZone(k, n, 1); S.setGoal(app.data.class_goal?.stage || 0); } if (!quiet && app.screen === "home") home(app); }
void pause;
function host(app, name) { if (name) show(app, name, name === "play" ? null : S?.HOME, { dim: name === "story" ? 0.55 : 0, blur: name === "story" ? 0.35 : 0 }); return { world: "sea", S, root, hud }; }
export default { host, enter, leave, home, explore, frame, roundDone, placementIntro, placementResults, battleMenu, battleLobby, battleScreen, rewards, goal, me, updated, unlocked };
