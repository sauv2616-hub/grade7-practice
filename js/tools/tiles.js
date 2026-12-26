// Algebra tiles. x-tiles are long rectangles, unit tiles are small squares; green is positive, red is negative.
// Students add tiles, remove a tile by tapping it, and remove zero pairs (+ and − of the same kind).
// Response: { xPos, xNeg, onePos, oneNeg } for the tiles left on the board.
import { el, svgEl } from "../dom.js?v=202612252100";

export function mount(root, cfg) {
  const st = { xPos: cfg.start?.xPos ?? 0, xNeg: cfg.start?.xNeg ?? 0, onePos: cfg.start?.onePos ?? 0, oneNeg: cfg.start?.oneNeg ?? 0 };
  const varName = cfg.variable ?? "x";
  let locked = false;
  const svg = svgEl("svg", { viewBox: "0 0 640 260", role: "img", "aria-label": "Algebra tile board" });
  const summary = el("div", { class: "help", "aria-live": "polite" });
  const mk = (label, fn) => { const b = el("button", { type: "button", class: "btn small ghost" }, label); b.onclick = () => { if (!locked) { fn(); draw(); } }; return b; };
  const bar = el("div", { class: "toolbar" },
    mk(`+ ${varName}`, () => st.xPos++), mk(`\u2212 ${varName}`, () => st.xNeg++), mk("+ 1", () => st.onePos++), mk("\u2212 1", () => st.oneNeg++),
    mk(`Remove a zero pair of ${varName}`, () => { if (st.xPos && st.xNeg) { st.xPos--; st.xNeg--; } }),
    mk("Remove a zero pair of 1", () => { if (st.onePos && st.oneNeg) { st.onePos--; st.oneNeg--; } }),
    cfg.allowReset === false ? null : mk("Start again", () => Object.assign(st, { xPos: cfg.start?.xPos ?? 0, xNeg: cfg.start?.xNeg ?? 0, onePos: cfg.start?.onePos ?? 0, oneNeg: cfg.start?.oneNeg ?? 0 })));
  root.append(bar, svg, summary, el("div", { class: "help" }, "Tap a tile to remove it. Use the buttons to add tiles or remove zero pairs."));
  const LIMIT = 24;

  function draw() {
    svg.innerHTML = "";
    svg.append(svgEl("rect", { x: 1, y: 1, width: 638, height: 258, rx: 12, fill: "#f7f9fd", stroke: "#d9e0ee" }));
    let x = 16, y = 16;
    const place = (w, h) => { if (x + w > 624) { x = 16; y += 78; } const p = [x, y]; x += w + 8; return p; };
    const kinds = [["xPos", 26, 66, "#36b37e", varName], ["xNeg", 26, 66, "#e5626f", "\u2212" + varName], ["onePos", 26, 26, "#36b37e", "1"], ["oneNeg", 26, 26, "#e5626f", "\u22121"]];
    for (const [k, w, h, fill, lab] of kinds) {
      for (let i = 0; i < Math.min(st[k], LIMIT); i++) {
        const [px, py] = place(w, h);
        const g = svgEl("g", { tabindex: "0", role: "button", "aria-label": `Remove a ${lab} tile`, style: "cursor:pointer" });
        g.append(svgEl("rect", { x: px, y: py, width: w, height: h, rx: 4, fill, stroke: "#1f2a44", "stroke-width": 1 }));
        const t = svgEl("text", { x: px + w / 2, y: py + h / 2 + 5, "font-size": 13, "font-weight": "bold", "text-anchor": "middle", fill: "#fff" }); t.textContent = lab;
        g.append(t);
        const remove = () => { if (!locked && st[k] > 0) { st[k]--; draw(); } };
        g.addEventListener("click", remove);
        g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); remove(); } });
        svg.append(g);
      }
    }
    const parts = [];
    if (st.xPos) parts.push(`${st.xPos} positive ${varName}`); if (st.xNeg) parts.push(`${st.xNeg} negative ${varName}`);
    if (st.onePos) parts.push(`${st.onePos} positive 1`); if (st.oneNeg) parts.push(`${st.oneNeg} negative 1`);
    summary.textContent = parts.length ? "On the board: " + parts.join(", ") + "." : "The board is empty.";
  }
  draw();
  return {
    get: () => ({ ...st }),
    lock: () => { locked = true; bar.querySelectorAll("button").forEach((b) => (b.disabled = true)); },
    focus: () => bar.querySelector("button")?.focus(),
  };
}
