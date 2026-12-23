// Explorer's Field Journal: the student is a naturalist filling a journal on a wooden desk.
// Pages turn between sections (paper index tabs), skills are specimen plates that grow from pencil to watercolour,
// practice is recording an observation, hints are taped margin notes, battles are a friendly comparison of
// field journals, rewards are keepsakes for the journal, and the class charts an island together.
import { clear, el } from "../dom.js";
import {
  callSign, CATEGORY_OF, esc, groupByStrand, groupStage, islandShape, likelyNext, loadCss, MESSAGES, pause, REWARDS,
  reduceMotion, sound, stageOf, strandKey, svgNode, worn,
} from "./core.js";
import { specimenDefs, specimenFor, specimenSvg } from "./specimens.js";
import { artImg } from "./art.js";

const PLACES = {
  B: { name: "The Tidal Shell Beds", chapter: "Shells of Number" },
  C: { name: "The Fern Gully", chapter: "Ferns of Pattern" },
  D: { name: "Mushroom Hollow", chapter: "Fungi of Data" },
  E: { name: "Butterfly Meadow", chapter: "Wings of Shape and Space" },
  F: { name: "The Old Oak Grove", chapter: "Seeds of Money Matters" },
  LB2: { name: "Feather Ridge", chapter: "Feathers of Words" },
  LB3: { name: "The Poppy Fields", chapter: "Flowers of Sentences" },
};
const STAGE_WORDS = ["Not yet observed", "Pencil sketch", "Inked", "Painted"];

let book = null, L = null, R = null, tabs = {}, turnEl = null, lastTab = "home";

// ------------------------------------------------------------------ helpers

/** Appends children, skipping empty ones (so a condition can leave something out). */
function add(parent, ...kids) { parent.append(...kids.filter((k) => k !== null && k !== undefined && k !== false)); return parent; }

function specOf(app, skill) {
  const k = strandKey(skill);
  const list = app.data.skills.filter((s) => strandKey(s) === k);
  return specimenFor(skill, k, list.findIndex((s) => s.id === skill.id));
}
/** A specimen drawing; a finished (painted) specimen uses real artwork when the art plan has it. */
function specNode(kind, st, opts) {
  const code = () => svgNode(specimenSvg(kind, st, opts));
  if (st === 3) { const img = artImg(`journal.specimen.${kind}`, { alt: opts.label || "", cls: "spec st3 art", fallback: code }); if (img) { img.width = img.height = opts.size || 100; return img; } }
  return code();
}
function plateNo(app, skill) { return app.data.skills.findIndex((s) => s.id === skill.id) + 1; }

function plate(app, skill, onClick, small = false) {
  const sp = specOf(app, skill), st = stageOf(skill);
  const b = el("button", { class: `plate st${st} ${small ? "small" : ""}`, type: "button", "aria-label": `${skill.title}. ${STAGE_WORDS[st]}.` });
  b.append(specNode(sp.kind, st, { hue: sp.hue, size: small ? 64 : 96 }));
  b.append(el("span", { class: "pl-no" }, `Plate ${plateNo(app, skill)}`), el("span", { class: "pl-name" }, sp.name), el("span", { class: "pl-skill" }, skill.title));
  if (skill.review_due) b.append(el("span", { class: "pl-tag" }, "Look again"));
  if (onClick) b.addEventListener("click", onClick); else b.disabled = true;
  return b;
}

function stamp(text, onClick, cls = "") {
  const b = el("button", { class: `jr-stamp ${cls}`, type: "button" }, el("span", {}, text));
  if (onClick) b.addEventListener("click", () => { sound.play("stamp"); onClick(); });
  return b;
}

function tapedNote(cls, ...kids) { return el("div", { class: `jr-note ${cls || ""}` }, el("i", { class: "tape", "aria-hidden": "true" }), ...kids); }

function today() { return new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" }); }

function landscape(strand) {
  // A small ink sketch of the place for today's expedition.
  const motif = {
    B: `<path d="M150 98q20 -6 40 0" stroke-dasharray="3 3"/><path d="M0 100q60 -10 120 -2t140 -4" /><path d="M160 92a6 5 0 1 1 10 0" />`,
    C: `<path d="M90 100C96 80 100 60 96 40M96 70q-10 -2 -16 -8M96 60q10 -2 16 -8M96 50q-8 -2 -12 -6"/>`,
    D: `<path d="M150 100v-10M140 90a10 7 0 0 1 20 0z M110 100v-6M104 94a6 4 0 0 1 12 0z"/>`,
    E: `<path d="M120 50c-8 -10 -20 -6 -16 2c4 6 12 4 16 -2c4 6 12 8 16 2c4 -8 -8 -12 -16 -2"/>`,
    F: `<path d="M150 100V60M150 64c-20 -4 -26 -24 -6 -28c4 -16 26 -14 26 0c16 2 14 24 -4 26"/>`,
    LB2: `<path d="M40 40l100 -14M150 30c-10 4 -14 10 -12 16"/>`,
    LB3: `<path d="M120 100v-14M114 84a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M146 100v-10M141 88a5 5 0 1 0 10 0a5 5 0 1 0 -10 0"/>`,
  }[strand] || "";
  return `<svg class="jr-land" viewBox="0 0 260 120" role="img" aria-label="Sketch of ${esc(PLACES[strand]?.name || "the field")}"><g fill="none" stroke="#2b2118" stroke-width="1.1" stroke-linecap="round" filter="url(#jr-pencil)">
    <path d="M0 80C30 60 60 58 90 70S150 52 190 62 240 58 260 66"/><path d="M0 92C40 84 90 88 130 86S220 80 260 88" opacity=".6"/>
    <path d="M20 72l8 -18 8 18M30 70l6 -14 6 14M210 64l7 -16 7 16"/><path d="M200 66l-14 10h28z M200 66v10"/>
    <path d="M60 110C80 100 100 98 130 104" stroke-dasharray="2 4"/>${motif}
    <path d="M230 20a10 10 0 1 0 0.1 0" opacity=".5"/><path d="M40 24q6 -4 12 0M52 24q6 -4 12 0" opacity=".6"/></g>
    <g filter="url(#jr-water)" opacity=".28"><path d="M0 80C30 60 60 58 90 70S150 52 190 62 240 58 260 66V120H0Z" fill="#69734b"/><path d="M0 0H260V60C200 50 120 50 0 70Z" fill="#9db4c8"/></g></svg>`;
}

// ------------------------------------------------------------------ the book

async function enter(app, root) {
  await loadCss("journal");
  document.body.className = "w-journal-body";
  clear(root);
  const defs = svgNode(specimenDefs());
  const desk = el("div", { class: "jr-desk", "aria-hidden": "true" });
  desk.innerHTML = `
    <svg class="prop pencil" viewBox="0 0 300 24"><path d="M0 12l26-10h240v20H26z" fill="#d9a441" stroke="#5a3b1a"/><path d="M0 12l26-10v20z" fill="#e9cfa0" stroke="#5a3b1a"/><path d="M0 12l8-3v6z" fill="#2b2118"/><rect x="266" y="2" width="20" height="20" fill="#b9b9b9" stroke="#555"/><rect x="286" y="2" width="14" height="20" rx="3" fill="#d27a8a"/><path d="M40 8h220M40 16h220" stroke="#b7852f" stroke-width="1"/></svg>
    <svg class="prop glass" viewBox="0 0 160 160"><circle cx="60" cy="60" r="46" fill="rgba(220,235,240,.25)" stroke="#6b4a2e" stroke-width="10"/><circle cx="60" cy="60" r="40" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="2"/><path d="M94 94l50 50" stroke="#3d2616" stroke-width="16" stroke-linecap="round"/><path d="M42 40q10 -8 22 -6" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/></svg>
    <svg class="prop leafp" viewBox="0 0 120 160"><path d="M60 150C40 120 10 100 20 60C30 30 50 14 60 6C70 14 92 30 100 60C110 100 80 120 60 150Z" fill="#a0723a" opacity=".85"/><path d="M60 156V20M60 100L34 74M60 80L88 54M60 60L38 42" stroke="#6b4a24" fill="none"/></svg>
    <svg class="prop mapp" viewBox="0 0 200 140"><path d="M10 20l60-12 60 12 60-12v112l-60 12-60-12-60 12z" fill="#e8dbb8" stroke="#9c8660"/><path d="M70 8v112M130 20v112" stroke="#b9a57e"/><path d="M30 80c20-30 50-10 70-30s50 0 70-20" fill="none" stroke="#8e3b2a" stroke-dasharray="4 4"/></svg>`;
  L = el("section", { class: "page left", "aria-label": "Left page" });
  R = el("section", { class: "page right", "aria-label": "Right page" });
  turnEl = el("div", { class: "jr-turn", "aria-hidden": "true" });
  const nav = el("nav", { class: "jr-tabs", "aria-label": "Journal sections" });
  tabs = {};
  const items = [["home", "Journal"], ["explore", "Practise"], ["battle", "Arena"], ["rewards", "Collection"], ["goal", "Expedition"], ["me", "Me"]];
  items.forEach(([k, label], i) => {
    const b = el("button", { class: `jr-tab t${i}`, type: "button" }, label);
    b.addEventListener("click", () => app.go(k === "battle" ? "battle-menu" : k));
    tabs[k] = b; nav.append(b);
  });
  book = el("div", { class: "jr-book" }, el("div", { class: "jr-spread", id: "app", tabindex: "-1" }, L, R, turnEl), nav);
  root.append(defs, el("div", { class: "w-journal" }, desk, book));
  applyLook(app);
  sound.ambience("journal");
}

function applyLook(app) {
  if (!book) return;
  const c = app.data.cosmetics || {};
  const cover = worn("journal", c, "a"), tape = worn("journal", c, "b");
  book.className = `jr-book look${app.data.rewards?.look ?? 0} ${cover.gilt ? "gilt" : ""}`;
  book.style.setProperty("--cover", cover.color);
  book.style.setProperty("--tape", tape.color);
  book.dataset.tape = tape.pattern || "plain";
}

function leave() { sound.stop(); book = null; }

/** Turns the page, then draws the new section. */
async function turn(app, tab, draw) {
  for (const [k, b] of Object.entries(tabs)) { if (k === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }
  const id = app.screenId;
  const changing = lastTab !== tab;
  lastTab = tab;
  if (changing && !reduceMotion() && L.childElementCount) {
    sound.play("page");
    turnEl.classList.remove("go"); void turnEl.offsetWidth; turnEl.classList.add("go");
    await pause(300);
  }
  if (app.screenId !== id) return { alive: () => false };
  document.querySelectorAll(".jr-sheet").forEach((x) => x.remove());
  clear(L); clear(R);
  L.className = "page left"; R.className = "page right";
  draw();
  window.scrollTo(0, 0);
  return { alive: () => app.screenId === id };
}

// ------------------------------------------------------------------ journal (home)

function home(app) {
  const d = app.data;
  turn(app, "home", () => {
    const next = likelyNext(d.skills);
    const strand = next ? strandKey(next) : "B";
    const days = Math.round((d.goal ?? 0) * 10);
    const record = el("div", { class: "record", role: "img", "aria-label": d.goal >= 1 ? "This week's field days are complete" : "This week's field days so far" },
      ...Array.from({ length: 10 }, (_, i) => el("i", { class: i < days ? "on" : "" })));
    add(L, 
      el("div", { class: "hand date" }, today()),
      el("div", { class: "typed" }, `Field journal · Explorer No. ${d.number}`),
      el("h1", {}, "Today's expedition"),
      el("h2", { class: "place" }, PLACES[strand]?.name || "The field"),
      svgNode(landscape(strand)),
      el("p", {}, next ? `Planned observation: ${next.title}. The journal will choose your next observations as you go.` : "Choose any specimen to observe."),
      el("div", { class: "typed small" }, "This week's field days"), record,
      d.goal >= 1 ? el("p", { class: "hand" }, "A full week in the field. Splendid work!") : null,
      el("div", { class: "stamp-row" }, stamp("Set out", () => app.go("practice", { opts: { mode: "keep" }, meta: {} }))),
    );
    if (d.arena?.open) add(L, tapedNote("survey", el("strong", {}, d.arena.open.started ? "Your first survey is half done" : "Before you set out: a first survey"), el("p", {}, d.arena.open.from_teacher ? "Your teacher has asked for a new survey." : "A short survey finds the right place for you to start."), el("button", { class: "w-btn small", type: "button", onclick: () => app.go("placement") }, d.arena.open.started ? "Continue the survey" : "Begin the survey")));
    if (d.arena?.results && d.arena.new_results) add(L, tapedNote("", el("strong", {}, "Survey results are in"), el("button", { class: "w-btn small", type: "button", onclick: () => app.go("placement-results") }, "Read them")));
    // right page: discoveries
    const order = [...d.skills].sort((a, b) => stageOf(b) - stageOf(a) || (b.review_due ? 1 : 0) - (a.review_due ? 1 : 0));
    const pick = order.slice(0, 6);
    const grid = el("div", { class: "plates" }, ...pick.map((s) => plate(app, s, () => app.go("practice", { opts: { mode: "skill", skill_id: s.id }, meta: { skill: s } }))));
    add(R, el("h1", {}, "Discoveries"), el("p", { class: "hand" }, "Each skill is a specimen. Practise it and its drawing grows from pencil to ink to full colour."), grid,
      el("button", { class: "link", type: "button", onclick: () => app.go("explore") }, "Open the whole collection →"),
      tapedNote("small", el("strong", {}, "Class expedition"), el("p", {}, d.class_goal?.complete ? "Your class has charted the whole island!" : "Your class is charting an unknown island together."), el("button", { class: "w-btn small ghost", type: "button", onclick: () => app.go("goal") }, "See the map")));
    if (d.skills.some((s) => s.review_due)) add(R, el("p", { class: "hand red" }, "Some specimens need a second look. They'll come up when you set out."));
  });
}

// ------------------------------------------------------------------ practise (the collection by chapter)

function explore(app, arg) {
  const groups = groupByStrand(app.data.skills);
  const strand = arg?.strand && groups.has(arg.strand) ? arg.strand : (arg?.subject === "language" ? "LB2" : [...groups.keys()][0]);
  turn(app, "explore", () => {
    const index = el("ol", { class: "index" });
    for (const subject of ["math", "language"]) {
      index.append(el("li", { class: "subject" }, subject === "math" ? "Mathematics" : "Language"));
      for (const [k, list] of groups) {
        if ((list[0].subject) !== subject) continue;
        const b = el("button", { class: "chapter", type: "button", "aria-current": k === strand ? "true" : undefined },
          el("span", {}, PLACES[k]?.chapter || k), el("small", {}, list[0].strand.replace(/^[A-Z]\d?\.\s*/, "")),
          el("span", { class: `dots s${groupStage(list)}`, "aria-hidden": "true" }, el("i"), el("i"), el("i")));
        b.addEventListener("click", () => app.go("explore", { strand: k }));
        index.append(el("li", {}, b));
      }
    }
    add(L, el("div", { class: "typed" }, "Index of specimens"), el("h1", {}, "Practise"), index,
      el("div", { class: "stamp-row" },
        stamp("Set out: maths", () => app.go("practice", { opts: { mode: "keep", subject: "math" }, meta: { subject: "math" } }), "small"),
        stamp("Set out: language", () => app.go("practice", { opts: { mode: "keep", subject: "language" }, meta: { subject: "language" } }), "small")));
    const list = groups.get(strand) || [];
    add(R, el("div", { class: "typed" }, PLACES[strand]?.name || ""), el("h1", {}, PLACES[strand]?.chapter || "Specimens"),
      el("div", { class: "plates" }, ...list.map((s) => plate(app, s, () => app.go("practice", { opts: { mode: "skill", skill_id: s.id }, meta: { skill: s } })))));
  });
}

// ------------------------------------------------------------------ recording an observation (the question frame)

function helpNote(kind, body) {
  const label = kind === "good" ? "Recorded" : kind === "info" ? "Note" : "Field note";
  const n = tapedNote(`help ${kind}`, el("div", { class: "hand label" }, label), body);
  if (kind === "help") sound.play("pencil");
  return n;
}

function makeFrame(app, meta) {
  let alive = true;
  const id = app.screenId;
  const placement = meta.kind === "placement";
  const skill = meta.skill || (meta.skill_id && app.data.skills.find((s) => s.id === meta.skill_id)) || null;
  const host = el("div", { class: "q-host" });
  const statusEl = el("p", { class: "hand status", role: "status" });
  const record = el("div", { class: "record", role: "img", "aria-label": "Observations recorded this outing" });
  const specBox = el("div", { class: "spec-box" });
  const title = el("h2", { class: "place" });
  const stampFx = el("div", { class: "stamp-fx", "aria-hidden": "true" }, "Observed");
  const drawSpec = (sk) => {
    if (!sk) return;
    const sp = specOf(app, sk), st = stageOf(sk);
    clear(specBox).append(specNode(sp.kind, st, { hue: sp.hue, size: 180, label: sp.name }), el("div", { class: "pl-no" }, `Plate ${plateNo(app, sk)} · ${sp.name}`), el("div", { class: "hand" }, STAGE_WORDS[st]));
    title.textContent = PLACES[strandKey(sk)]?.name || "";
  };
  turn(app, placement ? "home" : "explore", () => {
    L.classList.add("obs-left"); R.classList.add("obs-right");
    add(L, el("div", { class: "typed" }, placement ? "First survey" : "Field observation"), el("h1", {}, placement ? "Mapping what you know" : "Recording a discovery"), title, specBox,
      el("div", { class: "typed small" }, placement ? "Survey progress" : "Observations this outing"), record,
      placement ? el("p", { class: "hand" }, "No notes during the survey. Do your best, and say so if you haven't learned something yet.") : null,
      el("button", { class: "link", type: "button", onclick: () => app.go("home") }, placement ? "Pause the survey" : "Close the journal page"));
    add(R, statusEl, host, stampFx);
    drawSpec(skill);
  }).then((t) => { alive = t.alive(); });
  return {
    labels: { check: "Record observation", hint: "Field note", next: "Next observation", finish: "Finish", submit: "Record", notYet: "I haven't learned this yet" },
    alive: () => alive !== false && app.screenId === id,
    status(t, err) { statusEl.textContent = t || ""; if (err) host.append(el("button", { class: "w-btn", type: "button", onclick: () => app.go("home") }, "Back to the journal")); },
    setProgress(done, total) {
      if (record.childElementCount !== total) { clear(record); for (let i = 0; i < Math.min(total, 40); i++) record.append(el("i")); }
      [...record.children].forEach((c, i) => c.classList.toggle("on", i < Math.round(done * record.childElementCount / Math.max(1, total))));
    },
    setQuestion(p) { statusEl.textContent = ""; clear(host).append(p); },
    questionHeader(q) { return el("div", { class: "typed q-skill" }, `${placement ? "Survey" : "Observation"}: ${q.skill_title}`); },
    onSkill(q) { const sk = app.data.skills.find((s) => s.title === q.skill_title); if (sk) drawSpec(sk); },
    help: helpNote,
    effect(kind) {
      if (kind === "correct") {
        sound.play("stamp");
        stampFx.classList.remove("go"); void stampFx.offsetWidth; stampFx.classList.add("go");
        specBox.classList.remove("bloom"); void specBox.offsetWidth; specBox.classList.add("bloom");
      } else if (kind === "miss") {
        sound.play("pencil");
        const a = R.querySelector(".answer-area"); if (a) { a.classList.remove("circled"); void a.offsetWidth; a.classList.add("circled"); }
      } else if (kind === "saved") sound.play("pencil");
    },
  };
}

function roundDone(app, frame, { again }) {
  sound.play("stamp");
  clear(R).append(el("div", { class: "typed" }, "Field log"), el("h1", {}, "Observations recorded"),
    el("p", {}, "Another page filled. Your specimens grow a little more each time you return."),
    el("div", { class: "big-stamp", "aria-hidden": "true" }, "Recorded"),
    el("div", { class: "stamp-row" }, stamp("Set out again", again), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Back to the journal")));
  R.querySelector(".jr-stamp")?.focus();
}

// ------------------------------------------------------------------ first survey (placement check)

function placementIntro(app) {
  const a = app.data.arena?.open;
  turn(app, "home", () => {
    add(L, el("div", { class: "typed" }, "Before you set out"), el("h1", {}, "A first survey"), svgNode(landscape("C")),
      el("p", {}, a?.from_teacher ? "Your teacher has asked for a new survey." : "Every good naturalist surveys the land first. This short survey finds the best place for you to start each skill."));
    add(R, el("h2", {}, "How the survey works"),
      el("ul", { class: "hand-list" },
        el("li", {}, "No field notes (hints) during the survey, and you won't see if each answer is right. Just do your best."),
        el("li", {}, "If you haven't learned something yet, choose “I haven't learned this yet”. That's perfectly fine."),
        el("li", {}, "It takes about one class period. You can stop and come back: your place is kept.")),
      el("div", { class: "stamp-row" }, stamp(a?.started ? "Continue" : "Begin survey", () => app.go("placement-run")), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Later")));
  });
}

function placementResults(app, res, justFinished) {
  turn(app, "home", () => {
    const list = (items, empty) => items.length ? el("ul", { class: "hand-list" }, ...items.map((x) => el("li", {}, x.title))) : el("p", { class: "hand" }, empty);
    add(L, el("div", { class: "typed" }, "Survey notes"), el("h1", {}, justFinished ? "Survey complete!" : "Survey results"),
      justFinished ? el("p", {}, "Your practice now starts in the right place for each skill.") : null,
      el("h2", {}, "Skills you're strong in"), list(res.strong, "Keep going: these will grow!"));
    add(R, el("h2", {}, "Skills to work on"), list(res.work_on, "Nothing here right now. Great work!"),
      el("div", { class: "stamp-row" }, stamp("Set out", () => app.go("practice", { opts: { mode: "keep" }, meta: {} })), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("home") }, "Back to the journal")));
  });
}

// ------------------------------------------------------------------ arena: comparing field observations

function battleMenu(app) {
  const d = app.data;
  turn(app, "battle", () => {
    add(L, el("div", { class: "typed" }, "The Arena"), el("h1", {}, "Comparing field journals"),
      el("p", {}, "Two explorers each record observations. Every round you both answer a question at your own level, so it's a fair contest."),
      el("ul", { class: "hand-list" },
        el("li", {}, "Right on the first try, with no field note: you earn a stamp."),
        el("li", {}, "Three stamps in a row is a Rare Find: your next one counts twice."),
        el("li", {}, "Morning Fog: once per contest, use it before answering to stop the other explorer's stamp that round."),
        el("li", {}, "First to five stamps wins. Names are made up for each contest; nobody sees who you are.")));
    add(R, el("h2", {}, "Choose a contest"),
      el("div", { class: "contest" }, el("h3", {}, "Against the Society's examiner"), el("p", {}, "The computer, at about your level."), stamp("Begin", () => app.go("battle", "computer"), "small")),
      el("div", { class: `contest ${d.battles?.classmates ? "" : "off"}` }, el("h3", {}, "Against a classmate"),
        el("p", {}, d.battles?.classmates ? "Both of you choose this to be paired up." : "Your teacher hasn't opened classmate contests yet."),
        d.battles?.classmates ? stamp("Find a classmate", () => app.go("battle", "classmate"), "small") : null));
  });
}

function battleScreen(app) {
  const id = app.screenId;
  let leaveFn = () => {}, shieldFn = () => {}, msgFn = () => {};
  const mk = (who) => el("div", { class: `duel ${who}` }, el("div", { class: "typed sign" }), el("div", { class: "stamps", role: "img" }), el("div", { class: "hand quip" }));
  const mine = mk("me"), theirs = mk("them");
  const host = el("div", { class: "q-host" });
  const statusEl = el("p", { class: "hand status", role: "status" });
  const roundEl = el("div", { class: "typed" });
  const fog = el("button", { class: "w-btn ghost small", type: "button", onclick: () => shieldFn() }, "Morning Fog");
  const rare = el("span", { class: "rare" }, "Rare Find");
  const notes = el("div", { class: "notes" }, ...MESSAGES.map((m, i) => el("button", { type: "button", class: "hand msg", onclick: () => msgFn(i) }, m)));
  const waitEl = el("p", { class: "hand status hidden" }, "Waiting for the other explorer…");
  const sheet = el("div", { class: "jr-sheet" }, el("div", { class: "row between" }, roundEl, el("div", { class: "row" }, rare, fog)), statusEl, host, waitEl, notes);
  turn(app, "battle", () => {
    add(L, el("div", { class: "typed" }, "Your journal"), mine);
    add(R, el("div", { class: "typed" }, "The other journal"), theirs);
    book.after(sheet);
  });
  const stamps = (box, n, cls) => { clear(box); for (let i = 0; i < 5; i++) box.append(el("i", { class: i < n ? `on ${cls}` : "" })); box.setAttribute("aria-label", `${n} of 5 stamps`); };
  stamps(mine.querySelector(".stamps"), 0); stamps(theirs.querySelector(".stamps"), 0);
  const cleanup = () => sheet.remove();
  const alive = () => { const a = app.screenId === id; if (!a) cleanup(); return a; };
  return {
    labels: { check: "Record observation", hint: "Field note", next: "Continue", finish: "Continue", submit: "Record", notYet: "" },
    alive,
    setQuestion(p) { statusEl.textContent = ""; clear(host).append(p); },
    questionHeader(q) { return el("div", { class: "typed q-skill" }, q.skill_title); },
    help: helpNote,
    effect(kind) { if (kind === "correct") sound.play("stamp"); else if (kind === "miss") sound.play("pencil"); },
    setProgress() {}, status(t) { statusEl.textContent = t; },
    onLeave(fn) { leaveFn = fn; add(L, el("button", { class: "link", type: "button", onclick: () => leaveFn() }, "Leave the contest")); },
    onShield(fn) { shieldFn = fn; }, onMessage(fn) { msgFn = fn; },
    notice(t, fatal) { statusEl.textContent = t; if (fatal) host.append(el("button", { class: "w-btn", type: "button", onclick: () => app.go("battle-menu") }, "Back to the Arena")); },
    searching(on) { if (on) clear(host).append(el("p", { class: "hand" }, "Looking for another explorer… Your classmate needs to choose “Find a classmate” too.")); else clear(host); },
    waiting(on) { waitEl.classList.toggle("hidden", !on); },
    render(st) {
      const v = st.view; if (!v) return;
      mine.querySelector(".sign").textContent = callSign("journal", v.me.sign);
      theirs.querySelector(".sign").textContent = callSign("journal", v.them.sign) + (st.kind === "computer" ? " (examiner)" : "");
      stamps(mine.querySelector(".stamps"), v.me.progress, "mine");
      stamps(theirs.querySelector(".stamps"), v.them.progress, "theirs");
      roundEl.textContent = `Round ${v.round}${v.round_ms_left !== null && !v.winner ? ` · ${Math.ceil(v.round_ms_left / 1000)} s left` : ""}`;
      fog.disabled = v.me.shield_used || v.me.answered;
      fog.textContent = v.me.shield_up ? "Fog is rolling in" : v.me.shield_used ? "Fog used" : "Morning Fog";
      rare.classList.toggle("on", v.me.streak >= 2); rare.textContent = v.me.streak >= 2 ? "Rare Find ready" : "Rare Find";
      const lastMine = [...v.msgs].reverse().find((m) => m.mine), lastTheirs = [...v.msgs].reverse().find((m) => !m.mine);
      mine.querySelector(".quip").textContent = lastMine ? `“${MESSAGES[lastMine.code]}”` : "";
      theirs.querySelector(".quip").textContent = lastTheirs ? `“${MESSAGES[lastTheirs.code]}”` : "";
    },
    roundResult(last) {
      const flash = (box, r) => { if (r.result === "hit") { box.classList.add(r.blocked ? "fogged" : "stamped"); setTimeout(() => box.classList.remove("fogged", "stamped"), 900); } };
      flash(mine, last.me); setTimeout(() => flash(theirs, last.them), 400);
      if (last.me.result === "hit" && !last.me.blocked) sound.play("stamp");
    },
    finish(v, again) {
      const won = v.winner === "me", draw = v.winner === "draw";
      clear(host).append(el("div", { class: "result" },
        el("h2", {}, won ? "Your journal wins the day!" : draw ? "A perfect tie!" : "The other journal wins this time"),
        el("p", { class: "hand" }, v.forfeit === "them" ? "The other explorer had to leave." : won ? "Splendid observing." : draw ? "Two fine naturalists." : "Every observation still counts as practice. Another go?"),
        el("div", { class: "row" }, stamp("Another contest", again, "small"), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.go("battle-menu") }, "Back to the Arena"))));
      fog.disabled = true;
    },
  };
}

// ------------------------------------------------------------------ collection (rewards)

function journalPreview(app, cos) {
  const look = app.data.rewards?.look ?? 0;
  const cover = worn("journal", cos, "a"), tape = worn("journal", cos, "b"), st = worn("journal", cos, "c");
  const w = [120, 150, 170][look], h = [170, 200, 220][look];
  const glyph = { fern: `<path d="M0 18C2 6 0 -6 0 -18M0 8l-8 -6M0 0l8 -6M0 -8l-6 -5M0 -8l6 -5"/>`, owl: `<circle r="10"/><circle cx="-4" cy="-2" r="2.5"/><circle cx="4" cy="-2" r="2.5"/><path d="M-1 3l1 2 1 -2"/>`, compass: `<circle r="12"/><path d="M0 -12l3 12 -3 12 -3 -12z"/>`, seal: `<circle r="13"/><circle r="9"/><path d="M-5 0h10M0 -5v10"/>`, mark: `<path d="M-8 8l8 -16 8 16z"/>` }[st.glyph] || "";
  return `<svg class="jr-preview" viewBox="0 0 220 240" role="img" aria-label="Your journal: ${esc(REWARDS.journal.looks[look])} with ${esc(cover.name)}">
    <rect x="${110 - w / 2 + 6}" y="${126 - h / 2 + 8}" width="${w}" height="${h}" rx="8" fill="rgba(0,0,0,.25)"/>
    <rect x="${110 - w / 2}" y="${120 - h / 2}" width="${w}" height="${h}" rx="8" fill="${cover.color}" stroke="#1f150c" stroke-width="2"/>
    ${look >= 1 ? `<rect x="${110 - w / 2 + 7}" y="${120 - h / 2 + 7}" width="${w - 14}" height="${h - 14}" rx="5" fill="none" stroke="rgba(255,240,210,.45)" stroke-dasharray="4 3"/>` : `<rect x="${110 + w / 2 - 22}" y="${120 - h / 2}" width="8" height="${h}" fill="#1f150c" opacity=".7"/>`}
    ${cover.gilt ? `<rect x="${110 - w / 2 + 12}" y="${120 - h / 2 + 12}" width="${w - 24}" height="${h - 24}" rx="4" fill="none" stroke="#c9a14a" stroke-width="2"/>` : ""}
    ${look >= 2 ? `<path d="M${110 - 10} ${120 + h / 2} v30 l6 -8 6 8 v-30" fill="#8e3b2a"/><path d="M${110 + 4} ${120 + h / 2} v24 l5 -6 5 6 v-24" fill="#2f4a63"/>` : ""}
    <rect x="${110 - 34}" y="${120 - h / 2 - 8}" width="68" height="18" fill="${tape.color}" opacity=".9" transform="rotate(-4 110 ${120 - h / 2})"/>
    <g transform="translate(110 ${120 + 10})" fill="none" stroke="rgba(255,240,210,.85)" stroke-width="2">${glyph}</g>
    <text x="110" y="${120 - h / 2 + 46}" text-anchor="middle" font-family="IM Fell English, Georgia, serif" font-size="14" fill="rgba(255,240,210,.9)">Field Journal</text></svg>`;
}

function rewards(app) {
  const R_ = REWARDS.journal, rw = app.data.rewards;
  let cos = JSON.parse(JSON.stringify(app.data.cosmetics || {}));
  cos.journal = cos.journal || {};
  turn(app, "rewards", () => {
    const prev = el("div", { class: "preview" });
    const redraw = () => { clear(prev).append(svgNode(journalPreview(app, cos))); };
    redraw();
    add(L, el("div", { class: "typed" }, "Keepsakes"), el("h1", {}, `Your ${R_.looks[rw.look]}`), prev,
      el("p", { class: "hand" }, rw.look < 2 ? `Keep practising and your journal becomes an ${R_.looks[rw.look + 1]}.` : "The finest journal a naturalist could carry."),
      el("div", { class: "typed small" }, "Next keepsake"),
      el("div", { class: "inkbar", role: "img", "aria-label": rw.unlocked >= rw.total ? "Every keepsake collected" : "Progress toward the next keepsake" }, el("span", { style: `width:${Math.round(rw.toward * 100)}%` })));
    for (const cat of ["a", "b", "c"]) {
      const row = el("div", { class: "keeps", role: "radiogroup", "aria-label": R_.cats[cat] });
      const options = [0, ...Array.from({ length: 12 }, (_, i) => i + 1).filter((k) => CATEGORY_OF(k) === cat)];
      for (const k of options) {
        const item = k ? R_.items[k] : R_.base[cat];
        const locked = k > rw.unlocked;
        const b = el("button", { class: `keepsake ${locked ? "locked" : ""}`, type: "button", role: "radio", "aria-checked": String((cos.journal[cat] ?? 0) === k), disabled: locked },
          el("span", { class: "sw", style: item.color && !locked ? `background:${item.color}` : "" }, locked ? "?" : item.glyph ? "✦" : ""), el("span", {}, locked ? "Not found yet" : item.name));
        b.addEventListener("click", async () => {
          cos.journal[cat] = k; row.querySelectorAll(".keepsake").forEach((x) => x.setAttribute("aria-checked", "false")); b.setAttribute("aria-checked", "true");
          sound.play("stamp"); redraw();
          try { cos = await app.saveCosmetics(cos); cos.journal = cos.journal || {}; applyLook(app); } catch { /* kept for next time */ }
        });
        row.append(b);
      }
      add(L, el("div", { class: "typed small" }, R_.cats[cat]), row);
    }
    add(R, el("div", { class: "typed" }, "Specimen archive"), el("h1", {}, "Every plate"),
      el("div", { class: "plates archive" }, ...app.data.skills.map((s) => plate(app, s, () => app.go("practice", { opts: { mode: "skill", skill_id: s.id }, meta: { skill: s } }), true))));
  });
}

function unlocked(app, n) {
  const item = REWARDS.journal.items[n]; if (!item || !book) return;
  sound.play("unlock");
  const note = tapedNote("toast", el("strong", {}, "A new keepsake!"), el("p", {}, `${REWARDS.journal.cats[CATEGORY_OF(n)]}: ${item.name}`),
    el("div", { class: "row" }, el("button", { class: "w-btn small", type: "button", onclick: () => { note.remove(); app.go("rewards"); } }, "See it"), el("button", { class: "w-btn small ghost", type: "button", onclick: () => note.remove() }, "Later")));
  document.querySelector(".w-journal")?.append(note);
  setTimeout(() => note.remove(), 12000);
}

// ------------------------------------------------------------------ expedition (class goal)

function islandMap(stage, style) {
  const I = islandShape();
  const marks = ["a lighthouse", "a waterfall", "a forest", "a cave", "a lake", "a ridge", "a ruined camp", "the summit"];
  let s = `<svg class="island ${style}" viewBox="0 0 1000 660" role="img" aria-label="The class island, ${stage} of 8 regions charted"><defs><clipPath id="isl"><path d="${I.coast}"/></clipPath></defs>`;
  s += `<path d="${I.coast}" fill="none" stroke="#7d7262" stroke-width="2" stroke-dasharray="6 6" filter="url(#jr-pencil)"/>`;
  s += `<g clip-path="url(#isl)">`;
  I.regions.forEach((d, k) => {
    if (k >= stage) return;
    s += `<path d="${d}" fill="${["#9db07a", "#c9b88a", "#7fa08a", "#b5a27a", "#8fb0b8", "#a8b47a", "#c2a88a", "#93a87e"][k]}" opacity=".55" filter="url(#jr-water)"/>`;
  });
  s += `</g><path d="${I.coast}" fill="none" stroke="#2b2118" stroke-width="2.2" opacity="${stage ? 1 : 0}" clip-path="none"/>`;
  I.marks.forEach(([x, y], k) => {
    if (k >= stage) { s += `<text x="${x}" y="${y}" text-anchor="middle" font-family="Caveat, cursive" font-size="22" fill="#9a8e78">?</text>`; return; }
    s += `<g transform="translate(${x} ${y})" fill="none" stroke="#2b2118" stroke-width="1.6"><path d="M-14 10l14 -26 14 26z"/><circle cy="-2" r="3" fill="#8e3b2a"/></g><text x="${x}" y="${y + 34}" text-anchor="middle" font-family="Caveat, Bradley Hand, cursive" font-size="20" fill="#2b2118">${marks[k]}</text>`;
  });
  return s + `</svg>`;
}

function goal(app) {
  const g = app.data.class_goal || { stage: 0, fraction: 0, stages: 8 };
  turn(app, "goal", () => {
    L.classList.add("wide-map");
    const within = g.complete ? 1 : (g.fraction * g.stages) - Math.floor(g.fraction * g.stages);
    add(L, el("div", { class: "typed" }, "The class expedition"), el("h1", {}, "Charting the unknown island"), svgNode(islandMap(Math.min(8, g.stage), "journal")));
    add(R, el("h2", {}, g.complete ? "The whole island is charted!" : "Every observation helps"),
      el("p", {}, g.complete ? "Your class mapped every corner together. What a voyage!" : "Each question anyone in your class finishes helps chart the next part of the island."),
      g.complete ? null : el("div", { class: "typed small" }, "Next region"),
      g.complete ? null : el("div", { class: "inkbar", role: "img", "aria-label": "Progress toward charting the next region" }, el("span", { style: `width:${Math.max(3, Math.round(within * 100))}%` })));
  });
}

// ------------------------------------------------------------------ me

function me(app) {
  const p = app.prefs();
  turn(app, "me", () => {
    const opt = (name, value, label) => {
      const b = el("button", { class: "w-btn ghost small", type: "button", "aria-pressed": String(p[name] === value) }, label);
      b.addEventListener("click", () => { app.setPref(name, value); lastTab = "x"; me(app); });
      return b;
    };
    add(L, el("div", { class: "typed" }, `Explorer No. ${app.data.number}`), el("h1", {}, "About this journal"),
      el("p", {}, "You're keeping the Explorer's Field Journal. Your practice is the same in every world."),
      el("button", { class: "w-btn", type: "button", onclick: () => app.go("worlds") }, "Change world"));
    add(R, el("h2", {}, "Settings"),
      el("div", { class: "typed small" }, "Motion"), el("div", { class: "row" }, opt("motion", "auto", "Match my device"), opt("motion", "reduce", "Less motion"), opt("motion", "full", "Full motion")),
      el("div", { class: "typed small" }, "Sound"), el("div", { class: "row" }, opt("sound", false, "Off"), opt("sound", true, "On")),
      el("p", { class: "hand" }, "Sounds are soft: pages, pencils and stamps."),
      el("hr"), el("button", { class: "w-btn ghost", type: "button", onclick: () => app.signOut() }, "Log out"));
  });
}

function updated(app, quiet) { applyLook(app); if (!quiet && app.screen === "home") home(app); }

export default { enter, leave, home, explore, frame: makeFrame, roundDone, placementIntro, placementResults, battleMenu, battleScreen, rewards, goal, me, updated, unlocked };
