// Budget simulator rules, shared by the server (checks a plan) and the browser (shows the running totals).
// Keep this file plain JavaScript.
//
// config: { start, goal: { text, amount }, categories: [{ name, kind: "need"|"want"|"save", min }],
//           months: [{ name, income, events: [{ text, amount }] }] }   (event amount = an extra cost that month)
// plan:   plan[month][category] = dollars

export function simulate(config, plan) {
  const months = [];
  const problems = [];
  let savings = config.start ?? 0;
  config.months.forEach((m, i) => {
    const row = plan?.[i] ?? [];
    const amounts = config.categories.map((_, j) => Number(row[j]));
    const bad = amounts.some((a) => !Number.isFinite(a) || a < 0);
    const events = (m.events ?? []).reduce((a, e) => a + e.amount, 0);
    const spent = amounts.reduce((a, v, j) => (config.categories[j].kind === "save" ? a : a + (Number.isFinite(v) ? v : 0)), 0);
    const saved = amounts.reduce((a, v, j) => (config.categories[j].kind === "save" ? a + (Number.isFinite(v) ? v : 0) : a), 0);
    const leftover = round(m.income - events - spent - saved);
    savings = round(savings + saved);
    const needsShort = config.categories.filter((c, j) => c.kind === "need" && (amounts[j] ?? 0) < (c.min ?? 0)).map((c) => c.name);
    if (bad) problems.push({ month: i, kind: "number", text: `${m.name}: every amount must be a number of dollars, 0 or more.` });
    if (leftover < 0) problems.push({ month: i, kind: "overspent", text: `${m.name}: you planned $${fmt(-leftover)} more than you have.` });
    if (config.balanced && leftover > 0) problems.push({ month: i, kind: "unbalanced", text: `${m.name}: $${fmt(leftover)} isn't planned yet. In a balanced budget every dollar has a job.` });
    for (const n of needsShort) problems.push({ month: i, kind: "need", text: `${m.name}: ${n} needs at least $${fmt(config.categories.find((c) => c.name === n).min)}.` });
    months.push({ name: m.name, income: m.income, events, spent: round(spent), saved: round(saved), leftover, savings });
  });
  if (savings < config.goal.amount) problems.push({ month: null, kind: "goal", text: `By the end you will have $${fmt(savings)} saved. The goal is $${fmt(config.goal.amount)}.` });
  return { months, savings, problems, ok: problems.length === 0 };
}

function round(x) { return Math.round(x * 100) / 100; }
function fmt(x) { return (Math.round(x * 100) / 100).toFixed(2).replace(/\.00$/, ""); }
