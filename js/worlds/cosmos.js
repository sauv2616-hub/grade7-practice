// Outer Space: subjects are star systems, strands are planets, skills are settlements whose lights spread across the night side.
import { makeWorld } from "../engine/shell.js?v=202612252143";
import { el } from "../dom.js?v=202612252143";

const add = (a, x, y, z) => [a.x + x, a.y + y, a.z + z];
function near(S, k, dist, up, turn) {
  const z = S?.zones[k]; if (!z) return null; const s = z.p.userData.u.sun.value, a = (turn * Math.PI) / 180, x = s.x * Math.cos(a) + s.z * Math.sin(a), zz = -s.x * Math.sin(a) + s.z * Math.cos(a), d = z.r * dist;
  return { pos: add(z.at, x * d, z.r * up, zz * d), at: [z.at.x, z.at.y, z.at.z], fov: 40, ms: 2600 };
}
export default makeWorld({
  key: "space", body: "w-cosmos", css: "cosmos", name: "Outer Space", exposure: 1.1, brighter: { zone: 1.15, done: 1.25 },
  build: async (root, o) => (await import("./cosmos/scene.js?v=202612252143")).buildSpace(root, o),
  sounds: { press: "select", move: "beep", right: "surge", done: "warp", ambience: "space" },
  dims: { ask: [0.35, 0.12], card: [0.3, 0.1] }, shift: { zone: [0.2, 0], ask: [0.27, 0], refit: [-0.16, 0] },
  places: {
    B: { name: "Numeria", about: "Integers, fractions and percents" }, C: { name: "Algebra Prime", about: "Patterns, algebra and coding" }, D: { name: "Datum", about: "Graphs, averages and chance" }, E: { name: "Polyhedra", about: "Shapes, area and volume" }, F: { name: "Mercatus", about: "Money and budgets" },
    LB2: { name: "Lexis", about: "Words, reading and spelling" }, LB3: { name: "Syntara", about: "Sentences, grammar and punctuation" },
  },
  growth: ["Dark side", "First lights", "Towns linking up", "Lit from orbit"],
  W: {
    loading: "Charting the sky", tagline: "There's a lot of dark out there. Go and light some of it.", home: "Back to the ship", math: "Math system", language: "Language system", choose: "Set a course", goalName: "Class station",
    contests: "Challenges", refit: "Ship hangar", cabin: "Quarters", go: "Launch", nextUp: "Next stop:", pick: "Pick a planet to visit.", anywhere: "Open space", any: "Launch anywhere", any_math: "Launch anywhere in Math", any_language: "Launch anywhere in Language", here: "Land here", back: "Back to the system", review: "Worth a second look",
    round: "Mission", checking: "Deep-space scan", stop: "Leave orbit", pause: "Pause the scan", finish: "Finish the mission", again: "Launch again", doneTitle: "New lights on the night side", doneText: "Every question you finished helps this planet light up.",
    help: { good: "Lights on", help: "Signal from the ship", info: "Check your answer" },
    checkTitle: "Run a deep-space scan", checkLong: "Before a long trip, a ship scans what's ahead. These questions find the right place for you to start each skill.", checkTeacher: "Your teacher has asked for a new scan.", checkFirst: "Run a scan first", checkHalf: "Your scan is half done", checkWhy: "It finds the right place for you to start.", checkIn: "Your scan is in", checkStart: "Start the scan", checkDone: "Scan complete", checkYours: "Your scan", strong: "Shining bright", workOn: "Worth exploring next",
    duelTitle: "Ship against ship", duelText: "Each round, both pilots answer a question picked for them. A right answer on the first try, with no hint, charges one of your engines. First to charge five wins.", duelStreak: "Three in a row builds a surge: your next charge counts twice.", duelShield: "Deflector: once per match, use it before you answer to block the other ship's charge that round.", duelRound: "Challenge", shield: "Deflector", shieldUp: "Deflector is up", shieldUsed: "Deflector used", burst: "Surge ready", won: "All five engines burning", draw: "Both ships fire together", lost: "The other ship charged first",
    refitText: "Finishing questions brings new parts to the hangar, right or wrong.", newPart: "New in the hangar", goalTitle: "Your class is building a station", goalDone: "The station is finished", goalText: "Every question anyone in your class finishes helps build the next section.", you: "Pilot",
  },
  mark: (n) => el("span", { class: `cx-mark g${n}`, "aria-hidden": "true" }, el("i"), el("i"), el("i")),
  glyphs: { comet: "M22 10a5 5 0 1 0 .1 0M18 14L4 28M17 9L6 20M23 15L12 26", moons: "M12 6a9 9 0 1 0 9 9 7 7 0 0 1-9-9M24 20a4 4 0 1 0 .1 0", ring: "M16 9a7 7 0 1 0 .1 0M4 21c-3-4 4-8 12-11s13-3 12 1-7 8-13 10S6 24 4 21", crest: "M16 3l11 5v9c0 6-5 10-11 12C10 27 5 23 5 17V8zM16 9v13M11 17l5-5 5 5" },
  wear: (S, w) => S.setShip({ paint: w.a.color, glow: w.b.color, kit: w.look }),
  pin: { math: { clamp: [120, 24, 300, 120] }, language: { clamp: [90, 40, 300, 120] }, goal: { dy: 9, clamp: [80, 24, 280, 120] }, place: { ay: 1, clamp: [140, 24, 100, 24] } },
  onShow: (S, name) => S.setShip({ }),
  opening: (S) => [{ pos: [120, 30, -330], at: [-60, 0, -205], fov: 50 }, { pos: [40, 8, -78], at: [-60, 10, -190], fov: 46, via: [96, 24, -210], ms: 5200 }, { ...home(S), via: [16, 2, -16], ms: 4200 }],
  views: (S) => ({
    home: home(S), chart: (s) => { const c = S?.systems[s === "language" ? "language" : "math"].c; return c && (s === "language" ? { pos: add(c, 0, 92, 128), at: add(c, 0, -8, 6), fov: 46, ms: 3000 } : { pos: add(c, 0, 150, 172), at: add(c, 0, -4, 14), fov: 46, ms: 3000 }); },
    zone: (k) => near(S, k, 3.3, 0.7, 104), ask: (k) => near(S, k, 2.6, 0.5, 118) || { pos: [-1, 2.2, 13], at: [3, -0.4, -6], fov: 40 },
    check: { pos: [9, 3, 15], at: [-14, 3, -40], fov: 46 }, results: { pos: [-14, 10, 16], at: [-10, 2, -60], fov: 46 }, duel: { pos: [0, 1.4, 13.5], at: [0, -1.4, -6], fov: 44 },
    refit: { pos: [-3.4, 1.5, 8.6], at: [3.5, -0.6, 0], fov: 40 }, goal: { pos: [-22, 17, -44], at: [-7, 6.5, -72], fov: 46, via: [-14, 10, -8] }, me: { pos: [11.5, 2.4, 9], at: [1.2, -0.2, -3], fov: 42 },
  }),
});
function home(S) { return S?.narrow ? { pos: [2.6, 1.6, 14], at: [1.4, 1.4, -20], fov: 42 } : { pos: [0, 0.9, 12.6], at: [-0.6, 1.5, -20], fov: 42 }; }
