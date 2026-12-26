// Shared pieces for the three worlds (Deep Space, Field Journal, Adventure Map).
// The learning underneath is identical in every world: same questions, help, ladder, rewards and class goal.
// Only presentation lives in the world files. Students never see a grade, level, score, percent, rank or count.

// ------------------------------------------------------------------ preferences (this device only)

const PREF_KEY = "g7p.prefs";
const defaults = { motion: "auto", sound: false };
let prefs = { ...defaults, ...readPrefs() };

function readPrefs() { try { return JSON.parse(localStorage.getItem(PREF_KEY) || "{}"); } catch { return {}; } }

export function getPrefs() { return { ...prefs }; }
export function setPref(k, v) {
  prefs = { ...prefs, [k]: v };
  try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* private mode */ }
  document.documentElement.classList.toggle("reduce-motion", reduceMotion());
  document.documentElement.classList.toggle("full-motion", prefs.motion === "full");
  if (k === "sound") sound.enabled(v);
}

/** Reduced motion: the student's own choice, else the device setting. */
export function reduceMotion() {
  if (prefs.motion === "reduce") return true;
  if (prefs.motion === "full") return false;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
document.documentElement.classList.toggle("reduce-motion", reduceMotion());
document.documentElement.classList.toggle("full-motion", prefs.motion === "full");

/** Waits, unless motion is reduced. Any key or click skips (for longer cinematic moments). */
export function pause(ms, skippable = false) {
  if (reduceMotion() || ms <= 0) return Promise.resolve();
  return new Promise((res) => {
    let done = false;
    const end = () => { if (done) return; done = true; clearTimeout(t); window.removeEventListener("keydown", end, true); window.removeEventListener("pointerdown", end, true); res(); };
    const t = setTimeout(end, ms);
    if (skippable) { window.addEventListener("keydown", end, true); window.addEventListener("pointerdown", end, true); }
  });
}

// ------------------------------------------------------------------ sound (optional, off by default, synthesised: no files)

export const sound = (() => {
  let ctx = null, master = null, on = !!prefs.sound, amb = null;
  function ac() {
    if (!on) return null;
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C(); master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(freq, dur, { type = "sine", vol = 0.2, slide = 0, delay = 0 } = {}) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, { freq = 1200, q = 0.8, vol = 0.15, type = "bandpass", delay = 0 } = {}) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + delay, n = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  const sounds = {
    // Deep Space
    beep: () => tone(880, 0.08, { type: "triangle", vol: 0.08 }),
    select: () => { tone(660, 0.07, { type: "triangle", vol: 0.08 }); tone(990, 0.09, { type: "triangle", vol: 0.07, delay: 0.06 }); },
    warp: () => { tone(80, 1.2, { type: "sawtooth", vol: 0.06, slide: 500 }); noise(1.1, { freq: 400, vol: 0.08, type: "lowpass" }); },
    surge: () => { tone(220, 0.5, { type: "sawtooth", vol: 0.05, slide: 440 }); tone(660, 0.35, { vol: 0.1, delay: 0.18 }); tone(990, 0.4, { vol: 0.08, delay: 0.3 }); },
    soft: () => tone(330, 0.25, { type: "sine", vol: 0.08, slide: -60 }),
    laser: () => { tone(1400, 0.22, { type: "square", vol: 0.04, slide: -1100 }); noise(0.25, { freq: 2500, vol: 0.05, delay: 0.18 }); },
    shield: () => { tone(300, 0.5, { type: "sine", vol: 0.1, slide: 300 }); noise(0.4, { freq: 3000, vol: 0.03 }); },
    // Field Journal
    page: () => noise(0.35, { freq: 1800, q: 0.5, vol: 0.12 }),
    pencil: () => { for (let i = 0; i < 3; i++) noise(0.07, { freq: 4200, q: 2, vol: 0.05, delay: i * 0.08 }); },
    stamp: () => { tone(90, 0.18, { vol: 0.25, slide: -40 }); noise(0.08, { freq: 600, vol: 0.12, type: "lowpass" }); },
    // Adventure Map
    rustle: () => noise(0.45, { freq: 1300, q: 0.4, vol: 0.1 }),
    seal: () => { tone(120, 0.2, { vol: 0.22, slide: -50 }); noise(0.12, { freq: 900, vol: 0.08, type: "lowpass" }); },
    horn: () => { tone(220, 0.6, { type: "sawtooth", vol: 0.04 }); tone(330, 0.6, { type: "sawtooth", vol: 0.03, delay: 0.05 }); },
    // Deep Sea
    ping: () => { tone(1180, 1.1, { vol: 0.09, slide: -60 }); tone(1180, 0.9, { vol: 0.03, slide: -60, delay: 0.42 }); },
    clunk: () => { tone(120, 0.12, { vol: 0.14, slide: -40 }); noise(0.05, { freq: 900, vol: 0.05, type: "lowpass" }); },
    whale: () => { tone(150, 1.7, { vol: 0.09, slide: 120 }); tone(250, 1.5, { vol: 0.06, slide: -110, delay: 1.4 }); },
    // Wizarding Academy
    quill: () => { noise(0.09, { freq: 3400, vol: 0.05, type: "bandpass" }); noise(0.07, { freq: 2600, vol: 0.04, type: "bandpass", delay: 0.09 }); },
    doors: () => { tone(82, 0.6, { vol: 0.09, slide: -20 }); noise(0.35, { freq: 420, vol: 0.05, type: "lowpass" }); },
    spell: () => { [659, 831, 988, 1319, 1661].forEach((f, i) => tone(f, 0.7, { vol: 0.045, delay: i * 0.07 })); },
    bells: () => { [392, 523, 659, 784].forEach((f, i) => { tone(f, 1.8, { vol: 0.07, delay: i * 0.22 }); tone(f * 2.76, 0.8, { vol: 0.018, delay: i * 0.22 }); }); },
    // Forester's Field Guide
    leaf: () => { noise(0.14, { freq: 1800, vol: 0.06, type: "bandpass" }); },
    steps: () => { [0, 0.24, 0.48].forEach((d) => noise(0.1, { freq: 700, vol: 0.06, type: "lowpass", delay: d })); },
    chirp: () => { [[2600, 0], [3100, 0.12], [2900, 0.22], [3500, 0.34]].forEach(([f, d]) => tone(f, 0.1, { vol: 0.045, slide: 420, delay: d })); },
    dawn: () => { [294, 370, 440, 587].forEach((f, i) => tone(f, 1.3, { type: "triangle", vol: 0.055, delay: i * 0.18 })); [2900, 3300, 3000].forEach((f, i) => tone(f, 0.09, { vol: 0.03, slide: 380, delay: 0.9 + i * 0.13 })); },
    // shared
    unlock: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, { type: "triangle", vol: 0.08, delay: i * 0.09 })); },
  };
  function ambience(kind) {
    stopAmbience();
    const c = ac(); if (!c || !kind) return;
    const g = c.createGain(); g.gain.value = 0; g.connect(master);
    g.gain.linearRampToValueAtTime(kind === "space" ? 0.06 : 0.035, c.currentTime + 2);
    const nodes = [];
    if (kind === "sea") {
      const n = c.createBufferSource(), len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3; }
      n.buffer = buf; n.loop = true; const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 170; n.connect(f); f.connect(g); n.start(); nodes.push(n);
      for (const q of [48, 48.4]) { const o = c.createOscillator(); o.frequency.value = q; o.connect(g); o.start(); nodes.push(o); }
    } else if (kind === "space") {
      for (const f of [55, 55.6, 110.3]) { const o = c.createOscillator(); o.type = "sine"; o.frequency.value = f; o.connect(g); o.start(); nodes.push(o); }
    } else if (kind === "academy") {
      for (const [q, v] of [[98, 0.5], [147, 0.32], [196.4, 0.2]]) { const o = c.createOscillator(), h = c.createGain(); o.type = "sine"; o.frequency.value = q; h.gain.value = v; o.connect(h); h.connect(g); o.start(); nodes.push(o); }
      const chime = setInterval(() => { if (Math.random() < 0.55) tone([784, 988, 1175, 1319, 1568][Math.floor(Math.random() * 5)], 2.4, { vol: 0.014 }); }, 5200), crackle = setInterval(() => { if (Math.random() < 0.6) noise(0.02, { freq: 1700, vol: 0.02, type: "bandpass" }); }, 420);
      nodes.push({ stop: () => { clearInterval(chime); clearInterval(crackle); } });
    } else {
      const n = c.createBufferSource(), len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3; }
      n.buffer = buf; n.loop = true; const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 600; n.connect(f); f.connect(g); n.start(); nodes.push(n);
      const bird = setInterval(() => { if (Math.random() < 0.5) { const b = 2400 + Math.random() * 1400; tone(b, 0.09, { vol: 0.025, slide: 500 }); tone(b * 1.1, 0.08, { vol: 0.02, slide: -300, delay: 0.12 }); } }, 4200);
      nodes.push({ stop: () => clearInterval(bird) });
    }
    amb = { g, nodes };
  }
  function stopAmbience() {
    if (!amb) return;
    const a = amb; amb = null;
    try { a.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5); } catch { /* closed */ }
    setTimeout(() => a.nodes.forEach((n) => { try { n.stop(); } catch { /* already */ } }), 600);
  }
  let ambKind = null;
  return {
    play: (name) => { if (on) sounds[name]?.(); },
    /** Story game sounds. Each world has its own voice: bright and electric, deep and wet, bells and paper, wood and water. */
    fx: (world, name) => {
      if (!on) return; const [w, f, n] = { space: ["triangle", 1, 1], sea: ["sine", 0.55, 0.45], wizard: ["sine", 1.5, 1.7], forest: ["triangle", 0.8, 0.7] }[world], t = (hz, d, o = {}) => tone(hz * f, d, { type: w, ...o }), z = (d, hz, vol, o = {}) => noise(d, { freq: hz * n, vol, ...o });
      ({
        hit: () => { tone(70, 0.5, { type: "sine", vol: 0.24, slide: -35 }); z(0.45, 500, 0.2, { type: "lowpass" }); }, guard: () => { t(420, 0.5, { vol: 0.1, slide: 240 }); z(0.25, 2600, 0.05); }, spark: () => t([880, 990, 1175][Math.floor(Math.random() * 3)], 0.16, { vol: 0.045 }), mend: () => [523, 659, 784].forEach((h, i) => t(h, 0.35, { vol: 0.07, delay: i * 0.08 })), charged: () => { t(392, 0.5, { vol: 0.08 }); t(587, 0.6, { vol: 0.07, delay: 0.1 }); },
        near: () => z(0.16, 900, 0.035), fire: () => (world === "space" ? (tone(1100, 0.14, { type: "square", vol: 0.022, slide: -800 }), z(0.06, 3000, 0.02)) : world === "sea" ? (tone(230, 0.2, { type: "sine", vol: 0.08, slide: 160 }), z(0.1, 1200, 0.03)) : world === "wizard" ? (tone(1320, 0.3, { type: "sine", vol: 0.04, slide: 420 }), z(0.12, 3600, 0.02)) : z(0.18, 1900, 0.06)),
        fell: () => { z(0.35, 700, 0.12, { type: "lowpass" }); t(190, 0.3, { vol: 0.09, slide: -110 }); }, wound: () => z(0.08, 1800, 0.06), clang: () => t(1240, 0.12, { vol: 0.03 }), part: () => { tone(60, 0.9, { type: "sine", vol: 0.25, slide: -25 }); z(0.9, 420, 0.2, { type: "lowpass" }); }, boss: () => [98, 92, 82].forEach((h, i) => tone(h, 0.9, { type: "sawtooth", vol: 0.05, delay: i * 0.4 })), burst: () => { t(300, 0.7, { vol: 0.12, slide: 700 }); z(0.7, 1500, 0.08); },
        turn: () => (world === "wizard" ? (tone(160, 0.12, { type: "sine", vol: 0.09 }), z(0.09, 500, 0.06, { type: "lowpass" })) : world === "forest" ? (tone(210, 0.06, { type: "triangle", vol: 0.12, slide: -60 }), z(0.05, 900, 0.05)) : (t(260, 0.07, { vol: 0.07 }), z(0.04, 2200, 0.03))), test: () => { t(130, 1.4, { vol: 0.08, slide: 260 }); z(1.2, 700, 0.03); }, solved: () => [392, 523, 659, 784].forEach((h, i) => t(h, 0.5, { vol: 0.07, delay: i * 0.09 })),
        checkpoint: () => [523, 784].forEach((h, i) => t(h, 0.5, { vol: 0.07, delay: i * 0.14 })), won: () => [392, 523, 659, 784, 1046].forEach((h, i) => t(h, 1.1, { vol: 0.075, delay: i * 0.16 })), lost: () => [330, 294, 247].forEach((h, i) => t(h, 0.6, { vol: 0.07, delay: i * 0.2 })), buy: () => [659, 880, 1175].forEach((h, i) => t(h, 0.35, { vol: 0.06, delay: i * 0.07 })), go: () => { tone(90, 1.1, { type: "sine", vol: 0.12, slide: 320 }); z(1, 600, 0.09, { type: "lowpass" }); },
      })[name]?.();
    },
    enabled: (v) => { on = v; if (!on) stopAmbience(); else if (ambKind) ambience(ambKind); },
    ambience: (kind) => { ambKind = kind; if (on) ambience(kind); },
    stop: () => { ambKind = null; stopAmbience(); },
  };
})();

// ------------------------------------------------------------------ skills

/** Visual stage of a skill (the same everywhere): 0 not started, 1 practising, 2 getting stronger, 3 mastered. */
export function stageOf(s) {
  if (s.mastered) return 3;
  if (s.label === "Getting stronger") return 2;
  if (s.label === "Practising") return 1;
  return 0;
}

/** Strand key from the server's strand text, e.g. "B. Number" -> "B", "B3. Language Conventions" -> "LB3". */
export function strandKey(s) {
  const m = /^([A-Z]\d?)\./.exec(s.strand) || [null, "?"];
  return (s.subject === "language" ? "L" : "") + m[1];
}

export function groupByStrand(skills) {
  const out = new Map();
  for (const s of skills) { const k = strandKey(s); if (!out.has(k)) out.set(k, []); out.get(k).push(s); }
  return out;
}

/** Overall stage of a group of skills (for regions, planets, fog). */
export function groupStage(list) {
  if (!list.length) return 0;
  const avg = list.reduce((a, s) => a + stageOf(s), 0) / list.length;
  const started = list.some((s) => stageOf(s) > 0);
  if (avg >= 2) return 3;
  if (avg >= 1) return 2;
  return started ? 1 : 0;
}

/** A likely next skill for "today's expedition" (the server makes the real choice when the round starts). */
export function likelyNext(skills, subject) {
  const list = skills.filter((s) => !subject || s.subject === subject);
  return list.find((s) => s.review_due) || list.find((s) => s.label === "Practising") || list.find((s) => s.label === "New") || list[0] || null;
}

// ------------------------------------------------------------------ battle words (call signs: never names)

export const SIGNS = {
  wizard: [
    ["Amber", "Candle", "Silver", "Ember", "Moonlit", "Velvet", "Gilded", "Hidden", "Ivory", "Midnight", "Scarlet", "Verdant", "Whispering", "Starlit", "Copper", "Winding", "Hollow", "Radiant", "Quiet", "Azure", "Burgundy", "Dusky", "Lantern", "Marble"],
    ["Scholar", "Scribe", "Archivist", "Seer", "Inkwell", "Quill", "Rune", "Oracle", "Tome", "Keeper", "Gargoyle", "Lynx", "Raven", "Hare", "Moth", "Spire", "Sigil", "Cipher", "Alchemist", "Astronomer", "Binder", "Chronicler", "Illuminator", "Stag"],
  ],
  forest: [
    ["Mossy", "Golden", "Misty", "Quiet", "Sunlit", "Tall", "Amber", "Dappled", "Early", "Hidden", "Northern", "Rainy", "Rustling", "Shady", "Silver", "Southern", "Sturdy", "Swift", "Wandering", "Wild", "Windy", "Woodland", "Autumn", "Spring"],
    ["Cedar", "Fern", "Heron", "Marten", "Oak", "Owl", "Pine", "Sparrow", "Birch", "Beaver", "Chickadee", "Dragonfly", "Elk", "Finch", "Fox", "Hemlock", "Lynx", "Maple", "Moose", "Otter", "Tamarack", "Trout", "Warbler", "Wren"],
  ],
  sea: [
    ["Abyss", "Coral", "Kelp", "Pearl", "Current", "Harbour", "Lantern", "Nautilus", "Sounding", "Trench", "Tidal", "Beacon", "Cobalt", "Driftwood", "Fathom", "Glacier", "Lagoon", "Marlin", "Meridian", "Plankton", "Reef", "Saltwater", "Sonar", "Undertow"],
    ["Diver", "Pilot", "Orca", "Manta", "Seahorse", "Octopus", "Narwhal", "Turtle", "Dolphin", "Otter", "Barracuda", "Urchin", "Starfish", "Cuttlefish", "Heron", "Lobster", "Osprey", "Puffin", "Seal", "Squid", "Tern", "Walrus", "Whale", "Wrasse"],
  ],
  space: [
    ["NOVA", "ASTRA", "COMET", "ION", "QUASAR", "VEGA", "ORION", "LYRA", "PULSAR", "SOLAR", "NEBULA", "ZENITH", "AURORA", "CINDER", "HALO", "RIGEL", "TITAN", "VECTOR", "ECHO", "FLARE", "ATLAS", "POLARIS", "SIRIUS", "KESTREL"],
    ["FALCON", "WRAITH", "LANCER", "RANGER", "HERON", "SPARROW", "MANTIS", "PHOENIX", "RAVEN", "OTTER", "LYNX", "VIPER", "WOLF", "DRIFT", "ARROW", "KITE", "COMPASS", "BEACON", "FOX", "HAWK", "STAG", "ORCA", "SWIFT", "MERLIN"],
  ],
  journal: [
    ["Naturalist", "Botanist", "Surveyor", "Sketcher", "Collector", "Tracker", "Ranger", "Pathfinder", "Observer", "Keeper", "Wanderer", "Rambler", "Field Scribe", "Seeker", "Archivist", "Explorer", "Beachcomber", "Birder", "Stargazer", "Mapper", "Gardener", "Scout", "Recorder", "Fern-hunter"],
    ["Wren", "Fern", "Moss", "Heron", "Lark", "Sorrel", "Thistle", "Juniper", "Bramble", "Willow", "Finch", "Hazel", "Rowan", "Sedge", "Clover", "Linden", "Marten", "Plover", "Sparrow", "Tansy", "Yarrow", "Aspen", "Birch", "Pippin"],
  ],
  map: [
    ["Wanderer", "Ranger", "Knight", "Herald", "Warden", "Scout", "Squire", "Bard", "Pilgrim", "Seeker", "Pathfinder", "Sentinel", "Captain", "Keeper", "Rider", "Envoy", "Archer", "Steward", "Mapmaker", "Smith", "Falconer", "Lorekeeper", "Guardian", "Voyager"],
    ["of Thornfield", "of Ashford", "of Greywater", "of Brackenmoor", "of Elmstead", "of Highcrag", "of Willowmere", "of Stonebridge", "of Oakhollow", "of Redcliff", "of Mistvale", "of Larkspur", "of Fernwick", "of Ironhold", "of Dunmere", "of Briarwood", "of Coldharbour", "of Westmarch", "of Amberly", "of Rookhaven", "of Silverdell", "of Hollowfen", "of Kingsreach", "of Duskwater"],
  ],
};
export function callSign(world, sign) {
  const [a, b] = SIGNS[world] || SIGNS.space;
  const s = `${a[sign[0] % a.length]} ${b[sign[1] % b.length]}`;
  return world === "space" ? s : s;
}
export const MESSAGES = ["Good luck!", "Nice one!", "Well played!", "Great battle!", "Thanks!", "Wow!"];

// ------------------------------------------------------------------ rewards (same 12 slots in every world, drawn differently)

export const CATEGORY_OF = (k) => ["a", "b", "c"][(k - 1) % 3];

export const REWARDS = {
  wizard: {
    cats: { a: "Binding", b: "Candle flame", c: "Seal" },
    looks: ["Book of beginnings", "Scholar's book", "Grand book of spells"],
    items: [
      null,
      { name: "Emerald leather", color: "#1f6b4a" }, { name: "Gold flame", color: "#ffd060" }, { name: "Raven", glyph: "raven" },
      { name: "Midnight leather", color: "#26407e" }, { name: "Rose flame", color: "#ff8f9c" }, { name: "Key", glyph: "key" },
      { name: "Ivory vellum", color: "#d8caa8" }, { name: "Violet flame", color: "#b48cff" }, { name: "Moon", glyph: "moon" },
      { name: "Plum velvet", color: "#6b3470" }, { name: "Green flame", color: "#6ff0a8" }, { name: "Seven Stars", glyph: "stars" },
    ],
    base: { a: { name: "Burgundy leather", color: "#8a2b36" }, b: { name: "Warm flame", color: "#ffb45c" }, c: { name: "None", glyph: null } },
  },
  forest: {
    cats: { a: "Journal cover", b: "Ribbon", c: "Cover stamp" },
    looks: ["Pocket journal", "Expedition journal", "Master journal"],
    items: [
      null,
      { name: "Moss green", color: "#4d6b34" }, { name: "Gold ribbon", color: "#d9a93a" }, { name: "Oak Leaf", glyph: "oak" },
      { name: "River slate", color: "#4a626c" }, { name: "Cream ribbon", color: "#eadcb8" }, { name: "Paw Print", glyph: "paw" },
      { name: "Birch bark", color: "#c9b994" }, { name: "Blue ribbon", color: "#3f6f9c" }, { name: "Feather", glyph: "feather" },
      { name: "Maple red", color: "#9c3b24" }, { name: "Fern ribbon", color: "#5f8f45" }, { name: "Pine", glyph: "pine" },
    ],
    base: { a: { name: "Saddle leather", color: "#7a4a26" }, b: { name: "Red ribbon", color: "#a8322a" }, c: { name: "None", glyph: null } },
  },
  sea: {
    cats: { a: "Hull paint", b: "Lamp glass", c: "Hull emblem" },
    looks: ["Survey sub", "Expedition sub", "Trench sub"],
    items: [
      null,
      { name: "Signal Yellow", color: "#d9a514" },
      { name: "Clear White lamp", color: "#fff4e2" },
      { name: "Nautilus", glyph: "nautilus" },
      { name: "Polar White", color: "#cfd8d8" },
      { name: "Candle lamp", color: "#ffb45c" },
      { name: "Anchor", glyph: "anchor" },
      { name: "Kelp Green", color: "#2f6b48" },
      { name: "Rose lamp", color: "#ffb0a0" },
      { name: "Manta", glyph: "manta" },
      { name: "Midnight", color: "#1d3358" },
      { name: "Gold lamp", color: "#ffd060" },
      { name: "Compass Star", glyph: "star" },
    ],
    base: { a: { name: "Rescue Orange", color: "#d9571b" }, b: { name: "Warm lamp", color: "#ffd9a0" }, c: { name: "None", glyph: null } },
  },
  space: {
    cats: { a: "Paint", b: "Engine glow", c: "Insignia" },
    looks: ["Scout", "Explorer", "Voyager"],
    items: [
      null,
      { name: "Ion Blue", color: "#2f7de1", color2: "#cfe6ff" },
      { name: "Cyan Burn", color: "#3ff2ff" },
      { name: "Comet", glyph: "comet" },
      { name: "Nebula Rose", color: "#c4467f", color2: "#ffd1e6" },
      { name: "Solar Gold", color: "#ffbf3f" },
      { name: "Twin Moons", glyph: "moons" },
      { name: "Graphite Stripe", color: "#3b4250", color2: "#f2b134" },
      { name: "Violet Drive", color: "#a66bff" },
      { name: "Ringed World", glyph: "ring" },
      { name: "Aurora Green", color: "#2fbf8f", color2: "#e8fff6" },
      { name: "White Dwarf", color: "#f4f7ff" },
      { name: "Voyager Crest", glyph: "crest" },
    ],
    base: { a: { name: "Hull Grey", color: "#8a96a8", color2: "#e9eef5" }, b: { name: "Standard Blue", color: "#5aa9ff" }, c: { name: "None", glyph: null } },
  },
  journal: {
    cats: { a: "Cover", b: "Tape", c: "Stamp" },
    looks: ["Pocket Notebook", "Field Journal", "Expedition Folio"],
    items: [
      null,
      { name: "Field Green canvas", color: "#56653d" },
      { name: "Moss stripe tape", color: "#8fa06a", pattern: "stripe" },
      { name: "Fern stamp", glyph: "fern" },
      { name: "Oxblood leather", color: "#5e1f1a" },
      { name: "Botanical tape", color: "#d9c79a", pattern: "leaf" },
      { name: "Owl stamp", glyph: "owl" },
      { name: "Indigo cloth", color: "#26385a" },
      { name: "Map tape", color: "#c9b48a", pattern: "map" },
      { name: "Compass stamp", glyph: "compass" },
      { name: "Gilt-edged morocco", color: "#2f2418", gilt: true },
      { name: "Gold leaf tape", color: "#c9a14a", pattern: "gold" },
      { name: "Society seal stamp", glyph: "seal" },
    ],
    base: { a: { name: "Brown leather", color: "#6b4a2e" }, b: { name: "Plain tape", color: "#e8dcc0", pattern: "plain" }, c: { name: "Explorer's mark", glyph: "mark" } },
  },
  map: {
    cats: { a: "Banner", b: "Compass", c: "Relic" },
    looks: ["Wanderer", "Ranger", "Warden"],
    items: [
      null,
      { name: "Crimson Banner", color: "#8e2f1f" },
      { name: "Brass Compass", glyph: "brass" },
      { name: "Iron Key", glyph: "key" },
      { name: "Forest Pennant", color: "#4f6a2e" },
      { name: "Star Compass", glyph: "star" },
      { name: "Silver Lantern", glyph: "lantern" },
      { name: "Azure Standard", color: "#2f5878" },
      { name: "Seafarer's Rose", glyph: "rose" },
      { name: "Ancient Horn", glyph: "horn" },
      { name: "Golden Gonfalon", color: "#b8892f" },
      { name: "Astrolabe", glyph: "astrolabe" },
      { name: "Star Shard", glyph: "shard" },
    ],
    base: { a: { name: "Traveller's Flag", color: "#7a6a4f" }, b: { name: "Simple Compass", glyph: "simple" }, c: { name: "Walking Staff", glyph: "staff" } },
  },
};

/** The item a student is wearing in a category (falls back to the starting item). */
export function worn(world, cosmetics, cat) {
  const k = cosmetics?.[world]?.[cat] ?? 0;
  const R = REWARDS[world];
  return k && R.items[k] && CATEGORY_OF(k) === cat ? { k, ...R.items[k] } : { k: 0, ...R.base[cat] };
}

// ------------------------------------------------------------------ the class goal island (Field Journal and Adventure Map)

/** A fixed island shape split into 8 regions, revealed one by one as the class goal grows. */
export function islandShape() {
  const cx = 500, cy = 330, pts = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const N = 72;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = 1 + 0.18 * Math.sin(a * 3 + 0.7) + 0.1 * Math.sin(a * 7 + 2) + 0.06 * (rnd() - 0.5);
    pts.push([cx + Math.cos(a) * 330 * r, cy + Math.sin(a) * 210 * r]);
  }
  const coast = "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join("L") + "Z";
  const regions = [];
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2 - Math.PI / 2, a1 = ((k + 1) / 8) * Math.PI * 2 - Math.PI / 2;
    const far = 600;
    regions.push(`M${cx},${cy}L${(cx + Math.cos(a0) * far).toFixed(1)},${(cy + Math.sin(a0) * far).toFixed(1)}L${(cx + Math.cos((a0 + a1) / 2) * far).toFixed(1)},${(cy + Math.sin((a0 + a1) / 2) * far).toFixed(1)}L${(cx + Math.cos(a1) * far).toFixed(1)},${(cy + Math.sin(a1) * far).toFixed(1)}Z`);
  }
  // landmarks in each region (center of each sector, inside the coast)
  const marks = [];
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2 - Math.PI / 2;
    marks.push([cx + Math.cos(a) * 190, cy + Math.sin(a) * 125]);
  }
  return { coast, regions, marks, cx, cy, pts };
}

// ------------------------------------------------------------------ little helpers

export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Builds an element from an SVG string (our own drawings only, never student or server text). */
export function svgNode(str) {
  const t = document.createElement("template");
  t.innerHTML = str.trim();
  return t.content.firstElementChild;
}

/** Escapes text for use inside our SVG strings. */
export function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

/** Loads a world's stylesheet once. */
export function loadCss(name) {
  if (document.querySelector(`link[data-world="${name}"]`)) return Promise.resolve();
  return new Promise((res) => {
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = `css/${name}.css?v=202612252100`; l.dataset.world = name;
    l.onload = () => res(); l.onerror = () => res();
    document.head.append(l);
  });
}
