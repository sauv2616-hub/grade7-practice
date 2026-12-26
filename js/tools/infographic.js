// Infographic builder. The student gives it a title, picks a chart for the data, chooses whether to include the
// data table and labels, picks the key fact that tells the story, and adds the source. A live poster is drawn.
// Response: { title, chart, table, labels, fact, source }.
import { el } from "../dom.js?v=202612252100";
import { drawGraph, GRAPH_NAMES } from "../shared/charts.js?v=202612252100";

export function mount(root, cfg) {
  const st = { title: "", chart: "", table: false, labels: false, fact: null, source: "" };
  let locked = false;
  const titleIn = el("input", { class: "text", type: "text", maxlength: "80" });
  titleIn.oninput = () => { st.title = titleIn.value; draw(); };
  const chartSel = el("select", { class: "text" }, el("option", { value: "" }, "Choose a chart…"), ...cfg.charts.map((c) => el("option", { value: c }, GRAPH_NAMES[c] ?? c)));
  chartSel.onchange = () => { st.chart = chartSel.value; draw(); };
  const tableCb = el("input", { type: "checkbox" }); tableCb.onchange = () => { st.table = tableCb.checked; draw(); };
  const labelCb = el("input", { type: "checkbox" }); labelCb.onchange = () => { st.labels = labelCb.checked; draw(); };
  const facts = el("div", { class: "choice-list" });
  const factBtns = cfg.facts.map((f, i) => {
    const b = el("button", { type: "button", class: "choice", "aria-pressed": "false" }, f);
    b.onclick = () => { if (locked) return; st.fact = i; factBtns.forEach((x, j) => x.setAttribute("aria-pressed", String(j === i))); draw(); };
    facts.append(b);
    return b;
  });
  const srcIn = el("input", { class: "text", type: "text", maxlength: "80" });
  srcIn.oninput = () => { st.source = srcIn.value; draw(); };
  const poster = el("div", { class: "card", style: "background:#fbfcff;border:2px dashed #d9e0ee;margin-top:12px" });
  root.append(
    el("p", { class: "small muted" }, cfg.about),
    el("div", { class: "fields" },
      el("div", {}, el("label", { class: "field small" }, "Title of your infographic"), titleIn),
      el("div", {}, el("label", { class: "field small" }, "Chart"), chartSel),
      el("div", {}, el("label", { class: "field small" }, "Source"), srcIn)),
    el("div", { class: "row", style: "margin-top:8px" }, el("label", {}, tableCb, " Include the data table"), el("label", {}, labelCb, " Label the chart (axis labels or a key)")),
    el("p", { class: "small", style: "margin:10px 0 4px" }, "Which fact tells the main story of this data?"), facts, poster);
  function draw() {
    poster.innerHTML = "";
    poster.append(el("h2", { style: "text-align:center" }, st.title || "(your title)"));
    if (st.chart) poster.insertAdjacentHTML("beforeend", drawGraph(st.chart, cfg, { title: "", xLabel: st.labels ? cfg.xLabel : "", yLabel: st.labels ? cfg.yLabel : "", source: "" }));
    if (st.table) poster.append(el("table", { class: "data small", style: "margin-top:8px" }, el("thead", {}, el("tr", {}, ...cfg.headers.map((h) => el("th", {}, h)))), el("tbody", {}, ...cfg.rows.map((r) => el("tr", {}, ...r.map((c) => el("td", {}, String(c))))))));
    if (st.fact !== null) poster.append(el("p", { style: "font-weight:700;margin-top:10px" }, "★ " + cfg.facts[st.fact]));
    if (st.source) poster.append(el("p", { class: "small muted" }, "Source: " + st.source));
  }
  draw();
  return {
    get: () => (st.chart && st.fact !== null ? { ...st } : null),
    lock: () => { locked = true; [titleIn, chartSel, tableCb, labelCb, srcIn, ...factBtns].forEach((x) => (x.disabled = true)); },
    focus: () => titleIn.focus(),
  };
}
