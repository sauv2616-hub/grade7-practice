// Specimen plates for the Explorer's Field Journal. Every skill is a specimen. Its drawing grows with the skill:
//   stage 0: a faint pencil outline (not observed yet)    stage 1: a pencil sketch
//   stage 2: a detailed ink drawing with hatching          stage 3: a finished watercolour
// All drawn here from simple geometry, in one consistent ink-and-wash style. viewBox 0 0 100 100.
import { hashStr, seeded } from "./core.js?v=202612252156";

const f = (n) => n.toFixed(1);

function spiral(cx, cy, a, b, turns, steps = 120) {
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * turns * Math.PI * 2, r = a * Math.exp(b * t);
    d += `${i ? "L" : "M"}${f(cx + Math.cos(t) * r)},${f(cy + Math.sin(t) * r)}`;
  }
  return d;
}

const DRAW = {
  nautilus() {
    const outline = spiral(52, 52, 2.2, 0.2, 2.6);
    let chambers = "";
    for (let i = 4; i < 14; i++) { const t = i * 0.55, r1 = 2.2 * Math.exp(0.2 * t), r2 = 2.2 * Math.exp(0.2 * (t + Math.PI * 2)); chambers += `M${f(52 + Math.cos(t) * r1)},${f(52 + Math.sin(t) * r1)}Q${f(52 + Math.cos(t + 0.4) * (r1 + r2) / 2)},${f(52 + Math.sin(t + 0.4) * (r1 + r2) / 2)} ${f(52 + Math.cos(t) * r2)},${f(52 + Math.sin(t) * r2)}`; }
    return { body: "M90,58C90,82 70,94 50,92C26,90 12,74 13,52C14,30 32,14 54,14C74,15 88,30 90,48Z", lines: [outline, chambers], hatch: "M30 80l6-6M36 84l8-8M44 88l8-8M24 72l6-6", color: "#c98c55", accent: "#8a4b2a" };
  },
  scallop() {
    let ribs = "";
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.12 + 0.76 * (i / 10)); ribs += `M50,82L${f(50 - Math.cos(a) * 40)},${f(82 - Math.sin(a) * 60)}`; }
    return { body: "M50,84C30,84 12,60 12,44C12,28 30,18 50,18C70,18 88,28 88,44C88,60 70,84 50,84Z", lines: [ribs, "M40,84h20l-4,8h-12z"], hatch: "M20 52l4 4M24 44l4 4M76 52l-4 4M74 44l-4 4", color: "#e3a07a", accent: "#b25b3a" };
  },
  snail() {
    return { body: "M10,80C20,74 40,72 60,74C72,75 86,78 92,82C70,86 30,86 10,80Z", lines: [spiral(52, 52, 1.8, 0.22, 2.4), "M84,78C88,66 86,60 82,56M88,79C94,70 94,64 90,60", "M30,74C26,60 30,40 52,30C70,24 82,40 80,56C78,68 66,72 56,70"], hatch: "M40 64l6-6M46 68l6-6M58 66l6-6", color: "#b9895a", accent: "#6e8a5a" };
  },
  beetle() {
    let legs = "";
    for (const s of [-1, 1]) for (const y of [44, 56, 68]) legs += `M${50 + s * 16},${y}l${s * 14},${y < 50 ? -8 : y > 60 ? 10 : 2}l${s * 6},${y < 50 ? -6 : 6}`;
    return { body: "M50,30C66,30 72,46 72,60C72,78 62,90 50,90C38,90 28,78 28,60C28,46 34,30 50,30Z", lines: ["M50,32V90", "M40,30C40,22 60,22 60,30", "M44,22l-8,-10M56,22l8,-10", legs], hatch: "M36 48l6-4M34 58l8-6M36 70l6-4M64 48l-6-4M66 58l-8-6M64 70l-6-4", color: "#3f6e5b", accent: "#2b4a6e" };
  },
  fern() {
    let leaves = "";
    for (let i = 0; i < 9; i++) { const t = i / 9, x = 50 + Math.sin(t * 2) * 6, y = 88 - t * 72, L = 26 * (1 - t * 0.75); leaves += `M${f(x)},${f(y)}q${f(-L * 0.6)},${f(-L * 0.2)} ${f(-L)},${f(-L * 0.45)}M${f(x)},${f(y)}q${f(L * 0.6)},${f(-L * 0.2)} ${f(L)},${f(-L * 0.45)}`; }
    return { body: null, lines: ["M50,92C52,70 58,40 50,14", leaves], hatch: "", color: "#69734b", accent: "#4d5a32", stroke: 1.6 };
  },
  pinecone() {
    let sc = "";
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { const x = 34 + c * 10 + (r % 2) * 5, y = 30 + r * 10; sc += `M${x},${y}q5,6 10,0`; }
    return { body: "M50,20C66,24 72,44 70,62C68,80 58,90 50,90C42,90 32,80 30,62C28,44 34,24 50,20Z", lines: [sc, "M50,20V10"], hatch: "M36 70l4 4M44 76l4 4M58 76l-4 4", color: "#8b5e3c", accent: "#5a3a22" };
  },
  leaf() {
    return { body: "M50,90C40,80 22,76 24,62C14,58 16,44 26,42C20,30 32,22 40,26C42,14 58,14 60,26C68,22 80,30 74,42C84,44 86,58 76,62C78,76 60,80 50,90Z", lines: ["M50,96V30", "M50,70L34,58M50,70L66,58M50,54L36,42M50,54L64,42M50,40L44,30M50,40L56,30"], hatch: "M30 64l6 4M68 64l-6 4", color: "#b5853a", accent: "#8e3b2a" };
  },
  mushroom() {
    let gills = "";
    for (let i = 0; i < 9; i++) gills += `M${24 + i * 6.5},50L${40 + i * 2.5},56`;
    return { body: "M14,50C14,26 32,14 50,14C68,14 86,26 86,50Z", lines: ["M42,56C40,70 38,82 36,92H64C62,82 60,70 58,56", gills, "M30,30a4,3 0 1,0 0.1,0M56,24a5,3 0 1,0 0.1,0M70,36a3,2 0 1,0 0.1,0"], hatch: "M44 70l6-4M42 80l8-6M44 88l6-4", color: "#b8473a", accent: "#e9dcc0" };
  },
  acorn() {
    return { body: "M30,48C30,72 40,90 50,90C60,90 70,72 70,48Z", lines: ["M26,48C26,34 36,28 50,28C64,28 74,34 74,48Z", "M50,28V16q4,-4 8,-2", "M30,38h40M28,44h44M34,32h32"], hatch: "M38 60l4 6M46 64l4 6M56 62l4 6", color: "#a8773f", accent: "#6b4a2b" };
  },
  butterfly() {
    return { body: "M50,48C40,22 12,18 14,38C16,52 34,54 48,52C34,58 22,72 30,82C38,90 48,72 50,58C52,72 62,90 70,82C78,72 66,58 52,52C66,54 84,52 86,38C88,18 60,22 50,48Z", lines: ["M50,36V76", "M50,36q-6,-14 -12,-16M50,36q6,-14 12,-16", "M26,34a5,5 0 1,0 0.1,0M74,34a5,5 0 1,0 0.1,0"], hatch: "M20 40l6 4M80 40l-6 4M32 74l4-4M68 74l-4-4", color: "#2f6f9a", accent: "#d38a2e" };
  },
  dragonfly() {
    return { body: "M50,14C54,14 54,22 50,22C46,22 46,14 50,14Z", lines: ["M50,22V92", "M50,30C34,22 14,24 12,30C14,36 34,36 50,32", "M50,30C66,22 86,24 88,30C86,36 66,36 50,32", "M50,40C36,38 18,42 16,48C20,52 38,48 50,42", "M50,40C64,38 82,42 84,48C80,52 62,48 50,42", "M48,50h4M48,58h4M48,66h4M48,74h4M48,82h4"], hatch: "M20 30h8M72 30h8M24 46h6M70 46h6", color: "#3d8a8a", accent: "#2f4a63" };
  },
  moth() {
    return { body: "M50,40C38,24 14,26 12,44C12,56 30,60 48,56C40,64 34,76 42,82C48,84 50,70 50,62C50,70 52,84 58,82C66,76 60,64 52,56C70,60 88,56 88,44C86,26 62,24 50,40Z", lines: ["M50,34V74", "M50,36q-8,-12 -16,-10M50,36q8,-12 16,-10", "M24,44q10,-6 20,2M76,44q-10,-6 -20,2"], hatch: "M22 50l6-2M78 50l-6-2", color: "#9a8a6e", accent: "#5c4a35" };
  },
  feather() {
    let barbs = "";
    for (let i = 0; i < 14; i++) { const y = 20 + i * 5; barbs += `M50,${y}q-12,4 -20,${8 - i * 0.2}M50,${y}q12,4 20,${8 - i * 0.2}`; }
    return { body: "M50,12C66,24 72,50 66,74C60,86 54,90 50,92C46,90 40,86 34,74C28,50 34,24 50,12Z", lines: ["M50,10V96", barbs], hatch: "", color: "#4f6f8f", accent: "#2f4a63" };
  },
  flower() {
    let petals = "";
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; petals += `M50,40Q${f(50 + Math.cos(a - 0.4) * 26)},${f(40 + Math.sin(a - 0.4) * 26)} ${f(50 + Math.cos(a) * 28)},${f(40 + Math.sin(a) * 28)}Q${f(50 + Math.cos(a + 0.4) * 26)},${f(40 + Math.sin(a + 0.4) * 26)} 50,40`; }
    return { body: "M50,40m-26,0a26,26 0 1,0 52,0a26,26 0 1,0 -52,0", lines: [petals, "M50,40m-6,0a6,6 0 1,0 12,0a6,6 0 1,0 -12,0", "M50,66C48,76 52,86 50,96", "M50,80c-8,-6 -16,-4 -18,0c6,4 14,4 18,0"], hatch: "", color: "#c4505a", accent: "#e0b04a" };
  },
};

const FAMILIES = {
  B: ["nautilus", "scallop", "snail", "beetle"],
  C: ["fern", "pinecone", "leaf"],
  D: ["mushroom", "acorn", "moth"],
  E: ["butterfly", "dragonfly", "moth"],
  F: ["acorn", "pinecone", "leaf"],
  LB2: ["feather", "flower"],
  LB3: ["flower", "mushroom", "feather"],
};
const NAMES = { nautilus: "Nautilus", scallop: "Scallop shell", snail: "Garden snail", beetle: "Ground beetle", fern: "Sword fern", pinecone: "Pine cone", leaf: "Oak leaf", mushroom: "Fly agaric", acorn: "Acorn", butterfly: "Swallowtail", dragonfly: "Dragonfly", moth: "Luna moth", feather: "Jay feather", flower: "Wild poppy" };

/** The specimen for a skill: which drawing, its name and a small colour variation. */
export function specimenFor(skill, strand, index) {
  const fam = FAMILIES[strand] || FAMILIES.B;
  const kind = fam[index % fam.length];
  return { kind, name: NAMES[kind], hue: (hashStr(skill.id) % 40) - 20 };
}

/** SVG for a specimen at a stage (0-3). Uses the filters defined by specimenDefs(). */
export function specimenSvg(kind, stage, { hue = 0, size = 100, label = "" } = {}) {
  const s = DRAW[kind]();
  const r = seeded(hashStr(kind));
  const pencil = stage <= 1;
  const ink = pencil ? (stage === 0 ? "#b9ad95" : "#7d7262") : "#2b2118";
  const sw = (s.stroke || 1.2) * (pencil ? 0.8 : 1);
  const dash = stage === 0 ? ` stroke-dasharray="2 3"` : "";
  const filt = pencil ? ` filter="url(#jr-pencil)"` : "";
  let out = `<svg viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${label}" class="spec st${stage}">`;
  if (stage === 3) {
    out += `<g filter="url(#jr-water)" opacity=".85" style="filter:url(#jr-water) hue-rotate(${hue}deg)">`;
    if (s.body) out += `<path d="${s.body}" fill="${s.color}"/>`;
    for (const l of s.lines) out += `<path d="${l}" fill="none" stroke="${s.color}" stroke-width="5" stroke-linecap="round" opacity=".5"/>`;
    out += `<circle cx="${30 + r() * 40}" cy="${30 + r() * 40}" r="12" fill="${s.accent}" opacity=".45"/></g>`;
  }
  out += `<g fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${dash}${filt}>`;
  if (s.body) out += `<path d="${s.body}"/>`;
  for (const l of s.lines) out += `<path d="${l}"/>`;
  if (stage >= 2 && s.hatch) out += `<path d="${s.hatch}" stroke-width=".7"/>`;
  out += `</g></svg>`;
  return out;
}

/** Filters for pencil and watercolour, added once to the page. */
export function specimenDefs() {
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
    <filter id="jr-pencil" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.4"/></filter>
    <filter id="jr-water" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="8" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="7" result="d"/><feGaussianBlur in="d" stdDeviation=".8"/></filter>
    <filter id="jr-rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4"/></filter>
  </defs></svg>`;
}
