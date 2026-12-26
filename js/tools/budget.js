// Budget simulator: plan each month's money, see the running totals, and adjust when surprises happen.
// Response: plan[month][category] as numbers.
import { el } from "../dom.js?v=202612252100";
import { simulate } from "../shared/budget.js?v=202612252100";

export function mount(root, cfg) {
  const plan = cfg.months.map(() => cfg.categories.map(() => ""));
  let locked = false;
  const inputs = [];
  const tbl = el("table", { class: "data" });
  const head = el("tr", {}, el("th", {}, ""), ...cfg.months.map((m) => el("th", {}, m.name)));
  const bodyRows = [];
  bodyRows.push(el("tr", {}, el("td", {}, el("strong", {}, "Money coming in")), ...cfg.months.map((m) => el("td", {}, `$${m.income}`))));
  bodyRows.push(el("tr", {}, el("td", {}, "Surprises"), ...cfg.months.map((m) => el("td", { class: "small" }, (m.events ?? []).map((e) => `${e.text}: $${e.amount}`).join("; ") || "—"))));
  cfg.categories.forEach((c, j) => {
    bodyRows.push(el("tr", {}, el("td", {}, c.name, el("div", { class: "small muted" }, c.kind === "need" ? `need${c.min ? `, at least $${c.min}` : ""}` : c.kind === "want" ? "want" : "savings")),
      ...cfg.months.map((_, i) => {
        const inp = el("input", { type: "text", inputmode: "decimal", "aria-label": `${c.name} in ${cfg.months[i].name}` });
        inp.oninput = () => { plan[i][j] = inp.value; update(); };
        inputs.push(inp);
        return el("td", {}, inp);
      })));
  });
  const leftRow = el("tr", {}, el("td", {}, el("strong", {}, "Left over")));
  const saveRow = el("tr", {}, el("td", {}, el("strong", {}, "Total saved")));
  const leftCells = cfg.months.map(() => el("td"));
  const saveCells = cfg.months.map(() => el("td"));
  leftRow.append(...leftCells); saveRow.append(...saveCells);
  tbl.append(el("thead", {}, head), el("tbody", {}, ...bodyRows, leftRow, saveRow));
  const msgs = el("ul", { class: "small", "aria-live": "polite" });
  root.append(el("p", { class: "small" }, `Goal: ${cfg.goal.text} ($${cfg.goal.amount}). You start with $${cfg.start ?? 0} saved.`), el("div", { class: "tbl-wrap" }, tbl), msgs);
  function update() {
    const r = simulate(cfg, plan.map((row) => row.map((v) => (v === "" ? 0 : Number(v)))));
    r.months.forEach((m, i) => {
      leftCells[i].textContent = `$${m.leftover}`;
      leftCells[i].style.color = m.leftover < 0 ? "#b4374a" : "";
      saveCells[i].textContent = `$${m.savings}`;
    });
    msgs.innerHTML = "";
    for (const p of r.problems.slice(0, 6)) msgs.append(el("li", {}, p.text));
    if (r.ok) msgs.append(el("li", {}, "Your plan works for every month and reaches the goal."));
  }
  update();
  return {
    get: () => (plan.every((row) => row.every((v) => v.trim() !== "")) ? plan.map((row) => row.map(Number)) : null),
    lock: () => { locked = true; inputs.forEach((i) => (i.disabled = true)); },
    focus: () => inputs[0]?.focus(),
  };
}
