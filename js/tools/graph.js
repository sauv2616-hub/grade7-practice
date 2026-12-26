// Graph builder. The student picks a graph type, writes the title and labels, sets the scale and the source;
// the graph is drawn live from the data. Response: { type, title, xLabel, yLabel, step, source }.
import { el } from "../dom.js?v=202612252100";
import { drawGraph, GRAPH_NAMES } from "../shared/charts.js?v=202612252100";

export function mount(root, cfg) {
  const st = { type: "", title: "", xLabel: "", yLabel: "", step: "", source: "" };
  let locked = false;
  const field = (label, key, attrs = {}) => {
    const i = el("input", { class: "text", type: "text", ...attrs });
    i.oninput = () => { st[key] = i.value; draw(); };
    return [el("div", {}, el("label", { class: "field small" }, label), i), i];
  };
  const typeSel = el("select", { class: "text", "aria-label": "Type of graph" }, el("option", { value: "" }, "Choose a graph type…"), ...cfg.types.map((t) => el("option", { value: t }, GRAPH_NAMES[t] ?? t)));
  typeSel.onchange = () => { st.type = typeSel.value; draw(); };
  const [titleRow, titleIn] = field("Title", "title", { maxlength: 80 });
  const [xRow, xIn] = field(cfg.xPrompt ?? "Label for the horizontal axis (or the categories)", "xLabel", { maxlength: 60 });
  const [yRow, yIn] = field(cfg.yPrompt ?? "Label for the vertical axis", "yLabel", { maxlength: 60 });
  const [stepRow, stepIn] = field("Scale: count by (the gap between numbers on the axis)", "step", { inputmode: "decimal", maxlength: 8 });
  const [srcRow, srcIn] = field("Source of the data", "source", { maxlength: 80 });
  const view = el("div", { class: "chart", style: "margin-top:10px" });
  const table = el("table", { class: "data small", style: "margin-bottom:10px" },
    el("thead", {}, el("tr", {}, ...cfg.headers.map((h) => el("th", {}, h)))),
    el("tbody", {}, ...cfg.rows.map((r) => el("tr", {}, ...r.map((c) => el("td", {}, String(c)))))));
  root.append(el("div", { class: "small muted" }, cfg.sourceNote ?? ""), table,
    el("div", { class: "fields" }, el("div", {}, el("label", { class: "field small" }, "Graph type"), typeSel), titleRow, xRow, yRow, stepRow, srcRow), view);
  function draw() {
    view.innerHTML = "";
    if (!st.type) { view.append(el("p", { class: "muted small" }, "Choose a graph type to see your graph.")); return; }
    view.innerHTML = drawGraph(st.type, cfg, { title: st.title, xLabel: st.xLabel, yLabel: st.yLabel, step: Number(st.step) || null, source: st.source });
  }
  draw();
  return {
    get: () => (st.type ? { ...st, step: st.step.trim() } : null),
    lock: () => { locked = true; [typeSel, titleIn, xIn, yIn, stepIn, srcIn].forEach((x) => (x.disabled = true)); },
    focus: () => typeSel.focus(),
  };
}
