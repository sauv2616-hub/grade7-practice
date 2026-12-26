// 3D shape and block viewer. Drag (or use the arrow keys / buttons) to turn the object.
// mode "view": show a solid (prism, pyramid, cylinder, cone) or a block structure; the answer goes in cfg.ask.
// mode "build": tap squares on the base plan to stack cubes; the 3D view updates. Response: heights[row][col].
import { el, svgEl } from "../dom.js?v=202612252156";
import { solidMesh, blocksMesh, project } from "../shared/solids.js?v=202612252156";

export function mount(root, cfg) {
  let yaw = cfg.yaw ?? -0.6, pitch = cfg.pitch ?? 0.45, locked = false;
  const heights = cfg.mode === "build" ? (cfg.start ?? Array.from({ length: cfg.depth ?? 3 }, () => Array(cfg.width ?? 3).fill(0))) : null;
  const svg = svgEl("svg", { viewBox: "0 0 360 300", role: "img", tabindex: "0", "aria-label": "3D view. Use the arrow keys to turn it.", style: "max-width:420px;cursor:grab" });
  const turn = (dy, dp) => { yaw += dy; pitch = Math.max(-1.3, Math.min(1.3, pitch + dp)); draw(); };
  const bar = el("div", { class: "toolbar" },
    btn("⟲ Turn left", () => turn(-0.3, 0)), btn("Turn right ⟳", () => turn(0.3, 0)), btn("Tilt up", () => turn(0, -0.25)), btn("Tilt down", () => turn(0, 0.25)),
    cfg.views ? btn("Top view", () => { yaw = 0; pitch = 1.5707; draw(); }) : null,
    cfg.views ? btn("Front view", () => { yaw = 0; pitch = 0; draw(); }) : null,
    cfg.views ? btn("Side view", () => { yaw = Math.PI / 2; pitch = 0; draw(); }) : null);
  root.append(bar, svg);
  const plan = el("div");
  if (heights) root.append(el("p", { class: "small", style: "margin:8px 0 4px" }, "Base plan: tap a square to add a cube there. Tap “−” to take one away."), plan);
  root.append(el("div", { class: "help" }, "Drag the picture or use the arrow keys to turn it."));

  let drag = null;
  svg.addEventListener("pointerdown", (e) => { drag = [e.clientX, e.clientY]; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener("pointermove", (e) => { if (!drag) return; turn((e.clientX - drag[0]) * 0.01, (e.clientY - drag[1]) * 0.01); drag = [e.clientX, e.clientY]; });
  svg.addEventListener("pointerup", () => { drag = null; });
  svg.addEventListener("keydown", (e) => {
    const m = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[e.key];
    if (m) { e.preventDefault(); turn(...m); }
  });

  function draw() {
    const mesh = heights ? blocksMesh(heights) : cfg.blocks ? blocksMesh(cfg.blocks) : solidMesh(cfg.shape, cfg.dims ?? {});
    const faces = project(mesh, yaw, pitch, 360, 300);
    svg.innerHTML = "";
    for (const f of faces) svg.append(svgEl("polygon", { points: f.pts.map((p) => p.join(",")).join(" "), fill: f.fill, stroke: "#1f2a44", "stroke-width": f.thin ? 0.4 : 1.4, "stroke-linejoin": "round" }));
    if (heights) drawPlan();
  }
  function drawPlan() {
    plan.innerHTML = "";
    const tbl = el("table", { class: "data", style: "width:auto" });
    heights.forEach((row, r) => {
      const tr = el("tr");
      row.forEach((h, c) => {
        const add = el("button", { type: "button", class: "btn small ghost", "aria-label": `Add a cube at row ${r + 1}, column ${c + 1}. Now ${h}.` }, String(h));
        add.onclick = () => { if (!locked && heights[r][c] < (cfg.maxHeight ?? 4)) { heights[r][c]++; draw(); } };
        const sub = el("button", { type: "button", class: "btn small ghost", "aria-label": `Remove a cube at row ${r + 1}, column ${c + 1}` }, "−");
        sub.onclick = () => { if (!locked && heights[r][c] > 0) { heights[r][c]--; draw(); } };
        add.disabled = sub.disabled = locked;
        tr.append(el("td", { style: "text-align:center" }, add, " ", sub));
      });
      tbl.append(tr);
    });
    plan.append(el("div", { class: "small muted" }, "Back"), tbl, el("div", { class: "small muted" }, "Front"));
  }
  function btn(t, f) { const b = el("button", { type: "button", class: "btn small ghost" }, t); b.onclick = f; return b; }
  draw();
  return {
    get: () => (heights ? (heights.some((r) => r.some((h) => h > 0)) ? heights.map((r) => r.slice()) : null) : null),
    lock: () => { locked = true; if (heights) drawPlan(); },
    focus: () => svg.focus(),
  };
}
