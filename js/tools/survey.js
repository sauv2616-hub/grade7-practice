// Simulated survey or experiment. The student collects results in batches, then tallies and organizes them
// in a frequency table (counts, and percents when asked). Response: { counts: [...], percents?: [...] }.
import { el } from "../dom.js?v=202612252317";

export function mount(root, cfg) {
  const data = cfg.data;             // every result, in the order they are collected
  const batch = cfg.batch ?? 10;
  let shown = 0, locked = false;
  const head = el("div", { class: "small muted" }, cfg.kind === "experiment" ? `Experiment: ${cfg.question}` : `Survey question: “${cfg.question}”`);
  const results = el("div", { class: "tokens", "aria-live": "polite", style: "line-height:2.1" });
  const more = el("button", { type: "button", class: "btn small" }, cfg.kind === "experiment" ? `Run ${batch} more trials` : `Ask ${batch} more people`);
  const left = el("span", { class: "muted small" });
  const tableBox = el("div", { class: "hidden" });
  root.append(head, el("div", { class: "toolbar", style: "margin-top:8px" }, more, left), results, tableBox);

  const inputs = [];
  function buildTable() {
    const rows = cfg.categories.map((c) => {
      const cnt = el("input", { type: "text", inputmode: "numeric", "aria-label": `Count for ${c}` });
      const pct = cfg.percent ? el("input", { type: "text", inputmode: "decimal", "aria-label": `Percent for ${c}` }) : null;
      inputs.push([cnt, pct]);
      return el("tr", {}, el("td", {}, c), el("td", {}, cnt), pct ? el("td", {}, pct, " %") : null);
    });
    tableBox.append(
      el("p", { class: "small", style: "margin:10px 0 6px" }, cfg.percent ? "Count each result, then find each one as a percent of all the results (round to the nearest whole percent)." : "Count how many of each result."),
      el("table", { class: "data" }, el("thead", {}, el("tr", {}, el("th", {}, cfg.categoryHeading ?? "Result"), el("th", {}, "Count"), cfg.percent ? el("th", {}, "Percent") : null)), el("tbody", {}, ...rows)),
    );
  }
  function update() {
    left.textContent = shown < data.length ? `${data.length - shown} results still to collect` : `All ${data.length} results collected`;
    more.disabled = locked || shown >= data.length;
    if (shown >= data.length && tableBox.classList.contains("hidden")) { tableBox.classList.remove("hidden"); buildTable(); }
  }
  more.onclick = () => {
    const next = data.slice(shown, shown + batch);
    shown += next.length;
    for (const r of next) results.append(el("span", { class: "token", style: "cursor:default" }, r), " ");
    update();
  };
  update();
  return {
    get: () => {
      if (!inputs.length) return null;
      const counts = inputs.map(([c]) => c.value.trim());
      if (counts.some((v) => v === "")) return null;
      const out = { counts: counts.map(Number) };
      if (cfg.percent) {
        const p = inputs.map(([, x]) => x.value.trim().replace("%", ""));
        if (p.some((v) => v === "")) return null;
        out.percents = p.map(Number);
      }
      return out;
    },
    lock: () => { locked = true; more.disabled = true; inputs.flat().forEach((i) => i && (i.disabled = true)); },
    focus: () => more.focus(),
  };
}
