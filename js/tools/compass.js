// Compass tool on centimetre grid paper. Place the compass point (the centre), open the compass to a radius
// using the ruler, then draw the circle. Mouse/touch: drag the point and the pencil. Keyboard: arrow keys move
// the point, + and − open/close the compass, Enter draws. Response: { cx, cy, r } in centimetres, after drawing.
import { el, svgEl } from "../dom.js?v=202612251759";

export function mount(root, cfg) {
  const cols = cfg.cols ?? 14, rows = cfg.rows ?? 10, S = 40; // 1 cm = 40 px on screen
  const W = cols * S, H = rows * S;
  const st = { cx: cfg.startX ?? 2, cy: cfg.startY ?? 2, r: 1, drawn: null };
  let locked = false;
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H + 50}`, role: "application", tabindex: "0", "aria-label": "Compass on centimetre grid paper", style: "max-width:600px" });
  const info = el("div", { class: "help", "aria-live": "polite" });
  const drawBtn = el("button", { type: "button", class: "btn small green" }, "Draw the circle");
  const eraseBtn = el("button", { type: "button", class: "btn small ghost" }, "Erase");
  const minus = el("button", { type: "button", class: "btn small ghost", "aria-label": "Close the compass a little" }, "− radius");
  const plus = el("button", { type: "button", class: "btn small ghost", "aria-label": "Open the compass a little" }, "+ radius");
  root.append(el("div", { class: "toolbar" }, minus, plus, drawBtn, eraseBtn), svg, info,
    el("div", { class: "help" }, "Drag the red point to where the centre should be, drag the pencil (blue) to set the radius, then press Draw. Keyboard: arrows move the point, + and − change the radius, Enter draws."));
  const X = (cm) => cm * S, Y = (cm) => H - cm * S;
  const snapP = 0.5, snapR = 0.1;
  function draw() {
    svg.innerHTML = "";
    for (let i = 0; i <= cols * 2; i++) svg.append(svgEl("line", { x1: i * S / 2, y1: 0, x2: i * S / 2, y2: H, stroke: i % 2 ? "#eef2f8" : "#d5deee" }));
    for (let j = 0; j <= rows * 2; j++) svg.append(svgEl("line", { x1: 0, y1: j * S / 2, x2: W, y2: j * S / 2, stroke: j % 2 ? "#eef2f8" : "#d5deee" }));
    for (const p of cfg.marks ?? []) {
      svg.append(svgEl("circle", { cx: X(p.x), cy: Y(p.y), r: 4, fill: "#1f2a44" }));
      const t = svgEl("text", { x: X(p.x) + 7, y: Y(p.y) - 7, "font-size": 15, "font-weight": "bold", fill: "#1f2a44" }); t.textContent = p.label; svg.append(t);
    }
    // ruler along the bottom
    svg.append(svgEl("rect", { x: 0, y: H + 6, width: W, height: 40, fill: "#fff6d6", stroke: "#c8a64a" }));
    for (let mm = 0; mm <= cols * 10; mm++) {
      const len = mm % 10 === 0 ? 16 : mm % 5 === 0 ? 11 : 6;
      svg.append(svgEl("line", { x1: mm * S / 10, y1: H + 6, x2: mm * S / 10, y2: H + 6 + len, stroke: "#7a5b12", "stroke-width": mm % 10 === 0 ? 1.4 : 0.7 }));
      if (mm % 10 === 0) { const t = svgEl("text", { x: mm * S / 10 + 2, y: H + 40, "font-size": 11, fill: "#7a5b12" }); t.textContent = String(mm / 10); svg.append(t); }
    }
    if (st.drawn) svg.append(svgEl("circle", { cx: X(st.drawn.cx), cy: Y(st.drawn.cy), r: st.drawn.r * S, fill: "none", stroke: "#2f6fdb", "stroke-width": 2.5 }));
    // compass arms
    const px = X(st.cx), py = Y(st.cy), qx = px + st.r * S, qy = py;
    svg.append(svgEl("line", { x1: px, y1: py, x2: (px + qx) / 2, y2: py - 60, stroke: "#5b6886", "stroke-width": 4 }));
    svg.append(svgEl("line", { x1: qx, y1: qy, x2: (px + qx) / 2, y2: py - 60, stroke: "#5b6886", "stroke-width": 4 }));
    svg.append(svgEl("circle", { cx: px, cy: py, r: 8, fill: "#b4374a", "data-h": "p", style: "cursor:move" }));
    svg.append(svgEl("circle", { cx: qx, cy: qy, r: 8, fill: "#2f6fdb", "data-h": "q", style: "cursor:ew-resize" }));
    info.textContent = `Compass point at (${st.cx}, ${st.cy}) cm. Radius ${st.r.toFixed(1)} cm.` + (st.drawn ? ` Circle drawn: centre (${st.drawn.cx}, ${st.drawn.cy}), radius ${st.drawn.r.toFixed(1)} cm.` : "");
  }
  const toCm = (e) => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W / S, (H - ((e.clientY - r.top) / r.height) * (H + 50)) / S]; };
  let handle = null;
  svg.addEventListener("pointerdown", (e) => {
    if (locked) return;
    const [x, y] = toCm(e);
    handle = Math.hypot(x - (st.cx + st.r), y - st.cy) < Math.hypot(x - st.cx, y - st.cy) ? "q" : "p";
    svg.setPointerCapture(e.pointerId); move(x, y);
  });
  svg.addEventListener("pointermove", (e) => { if (handle) move(...toCm(e)); });
  svg.addEventListener("pointerup", () => { handle = null; });
  function move(x, y) {
    if (handle === "p") { st.cx = clamp(Math.round(x / snapP) * snapP, 0, cols); st.cy = clamp(Math.round(y / snapP) * snapP, 0, rows); }
    else st.r = clamp(+(Math.round((x - st.cx) / snapR) * snapR).toFixed(1), 0.5, cols);
    draw();
  }
  svg.addEventListener("keydown", (e) => {
    if (locked) return;
    const k = e.key;
    if (k === "ArrowLeft") st.cx = clamp(st.cx - snapP, 0, cols); else if (k === "ArrowRight") st.cx = clamp(st.cx + snapP, 0, cols);
    else if (k === "ArrowUp") st.cy = clamp(st.cy + snapP, 0, rows); else if (k === "ArrowDown") st.cy = clamp(st.cy - snapP, 0, rows);
    else if (k === "+" || k === "=") st.r = clamp(+(st.r + snapR).toFixed(1), 0.5, cols); else if (k === "-") st.r = clamp(+(st.r - snapR).toFixed(1), 0.5, cols);
    else if (k === "Enter") st.drawn = { cx: st.cx, cy: st.cy, r: st.r };
    else return;
    e.preventDefault(); draw();
  });
  plus.onclick = () => { if (!locked) { st.r = clamp(+(st.r + snapR).toFixed(1), 0.5, cols); draw(); } };
  minus.onclick = () => { if (!locked) { st.r = clamp(+(st.r - snapR).toFixed(1), 0.5, cols); draw(); } };
  drawBtn.onclick = () => { if (!locked) { st.drawn = { cx: st.cx, cy: st.cy, r: st.r }; draw(); } };
  eraseBtn.onclick = () => { if (!locked) { st.drawn = null; draw(); } };
  draw();
  return {
    get: () => (st.drawn ? { ...st.drawn } : null),
    lock: () => { locked = true; [drawBtn, eraseBtn, plus, minus].forEach((b) => (b.disabled = true)); },
    focus: () => svg.focus(),
  };
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
