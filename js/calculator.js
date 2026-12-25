// A simple on-screen calculator, shown only on questions where the server says a calculator is needed
// (π and money-rate questions). Digits, + − × ÷, brackets, π and the decimal point. No eval: a small parser.
import { el } from "./dom.js?v=202612251759";

const OPS = { "+": 1, "−": 1, "×": 2, "÷": 2 };

/** Evaluates a calculator expression. Returns a number, or null if it isn't complete. */
export function calc(expr) {
  const toks = [];
  const s = expr.replace(/\s+/g, "");
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; const t = s.slice(i, j); if ((t.match(/\./g) || []).length > 1) return null; toks.push(Number(t)); i = j; continue; }
    if (c === "π") { toks.push(Math.PI); i++; continue; }
    if (c in OPS || c === "(" || c === ")") { toks.push(c); i++; continue; }
    return null;
  }
  let p = 0;
  const peek = () => toks[p];
  function primary() {
    const t = toks[p++];
    if (typeof t === "number") {
      // 2π or 2(3) means multiply
      if (peek() === "(" || peek() === Math.PI) return t * primary();
      return t;
    }
    if (t === "−") return -primary();
    if (t === "(") { const v = sum(); if (toks[p++] !== ")") throw 0; return (peek() === "(" || typeof peek() === "number") ? v * primary() : v; }
    throw 0;
  }
  function product() { let v = primary(); while (peek() === "×" || peek() === "÷") { const o = toks[p++]; const b = primary(); v = o === "×" ? v * b : v / b; } return v; }
  function sum() { let v = product(); while (peek() === "+" || peek() === "−") { const o = toks[p++]; const b = product(); v = o === "+" ? v + b : v - b; } return v; }
  try { const v = sum(); if (p !== toks.length || !Number.isFinite(v)) return null; return v; } catch { return null; }
}

/** Shows a result the way people write it: up to 10 significant digits, no trailing zeros. */
export function show(v) {
  if (v === null) return "";
  if (Math.abs(v) >= 1e12 || (v !== 0 && Math.abs(v) < 1e-9)) return v.toExponential(6);
  const t = Number(v.toPrecision(10)).toString();
  return t.replace("-", "−");
}

/** A "🧮 Calculator" button plus its panel. Put `button` in the actions row and `panel` under it. */
export function calculatorTool() {
  let expr = "";
  let justDone = false;
  const exprBox = el("div", { class: "calc-expr", "aria-live": "polite" }, "");
  const result = el("div", { class: "calc-result" }, "0");
  const refresh = () => { exprBox.textContent = expr || " "; const v = calc(expr); result.textContent = expr === "" ? "0" : v === null ? "…" : show(v); };
  const press = (k) => {
    if (k === "C") { expr = ""; justDone = false; }
    else if (k === "⌫") { expr = expr.slice(0, -1); justDone = false; }
    else if (k === "=") { const v = calc(expr); if (v !== null) { expr = show(v); justDone = true; } else result.textContent = "Check the expression"; return; }
    else {
      if (justDone && /[0-9.π(]/.test(k)) expr = ""; // a new number after "=" starts fresh
      justDone = false;
      expr += k;
    }
    refresh();
  };
  const keys = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "0", ".", "π", "+", "(", ")", "⌫", "C"];
  const pad = el("div", { class: "calc-keys" },
    ...keys.map((k) => el("button", { type: "button", class: `calc-key${k in OPS ? " op" : ""}${k === "C" || k === "⌫" ? " fn" : ""}`, "aria-label": { "÷": "divide", "×": "times", "−": "minus", "+": "plus", "⌫": "delete", "C": "clear", "π": "pi" }[k] ?? k, onclick: () => press(k) }, k)),
    el("button", { type: "button", class: "calc-key eq", "aria-label": "equals", onclick: () => press("=") }, "="));
  const panel = el("div", { class: "calc hidden", role: "dialog", "aria-label": "Calculator" }, exprBox, result, pad,
    el("p", { class: "small muted", style: "margin:6px 0 0" }, "π here is 3.14159… Round your answer the way the question asks."));
  panel.addEventListener("keydown", (e) => {
    const map = { "/": "÷", "*": "×", "-": "−", "+": "+", Enter: "=", "=": "=", Backspace: "⌫", Escape: "esc", p: "π" };
    const k = /^[0-9.()]$/.test(e.key) ? e.key : map[e.key];
    if (!k) return;
    e.preventDefault();
    if (k === "esc") { panel.classList.add("hidden"); button.setAttribute("aria-expanded", "false"); button.focus(); return; }
    press(k);
  });
  const button = el("button", { type: "button", class: "btn ghost calc-btn", "aria-expanded": "false", onclick: () => {
    const open = panel.classList.toggle("hidden") === false;
    button.setAttribute("aria-expanded", String(open));
    if (open) panel.querySelector(".calc-key")?.focus();
  } }, "🧮 Calculator");
  return { button, panel };
}
