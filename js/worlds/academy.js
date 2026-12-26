// The Wizarding Academy: subjects are schools of knowledge, strands are chambers off the great library, skills are volumes on a stack.
import { makeWorld } from "../engine/shell.js?v=202612252100";
import { el } from "../dom.js?v=202612252100";

const BAY = { B: 2, C: 3, D: 4, E: 5, F: 6, LB2: 7, LB3: 8 }, A = Math.PI / 5;
const on = (i, r, y) => [Math.sin(i * A) * r, y, -Math.cos(i * A) * r];
const INK = {
  B: "M20 24V96M100 24V96M14 24H106M14 96H106M20 42H100M20 60H100M20 78H100M34 36v12M42 36v12M50 36v12M80 36v12M34 54v12M70 54v12M78 54v12M86 54v12M34 72v12M42 72v12M50 72v12M58 72v12",
  C: "M60 14a46 46 0 1 0 .1 0M60 26a34 34 0 1 0 .1 0M60 40a20 20 0 1 0 .1 0M60 52a8 8 0 1 0 .1 0M60 14v12M60 94v12M14 60h12M94 60h12M27 27l9 9M84 84l9 9M93 27l-9 9M36 84l-9 9M60 52L48 43M68 60l12 0",
  D: "M60 50a10 10 0 1 0 .1 0M60 34c40 0 40 52 0 52s-40-52 0-52M60 18c64 0 64 84 0 84s-64-84 0-84M90 60a5 5 0 1 0 .1 0M22 84a7 7 0 1 0 .1 0M60 12v8M60 100v10M50 110h20",
  E: "M60 12L104 38V84L60 110L16 84V38ZM60 12L88 72H32ZM16 38L32 72L60 110L88 72L104 38M16 84L32 72M104 84L88 72M16 38H104",
  F: "M60 14V98M38 106H82M44 98H76M20 34C40 24 80 44 100 30M20 34L8 66H32ZM100 30L88 62H112ZM8 66c4 12 20 12 24 0M88 62c4 12 20 12 24 0M60 14a4 4 0 1 0 .1 0",
  LB2: "M60 34C46 22 26 22 12 28V90C26 84 46 84 60 96C74 84 94 84 108 90V28C94 22 74 22 60 34V96M22 42c10-3 20-2 28 3M22 56c10-3 20-2 28 3M22 70c10-3 20-2 28 3M98 42c-10-3-20-2-28 3M98 56c-10-3-20-2-28 3M98 70c-10-3-20-2-28 3",
  LB3: "M36 104C40 70 58 32 100 12C102 44 78 66 48 72M36 104L44 80M62 66L88 60M56 56L78 38M30 104h22a4 4 0 0 0 0-10M16 110H84M60 90H100M64 98H92",
};
export default makeWorld({
  key: "wizard", body: "w-academy", css: "academy", name: "Wizarding Academy", exposure: 1.15, brighter: { zone: 1.2, done: 1.25, duel: 1.15, refit: 1.15 },
  build: async (root, o) => (await import("./academy/scene.js?v=202612252100")).buildAcademy(root, o),
  sounds: { press: "quill", move: "doors", right: "spell", done: "bells", ambience: "academy" },
  dims: { ask: [0.45, 0.22], card: [0.35, 0.16] }, shift: { zone: [0.2, 0], ask: [0.24, 0], refit: [-0.17, 0] },
  places: {
    B: { name: "Hall of Reckoning", about: "Integers, fractions and percents" }, C: { name: "Cipher Chamber", about: "Patterns, algebra and coding" }, D: { name: "Chamber of Chance", about: "Graphs, averages and chance" }, E: { name: "Vault of Solids", about: "Shapes, area and volume" }, F: { name: "Gilded Ledger", about: "Money and budgets" },
    LB2: { name: "The Lexicon", about: "Words, reading and spelling" }, LB3: { name: "The Scriptorium", about: "Sentences, grammar and punctuation" },
  },
  growth: ["Still shuttered", "First candles lit", "Bright with candles", "Enchanted"],
  W: {
    loading: "Lighting the candles", tagline: "Some of these rooms have been dark for a very long time.", home: "Back to the library", math: "School of Numbers", language: "School of Words", choose: "See its chambers", goalName: "Rose window",
    contests: "Contests", refit: "Your spellbook", cabin: "Your study", go: "Begin", nextUp: "Next lesson:", pick: "Pick a chamber to open.", anywhere: "The whole Academy", any: "Practise anything", any_math: "Practise any Numbers lesson", any_language: "Practise any Words lesson", here: "Study here", back: "Back to the school", review: "Worth another look",
    round: "Lesson", checking: "The Reading", stop: "Close the book", pause: "Pause the reading", finish: "Finish the lesson", again: "Another lesson", doneTitle: "The candles burn a little brighter", doneText: "Every question you finished helps wake this chamber.",
    help: { good: "The spell holds", help: "From the margin notes", info: "Look again" },
    checkTitle: "Sit for a Reading", checkLong: "The armillary turns once for every newcomer. These questions find the right place for you to start each skill.", checkTeacher: "Your teacher has asked for a new Reading.", checkFirst: "Sit for a Reading first", checkHalf: "Your Reading is half done", checkWhy: "It finds the right place for you to start.", checkIn: "Your Reading is ready", checkStart: "Begin the Reading", checkDone: "The Reading is complete", checkYours: "Your Reading", strong: "Already glowing", workOn: "Rooms to open next",
    duelTitle: "Book against book", duelText: "Each round, both scholars answer a question picked for them. A right answer on the first try, with no hint, lights one of your five runes. First to light five wins.", duelStreak: "Three in a row builds a flourish: your next rune counts twice.", duelShield: "Ward: once per contest, raise it before you answer to block the other book's rune that round.", duelRound: "Contest", shield: "Raise a ward", shieldUp: "Ward is up", shieldUsed: "Ward used", burst: "Flourish ready", won: "All five runes alight", draw: "Both books blaze at once", lost: "The other book lit up first",
    refitText: "Finishing questions adds to your spellbook, right or wrong.", newPart: "New for your spellbook", goalTitle: "Your class is restoring the rose window", goalDone: "The rose window is whole again", goalText: "Every question anyone in your class finishes helps bring back the next petal of glass.", you: "Scholar",
  },
  mark: (n) => el("span", { class: `ac-mark g${n}`, "aria-hidden": "true" }, el("i"), el("i"), el("i")),
  side: (node, k) => node.append(el("div", { html: `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="${INK[k] || INK.C}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>` })),
  glyphs: { raven: "M4 20c6 2 9-1 11-5 1-5 5-8 9-6l5 2-5 2c0 8-5 13-13 13l-5 3 2-5-4-4M20 26l1 4M16 26v4", key: "M11 6a6 6 0 1 0 .1 0M15 16l11 11M22 23l3-3M26 27l3-3", moon: "M20 4a12 12 0 1 0 8 19A11 11 0 0 1 20 4", stars: "M16 4v6M13 7h6M6 13v4M4 15h4M26 13v4M24 15h4M10 23v4M8 25h4M22 23v4M20 25h4M16 16v4M14 18h4M16 27v3" },
  wear: (S, w) => S.setTome({ cover: w.a.color, flame: w.b.color, look: w.look }),
  pin: { math: { clamp: [130, 30, 260, 120] }, language: { clamp: [130, 30, 260, 40] }, goal: { clamp: [70, 24, 280, 120] }, place: { ay: 1, clamp: [150, 20, 90, 20] } },
  onShow: (S, name) => { S.orbTo = name === "chart" || name === "goal" ? 15.5 : 5.6; },
  opening: () => [{ pos: [-70, 30, -30], at: [40, 4, -225], fov: 44 }, { pos: [8, 6, -78], at: [62, 11, -225], fov: 44, ms: 6000 }, { cut: true, pos: [0, 24, 8], at: [0, 12, -8], fov: 62, ms: 0 }, { pos: home0.pos, at: home0.at, fov: home0.fov, via: [-7, 10, 9], ms: 5200 }],
  views: (S) => ({
    home: S?.narrow ? { pos: [1.6, 3.4, 14.2], at: [0.6, 7.4, -15], fov: 58 } : home0,
    chart: (s) => (s === "language" ? { pos: [...on(2.5, 12.2, 5.6)], at: [...on(7.5, 14, 3.6)], fov: 46, via: [0, 9, 8], ms: 2800 } : { pos: [...on(9, 11.8, 8.4)], at: [...on(4, 12, 3.4)], fov: S?.narrow ? 74 : 58, via: [0, 9, 4], ms: 2800 }),
    zone: (k) => k && { pos: on(BAY[k], 9.8, 2.7), at: on(BAY[k], 20, 2.9), fov: 44, ms: 2600 }, ask: (k) => (k ? { pos: on(BAY[k], 12.6, 2.6), at: on(BAY[k], 20, 2.75), fov: 44 } : { pos: [0, 5, 11.5], at: [0, 5.4, 0], fov: 44 }),
    check: { pos: [2.5, 4.4, 8.2], at: [1.4, 5.4, -4], fov: 48 }, results: { pos: [-3, 5, 9], at: [2, 5.6, -4], fov: 50 }, duel: { pos: [0, 3.9, 13.4], at: [0, 2.3, 0], fov: 48 },
    refit: { pos: [2.2, 3.7, 11.6], at: [3.3, 3.2, 7.7], fov: 42 }, goal: { pos: [0, 10.5, 1.5], at: [0, 14.4, -15.5], fov: 48, ms: 3200 }, me: { pos: [5.4, 4.0, 13], at: [1.1, 3.0, 6], fov: 46 },
  }),
});
const home0 = { pos: [0, 3.3, 13.6], at: [0.3, 7.5, -15], fov: 54 };
