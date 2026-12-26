// Block coding workspace. Add blocks from the palette, type values or variable names into them, nest blocks inside
// "repeat", "if" and "define" blocks, then press Run to see what the program does. Works with touch, mouse and keyboard:
// every block is made of buttons, menus and text boxes. Response: the program as a list of blocks.
import { el, svgEl } from "../dom.js?v=202612252156";
import { countBlocks, run } from "../shared/blocks.js?v=202612252156";

const LABELS = {
  set: "set variable", change: "change variable", say: "say", repeat: "repeat", if: "if / else",
  move: "move forward", turn: "turn", def: "define subprogram", call: "do subprogram",
};
const KIND = { set: "var", change: "var", say: "out", repeat: "ctrl", if: "cond", move: "move", turn: "move", def: "ctrl", call: "ctrl" };

export function mount(root, cfg) {
  let program = structuredClone(cfg.start ?? []);
  const palette = cfg.palette ?? ["set", "change", "say", "repeat", "if"];
  const vars = cfg.vars ?? ["n", "total", "count"];
  const subs = cfg.subs ?? ["step"];
  let target = "main";
  let locked = !!cfg.readOnly;

  const pal = el("div", { class: "palette" }, el("div", { class: "small muted" }, "Blocks"));
  const prog = el("div", { class: "program", "aria-label": "Your program" });
  const targetSel = el("select", { class: "text", "aria-label": "Where new blocks go", style: "max-width:260px" });
  const out = el("div", { class: "runout", "aria-live": "polite" }, "Press Run to test your program.");
  const runBtn = el("button", { type: "button", class: "btn small green" }, "▶ Run");
  const robotBox = el("div");
  if (!cfg.readOnly) {
    for (const t of palette) {
      const b = el("button", { type: "button", class: `block ${KIND[t]}`, style: "width:100%;border:0;cursor:pointer" }, "+ " + LABELS[t]);
      b.onclick = () => { if (!locked) addBlock(t); };
      pal.append(b);
    }
  }
  root.append(
    cfg.readOnly ? el("div", {}, prog) : el("div", { class: "blocks" }, pal, el("div", {}, el("div", { class: "row small", style: "margin-bottom:6px" }, el("span", {}, "New blocks go:"), targetSel), prog)),
    el("div", { class: "toolbar", style: "margin-top:8px" }, runBtn, cfg.readOnly ? null : el("span", { class: "muted small" }, "Tip: run your program to check it before you press Check.")),
    robotBox, out,
  );

  function fresh(t) {
    switch (t) {
      case "set": return { t, v: vars[0], e: "0" };
      case "change": return { t, v: vars[0], e: "1" };
      case "say": return { t, e: vars[0] };
      case "repeat": return { t, n: "3", body: [] };
      case "if": return { t, c: `${vars[0]} > 0`, body: [], else: [] };
      case "move": return { t, e: "1" };
      case "turn": return { t, d: "right" };
      case "def": return { t, name: subs[0], body: [] };
      case "call": return { t, name: subs[0] };
    }
  }
  function listAt(path) {
    if (path === "main") return program;
    const [idxs, key] = path.split("|");
    let node = null, list = program;
    for (const i of idxs.split(".").map(Number)) { node = list[i]; list = node.body; }
    return key === "else" ? node.else : node.body;
  }
  function addBlock(t) {
    const list = listAt(target);
    list.push(fresh(t));
    render();
  }
  function containers(list, prefix, out2, labelPrefix) {
    list.forEach((b, i) => {
      const p = prefix ? `${prefix}.${i}` : String(i);
      if (b.body) {
        const nm = b.t === "if" ? "if" : b.t === "repeat" ? `repeat ${b.n}` : `define ${b.name}`;
        out2.push([`${p}|body`, `${labelPrefix}inside “${nm}”`]);
        if (b.t === "if") out2.push([`${p}|else`, `${labelPrefix}inside “else”`]);
        containers(b.body, p, out2, labelPrefix + "  ");
        if (b.else) containers(b.else, p, out2, labelPrefix + "  ");
      }
    });
    return out2;
  }
  function render() {
    // where-to-add menu
    const opts = [["main", "at the end of the program"], ...containers(program, "", [], "")];
    if (!opts.some(([v]) => v === target)) target = "main";
    targetSel.innerHTML = "";
    for (const [v, l] of opts) targetSel.append(el("option", { value: v, selected: v === target }, l));
    targetSel.onchange = () => { target = targetSel.value; };
    prog.innerHTML = "";
    prog.append(renderList(program, ""));
    if (!program.length) prog.append(el("p", { class: "muted small" }, cfg.readOnly ? "(empty)" : "Add blocks from the list."));
  }
  function renderList(list, prefix) {
    const frag = document.createDocumentFragment();
    list.forEach((b, i) => frag.append(renderBlock(b, list, i, prefix ? `${prefix}.${i}` : String(i))));
    return frag;
  }
  function input(value, on, attrs = {}) {
    const i = el("input", { type: "text", value, size: Math.max(3, String(value).length + 1), "aria-label": attrs.label ?? "value", spellcheck: "false", autocomplete: "off" });
    i.disabled = locked;
    i.oninput = () => { on(i.value); i.size = Math.max(3, i.value.length + 1); };
    return i;
  }
  function select(options, value, on, label) {
    const s = el("select", { "aria-label": label }, ...options.map((o) => el("option", { value: o, selected: o === value }, o)));
    s.disabled = locked;
    s.onchange = () => on(s.value);
    return s;
  }
  function renderBlock(b, list, i, path) {
    const d = el("div", { class: `block ${KIND[b.t]}`, role: "group", "aria-label": LABELS[b.t] });
    switch (b.t) {
      case "set": d.append("set", select(vars, b.v, (v) => (b.v = v), "variable"), "to", input(b.e, (v) => (b.e = v), { label: "value" })); break;
      case "change": d.append("change", select(vars, b.v, (v) => (b.v = v), "variable"), "by", input(b.e, (v) => (b.e = v), { label: "amount" })); break;
      case "say": d.append("say", input(b.e, (v) => (b.e = v), { label: "what to say" })); break;
      case "repeat": d.append("repeat", input(b.n, (v) => (b.n = v), { label: "times" }), "times"); break;
      case "if": d.append("if", input(b.c, (v) => (b.c = v), { label: "condition" }), "then"); break;
      case "move": d.append("move forward", input(b.e, (v) => (b.e = v), { label: "squares" })); break;
      case "turn": d.append("turn", select(["left", "right"], b.d, (v) => (b.d = v), "direction")); break;
      case "def": d.append("define", select(subs, b.name, (v) => (b.name = v), "subprogram name")); break;
      case "call": d.append("do", select(subs, b.name, (v) => (b.name = v), "subprogram name")); break;
    }
    if (!locked) {
      const up = el("button", { type: "button", class: "x", "aria-label": "Move block up", style: "margin-left:auto" }, "↑");
      const dn = el("button", { type: "button", class: "x", "aria-label": "Move block down" }, "↓");
      const rm = el("button", { type: "button", class: "x", "aria-label": "Delete block" }, "✕");
      up.onclick = () => { if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; render(); } };
      dn.onclick = () => { if (i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; render(); } };
      rm.onclick = () => { list.splice(i, 1); render(); };
      d.append(up, dn, rm);
    }
    if (b.body) {
      const inner = el("div", { class: "inner" });
      inner.append(renderList(b.body, path));
      if (!b.body.length) inner.append(el("div", { class: "small", style: "opacity:.85" }, "(empty: choose it in “New blocks go”)"));
      d.append(inner);
      if (b.t === "if") {
        d.append(el("div", { style: "width:100%" }, "else"));
        const inner2 = el("div", { class: "inner" });
        inner2.append(renderList(b.else ?? [], path));
        d.append(inner2);
      }
    }
    return d;
  }

  // robot grid
  function drawRobot(result) {
    if (!cfg.robot) return;
    const R = cfg.robot, s = 40, W = R.cols * s, H = R.rows * s;
    const svg = svgEl("svg", { viewBox: `0 0 ${W + 2} ${H + 2}`, style: `max-width:${Math.min(W + 2, 420)}px`, role: "img", "aria-label": "Robot grid" });
    for (let x = 0; x < R.cols; x++) for (let y = 0; y < R.rows; y++) {
      const wall = (R.walls ?? []).includes(`${x},${y}`);
      svg.append(svgEl("rect", { x: 1 + x * s, y: 1 + (R.rows - 1 - y) * s, width: s, height: s, fill: wall ? "#5b6886" : "#fff", stroke: "#d9e0ee" }));
    }
    const cx = (x) => 1 + x * s + s / 2, cy = (y) => 1 + (R.rows - 1 - y) * s + s / 2;
    if (R.target) { const t = svgEl("text", { x: cx(R.target[0]), y: cy(R.target[1]) + 9, "font-size": 26, "text-anchor": "middle" }); t.textContent = "⭐"; svg.append(t); }
    const path = result?.path ?? [[R.x, R.y]];
    if (path.length > 1) svg.append(svgEl("polyline", { points: path.map(([x, y]) => `${cx(x)},${cy(y)}`).join(" "), fill: "none", stroke: "#2f6fdb", "stroke-width": 4, "stroke-linecap": "round" }));
    const end = result?.robot ?? R;
    const ang = [0, 90, 180, 270][end.dir];
    const g = svgEl("g", { transform: `translate(${cx(end.x)} ${cy(end.y)}) rotate(${ang})` });
    g.append(svgEl("path", { d: "M0,-14 L11,12 L0,6 L-11,12 Z", fill: "#d9822b" }));
    svg.append(g);
    robotBox.innerHTML = "";
    robotBox.append(svg);
  }

  runBtn.onclick = () => {
    const r = run(program, { vars: cfg.inputs ?? {}, robot: cfg.robot ? { x: cfg.robot.x, y: cfg.robot.y, dir: cfg.robot.dir, cols: cfg.robot.cols, rows: cfg.robot.rows, walls: cfg.robot.walls } : undefined });
    const lines = [];
    if (r.outputs.length) lines.push("Output: " + r.outputs.map((v) => (typeof v === "boolean" ? (v ? "true" : "false") : String(v))).join(", "));
    else if (!cfg.robot) lines.push("The program didn't say anything.");
    if (!r.ok) lines.push("⚠ " + r.error);
    if (cfg.showSteps) lines.push(`Blocks in program: ${countBlocks(program)}. Blocks run: ${r.steps}.`);
    out.textContent = lines.join("\n");
    drawRobot(r);
  };
  render();
  drawRobot(null);
  return {
    get: () => (cfg.readOnly ? null : (program.length ? structuredClone(program) : null)),
    lock: () => { locked = true; render(); },
    focus: () => pal.querySelector("button")?.focus(),
  };
}
