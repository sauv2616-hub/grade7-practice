// The Forester's Field Guide: subjects are expeditions, strands are habitats along the stream, skills are specimens that go from
// pencil to ink to paint. When a whole habitat is painted, its creature steps off the page and lives in the forest.
import { makeWorld } from "../engine/shell.js?v=202612252143";
import { groupStage, likelyNext, stageOf, strandKey } from "./core.js?v=202612252143";
import { el } from "../dom.js?v=202612252143";

const LEAD = { B: "mushroom", C: "fern", D: "butterfly", E: "snail", F: "acorn", LB2: "feather", LB3: "dragonfly" }, ALL = ["mushroom", "pinecone", "beetle", "leaf", "moth", "flower", "acorn", "fern", "butterfly", "feather", "dragonfly", "snail"];
const NAME = { mushroom: "Fly agaric", pinecone: "Pine cone", beetle: "Ground beetle", leaf: "Oak leaf", moth: "Luna moth", flower: "Wild poppy", acorn: "Red oak acorn", fern: "Lady fern", butterfly: "Blue swallowtail", feather: "Blue jay feather", dragonfly: "Green darner", snail: "Grove snail" };
const picFor = (k, i) => ALL[(ALL.indexOf(LEAD[k]) + i * 5) % ALL.length];
const drawing = (p, n) => el("span", { class: `fo-pic p${n}`, "aria-hidden": "true" }, el("img", { src: `art/forest/${p}-${n ? "ink" : "pencil"}.webp?v=202612252143`, alt: "" }), n >= 2 ? el("img", { class: "wash", src: `art/journal-${p}.jpg?v=202612252143`, alt: "" }) : null);
const LEAF = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="b" d="M4 20C4 9 10 4 21 3c0 11-5 17-15 16"/><path class="v" d="M3 21C8 15 12 11 17 7M8 16v-5M11 13V8M10 15h5"/></svg>`;
const leaf = (cls = "") => el("i", { class: `fo-leaf ${cls}`, html: LEAF });
const order = {}; // which drawing belongs to which skill: set as the lists are shown
let S0 = null;
const home = { pos: [-1.25, 0, 17.4], at: [0.1, 0, -6], fov: 52 }, up = (v, dy, dy2) => ({ ...v, pos: [v.pos[0], dy, v.pos[2]], at: [v.at[0], dy2, v.at[2]] });
const HOME = up(home, 2.75, 3.1);
export default makeWorld({
  key: "forest", body: "w-forest", css: "forest", name: "The Forester’s Field Guide", exposure: 0.95, brighter: { zone: 1.25, refit: 1.75, done: 1.5, me: 1.25 },
  build: async (root, o) => (S0 = await (await import("./forest/scene.js?v=202612252143")).buildForest(root, o)),
  sounds: { press: "leaf", move: "steps", right: "chirp", done: "dawn", ambience: "forest" },
  dims: { ask: [0.5, 0.35], card: [0.3, 0.2] }, shift: { zone: [0.23, 0], ask: [0, 0], refit: [-0.16, 0] },
  places: {
    B: { name: "Ancient Grove", about: "Integers, fractions and percents" }, C: { name: "Fern Hollow", about: "Patterns, algebra and coding" }, D: { name: "Butterfly Glade", about: "Graphs, averages and chance" }, E: { name: "Stone Steps", about: "Shapes, area and volume" }, F: { name: "Acorn Rise", about: "Money and budgets" },
    LB2: { name: "Jay’s Lookout", about: "Words, reading and spelling" }, LB3: { name: "Dragonfly Bend", about: "Sentences, grammar and punctuation" },
  },
  growth: ["Pencil sketch", "Inked", "Being painted", "Alive in the forest"],
  W: {
    loading: "Waiting for the mist to lift", tagline: "Sit still long enough, and the forest comes to you.", home: "Back to the trailhead", math: "Numbers Trail", language: "Words Trail", choose: "See its habitats", goalName: "The lookout",
    contests: "Canoe run", refit: "Your journal", cabin: "Your camp", go: "Set out", nextUp: "Look for:", pick: "Pick a habitat to visit.", anywhere: "The whole valley", any: "Practise anything", any_math: "Practise anything on this trail", any_language: "Practise anything on this trail", here: "Study this habitat", back: "Back to the trail", review: "Worth another visit",
    round: "Field study", checking: "First Survey", stop: "Close the journal", pause: "Pause the survey", finish: "Finish the study", again: "Another study", doneTitle: "One more page in the journal", doneText: "Every question you finished helps this habitat grow.",
    help: { good: "Well spotted", help: "Field note", info: "Look again" },
    checkTitle: "Your First Survey", checkLong: "Every naturalist starts by walking the whole valley once. These questions find the right place for you to start each skill.", checkTeacher: "Your teacher has asked for a new survey.", checkFirst: "Start with a survey", checkHalf: "Your survey is half done", checkWhy: "It finds the right place for you to start.", checkIn: "Your survey is written up", checkStart: "Start the survey", checkDone: "The survey is complete", checkYours: "Your survey", strong: "Already thriving", workOn: "Habitats to visit next",
    duelTitle: "Two canoes, one light", duelText: "Each round, both paddlers answer a question picked for them. A right answer on the first try, with no hint, is one strong stroke toward the light. Five strokes gets you there.", duelStreak: "Three in a row catches the current: your next stroke counts twice.", duelShield: "Eddy: once per run, call it before you answer to hold the other canoe still that round.", duelRound: "Canoe run", shield: "Call an eddy", shieldUp: "Eddy is turning", shieldUsed: "Eddy used", burst: "In the current", won: "You reach the light first", draw: "Both canoes arrive together", lost: "The other canoe got there first",
    refitText: "Finishing questions adds to your journal, right or wrong.", newPart: "New for your journal", goalTitle: "Your class is building the lookout", goalDone: "The lookout is finished", goalText: "Every question anyone in your class finishes helps add the next part.", you: "Naturalist",
  },
  mark: (n) => el("span", { class: `fo-mark g${n}`, "aria-hidden": "true" }, leaf(), leaf(), leaf()),
  skillMark: (s, n, i) => { const k = strandKey(s), p = picFor(k, i); order[s.id] = p; return drawing(p, n); },
  side: (node, k, sk, X) => { const n = sk ? stageOf(sk) : 0, p = (sk && order[sk.id]) || LEAD[k] || "leaf"; node.append(el("div", { class: "fo-page" }, el("p", { class: "fo-hand" }, NAME[p]), drawing(p, n), el("p", { class: "fo-cap" }, ["In pencil. More field work will bring out the ink.", "Inked. Keep studying and the colour comes next.", "The paint is going on.", "Finished, and living in the forest."][n]))); },
  glyphs: { oak: "M16 29V12M16 4c4 0 4 4 3 5 3-1 6 1 4 4 4 0 4 4 1 5 2 2 0 5-3 4-1 2-3 3-5 1-2 2-4 1-5-1-3 1-5-2-3-4-3-1-3-5 1-5-2-3 1-5 4-4-1-1-1-5 3-5M16 20l4-4M16 24l-5-4", paw: "M16 16c4 0 7 5 6 8s-4 2-6 2-5 1-6-2 2-8 6-8M8 13a2 3 0 1 0 .1 0M13 7a2 3 0 1 0 .1 0M20 7a2 3 0 1 0 .1 0M25 13a2 3 0 1 0 .1 0", feather: "M5 28L20 12M27 4c-9 0-17 7-17 17 10 1 17-7 17-17M14 17v-5M18 14h6M12 20h7", pine: "M16 3l6 8h-3l5 7h-4l5 7H7l5-7H8l5-7h-3zM16 25v5" },
  wear: (S, w) => S.setBook({ cover: w.a.color, ribbon: w.b.color, look: w.look }),
  pin: { math: { clamp: [120, 40, 250, 40] }, language: { clamp: [120, 30, 330, 40] }, goal: { clamp: [40, 30, 330, 40] }, place: { ay: 1, clamp: [150, 20, 110, 20] } },
  homeExtra: (app, X) => { const n = likelyNext(app.data.skills), k = n && strandKey(n); if (X.S && k) X.S.setPage(k, groupStage(X.listOf(app, k))); },
  opening: () => [{ pos: [-34, 44, 78], at: [-6, 12, -80], fov: 46 }, { pos: [-10, 27, 40], at: [-4, 9, -80], fov: 46, ms: 5200 }, { cut: true, pos: [3.4, 0.62, 39], at: [1.2, 2.4, -10], fov: 56, ms: 0 }, { ...HOME, via: [4, 0.7, 24], ms: 6200 }],
  views: (S) => {
    const z = (k) => S?.zones?.[k], v = (p) => [p.x, p.y, p.z], from = (k, f, s, h, tf, ts, th, fov) => { const q = z(k), c = q.base.clone().addScaledVector(q.into, f).addScaledVector(q.side, s), t = q.base.clone().addScaledVector(q.into, tf).addScaledVector(q.side, ts); c.y = Math.max(S.ground(c.x, c.z), q.base.y - 0.3) + h; t.y = q.base.y + th; return { pos: v(c), at: v(t), fov }; };
    return {
      home: S?.narrow ? { ...HOME, pos: [-0.6, 2.9, 18.2], at: [1.2, 3.4, -6] } : HOME,
      chart: (s) => (s === "language" ? { pos: [6.5, 5.6, 6], at: [-7.5, 1.4, -15], fov: 50, ms: 2800 } : { pos: [-5.5, 8.8, 8.5], at: [9.8, 0.6, -18], fov: S?.narrow ? 70 : 54, ms: 2800 }),
      zone: (k) => z(k) && { ...from(k, -2.35, 0.1, 1.15, 0.6, 0.12, 0.72, 46), ms: 2600 }, ask: (k) => (z(k) ? from(k, -1.9, -0.1, 1.1, 0.6, 0, 0.8, 50) : { pos: [-1.2, 2.6, 15], at: [0, 3, -6], fov: 48 }),
      check: { pos: [2.6, 1.9, 20], at: [-1, 3.6, -10], fov: 50 }, results: { pos: [1.8, 2.4, 8], at: [-2.5, 2.6, -12], fov: 50 }, duel: { pos: [1.5, 3.5, 48.5], at: [1.5, 0.2, 38.5], fov: 46 },
      refit: { pos: [-1.95, S ? S.closed.position.y + 0.62 : 2, 17.55], at: [-3.7, S ? S.closed.position.y + 0.3 : 1.5, 17.3], fov: 40 }, goal: { pos: [-5.5, 9.5, 2.5], at: [-14.4, 12.2, -14], fov: 48, ms: 3400 }, me: { pos: [-0.6, 2.1, 20.8], at: [-4.4, 1.3, 20.0], fov: 46 },
    };
  },
});
