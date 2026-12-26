// The Forgotten Realm: a hand-drawn fantasy map, generated the same way every time (fixed seeds) in one consistent
// pen-and-ink style: individual peaks with hatched shadows, forests of single trees, winding rivers, dotted roads,
// a castle, a tower, an abbey, a harbour, villages, a compass rose and a decorated border. Our own world and names.
import { seeded } from "./core.js?v=202612252317";

export const W = 1600, H = 1000;
const INK = "#3b2816", RED = "#8e2f1f", RIVER = "#3d6478", FOREST = "#66753c", GOLD = "#b8892f";
const f = (n) => n.toFixed(1);

/** The regions: one per strand, plus the misty east (future content). */
export const REGIONS = {
  B: { name: "Fraction Keep", sub: "Number", x: 560, y: 540, r: 130, emblem: "castle", blurb: "A walled castle where numbers are weighed, split and shared." },
  C: { name: "The Algebra Peaks", sub: "Algebra", x: 820, y: 300, r: 150, emblem: "peak", blurb: "A high range of patterns and unknowns. Every path climbs." },
  D: { name: "The Data Marsh", sub: "Data", x: 830, y: 760, r: 130, emblem: "reed", blurb: "Winding channels where every reed and ripple is counted." },
  E: { name: "Geometry Wood", sub: "Spatial Sense", x: 330, y: 370, r: 140, emblem: "tree", blurb: "An ancient forest of circles, angles and strange shapes." },
  F: { name: "Coin Harbour", sub: "Financial Literacy", x: 1230, y: 660, r: 115, emblem: "coin", blurb: "A busy port where merchants trade, save and borrow." },
  LB2: { name: "Wordwell Abbey", sub: "Words", x: 1170, y: 300, r: 115, emblem: "book", blurb: "Quiet halls holding every word ever written." },
  LB3: { name: "The Grammar Tower", sub: "Language Conventions", x: 1040, y: 500, r: 100, emblem: "tower", blurb: "A tall tower where sentences are built stone by stone." },
};
export const MISTY = { name: "The Misty East", x: 1440, y: 420, r: 120 };

function coast() {
  const r = seeded(11), pts = [], N = 140, cx = 780, cy = 520;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    let rad = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7 + 0.4) + 0.045 * Math.sin(a * 13 + 2) + 0.025 * (r() - 0.5);
    if (a > 5.6 || a < 0.5) rad *= 1.05; // eastern cape
    pts.push([cx + Math.cos(a) * 640 * rad, cy + Math.sin(a) * 380 * rad]);
  }
  return pts;
}
const COAST = coast();
const pathOf = (pts, close = true) => "M" + pts.map((p) => `${f(p[0])},${f(p[1])}`).join("L") + (close ? "Z" : "");

function inside(x, y) {
  let c = false;
  for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
    const [xi, yi] = COAST[i], [xj, yj] = COAST[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function peak(x, y, s, shade = true) {
  const h = 34 * s, w = 26 * s;
  let g = `<path d="M${f(x - w)},${f(y)}L${f(x - w * 0.2)},${f(y - h)}L${f(x)},${f(y - h * 0.82)}L${f(x + w * 0.25)},${f(y - h * 1.02)}L${f(x + w)},${f(y)}" fill="#efe4c4" stroke="${INK}" stroke-width="${f(1.3 * s)}" stroke-linejoin="round"/>`;
  if (shade) for (let i = 1; i < 6; i++) { const t = i / 6; g += `<path d="M${f(x + w * 0.25 - t * 4 * s)},${f(y - h * 1.02 + t * h)}l${f(w * 0.55 * (1 - t * 0.2))},${f(4 * s)}" stroke="${INK}" stroke-width="${f(0.6 * s)}"/>`; }
  g += `<path d="M${f(x - w * 0.2)},${f(y - h)}l${f(-3 * s)},${f(9 * s)}l${f(4 * s)},${f(-2 * s)}" fill="none" stroke="${INK}" stroke-width="${f(0.7 * s)}"/>`;
  return g;
}
function tree(x, y, s, r) {
  const h = (14 + r() * 6) * s, w = (6 + r() * 2) * s;
  return `<path d="M${f(x)},${f(y)}v${f(-h * 0.35)}" stroke="${INK}" stroke-width="${f(0.8 * s)}"/><path d="M${f(x - w)},${f(y - h * 0.3)}Q${f(x - w * 1.1)},${f(y - h)} ${f(x)},${f(y - h * 1.15)}Q${f(x + w * 1.1)},${f(y - h)} ${f(x + w)},${f(y - h * 0.3)}Z" fill="${FOREST}" fill-opacity=".55" stroke="${INK}" stroke-width="${f(0.9 * s)}"/><path d="M${f(x + w * 0.2)},${f(y - h * 0.5)}l${f(w * 0.5)},${f(-h * 0.2)}" stroke="${INK}" stroke-width="${f(0.5 * s)}"/>`;
}
function house(x, y, s = 1) {
  return `<path d="M${f(x - 6 * s)},${f(y)}v${f(-7 * s)}h${f(12 * s)}v${f(7 * s)}Z" fill="#efe4c4" stroke="${INK}" stroke-width=".9"/><path d="M${f(x - 8 * s)},${f(y - 7 * s)}L${f(x)},${f(y - 13 * s)}L${f(x + 8 * s)},${f(y - 7 * s)}Z" fill="${RED}" fill-opacity=".7" stroke="${INK}" stroke-width=".9"/>`;
}
function label(x, y, text, size = 22, { italic = true, caps = false, spacing = 0, color = INK, cls = "" } = {}) {
  return `<text x="${f(x)}" y="${f(y)}" text-anchor="middle" class="lbl ${cls}" font-size="${size}" ${italic ? 'font-style="italic"' : ""} letter-spacing="${spacing}" fill="${color}">${caps ? text.toUpperCase() : text}</text>`;
}

function castle(x, y) {
  let g = `<g stroke="${INK}" stroke-width="1.4" fill="#efe4c4">`;
  g += `<path d="M${x - 70},${y + 30}v-40h140v40z"/>`;
  for (let i = 0; i < 7; i++) g += `<rect x="${x - 70 + i * 20}" y="${y - 16}" width="10" height="7"/>`;
  for (const dx of [-80, 60]) g += `<rect x="${x + dx}" y="${y - 40}" width="20" height="70"/><path d="M${x + dx - 4},${y - 40}l14,-22 14,22z" fill="${RED}" fill-opacity=".75"/>`;
  g += `<rect x="${x - 16}" y="${y - 70}" width="32" height="80"/><path d="M${x - 20},${y - 70}l20,-30 20,30z" fill="${RED}" fill-opacity=".75"/><path d="M${x},${y - 100}v-22l18,6 -18,6" fill="${GOLD}"/>`;
  g += `<path d="M${x - 10},${y + 30}v-18a10,10 0 0 1 20,0v18" fill="#3b2816" fill-opacity=".85"/>`;
  for (const [wx, wy] of [[x - 6, y - 50], [x + 2, y - 50], [x - 74, y - 20], [x + 66, y - 20]]) g += `<rect x="${wx}" y="${wy}" width="4" height="7" fill="${INK}"/>`;
  return g + `</g>`;
}
function towerArt(x, y) {
  return `<g stroke="${INK}" stroke-width="1.4" fill="#efe4c4"><path d="M${x - 16},${y + 20}l4,-110h24l4,110z"/><path d="M${x - 16},${y - 90}l16,-46 16,46z" fill="#2f5878" fill-opacity=".7"/><path d="M${x},${y - 136}v-16l12,4 -12,4" fill="${RED}"/>${[0, 1, 2, 3].map((i) => `<rect x="${x - 3}" y="${y - 76 + i * 22}" width="6" height="10" fill="${INK}"/>`).join("")}<path d="M${x - 14},${y - 30}h28M${x - 15},${y - 60}h30" stroke-width=".8"/></g>`;
}
function abbey(x, y) {
  return `<g stroke="${INK}" stroke-width="1.3" fill="#efe4c4"><path d="M${x - 60},${y + 20}v-40h120v40z"/><path d="M${x - 66},${y - 20}l66,-30 66,30z" fill="${RED}" fill-opacity=".6"/>${[0, 1, 2, 3, 4].map((i) => `<path d="M${x - 48 + i * 22},${y + 12}v-16a6,6 0 0 1 12,0v16" fill="${INK}" fill-opacity=".8"/>`).join("")}<rect x="${x + 50}" y="${y - 60}" width="18" height="80"/><path d="M${x + 46},${y - 60}l13,-24 13,24z" fill="${RED}" fill-opacity=".6"/><circle cx="${x + 59}" cy="${y - 44}" r="5" fill="none"/></g>`;
}
function harbour(x, y) {
  let g = `<g stroke="${INK}" stroke-width="1.1">`;
  const r = seeded(4);
  for (let i = 0; i < 9; i++) g += house(x - 50 + (i % 5) * 22 + r() * 6, y - 10 + Math.floor(i / 5) * 20, 1.1);
  g += `<path d="M${x + 40},${y + 30}h90" stroke-width="5" stroke="#6b4a2e"/><path d="M${x + 60},${y + 30}v12M${x + 100},${y + 30}v12" stroke="#6b4a2e" stroke-width="3"/>`;
  for (const [bx, by] of [[x + 110, y + 64], [x + 160, y + 20], [x + 70, y + 80]]) g += `<path d="M${bx - 14},${by}h28l-6,8h-16z" fill="#6b4a2e"/><path d="M${bx},${by}v-24l12,20z" fill="#efe4c4"/>`;
  return g + `</g>`;
}

function marsh(x, y) {
  const r = seeded(21);
  let g = `<g stroke="${INK}" stroke-width=".9" fill="none">`;
  for (let i = 0; i < 70; i++) {
    const px = x + (r() - 0.5) * 260, py = y + (r() - 0.5) * 140;
    if (!inside(px, py)) continue;
    if (r() < 0.55) g += `<path d="M${f(px)},${f(py)}l-4,-10M${f(px)},${f(py)}l0,-13M${f(px)},${f(py)}l4,-10"/>`;
    else g += `<path d="M${f(px - 9)},${f(py)}h18" stroke="${RIVER}"/>`;
  }
  g += `<path d="M${x - 140},${y - 10}C${x - 80},${y + 30} ${x - 20},${y - 30} ${x + 40},${y + 10}S${x + 120},${y + 40} ${x + 150},${y + 20}" stroke="${RIVER}" stroke-width="2.4"/>`;
  return g + `</g>`;
}

/** The whole realm as an SVG string. stages: { B: 0-3, ... } decide the fog over each region. */
export function realmSvg({ stages = {}, marker = null, route = null, banner = RED, look = 0, idPrefix = "rm" } = {}) {
  const P = idPrefix;
  const r = seeded(99);
  let s = `<svg class="realm" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Map of the Forgotten Realm">`;
  s += `<defs>
    <filter id="${P}-stain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".008" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .55 0 0 0 0 .42 0 0 0 0 .25 0 0 0 .32 0"/></filter>
    <filter id="${P}-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 .3 0 0 0 0 .22 0 0 0 0 .12 0 0 0 .12 0"/></filter>
    <filter id="${P}-fog" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="60" result="d"/><feGaussianBlur in="d" stdDeviation="14"/></filter>
    <radialGradient id="${P}-vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#4a2f12" stop-opacity=".45"/></radialGradient>
    <pattern id="${P}-sea" width="14" height="8" patternUnits="userSpaceOnUse"><path d="M0 4q3.5 -3 7 0t7 0" fill="none" stroke="${RIVER}" stroke-opacity=".22" stroke-width=".8"/></pattern>
  </defs>`;
  s += `<rect width="${W}" height="${H}" fill="#e9dcb8"/><rect width="${W}" height="${H}" fill="url(#${P}-sea)" opacity=".8"/><rect width="${W}" height="${H}" filter="url(#${P}-stain)"/>`;
  // coastal ripples
  for (let k = 4; k >= 1; k--) {
    const pts = COAST.map(([x, y]) => [780 + (x - 780) * (1 + k * 0.022), 520 + (y - 520) * (1 + k * 0.035)]);
    s += `<path d="${pathOf(pts)}" fill="none" stroke="${RIVER}" stroke-opacity="${0.42 - k * 0.08}" stroke-width="1"/>`;
  }
  s += `<path d="${pathOf(COAST)}" fill="#efe4c4" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`;
  // rivers
  s += `<g fill="none" stroke="${RIVER}" stroke-linecap="round"><path d="M800,330C760,420 700,470 680,560S600,700 560,760 470,860 430,895" stroke-width="2.6"/><path d="M860,340C900,420 960,440 990,520S1080,620 1130,700 1180,800 1210,860" stroke-width="2.4"/><path d="M680,560C720,600 760,620 800,700" stroke-width="1.5"/></g>`;
  // roads
  const road = (pts) => `<path d="M${pts.map((p) => p.join(",")).join("L")}" fill="none" stroke="#6b4a2e" stroke-width="1.8" stroke-dasharray="2 6" stroke-linecap="round"/>`;
  s += road([[560, 540], [700, 520], [860, 520], [1040, 500]]) + road([[1040, 500], [1150, 580], [1230, 640]]) + road([[560, 540], [420, 440], [330, 370]]) + road([[560, 540], [700, 680], [830, 760]]) + road([[1040, 500], [1110, 400], [1170, 300]]) + road([[860, 520], [840, 380], [820, 300]]);
  // bridges
  s += `<g stroke="${INK}" stroke-width="1.4" fill="#efe4c4"><path d="M672,514h24v12h-24z"/><path d="M984,500h22v12h-22z"/></g>`;
  // Geometry Wood and other groves
  let trees = "";
  const grove = (cx, cy, rx, ry, n, sc) => { const list = []; for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()); const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d; if (inside(x, y)) list.push([x, y]); } list.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => (trees += tree(x, y, sc * (0.85 + r() * 0.3), r))); };
  grove(330, 380, 150, 110, 150, 1.05); grove(640, 800, 70, 50, 26, 0.85); grove(1360, 760, 80, 60, 30, 0.9); grove(980, 760, 60, 40, 18, 0.8); grove(1130, 420, 50, 30, 14, 0.8);
  // mountains: the Algebra Peaks and smaller ranges
  let mts = "";
  const range = (pts, sc) => pts.forEach(([x, y]) => { if (inside(x, y)) mts += peak(x, y, sc * (0.8 + r() * 0.4)); });
  const arc = (x0, y0, x1, y1, n, wob) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [x0 + (x1 - x0) * t + (r() - 0.5) * wob, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * -40 + (r() - 0.5) * wob]; });
  range([...arc(640, 300, 1000, 290, 14, 22), ...arc(690, 350, 960, 350, 10, 24)].sort((a, b) => a[1] - b[1]), 1.25);
  range(arc(250, 600, 420, 640, 6, 16).sort((a, b) => a[1] - b[1]), 0.85);
  range(arc(1380, 300, 1480, 420, 6, 14).sort((a, b) => a[1] - b[1]), 0.8);
  s += `<g>${trees}</g><g>${mts}</g>`;
  s += marsh(830, 770);
  s += castle(560, 540) + towerArt(1040, 520) + abbey(1170, 320) + harbour(1230, 650);
  // villages
  for (const [x, y, n] of [[700, 640, "Millbrook"], [940, 420, "Highfold"], [460, 700, "Thornwick"], [1300, 520, "Saltmere"], [420, 250, "Elderwatch"]]) s += `<g>${house(x, y)}${house(x + 14, y + 6, 0.8)}</g>` + label(x + 4, y + 26, n, 15);
  // ruins in the misty east
  s += `<g stroke="${INK}" stroke-width="1.1" fill="none" opacity=".7"><path d="M1420,420v-30M1436,420v-22M1452,420v-34M1414,420h46"/></g>`;
  // ships and a sea serpent? Ships only, on the open sea
  for (const [x, y, sc] of [[230, 860, 1.2], [1430, 900, 1], [130, 220, 0.9]]) s += `<g transform="translate(${x} ${y}) scale(${sc})" stroke="${INK}" stroke-width="1.1"><path d="M-22,0h44l-8,10h-28z" fill="#6b4a2e"/><path d="M0,0v-36l20,30z" fill="#efe4c4"/><path d="M-2,-2v-26l-14,22z" fill="#efe4c4"/><path d="M0,-36l8,-4" stroke="${RED}" stroke-width="2"/></g>`;
  // compass rose
  s += compassRose(150, 800, 70);
  // fog over regions not yet charted (drawn before labels so names stay readable)
  let fog = "";
  for (const [k, R] of Object.entries(REGIONS)) {
    const st = stages[k] ?? 0;
    const op = st === 0 ? 0.92 : st === 1 ? 0.62 : st === 2 ? 0.3 : 0;
    if (op > 0) fog += `<g class="fog f-${k}" data-region="${k}" opacity="${op}" filter="url(#${P}-fog)">${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="${f(R.x + Math.cos(i * 1.3) * R.r * 0.45)}" cy="${f(R.y + Math.sin(i * 1.7) * R.r * 0.3 - 20)}" rx="${f(R.r * 0.85)}" ry="${f(R.r * 0.6)}" fill="#f4ecd4"/>`).join("")}</g>`;
  }
  fog += `<g opacity=".95" filter="url(#${P}-fog)"><ellipse cx="${MISTY.x}" cy="${MISTY.y}" rx="170" ry="230" fill="#f4ecd4"/></g>`;
  s += `<g class="fogs">${fog}</g>`;
  // region names
  for (const [k, R] of Object.entries(REGIONS)) {
    const st = stages[k] ?? 0;
    s += `<g class="rlabel ${st === 0 ? "faint" : ""}">${label(R.x, R.y + (k === "C" ? -90 : k === "B" ? 80 : 70), R.name, k === "C" ? 34 : 28, { caps: k === "C" || k === "B", spacing: k === "C" ? 6 : 1 })}</g>`;
  }
  s += label(MISTY.x, MISTY.y + 10, MISTY.name, 24) + label(MISTY.x, MISTY.y + 36, "unmapped", 15);
  // route and the traveller
  if (route) s += `<path d="M${route.map((p) => p.map(f).join(",")).join("L")}" fill="none" stroke="${RED}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round" class="route"/>`;
  if (marker) s += travellerMark(marker[0], marker[1], banner, look);
  // cartouche and border
  s += `<g transform="translate(330 100)"><path d="M-190,-46h380q14,0 14,14v64q0,14 -14,14h-380q-14,0 -14,-14v-64q0,-14 14,-14z" fill="#efe4c4" stroke="${INK}" stroke-width="2"/><path d="M-180,-38h360v76h-360z" fill="none" stroke="${INK}" stroke-width=".8"/>${label(0, 4, "The Forgotten Realm", 38, { italic: false })}${label(0, 30, "as charted by its travellers", 16)}</g>`;
  s += `<rect width="${W}" height="${H}" fill="url(#${P}-vig)"/><rect width="${W}" height="${H}" filter="url(#${P}-grain)" opacity=".7"/>`;
  s += `<g fill="none" stroke="${INK}"><rect x="14" y="14" width="${W - 28}" height="${H - 28}" stroke-width="3"/><rect x="24" y="24" width="${W - 48}" height="${H - 48}" stroke-width="1"/>`;
  for (let x = 40; x < W - 30; x += 40) s += `<path d="M${x},14v10M${x},${H - 14}v-10" stroke-width="1"/>`;
  for (let y = 40; y < H - 30; y += 40) s += `<path d="M14,${y}h10M${W - 14},${y}h-10" stroke-width="1"/>`;
  for (const [x, y] of [[19, 19], [W - 19, 19], [19, H - 19], [W - 19, H - 19]]) s += `<circle cx="${x}" cy="${y}" r="9" fill="#efe4c4" stroke-width="2"/><circle cx="${x}" cy="${y}" r="3" fill="${RED}" stroke="none"/>`;
  s += `</g>`;
  // invisible hit areas for each region (keyboard and pointer)
  for (const [k, R] of Object.entries(REGIONS)) s += `<ellipse class="hit" data-region="${k}" cx="${R.x}" cy="${R.y - 10}" rx="${R.r}" ry="${R.r * 0.75}" fill="transparent" tabindex="0" role="button" aria-label="${R.name}, ${R.sub}"/>`;
  s += `<ellipse class="hit misty" data-region="misty" cx="${MISTY.x}" cy="${MISTY.y}" rx="120" ry="160" fill="transparent" tabindex="0" role="button" aria-label="The Misty East. Not yet open."/>`;
  return s + `</svg>`;
}

export function compassRose(x, y, R) {
  let g = `<g transform="translate(${x} ${y})" stroke="${INK}" stroke-width="1.2"><circle r="${R}" fill="#efe4c4" fill-opacity=".6"/><circle r="${R * 0.82}" fill="none" stroke-width=".7"/>`;
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g += `<path d="M${f(Math.cos(a) * R * 0.82)},${f(Math.sin(a) * R * 0.82)}L${f(Math.cos(a) * R)},${f(Math.sin(a) * R)}" stroke-width=".7"/>`; }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2, L = i % 2 ? R * 0.5 : R * 0.95, w = R * 0.11;
    const tip = [Math.cos(a) * L, Math.sin(a) * L], l = [Math.cos(a + Math.PI / 2) * w, Math.sin(a + Math.PI / 2) * w], rr = [-l[0], -l[1]];
    g += `<path d="M${f(l[0])},${f(l[1])}L${f(tip[0])},${f(tip[1])}L0,0Z" fill="${INK}"/><path d="M${f(rr[0])},${f(rr[1])}L${f(tip[0])},${f(tip[1])}L0,0Z" fill="#efe4c4"/>`;
  }
  return g + `<circle r="4" fill="${RED}"/><text y="${-R - 8}" text-anchor="middle" class="lbl" font-size="20" fill="${INK}">N</text></g>`;
}

/** The traveller's marker: a small figure with a banner. look 0-2 adds a mount and a bigger standard. */
export function travellerMark(x, y, banner, look = 0) {
  return `<g class="traveller" transform="translate(${f(x)} ${f(y)})">
    <ellipse cx="0" cy="6" rx="18" ry="5" fill="#3b2816" opacity=".25"/>
    ${look >= 1 ? `<path d="M-16,2c4,-14 24,-14 30,-2l4,-10 4,2 -4,12c-2,6 -10,4 -10,4h-18z" fill="#6b4a2e" stroke="${INK}"/><path d="M-14,4v6M10,4v6" stroke="${INK}" stroke-width="2"/>` : ""}
    <circle cx="0" cy="${look >= 1 ? -22 : -14}" r="5" fill="#efe4c4" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-6,${look >= 1 ? -16 : -8}h12l3,${look >= 1 ? 12 : 14}h-18z" fill="${banner}" stroke="${INK}" stroke-width="1.2"/>
    <path d="M10,${look >= 1 ? -6 : 6}V${look >= 2 ? -58 : -44}" stroke="${INK}" stroke-width="2"/>
    <path d="M10,${look >= 2 ? -58 : -44}h${look >= 2 ? 28 : 20}l-6,7 6,7h-${look >= 2 ? 28 : 20}z" fill="${banner}" stroke="${INK}" stroke-width="1.2" class="flag"/>
  </g>`;
}
