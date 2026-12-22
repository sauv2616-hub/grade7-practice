// Block coding language: parser for typed expressions and a safe interpreter (no eval).
// Shared by the server (marks programs) and the browser (runs them). Keep this file plain JavaScript.
//
// Program = array of blocks:
//   { t: "set", v: "total", e: "0" }            set variable to expression
//   { t: "change", v: "total", e: "price" }     add expression to variable
//   { t: "say", e: "total" }                    output a value
//   { t: "repeat", n: "5", body: [...] }        repeat a number of times
//   { t: "if", c: "n % 3 = 0", body: [...], else: [...] }
//   { t: "move", e: "2" }  { t: "turn", d: "left" | "right" }   robot on a grid
//   { t: "def", name: "step", body: [...] }     define a subprogram
//   { t: "call", name: "step" }                 run a subprogram

export const MAX_STEPS = 20000;

// ------------------------------------------------------------------ expressions

const TOKEN = /\s*(\d+(?:\.\d+)?|[A-Za-z_][A-Za-z_0-9]*|<=|>=|!=|≤|≥|≠|[-+*/×÷%()<>=])/y;

export function tokenize(src) {
  const out = [];
  const s = String(src ?? "").replace(/\u2212/g, "-");
  TOKEN.lastIndex = 0;
  let i = 0;
  while (i < s.length) {
    if (/\s/.test(s[i])) { i++; continue; }
    TOKEN.lastIndex = i;
    const m = TOKEN.exec(s);
    if (!m) throw new BlockError(`I don't understand “${s.slice(i, i + 6)}”`);
    out.push(m[1]);
    i = TOKEN.lastIndex;
  }
  return out;
}

export class BlockError extends Error {}

/** Parses an arithmetic or comparison expression into a tree. */
export function parse(src) {
  const toks = tokenize(src);
  if (!toks.length) throw new BlockError("A box is empty.");
  let p = 0;
  const peek = () => toks[p];
  const eat = (t) => { if (toks[p] !== t) throw new BlockError(`Expected “${t}”.`); p++; };
  const norm = { "×": "*", "÷": "/", "≤": "<=", "≥": ">=", "≠": "!=" };
  function cmp() {
    let a = add();
    const op = norm[peek()] ?? peek();
    if (["<", ">", "=", "<=", ">=", "!="].includes(op)) { p++; a = { op, a, b: add() }; }
    return a;
  }
  function add() {
    let a = mul();
    while (peek() === "+" || peek() === "-") { const op = toks[p++]; a = { op, a, b: mul() }; }
    return a;
  }
  function mul() {
    let a = unary();
    for (;;) {
      const op = norm[peek()] ?? peek();
      if (op === "*" || op === "/" || op === "%") { p++; a = { op, a, b: unary() }; } else return a;
    }
  }
  function unary() {
    if (peek() === "-") { p++; return { op: "neg", a: unary() }; }
    return atom();
  }
  function atom() {
    const t = toks[p++];
    if (t === undefined) throw new BlockError("Something is missing at the end.");
    if (t === "(") { const e = cmp(); eat(")"); return e; }
    if (/^\d/.test(t)) return { num: Number(t) };
    if (/^[A-Za-z_]/.test(t)) return { v: t.toLowerCase() };
    throw new BlockError(`Unexpected “${t}”.`);
  }
  const tree = cmp();
  if (p < toks.length) throw new BlockError(`Unexpected “${toks[p]}”.`);
  return tree;
}

function evalTree(t, vars) {
  if ("num" in t) return t.num;
  if ("v" in t) {
    if (!(t.v in vars)) throw new BlockError(`The variable “${t.v}” has no value yet. Set it first.`);
    return vars[t.v];
  }
  if (t.op === "neg") return -evalTree(t.a, vars);
  const a = evalTree(t.a, vars), b = evalTree(t.b, vars);
  switch (t.op) {
    case "+": return round(a + b);
    case "-": return round(a - b);
    case "*": return round(a * b);
    case "/": if (b === 0) throw new BlockError("Can't divide by zero."); return round(a / b);
    case "%": if (b === 0) throw new BlockError("Can't divide by zero."); return round(((a % b) + b) % b);
    case "<": return a < b; case ">": return a > b; case "=": return Math.abs(a - b) < 1e-9;
    case "<=": return a <= b + 1e-9; case ">=": return a >= b - 1e-9; case "!=": return Math.abs(a - b) >= 1e-9;
  }
  throw new BlockError("Unknown operation.");
}
function round(x) { return Math.round(x * 1e9) / 1e9; }

// ------------------------------------------------------------------ running

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // up, right, down, left (y grows upward)

/**
 * Runs a program. opts.vars = starting variables, opts.robot = { x, y, dir (0 up,1 right,2 down,3 left), cols, rows, walls: ["x,y"] }.
 * Returns { ok, outputs, vars, steps, error, robot, path }.
 */
export function run(program, opts = {}) {
  const vars = { ...(opts.vars ?? {}) };
  const outputs = [];
  const defs = {};
  const robot = opts.robot ? { ...opts.robot } : null;
  const path = robot ? [[robot.x, robot.y]] : [];
  let steps = 0;
  const walls = new Set(robot?.walls ?? []);
  function exec(list, depth) {
    if (depth > 30) throw new BlockError("Too many subprograms inside each other.");
    for (const b of list) {
      if (++steps > (opts.maxSteps ?? MAX_STEPS)) throw new BlockError("The program ran too long. Check your repeat blocks.");
      switch (b.t) {
        case "set": vars[name(b.v)] = num(evalTree(parse(b.e), vars)); break;
        case "change": {
          const k = name(b.v);
          if (!(k in vars)) throw new BlockError(`Set “${k}” before you change it.`);
          vars[k] = round(vars[k] + num(evalTree(parse(b.e), vars)));
          break;
        }
        case "say": outputs.push(evalTree(parse(b.e), vars)); break;
        case "repeat": {
          const n = num(evalTree(parse(b.n), vars));
          if (!Number.isInteger(n) || n < 0 || n > 1000) throw new BlockError("Repeat needs a whole number from 0 to 1000.");
          for (let i = 0; i < n; i++) exec(b.body ?? [], depth + 1);
          break;
        }
        case "if": {
          const c = evalTree(parse(b.c), vars);
          if (typeof c !== "boolean") throw new BlockError("An “if” needs a comparison, like n > 5.");
          exec(c ? (b.body ?? []) : (b.else ?? []), depth + 1);
          break;
        }
        case "move": {
          if (!robot) throw new BlockError("There is no robot in this task.");
          const n = num(evalTree(parse(b.e ?? "1"), vars));
          for (let i = 0; i < n; i++) {
            const [dx, dy] = DIRS[robot.dir];
            const nx = robot.x + dx, ny = robot.y + dy;
            if (nx < 0 || ny < 0 || nx >= robot.cols || ny >= robot.rows) throw new BlockError("The robot would leave the grid.");
            if (walls.has(`${nx},${ny}`)) throw new BlockError("The robot would hit a wall.");
            robot.x = nx; robot.y = ny; path.push([nx, ny]);
          }
          break;
        }
        case "turn": if (!robot) throw new BlockError("There is no robot in this task."); robot.dir = (robot.dir + (b.d === "left" ? 3 : 1)) % 4; break;
        case "def": defs[name(b.name)] = b.body ?? []; break;
        case "call": {
          const body = defs[name(b.name)];
          if (!body) throw new BlockError(`Define the subprogram “${b.name}” before you use it.`);
          exec(body, depth + 1);
          break;
        }
        default: throw new BlockError("Unknown block.");
      }
    }
  }
  try {
    exec(Array.isArray(program) ? program : [], 0);
    return { ok: true, outputs, vars, steps, robot, path };
  } catch (e) {
    return { ok: false, outputs, vars, steps, robot, path, error: e instanceof BlockError ? e.message : "The program could not run." };
  }
}

function name(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (!/^[a-z_][a-z_0-9]{0,19}$/.test(s)) throw new BlockError(`“${v}” can't be a variable name.`);
  return s;
}
function num(x) {
  if (typeof x !== "number" || !Number.isFinite(x)) throw new BlockError("That needs a number.");
  return x;
}

/** Number of blocks in a program, counting blocks inside others (a measure of how long the code is). */
export function countBlocks(program) {
  let n = 0;
  const walk = (list) => { for (const b of list ?? []) { n++; walk(b.body); walk(b.else); } };
  walk(program);
  return n;
}

/** Whether the program uses a block type anywhere. */
export function uses(program, t) {
  let found = false;
  const walk = (list) => { for (const b of list ?? []) { if (b.t === t) found = true; walk(b.body); walk(b.else); } };
  walk(program);
  return found;
}

/** Readable text version of a program (for explanations). */
export function toText(program, indent = "") {
  const lines = [];
  for (const b of program ?? []) {
    switch (b.t) {
      case "set": lines.push(`${indent}set ${b.v} to ${b.e}`); break;
      case "change": lines.push(`${indent}change ${b.v} by ${b.e}`); break;
      case "say": lines.push(`${indent}say ${b.e}`); break;
      case "repeat": lines.push(`${indent}repeat ${b.n} times`, toText(b.body, indent + "    ")); break;
      case "if": lines.push(`${indent}if ${b.c} then`, toText(b.body, indent + "    ")); if (b.else?.length) lines.push(`${indent}else`, toText(b.else, indent + "    ")); break;
      case "move": lines.push(`${indent}move ${b.e ?? 1}`); break;
      case "turn": lines.push(`${indent}turn ${b.d}`); break;
      case "def": lines.push(`${indent}define ${b.name}`, toText(b.body, indent + "    ")); break;
      case "call": lines.push(`${indent}do ${b.name}`); break;
    }
  }
  return lines.filter((l) => l !== "").join("\n");
}
