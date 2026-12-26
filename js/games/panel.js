// The story's place in each world: the door on the home screen, the story map, the shop, and student 0's test menu.
// Points, prices, what is open and who is the tester all come from the server; this only shows them.
import { call } from "../api.js?v=202612252317";
import { announce, clear, el, html } from "../dom.js?v=202612252317";
import { sound } from "../worlds/core.js?v=202612252317";
import { btn, playChapter, skinOf, veil } from "./run.js?v=202612252317";
import { HUD, outfit, POWERS, STORY } from "./story.js?v=202612252317";

const N = 6, act = async (app, body) => (app.data.story = await call("practice", body)), oops = (e) => (e.status && e.status < 500 && e.message !== e.code ? e.message : "That didn't work. Please try again.");
/** The gauge fills one of the world's own drawings; it never shows a number. */
let gid = 0;
function gauge(world, st) { const H = HUD[world], f = st.ready || st.earned ? 1 : Math.min(1, st.gauge / Math.max(1, st.need)), id = `gg${++gid}`, h = +H.box.split(" ")[3]; return html("span", { class: "st-gauge", role: "img", "aria-label": st.ready ? "The next chapter is open" : st.earned ? "A past game is open" : "Practice fills this until the next chapter opens" }, `<svg viewBox="${H.box}" aria-hidden="true"><defs><clipPath id="${id}"><path d="${H.life}"/></clipPath></defs><path class="g0" d="${H.life}"/><rect class="g1" clip-path="url(#${id})" x="0" width="60" y="${(h * (1 - f)).toFixed(1)}" height="${h}"/><path class="g2" d="${H.life}"/></svg>`); }
export const pointsTag = (n) => el("span", { class: "st-points" }, el("b", {}, String(n)), n === 1 ? " point" : " points");

/** The door on the home screen. */
export function homeStory(app, host) {
  const st = app.data.story; if (!st) return null; const T = STORY[host.world], off = st.mode === "off" && !st.tester, C = T.chapters[Math.min(N, st.chapter)];
  const line = off ? "Your teacher has locked the games for now." : st.finished ? st.mode === "all" ? (st.earned ? "A past game is open. Pick any chapter." : "Practice opens another past game.") : "You've finished this part of the story." : st.ready ? C.name : st.retry ? "A little more practice opens another try." : "Practice opens the next chapter.";
  return el("section", { class: `st-door ${st.ready && !off && !st.finished ? "open" : ""}` }, el("button", { class: "st-main", type: "button", onclick: () => { sound.play("select"); app.go("story"); } }, st.finished && (off || st.mode !== "all") ? null : gauge(host.world, st), el("span", {}, el("strong", {}, T.title), el("em", {}, line))),
    el("div", { class: "st-row" }, st.ready && !off && !st.finished ? btn("Play", () => app.go("play", { chapter: st.chapter }), "primary small") : null, pointsTag(st.points)));
}

/** The six chapters, laid out along the world's own route. */
export function storyScreen(app, host) {
  const st = app.data.story, T = STORY[host.world], off = st.mode === "off" && !st.tester, list = el("ol", { class: "st-list" }), pics = [[8, 62], [24, 38], [41, 60], [58, 36], [75, 58], [91, 34]];
  for (let c = 1; c <= N; c++) {
    const C = T.chapters[c], done = st.done.includes(c), now = c === st.chapter && !st.finished, open = now && st.ready && !off, again = done && st.mode === "all";
    list.append(el("li", { class: done ? "done" : now ? "now" : "later", style: `--x:${pics[c - 1][0]}%;--y:${pics[c - 1][1]}%;--i:${c}` }, el("span", { class: "st-node", "aria-hidden": "true" }, done || now ? String(c) : ""), el("strong", {}, done || now ? C.name : "Not yet"), done ? el("p", {}, C.after) : now ? el("p", {}, C.blurb) : null,
      open ? btn("Play", () => app.go("play", { chapter: c }), "primary small") : now && off ? el("em", {}, "Locked by your teacher") : now ? el("em", {}, st.retry ? "Opens again after a little more practice" : "Opens after a little more practice") : again ? !st.earned ? el("em", {}, "Opens again after a little more practice") : btn("Play again", () => app.go("play", { chapter: c, replay: true }), "small ghost") : null));
  }
  host.hud.append(el("section", { class: "st-map" }, el("header", {}, btn("Back", () => app.go("home"), "ghost small"), el("h1", {}, T.title), el("p", {}, st.finished ? T.next : T.intro)), html("div", { class: "st-line", "aria-hidden": "true" }, `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M${pics.map((p, i) => (i ? `C${(pics[i - 1][0] + p[0]) / 2} ${pics[i - 1][1]} ${(pics[i - 1][0] + p[0]) / 2} ${p[1]} ${p[0]} ${p[1]}` : p.join(" "))).join("")}" vector-effect="non-scaling-stroke"/></svg>`), list,
    el("footer", {}, st.finished && (off || st.mode !== "all") ? null : el("div", { class: "st-foot" }, gauge(host.world, st), el("span", {}, st.finished ? (st.earned ? "A past game is open." : "Practice time fills this, right or wrong.") : st.ready ? "The next chapter is open." : "Practice time fills this, right or wrong.")), pointsTag(st.points), st.tester ? btn("Test menu", () => testMenu(app, host), "small st-testb") : null)));
}

/** The workshop: the student's own ship, sub, apprentice or explorer on show, wearing whatever is being looked at. */
export function shopScreen(app, host) {
  const { world, S, root } = host, T = STORY[world]; let view = null, gone = false, trying = null, note = "";
  const panel = el("section", { class: "st-shopp", "aria-label": T.shop }), screen = app.screenId, alive = () => app.screenId === screen && !gone; host.hud.append(panel);
  const wearing = () => { const w = structuredClone(app.data.story.wearing || {}); if (trying) { w[world] ||= {}; w[world][slot(trying)] = trying; } return w; }, slot = (id) => id.replace(/\d$/, "");
  const dress = () => view?.dress(outfit(world, wearing()), app.data.story.powers);
  async function act2(f, ok) { panel.querySelectorAll("button").forEach((b) => (b.disabled = true)); try { app.data.story = await f(); note = ok || ""; if (ok) { sound.fx(world, "buy"); announce(ok); } } catch (e) { note = oops(e); } if (alive()) { draw(); dress(); } }
  const buy = (item, name) => act2(() => call("practice", { action: "shop_buy", item, world }), `${name} is yours.`).then(() => { if (alive() && !POWERS.includes(item)) { trying = null; draw(); dress(); } });
  function draw() {
    const st = app.data.story, own = st.looks?.[world] || [], on = st.wearing?.[world] || {}, keep = panel.querySelector(".st-scroll")?.scrollTop || 0, P = st.prices; clear(panel);
    const list = el("div", { class: "st-scroll" }, el("h2", {}, "Upgrades that help"), el("p", { class: "gm-small" }, "These follow you to every world."), el("ul", { class: "st-powers" }, ...POWERS.map((p) => { const n = st.powers[p] || 0, [name, about] = T.powers[p], price = P.powers[n]; return el("li", {}, el("div", {}, el("strong", {}, name), el("span", {}, about)), el("span", { class: "st-steps", role: "img", "aria-label": `${n} of 3 steps` }, ...[0, 1, 2].map((i) => el("i", { class: i < n ? "lit" : "" }))), n >= 3 ? el("em", {}, "Complete") : priced(price, st.points, () => buy(p, name), n ? "Improve" : "Get")); })));
    for (const s of ["colour", "trail", "part", "craft"]) {
      const ids = Object.keys(T.looks).filter((k) => slot(k) === s); list.append(el("h2", {}, T.slots[s]), el("ul", { class: `st-looks l-${s}` }, ...ids.map((id) => { const L = T.looks[id], has = own.includes(id), worn = on[s] === id, look = el("button", { class: "st-look", type: "button", "aria-pressed": String(trying === id || (worn && !trying)), onclick: () => { trying = trying === id ? null : id; note = ""; sound.play("select"); draw(); dress(); panel.querySelector(`[data-id="${id}"]`)?.focus(); }, "data-id": id }, L[1] ? el("i", { style: `--a:${L[1]};--b:${L[2] || L[1]}` }) : null, el("strong", {}, L[0])); return el("li", { class: trying === id ? "try" : "" }, look, has ? btn(worn ? "Take off" : "Wear", () => { const w = structuredClone(st.wearing || {}); w[world] ||= {}; if (worn) delete w[world][s]; else w[world][s] = id; trying = null; act2(() => call("practice", { action: "wear_set", wearing: w })); }, "small") : priced(P.looks[id], st.points, () => buy(id, L[0]), "Get")); })));
    }
    panel.append(el("header", {}, btn("Back", () => { gone = true; off(); }, "ghost small"), el("h1", {}, T.shop), pointsTag(st.points)), el("p", { class: "st-note", role: "status" }, note || "Practice earns points. Click a look to try it on."), list); list.scrollTop = keep;
  }
  const priced = (price, have, on, word) => { const b = btn(`${word} for ${price}`, on, "small"); if (have < price) { b.disabled = true; b.title = "You need more points for this."; } return b; };
  draw(); const off = () => { const go = () => { S?.setMode(null); view?.dispose(); root.classList.remove("st-shopping"); app.worldModule?.updated?.(app, true); app.go("home"); }; if (view) veil(root, world, go); else go(); };
  if (S) skinOf(world, S).then(({ m, k }) => { if (!alive()) return; view = m.showcase(S, k, { wear: outfit(world, wearing()), powers: app.data.story.powers }); S.warm(view); return veil(root, world, () => { if (!alive()) { view.dispose(); return; } root.classList.add("st-shopping"); S.setMode({ scene: view.scene, camera: view.camera, frame: (dt, t) => view.frame(dt, t), sun: view.sun, rays: view.rays, shadows: view.shadows }); S.tune({ dim: 0, focusBlur: 0, exposure: 1.1, ...view.look }, 0); }); }).catch((e) => console.error(e));
  if (location.hostname === "127.0.0.1") globalThis.__shop = { get view() { return view; } };
}

/** Student 0 only. The server checks every one of these again. */
export function testMenu(app, host) {
  document.querySelector(".st-test")?.remove(); const st = app.data.story, box = el("section", { class: "gm-card st-test", role: "dialog", "aria-label": "Test menu" }), msg = el("p", { class: "gm-err", role: "status" });
  const set = (label, body) => btn(label, async () => { try { await act(app, { action: "test_set", ...body }); msg.textContent = `${label}: done.`; testMenu(app, host); } catch (e) { msg.textContent = oops(e); } }, "small"), sel = (label, opts, v) => { const s = el("select", { "aria-label": label }, ...opts.map(([k, t]) => el("option", { value: k, selected: k === v }, t))); return s; };
  const ws = sel("World", [["space", "Outer Space"], ["sea", "Deep Sea"], ["wizard", "Wizarding Academy"], ["forest", "Forester's Field Guide"]], host.world), chs = sel("Chapter", [1, 2, 3, 4, 5, 6].map((c) => [String(c), `${c}. ${STORY[host.world].chapters[c].name}`]), String(Math.min(6, st.chapter))), frm = sel("Start", [["", "From the start"], ["checkpoint", "From halfway"], ["ending", "Near the ending"]], "");
  ws.addEventListener("change", () => { const v = chs.value; clear(chs).append(...[1, 2, 3, 4, 5, 6].map((c) => el("option", { value: String(c), selected: String(c) === v }, `${c}. ${STORY[ws.value].chapters[c].name}`))); });
  box.append(el("h1", {}, "Test menu"), el("p", { class: "gm-small" }, "Only student 0 sees this. Nothing here counts toward the class."), el("div", { class: "row" }, ws, chs, frm, btn("Open", async () => { const o = { chapter: +chs.value, test: true, from: frm.value || undefined }; box.remove(); if (ws.value !== app.world) await app.setWorld(ws.value); app.go("play", o); }, "primary small")),
    el("h2", {}, "Story"), el("div", { class: "row" }, set("Fill the gauge", { fill: true }), set("Reset the story", { reset: true }), ...[2, 3, 4, 5, 6, 7].map((c) => set(c === 7 ? "Finish it" : `To chapter ${c}`, { chapter: c }))),
    el("h2", {}, `Points: ${st.points}`), el("div", { class: "row" }, set("Add 500", { points: st.points + 500 }), set("Add 5000", { points: st.points + 5000 }), set("Clear points", { points: 0 })),
    el("h2", {}, "Upgrades"), el("div", { class: "row" }, ...POWERS.map((p) => set(`${p[0].toUpperCase()}${p.slice(1)} ${st.powers[p] || 0} of 3`, { powers: { ...st.powers, [p]: ((st.powers[p] || 0) + 1) % 4 } })), set("All powers", { powers: { shield: 3, speed: 3, magnet: 3, focus: 3 } }), set("No powers", { powers: {} }), set("Own every look", { looks: "all" }), set("Remove looks", { looks: "none" })), msg, el("div", { class: "row" }, btn("Close", () => { box.remove(); app.go("story"); }, "ghost")));
  host.root.append(box); box.querySelector("select").focus();
}

export function play(app, host, o) { playChapter(app, host, o, async (r) => { if (o.test) { await app.go("story"); testMenu(app, app.worldModule.host(app)); return; } await app.go("home"); if (r?.won) host.S?.setStory?.(app.data.story?.done || [], r.chapter, outfit(host.world, app.data.story?.wearing).colour); app.refresh(true); }); }

/** The line under an answer. It never says why a question was harder, only that it stretched them. */
export function awardLine(a) { if (!a) return null; if (a.rushed) return el("p", { class: "q-award quiet" }, "Take your time with the next one and it will earn points."); if (!a.points) return null; const more = [a.stretch ? "a stretch question" : "", a.review ? "coming back to review" : ""].filter(Boolean); return el("p", { class: "q-award" }, el("b", {}, `+${a.points} points`), more.length ? ` with extra for ${more.join(" and ")}` : "", a.ready ? el("span", {}, "The next chapter is open.") : null); }
