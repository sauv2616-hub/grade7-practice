// Net builder. Cylinder: set the rectangle's length and width and the circles' radius, then attach a circle to
// each long side. Prism: choose the size of each face. The net is drawn to scale as it is built.
// Response (cylinder): { length, width, radius, top, bottom } where top/bottom are "top-edge", "bottom-edge" or "none".
// Response (prism): { faces: [[w, h], ...] }.
import { el, svgEl } from "../dom.js?v=202612252143";

export function mount(root, cfg) {
  return cfg.kind === "prism" ? prism(root, cfg) : cylinder(root, cfg);
}

function numIn(label, onChange) {
  const i = el("input", { class: "text", type: "text", inputmode: "decimal", style: "max-width:140px" });
  i.oninput = () => onChange(i.value);
  return [el("div", {}, el("label", { class: "field small" }, label), el("div", { class: "unit-row" }, i, el("span", { class: "muted" }, "cm"))), i];
}

function cylinder(root, cfg) {
  const st = { length: "", width: "", radius: "", top: "none", bottom: "none" };
  let locked = false;
  const [lRow, lIn] = numIn("Rectangle length (the side that wraps around)", (v) => { st.length = v; draw(); });
  const [wRow, wIn] = numIn("Rectangle width (the height of the cylinder)", (v) => { st.width = v; draw(); });
  const [rRow, rIn] = numIn("Radius of each circle", (v) => { st.radius = v; draw(); });
  const sel = (label, key) => {
    const s = el("select", { class: "text", style: "max-width:260px" }, el("option", { value: "none" }, "Not attached"), el("option", { value: "top-edge" }, "Attached to the top long side"), el("option", { value: "bottom-edge" }, "Attached to the bottom long side"), el("option", { value: "short-side" }, "Attached to a short side"));
    s.onchange = () => { st[key] = s.value; draw(); };
    return [el("div", {}, el("label", { class: "field small" }, label), s), s];
  };
  const [tRow, tSel] = sel("First circle", "top");
  const [bRow, bSel] = sel("Second circle", "bottom");
  const svg = svgEl("svg", { viewBox: "0 0 560 360", role: "img", "aria-label": "Your net" });
  root.append(el("div", { class: "fields" }, lRow, wRow, rRow, tRow, bRow), svg);
  function draw() {
    svg.innerHTML = "";
    const L = parseFloat(st.length), Wd = parseFloat(st.width), R = parseFloat(st.radius);
    if (!(L > 0 && Wd > 0)) { const t = svgEl("text", { x: 280, y: 180, "text-anchor": "middle", fill: "#6b7a99", "font-size": 14 }); t.textContent = "Enter the rectangle's length and width to see the net."; svg.append(t); return; }
    const total = Wd + (R > 0 ? 4 * R : 0);
    const sc = Math.min(500 / Math.max(L, 2 * (R || 0)), 320 / total);
    const x0 = 30, y0 = 20 + (R > 0 && (st.top === "top-edge" || st.bottom === "top-edge") ? 2 * R * sc : 0);
    svg.append(svgEl("rect", { x: x0, y: y0, width: L * sc, height: Wd * sc, fill: "#e8f0fd", stroke: "#2f6fdb", "stroke-width": 2 }));
    const circ = (where, i) => {
      if (!(R > 0) || where === "none") return;
      let cx = x0 + L * sc / 2 + (i ? R * sc * 0.6 : -R * sc * 0.6), cy;
      if (where === "top-edge") cy = y0 - R * sc;
      else if (where === "bottom-edge") cy = y0 + Wd * sc + R * sc;
      else { cx = x0 + L * sc + R * sc; cy = y0 + Wd * sc / 2; }
      svg.append(svgEl("circle", { cx, cy, r: R * sc, fill: "#fdf1e4", stroke: "#d9822b", "stroke-width": 2 }));
    };
    circ(st.top, 0); circ(st.bottom, 1);
  }
  draw();
  return {
    get: () => (st.length && st.width && st.radius ? { length: st.length, width: st.width, radius: st.radius, top: st.top, bottom: st.bottom } : null),
    lock: () => { locked = true; [lIn, wIn, rIn, tSel, bSel].forEach((x) => (x.disabled = true)); },
    focus: () => lIn.focus(),
  };
}

function prism(root, cfg) {
  const faces = cfg.faces.map(() => ["", ""]);
  let locked = false;
  const inputs = [];
  const rows = cfg.faces.map((label, i) => {
    const a = el("input", { type: "text", inputmode: "decimal", "aria-label": `${label} first side` });
    const b = el("input", { type: "text", inputmode: "decimal", "aria-label": `${label} second side` });
    a.oninput = () => { faces[i][0] = a.value; draw(); }; b.oninput = () => { faces[i][1] = b.value; draw(); };
    inputs.push(a, b);
    return el("tr", {}, el("td", {}, label), el("td", {}, a), el("td", {}, b));
  });
  const svg = svgEl("svg", { viewBox: "0 0 560 300", role: "img", "aria-label": "Your net" });
  root.append(el("table", { class: "data" }, el("thead", {}, el("tr", {}, el("th", {}, "Face"), el("th", {}, "Length (cm)"), el("th", {}, "Width (cm)"))), el("tbody", {}, ...rows)), svg);
  function draw() {
    svg.innerHTML = "";
    const f = faces.map(([a, b]) => [parseFloat(a), parseFloat(b)]);
    if (f.some(([a, b]) => !(a > 0 && b > 0))) return;
    const sc = Math.min(520 / f.reduce((s, [a]) => s + a, 0), 260 / Math.max(...f.map(([, b]) => b)));
    let x = 20;
    f.forEach(([a, b], i) => {
      svg.append(svgEl("rect", { x, y: 20, width: a * sc, height: b * sc, fill: i % 2 ? "#e8f0fd" : "#fdf1e4", stroke: "#1f2a44" }));
      x += a * sc;
    });
  }
  return {
    get: () => (faces.some(([a, b]) => !a || !b) ? null : { faces: faces.map(([a, b]) => [a, b]) }),
    lock: () => { locked = true; inputs.forEach((i) => (i.disabled = true)); },
    focus: () => inputs[0]?.focus(),
  };
}
