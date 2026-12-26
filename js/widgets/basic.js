// Answer areas: number or short text, multiple choice, drag to order, click on words, several blanks, matching.
// Each mount() returns { get(): response | null, lock(), focus() }. Everything works with touch, mouse and keyboard.
import { el } from "../dom.js?v=202612252100";

export function mountNumber(root, w, { onEnter }) {
  const input = el("input", { class: "text", type: "text", inputmode: w.kind === "number" ? "decimal" : "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Your answer", placeholder: w.placeholder || (w.kind === "number" ? "Type your answer" : "Type your answer"), maxlength: w.maxLength || 60 });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); onEnter(); } });
  const row = el("div", { class: "unit-row" }, w.prefix ? el("span", {}, w.prefix) : null, input, w.unit ? el("span", { class: "muted" }, w.unit) : null);
  root.append(row);
  return { get: () => (input.value.trim() === "" ? null : input.value.trim()), lock: () => { input.disabled = true; }, focus: () => input.focus() };
}

export function mountChoice(root, w) {
  const chosen = new Set();
  const list = el("div", { class: `choice-list ${w.columns === 2 || (w.options.length >= 4 && w.options.every((o) => o.length < 30)) ? "cols2" : ""}`, role: w.multi ? "group" : "radiogroup", "aria-label": "Choices" });
  const buttons = w.options.map((html, i) => {
    const b = el("button", { type: "button", class: "choice", "aria-pressed": "false", role: w.multi ? undefined : "radio" });
    b.innerHTML = html;
    b.addEventListener("click", () => {
      if (!w.multi) { chosen.clear(); buttons.forEach((x) => x.setAttribute("aria-pressed", "false")); }
      if (chosen.has(i)) { chosen.delete(i); b.setAttribute("aria-pressed", "false"); } else { chosen.add(i); b.setAttribute("aria-pressed", "true"); }
    });
    b.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); buttons[(i + 1) % buttons.length].focus(); }
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") { e.preventDefault(); buttons[(i - 1 + buttons.length) % buttons.length].focus(); }
    });
    list.append(b);
    return b;
  });
  if (w.multi) root.append(el("p", { class: "muted small" }, "Choose all that apply."));
  root.append(list);
  return {
    get: () => (chosen.size ? (w.multi ? [...chosen] : [...chosen][0]) : null),
    lock: () => buttons.forEach((b) => (b.disabled = true)),
    focus: () => buttons[0]?.focus(),
  };
}

/** Drag to order. Items can be dragged (mouse or touch) or moved with the ↑ ↓ buttons / arrow keys. */
export function mountOrder(root, w) {
  let order = w.items.map((_, i) => i);
  if (w.first || w.last) root.append(el("div", { class: "order-ends" }, el("span", {}, `Top: ${w.first || ""}`), el("span", {}, `Bottom: ${w.last || ""}`)));
  const ul = el("ul", { class: "order-list", "aria-label": "Put these in order" });
  root.append(ul, el("p", { class: "muted small" }, "Drag the items, or use the arrow buttons."));
  let locked = false;
  function render(focusIdx) {
    ul.innerHTML = "";
    order.forEach((item, pos) => {
      const li = el("li", { class: "order-item", tabindex: "0", "data-pos": pos, "aria-label": `Position ${pos + 1}` });
      const label = el("span", { class: "label" }); label.innerHTML = w.items[item];
      const up = el("button", { type: "button", class: "mv", "aria-label": "Move up" }, "↑");
      const down = el("button", { type: "button", class: "mv", "aria-label": "Move down" }, "↓");
      up.disabled = locked || pos === 0; down.disabled = locked || pos === order.length - 1;
      up.addEventListener("click", () => move(pos, -1));
      down.addEventListener("click", () => move(pos, 1));
      li.addEventListener("keydown", (e) => {
        if (locked) return;
        if (e.key === "ArrowUp" && pos > 0) { e.preventDefault(); move(pos, -1); }
        if (e.key === "ArrowDown" && pos < order.length - 1) { e.preventDefault(); move(pos, 1); }
      });
      const grip = el("span", { class: "grip", "aria-hidden": "true" }, "⋮⋮");
      li.append(grip, label, up, down);
      grip.addEventListener("pointerdown", (e) => startDrag(e, li, pos));
      ul.append(li);
    });
    if (focusIdx !== undefined) ul.children[focusIdx]?.focus();
  }
  function move(pos, dir) {
    const to = pos + dir;
    [order[pos], order[to]] = [order[to], order[pos]];
    render(to);
  }
  function startDrag(e, li, pos) {
    if (locked) return;
    e.preventDefault();
    li.classList.add("dragging");
    li.setPointerCapture(e.pointerId);
    let cur = pos;
    const onMove = (ev) => {
      const items = [...ul.children];
      for (let i = 0; i < items.length; i++) {
        const r = items[i].getBoundingClientRect();
        if (ev.clientY > r.top && ev.clientY < r.bottom && i !== cur) {
          const [x] = order.splice(cur, 1); order.splice(i, 0, x); cur = i;
          render(); ul.children[cur].classList.add("dragging");
          break;
        }
      }
    };
    const onUp = () => { li.removeEventListener("pointermove", onMove); render(cur); };
    li.addEventListener("pointermove", onMove);
    li.addEventListener("pointerup", onUp, { once: true });
    li.addEventListener("pointercancel", onUp, { once: true });
  }
  render();
  return { get: () => order.slice(), lock: () => { locked = true; render(); }, focus: () => ul.children[0]?.focus() };
}

/** Click on a word or phrase in a sentence. */
export function mountClick(root, w) {
  const chosen = new Set();
  if (w.instruction) root.append(el("p", { class: "muted small" }, w.instruction));
  const box = el("div", { class: "tokens", role: "group", "aria-label": "Words to choose from" });
  const btns = w.tokens.map((t, i) => {
    if (/^[\s.,;:!?"'()\u2014\u2013-]+$/.test(t)) { box.append(document.createTextNode(t + " ")); return null; }
    const b = el("button", { type: "button", class: "token", "aria-pressed": "false" }, t);
    b.addEventListener("click", () => {
      if (!w.multi) { chosen.clear(); btns.forEach((x) => x?.setAttribute("aria-pressed", "false")); }
      if (chosen.has(i)) { chosen.delete(i); b.setAttribute("aria-pressed", "false"); } else { chosen.add(i); b.setAttribute("aria-pressed", "true"); }
    });
    box.append(b, document.createTextNode(" "));
    return b;
  });
  root.append(box);
  return { get: () => (chosen.size ? [...chosen] : null), lock: () => btns.forEach((b) => b && (b.disabled = true)), focus: () => btns.find(Boolean)?.focus() };
}

export function mountFields(root, w, { onEnter }) {
  const grid = el("div", { class: "fields" });
  const inputs = w.fields.map((f) => {
    const id = "f" + Math.random().toString(36).slice(2);
    const input = el("input", { id, class: "text", type: "text", inputmode: f.kind === "number" ? "decimal" : "text", autocomplete: "off", spellcheck: "false" });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); onEnter(); } });
    const lab = el("label", { class: "field", for: id }); lab.innerHTML = f.label;
    grid.append(el("div", {}, lab, el("div", { class: "unit-row" }, f.prefix ? el("span", {}, f.prefix) : null, input, f.unit ? el("span", { class: "muted" }, f.unit) : null)));
    return input;
  });
  root.append(grid);
  return {
    get: () => (inputs.some((i) => i.value.trim() === "") ? null : inputs.map((i) => i.value.trim())),
    lock: () => inputs.forEach((i) => (i.disabled = true)),
    focus: () => inputs[0]?.focus(),
  };
}

export function mountMatch(root, w) {
  const selects = w.left.map((html) => {
    const s = el("select", { class: "text", "aria-label": "Match" }, el("option", { value: "" }, "Choose…"), ...w.right.map((r, j) => el("option", { value: String(j) }, stripTags(r))));
    const lab = el("div"); lab.innerHTML = html;
    root.append(el("div", { class: "match-row" }, lab, s));
    return s;
  });
  return {
    get: () => (selects.some((s) => s.value === "") ? null : selects.map((s) => Number(s.value))),
    lock: () => selects.forEach((s) => (s.disabled = true)),
    focus: () => selects[0]?.focus(),
  };
}

function stripTags(h) { const d = document.createElement("div"); d.innerHTML = h; return d.textContent || ""; }
