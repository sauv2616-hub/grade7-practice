// Number line tool. Modes:
//   points     - place labelled points (tap a label, then tap the line; drag or use arrow keys to adjust)
//   inequality - set a boundary point, open/closed circle, and a direction to shade
// Response: points -> [values in label order]; inequality -> { at, closed, dir }.
import { el, svgEl } from "../dom.js?v=202612252317";

const W = 640, H = 150, PAD = 34, Y = 95;

export function mount(root, cfg) {
  const { min, max, step } = cfg;
  const snap = cfg.snap ?? step;
  const x = (v) => PAD + ((v - min) / (max - min)) * (W - 2 * PAD);
  const v = (px) => {
    const raw = min + ((px - PAD) / (W - 2 * PAD)) * (max - min);
    const s = Math.round(raw / snap) * snap;
    return Math.max(min, Math.min(max, +s.toFixed(6)));
  };
  const fmt = (n) => (n < 0 ? "\u2212" + Math.abs(+n.toFixed(4)) : String(+n.toFixed(4)));
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "application", "aria-label": "Number line", tabindex: "0" });
  root.append(svg);
  // On narrow screens the drawing shrinks, so draw text and points bigger to keep them readable and easy to tap.
  const k = Math.max(1, Math.min(2, W / Math.max(200, root.getBoundingClientRect().width || W)));
  const F = (n) => Math.round(n * k);
  let locked = false;

  // static line
  svg.append(svgEl("line", { x1: PAD - 16, y1: Y, x2: W - PAD + 16, y2: Y, stroke: "#1f2a44", "stroke-width": 2 }));
  svg.append(svgEl("path", { d: `M${PAD - 20},${Y} l9,-6 v12z M${W - PAD + 20},${Y} l-9,-6 v12z`, fill: "#1f2a44" }));
  const n = Math.round((max - min) / step);
  const maxLabels = k > 1.4 ? 7 : 11;
  const every = Math.max(cfg.labelEvery ?? 1, Math.ceil((n + 1) / maxLabels));
  for (let i = 0; i <= n; i++) {
    const val = +(min + i * step).toFixed(6);
    const big = Math.abs(Math.round(val / step)) % every === 0;
    svg.append(svgEl("line", { x1: x(val), y1: Y - (big ? 9 : 5), x2: x(val), y2: Y + (big ? 9 : 5), stroke: "#1f2a44", "stroke-width": big ? 1.6 : 1 }));
    if (big) { const t = svgEl("text", { x: x(val), y: Y + 30, "font-size": F(15), "text-anchor": "middle", fill: "#1f2a44" }); t.textContent = fmt(val); svg.append(t); }
  }
  const layer = svgEl("g"); svg.append(layer);
  const hit = svgEl("rect", { x: 0, y: 30, width: W, height: H - 30, fill: "transparent" });
  svg.insertBefore(hit, layer);

  const toolbar = el("div", { class: "toolbar" });
  root.prepend(toolbar);
  const help = el("div", { class: "help" });
  root.append(help);

  const toSvgX = (e) => {
    const r = svg.getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * W;
  };

  if (cfg.mode === "inequality") {
    const st = { at: null, closed: true, dir: null };
    const closedBtn = el("button", { type: "button", class: "btn small ghost", "aria-pressed": "true" }, "● Closed circle");
    const openBtn = el("button", { type: "button", class: "btn small ghost", "aria-pressed": "false" }, "○ Open circle");
    const leftBtn = el("button", { type: "button", class: "btn small ghost", "aria-pressed": "false" }, "← Shade left");
    const rightBtn = el("button", { type: "button", class: "btn small ghost", "aria-pressed": "false" }, "Shade right →");
    toolbar.append(closedBtn, openBtn, leftBtn, rightBtn);
    help.textContent = "Tap the line to place the boundary point (or focus the line and use the arrow keys). Then choose the circle and the direction.";
    const draw = () => {
      layer.innerHTML = "";
      closedBtn.setAttribute("aria-pressed", String(st.closed)); openBtn.setAttribute("aria-pressed", String(!st.closed));
      leftBtn.setAttribute("aria-pressed", String(st.dir === "left")); rightBtn.setAttribute("aria-pressed", String(st.dir === "right"));
      if (st.at === null) return;
      if (st.dir) {
        const x2 = st.dir === "left" ? PAD - 16 : W - PAD + 16;
        layer.append(svgEl("line", { x1: x(st.at), y1: Y, x2, y2: Y, stroke: "#2f6fdb", "stroke-width": 7, "stroke-linecap": "round" }));
      }
      layer.append(svgEl("circle", { cx: x(st.at), cy: Y, r: F(9), fill: st.closed ? "#2f6fdb" : "#fff", stroke: "#2f6fdb", "stroke-width": 3 }));
      const t = svgEl("text", { x: x(st.at), y: Y - 18, "font-size": F(15), "font-weight": "bold", "text-anchor": "middle", fill: "#2f6fdb" }); t.textContent = fmt(st.at);
      layer.append(t);
    };
    closedBtn.onclick = () => { if (!locked) { st.closed = true; draw(); } };
    openBtn.onclick = () => { if (!locked) { st.closed = false; draw(); } };
    leftBtn.onclick = () => { if (!locked) { st.dir = "left"; draw(); } };
    rightBtn.onclick = () => { if (!locked) { st.dir = "right"; draw(); } };
    let dragging = false;
    svg.addEventListener("pointerdown", (e) => { if (locked) return; dragging = true; svg.setPointerCapture(e.pointerId); st.at = v(toSvgX(e)); draw(); });
    svg.addEventListener("pointermove", (e) => { if (dragging) { st.at = v(toSvgX(e)); draw(); } });
    svg.addEventListener("pointerup", () => { dragging = false; });
    svg.addEventListener("keydown", (e) => {
      if (locked) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        st.at = Math.max(min, Math.min(max, +((st.at ?? (min + max) / 2) + (e.key === "ArrowRight" ? snap : -snap)).toFixed(6)));
        draw();
      }
    });
    draw();
    return {
      get: () => (st.at === null || !st.dir ? null : { at: st.at, closed: st.closed, dir: st.dir }),
      lock: () => { locked = true; [closedBtn, openBtn, leftBtn, rightBtn].forEach((b) => (b.disabled = true)); },
      focus: () => svg.focus(),
    };
  }

  // points mode
  const labels = cfg.labels ?? ["A"];
  const pos = labels.map(() => null);
  let active = 0;
  const btns = labels.map((lab, i) => {
    const b = el("button", { type: "button", class: "btn small ghost", "aria-pressed": i === 0 ? "true" : "false" }, `Place ${lab}`);
    b.onclick = () => { active = i; btns.forEach((x, j) => x.setAttribute("aria-pressed", String(j === i))); svg.focus(); };
    toolbar.append(b);
    return b;
  });
  if (cfg.given) for (const g of cfg.given) {
    layer.append(svgEl("circle", { cx: x(g.at), cy: Y, r: 6, fill: "#6b7a99" }));
  }
  help.textContent = labels.length > 1
    ? "Choose a point, then tap the line to place it. Drag to adjust, or use the arrow keys."
    : "Tap the line to place the point. Drag to adjust, or use the arrow keys.";
  const colors = ["#2f6fdb", "#d9822b", "#1f8a5b", "#8a6be0", "#c25a8c"];
  const draw = () => {
    layer.innerHTML = "";
    for (const g of cfg.given ?? []) {
      layer.append(svgEl("circle", { cx: x(g.at), cy: Y, r: 6, fill: "#6b7a99" }));
      if (g.label) { const t = svgEl("text", { x: x(g.at), y: Y + 50, "font-size": 13, "text-anchor": "middle", fill: "#6b7a99" }); t.textContent = g.label; layer.append(t); }
    }
    pos.forEach((p, i) => {
      if (p === null) return;
      layer.append(svgEl("circle", { cx: x(p), cy: Y, r: F(9), fill: colors[i % colors.length], stroke: i === active ? "#ffbf47" : "none", "stroke-width": 3 }));
      const t = svgEl("text", { x: x(p), y: Y - F(18) - (i % 2) * F(18), "font-size": F(16), "font-weight": "bold", "text-anchor": "middle", fill: colors[i % colors.length] }); t.textContent = labels[i];
      layer.append(t);
    });
  };
  let dragging = false;
  svg.addEventListener("pointerdown", (e) => {
    if (locked) return;
    const px = toSvgX(e);
    // grab the nearest placed point if close, else place the active one
    let near = -1, best = 22;
    pos.forEach((p, i) => { if (p !== null && Math.abs(x(p) - px) < best) { best = Math.abs(x(p) - px); near = i; } });
    if (near >= 0) { active = near; btns.forEach((b, j) => b.setAttribute("aria-pressed", String(j === near))); }
    pos[active] = v(px);
    dragging = true; svg.setPointerCapture(e.pointerId); draw();
  });
  svg.addEventListener("pointermove", (e) => { if (dragging) { pos[active] = v(toSvgX(e)); draw(); } });
  svg.addEventListener("pointerup", () => {
    if (dragging && pos[active] !== null) {
      const nextEmpty = pos.findIndex((p) => p === null);
      if (nextEmpty >= 0) { active = nextEmpty; btns.forEach((b, j) => b.setAttribute("aria-pressed", String(j === nextEmpty))); }
    }
    dragging = false; draw();
  });
  svg.addEventListener("keydown", (e) => {
    if (locked) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const cur = pos[active] ?? +(Math.round(((min + max) / 2) / snap) * snap).toFixed(6);
      pos[active] = Math.max(min, Math.min(max, +(cur + (e.key === "ArrowRight" ? snap : -snap)).toFixed(6)));
      draw();
    }
    if (e.key === "Tab" && labels.length > 1 && !e.shiftKey && active < labels.length - 1 && pos[active] !== null) {
      e.preventDefault(); active += 1; btns.forEach((b, j) => b.setAttribute("aria-pressed", String(j === active))); draw();
    }
  });
  draw();
  return {
    get: () => (pos.some((p) => p === null) ? null : pos.slice()),
    lock: () => { locked = true; btns.forEach((b) => (b.disabled = true)); },
    focus: () => svg.focus(),
  };
}
