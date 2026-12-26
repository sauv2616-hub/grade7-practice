// Coordinate grid tool. Modes:
//   points - place labelled points on grid intersections (for plotting images of shapes, patterns, lines)
//   cells  - shade squares on grid paper (for drawing views of objects and building squares)
// Mouse/touch: tap to place or shade; drag to move a point. Keyboard: arrow keys move the cursor,
// Enter/Space places the chosen point or shades the square, Tab chooses the next point label.
// Response: points -> [[x, y], ...] in label order; cells -> [[col, row], ...] (col from left, row from bottom).
import { el, svgEl } from "../dom.js?v=202612252156";

export function mount(root, cfg) {
  return cfg.mode === "cells" ? cells(root, cfg) : points(root, cfg);
}

function points(root, cfg) {
  const { xmin, xmax, ymin, ymax } = cfg;
  const stepX = cfg.stepX ?? 1, stepY = cfg.stepY ?? 1;
  const nx = (xmax - xmin) / stepX, ny = (ymax - ymin) / stepY;
  const cell = Math.max(18, Math.min(36, Math.floor(560 / Math.max(nx, ny))));
  const pad = 36, W = nx * cell + 2 * pad, H = ny * cell + 2 * pad;
  const X = (x) => pad + ((x - xmin) / stepX) * cell;
  const Y = (y) => H - pad - ((y - ymin) / stepY) * cell;
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "application", "aria-label": "Coordinate grid", tabindex: "0", style: `max-width:${Math.min(W, 640)}px` });
  // grid
  for (let i = 0; i <= nx; i++) {
    const xv = xmin + i * stepX;
    svg.append(svgEl("line", { x1: X(xv), y1: Y(ymin), x2: X(xv), y2: Y(ymax), stroke: xv === 0 ? "#1f2a44" : "#d9e0ee", "stroke-width": xv === 0 ? 2 : 1 }));
    if (cfg.axisLabels !== false && (i % Math.ceil(nx / 12) === 0)) { const t = svgEl("text", { x: X(xv), y: Y(Math.max(ymin, Math.min(0, ymax))) + 16, "font-size": 11, "text-anchor": "middle", fill: "#5b6886" }); t.textContent = fmtN(xv); if (xv !== 0 || ymin >= 0) svg.append(t); }
  }
  for (let j = 0; j <= ny; j++) {
    const yv = ymin + j * stepY;
    svg.append(svgEl("line", { x1: X(xmin), y1: Y(yv), x2: X(xmax), y2: Y(yv), stroke: yv === 0 ? "#1f2a44" : "#d9e0ee", "stroke-width": yv === 0 ? 2 : 1 }));
    if (cfg.axisLabels !== false && yv !== 0 && (j % Math.ceil(ny / 12) === 0)) { const t = svgEl("text", { x: X(Math.max(xmin, Math.min(0, xmax))) - 6, y: Y(yv) + 4, "font-size": 11, "text-anchor": "end", fill: "#5b6886" }); t.textContent = fmtN(yv); svg.append(t); }
  }
  if (cfg.xTitle) { const t = svgEl("text", { x: W / 2, y: H - 6, "font-size": 13, "text-anchor": "middle", fill: "#1f2a44" }); t.textContent = cfg.xTitle; svg.append(t); }
  if (cfg.yTitle) { const t = svgEl("text", { x: 12, y: H / 2, "font-size": 13, "text-anchor": "middle", fill: "#1f2a44", transform: `rotate(-90 12 ${H / 2})` }); t.textContent = cfg.yTitle; svg.append(t); }
  // given shapes
  for (const s of cfg.shapes ?? []) {
    const pts = s.pts.map(([a, b]) => `${X(a)},${Y(b)}`).join(" ");
    svg.append(svgEl(s.open ? "polyline" : "polygon", { points: pts, fill: s.open ? "none" : (s.fill ?? "rgba(47,111,219,.15)"), stroke: s.color ?? "#2f6fdb", "stroke-width": 2.5 }));
    (s.labels ?? []).forEach((lab, i) => {
      if (!lab) return;
      const t = svgEl("text", { x: X(s.pts[i][0]) + 6, y: Y(s.pts[i][1]) - 6, "font-size": 13, "font-weight": "bold", fill: s.color ?? "#2f6fdb" }); t.textContent = lab; svg.append(t);
    });
    for (const p of s.pts) svg.append(svgEl("circle", { cx: X(p[0]), cy: Y(p[1]), r: 3.5, fill: s.color ?? "#2f6fdb" }));
  }
  for (const p of cfg.givenPoints ?? []) {
    svg.append(svgEl("circle", { cx: X(p.at[0]), cy: Y(p.at[1]), r: 5, fill: p.color ?? "#6b7a99" }));
    if (p.label) { const t = svgEl("text", { x: X(p.at[0]) + 7, y: Y(p.at[1]) - 7, "font-size": 13, fill: p.color ?? "#6b7a99", "font-weight": "bold" }); t.textContent = p.label; svg.append(t); }
  }
  const layer = svgEl("g"); svg.append(layer);
  const cursor = svgEl("circle", { r: 8, fill: "none", stroke: "#ffbf47", "stroke-width": 3, visibility: "hidden" }); svg.append(cursor);

  const labels = cfg.labels ?? Array.from({ length: cfg.count ?? 1 }, (_, i) => String.fromCharCode(65 + i) + "\u2032");
  const pos = labels.map(() => null);
  let active = 0, locked = false, cur = [Math.round((xmin + xmax) / 2 / stepX) * stepX, Math.round((ymin + ymax) / 2 / stepY) * stepY];
  const toolbar = el("div", { class: "toolbar" });
  const btns = labels.map((lab, i) => {
    const b = el("button", { type: "button", class: "btn small ghost", "aria-pressed": String(i === 0) }, `Place ${lab}`);
    b.onclick = () => { setActive(i); svg.focus(); };
    toolbar.append(b);
    return b;
  });
  const clearBtn = el("button", { type: "button", class: "btn small ghost" }, "Clear");
  clearBtn.onclick = () => { if (!locked) { pos.fill(null); setActive(0); draw(); } };
  toolbar.append(clearBtn);
  const status = el("div", { class: "help", "aria-live": "polite" });
  root.append(toolbar, svg, status, el("div", { class: "help" }, "Tap a grid point to place the chosen point. Drag to move it. Keyboard: arrow keys move, Enter places, Tab picks the next point."));

  function setActive(i) { active = i; btns.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i))); }
  const colors = ["#d9822b", "#1f8a5b", "#8a6be0", "#c25a8c", "#2f6fdb", "#b4374a"];
  function draw() {
    layer.innerHTML = "";
    const placed = pos.map((p, i) => [p, i]).filter(([p]) => p);
    if (cfg.connect && placed.length > 1) {
      layer.append(svgEl(placed.length === labels.length && cfg.connect === "polygon" ? "polygon" : "polyline", {
        points: placed.map(([p]) => `${X(p[0])},${Y(p[1])}`).join(" "), fill: cfg.connect === "polygon" && placed.length === labels.length ? "rgba(217,130,43,.15)" : "none", stroke: "#d9822b", "stroke-width": 2.5, "stroke-dasharray": "6 4",
      }));
    }
    if (cfg.connect === "line" && placed.length === 2) {
      const [[a], [b]] = placed;
      if (a[0] !== b[0]) {
        const m = (b[1] - a[1]) / (b[0] - a[0]);
        const y1 = a[1] + m * (xmin - a[0]), y2 = a[1] + m * (xmax - a[0]);
        layer.append(svgEl("line", { x1: X(xmin), y1: Y(y1), x2: X(xmax), y2: Y(y2), stroke: "#d9822b", "stroke-width": 2 }));
      }
    }
    for (const [p, i] of placed) {
      layer.append(svgEl("circle", { cx: X(p[0]), cy: Y(p[1]), r: 7, fill: colors[i % colors.length], stroke: i === active ? "#1f2a44" : "none", "stroke-width": 2 }));
      const t = svgEl("text", { x: X(p[0]) + 9, y: Y(p[1]) - 9, "font-size": 14, "font-weight": "bold", fill: colors[i % colors.length] }); t.textContent = labels[i];
      layer.append(t);
    }
    status.textContent = pos.map((p, i) => (p ? `${labels[i]}(${fmtN(p[0])}, ${fmtN(p[1])})` : null)).filter(Boolean).join("  ");
  }
  const toGrid = (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
    const gx = Math.round((px - pad) / cell) * stepX + xmin, gy = Math.round((H - pad - py) / cell) * stepY + ymin;
    return [clamp(+gx.toFixed(6), xmin, xmax), clamp(+gy.toFixed(6), ymin, ymax)];
  };
  let dragging = false;
  svg.addEventListener("pointerdown", (e) => {
    if (locked) return;
    const g = toGrid(e);
    const hitI = pos.findIndex((p) => p && p[0] === g[0] && p[1] === g[1]);
    if (hitI >= 0) setActive(hitI);
    pos[active] = g; dragging = true; svg.setPointerCapture(e.pointerId); draw();
  });
  svg.addEventListener("pointermove", (e) => { if (dragging) { pos[active] = toGrid(e); draw(); } });
  svg.addEventListener("pointerup", () => {
    if (dragging) { const nxt = pos.findIndex((p) => !p); if (nxt >= 0) setActive(nxt); }
    dragging = false; draw();
  });
  svg.addEventListener("focus", () => { cursor.setAttribute("visibility", "visible"); moveCursor(); });
  svg.addEventListener("blur", () => cursor.setAttribute("visibility", "hidden"));
  function moveCursor() { cursor.setAttribute("cx", X(cur[0])); cursor.setAttribute("cy", Y(cur[1])); }
  svg.addEventListener("keydown", (e) => {
    if (locked) return;
    const k = e.key;
    if (k.startsWith("Arrow")) {
      e.preventDefault();
      if (k === "ArrowLeft") cur[0] = clamp(cur[0] - stepX, xmin, xmax);
      if (k === "ArrowRight") cur[0] = clamp(cur[0] + stepX, xmin, xmax);
      if (k === "ArrowUp") cur[1] = clamp(cur[1] + stepY, ymin, ymax);
      if (k === "ArrowDown") cur[1] = clamp(cur[1] - stepY, ymin, ymax);
      moveCursor();
      status.textContent = `Cursor at (${fmtN(cur[0])}, ${fmtN(cur[1])})`;
    }
    if (k === "Enter" || k === " ") { e.preventDefault(); pos[active] = [...cur]; const nxt = pos.findIndex((p) => !p); if (nxt >= 0) setActive(nxt); draw(); }
    if (k === "Tab" && labels.length > 1 && !e.shiftKey && active < labels.length - 1) { e.preventDefault(); setActive(active + 1); draw(); }
  });
  draw();
  return {
    get: () => (pos.some((p) => !p) ? null : pos.map((p) => [p[0], p[1]])),
    lock: () => { locked = true; btns.forEach((b) => (b.disabled = true)); clearBtn.disabled = true; },
    focus: () => svg.focus(),
  };
}

function cells(root, cfg) {
  const cols = cfg.cols ?? 8, rows = cfg.rows ?? 6;
  const size = Math.max(26, Math.min(44, Math.floor(520 / Math.max(cols, rows))));
  const W = cols * size + 2, H = rows * size + 2;
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "application", "aria-label": "Grid paper", tabindex: "0", style: `max-width:${Math.min(W * 1.2, 560)}px` });
  const on = new Set((cfg.given ?? []).map(([c, r]) => `${c},${r}`));
  const fixed = new Set(cfg.fixed ? on : []);
  let cur = [0, 0], locked = false;
  const rects = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const rect = svgEl("rect", { x: 1 + c * size, y: 1 + (rows - 1 - r) * size, width: size, height: size, fill: "#fff", stroke: "#c9d3e6" });
    rect.dataset.k = `${c},${r}`;
    svg.append(rect); rects.push(rect);
  }
  const cursor = svgEl("rect", { width: size, height: size, fill: "none", stroke: "#ffbf47", "stroke-width": 3, visibility: "hidden" }); svg.append(cursor);
  const draw = () => { for (const rect of rects) rect.setAttribute("fill", on.has(rect.dataset.k) ? (fixed.has(rect.dataset.k) ? "#9fb3d9" : "#2f6fdb") : "#fff"); };
  const toggle = (k) => { if (locked || fixed.has(k)) return; on.has(k) ? on.delete(k) : on.add(k); draw(); };
  let painting = null;
  svg.addEventListener("pointerdown", (e) => {
    const k = e.target?.dataset?.k; if (!k || locked) return;
    painting = !on.has(k); toggle(k); svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener("pointermove", (e) => {
    if (painting === null) return;
    const r = svg.getBoundingClientRect();
    const c = Math.floor((((e.clientX - r.left) / r.width) * W - 1) / size), rr = rows - 1 - Math.floor((((e.clientY - r.top) / r.height) * H - 1) / size);
    const k = `${c},${rr}`;
    if (c >= 0 && c < cols && rr >= 0 && rr < rows && on.has(k) !== painting && !fixed.has(k)) toggle(k);
  });
  svg.addEventListener("pointerup", () => { painting = null; });
  const moveCursor = () => { cursor.setAttribute("x", 1 + cur[0] * size); cursor.setAttribute("y", 1 + (rows - 1 - cur[1]) * size); };
  svg.addEventListener("focus", () => { cursor.setAttribute("visibility", "visible"); moveCursor(); });
  svg.addEventListener("blur", () => cursor.setAttribute("visibility", "hidden"));
  svg.addEventListener("keydown", (e) => {
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      if (e.key === "ArrowLeft") cur[0] = Math.max(0, cur[0] - 1);
      if (e.key === "ArrowRight") cur[0] = Math.min(cols - 1, cur[0] + 1);
      if (e.key === "ArrowUp") cur[1] = Math.min(rows - 1, cur[1] + 1);
      if (e.key === "ArrowDown") cur[1] = Math.max(0, cur[1] - 1);
      moveCursor();
    }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(`${cur[0]},${cur[1]}`); }
  });
  const clearBtn = el("button", { type: "button", class: "btn small ghost" }, "Clear");
  clearBtn.onclick = () => { if (!locked) { for (const k of [...on]) if (!fixed.has(k)) on.delete(k); draw(); } };
  root.append(el("div", { class: "toolbar" }, clearBtn), svg, el("div", { class: "help" }, "Tap squares to shade them (tap again to clear). Keyboard: arrow keys move, Enter or Space shades."));
  draw();
  return {
    get: () => { const out = [...on].filter((k) => !fixed.has(k)).map((k) => k.split(",").map(Number)); return out.length ? out : null; },
    lock: () => { locked = true; clearBtn.disabled = true; },
    focus: () => svg.focus(),
  };
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmtN(n) { return n < 0 ? "\u2212" + Math.abs(+n.toFixed(4)) : String(+n.toFixed(4)); }
