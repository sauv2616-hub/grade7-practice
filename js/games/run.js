// Runs one story chapter from start to finish: the blurb, the way in, the game itself, lives, pause, the ending and the way home.
// The rules come from rules.js, the look from the world's skin. The server hands out the attempt and records how it went.
import { call } from "../api.js?v=202612252317";
import { announce, clear, el, html } from "../dom.js?v=202612252317";
import { getPrefs, reduceMotion, setPref, sound } from "../worlds/core.js?v=202612252317";
import { HUD, KIND_TEXT, outfit, STORY } from "./story.js?v=202612252317";
import { KINDS, makeGame } from "./rules.js?v=202612252317";

const SKINS = { space: () => import("./space.js?v=202612252317"), sea: () => import("./sea.js?v=202612252317"), wizard: () => import("./wizard.js?v=202612252317"), forest: () => import("./forest.js?v=202612252317") };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), kits = new Map();
/** The world's game models, loaded once per visit to that world. */
export async function skinOf(world, S) { const m = await SKINS[world](); if (kits.get(world)?.S !== S) kits.set(world, { S, k: m.load(S, "") }); return { m, k: await kits.get(world).k }; }
export const btn = (text, on, cls = "") => el("button", { class: `w-btn ${cls}`, type: "button", onclick: on }, text);
let easy = false; try { easy = localStorage.getItem("g7.easy") === "1"; } catch { /* private window */ }
const setEasy = (v) => { easy = v; try { localStorage.setItem("g7.easy", v ? "1" : "0"); } catch { /* fine */ } };

/** Covers the change of scene with something from the world itself: starlight, bubbles, pages or leaves. */
export async function veil(root, world, change) {
  const v = el("div", { class: `gm-veil v-${world}`, "aria-hidden": "true" }, ...Array.from({ length: 26 }, (_, i) => el("i", { style: `--i:${i};--x:${(i * 37) % 100};--y:${(i * 61) % 100};--s:${0.5 + ((i * 29) % 10) / 9}` }))); root.append(v); await wait(reduceMotion() ? 260 : 620); await change(); v.classList.add("out"); setTimeout(() => v.remove(), 1200);
}

/** host: { world, S, root }. o: { chapter, replay, test, from }. done(result) is called when it's time to go home. */
export function playChapter(app, host, o, done) {
  const { world, S, root } = host, T = STORY[world], C = T.chapters[o.chapter], kind = KINDS[o.chapter], fx = (n) => sound.fx(world, n);
  const gm = el("section", { class: `gm gm-${world} k-${kind}`, "aria-label": C.name }); root.append(gm); root.classList.add("gm-on");
  let G = null, view = null, play = null, paused = false, gone = false, ended = false, beatT = 0, timers = []; const keys = new Set(), ptr = { nx: 0, ny: 0, used: false, down: false }; let held = 0, hoverT = 0, spoke = 0, keyed = null; const way = (a, b) => { let w = 0; for (const k of keys) if (k === a) w = -1; else if (k === b) w = 1; return w; };
  const stop = () => { if (gone) return; gone = true; timers.forEach(clearInterval); removeEventListener("keydown", kd, true); removeEventListener("keyup", ku); removeEventListener("blur", blur); document.removeEventListener("visibilitychange", hide); app.playing = false; };
  const close = (result) => { stop(); const end = () => { S?.setMode(null); view?.dispose(); gm.remove(); root.classList.remove("gm-on", "gm-live"); done(result); }; if (view && S?.mode) veil(root, world, end); else end(); };

  // ---------------------------------------------------------------- the story card
  const card = (cls, ...k) => el("div", { class: `gm-card ${cls}`, role: "dialog", "aria-label": C.name }, ...k);
  const startB = btn("Getting ready…", () => begin(), "primary"); startB.disabled = true;
  const err = el("p", { class: "gm-err", role: "alert" }), easyB = () => { const b = btn("Easy controls", () => { setEasy(!easy); b.setAttribute("aria-pressed", String(easy)); }, "small"); b.setAttribute("aria-pressed", String(easy)); return b; };
  const blurb = card("blurb", el("p", { class: "gm-num" }, `Chapter ${o.chapter}`), el("h1", {}, C.name), el("p", { class: "gm-story" }, C.blurb), el("div", { class: "gm-how" }, el("p", {}, KIND_TEXT[kind][0]), el("p", {}, KIND_TEXT[kind][1])), err, el("div", { class: "row" }, startB, btn("Not now", () => close(null), "ghost"), easyB()));
  gm.append(blurb); sound.play("page");

  const ready = (async () => {
    const [p, skin] = await Promise.all([call("practice", { action: "game_start", chapter: o.chapter, world, replay: !!o.replay, test: !!o.test, from: o.from }), S ? skinOf(world, S) : Promise.reject(Object.assign(new Error("no3d"), { code: "no3d" }))]);
    if (gone) return; play = p; await wait(60); const wear = outfit(world, app.data.story?.wearing); view = skin.m.build(S, skin.k, { chapter: o.chapter, wear, powers: p.powers || {} }); make(); S.warm({ scene: view.scene, camera: view.camera, shadows: view.shadows });
    startB.disabled = false; startB.textContent = p.checkpoint ? "Carry on from halfway" : kind === "puzzle" ? "Begin" : "Go"; if (blurb.contains(document.activeElement) || document.activeElement === document.body) startB.focus({ preventScroll: true });
  })().catch((e) => { if (gone || e.code === "signed_out") return; console.error(e); startB.remove(); err.textContent = e.code === "no3d" ? "The story games need 3D graphics, and this browser has them turned off. Your practice still works." : e.message && e.status ? e.message : "This chapter didn't load. Check your internet connection and try again."; });
  function make() { G = makeGame({ chapter: o.chapter, flat: !!view.flat, ease: play.ease || 0, powers: play.powers || {}, lives: play.lives, checkpoint: play.checkpoint, easy }); if (o.from === "ending") G.jump("end"); view.begin(G); view.frame(1 / 60, 0, null); }

  // ---------------------------------------------------------------- playing
  const hud = makeHud(world, kind, C, { pause: () => pause(true), test: () => doTest(), hint: () => doHint(), turnBack: () => {} });
  async function begin() {
    await ready; if (gone || !G || S.mode) return; if (easy !== !!G.easy) make(); startB.disabled = true; blurb.classList.add("away"); fx("go"); sound.play("select");
    const p = S.pos.toArray(), a = S.at.toArray(); S.glide({ pos: p.map((c, i) => c + (a[i] - c) * 0.22), at: a, fov: S.fov * 1.25 }, 900);
    await veil(root, world, async () => { if (gone) return; blurb.remove(); gm.append(hud.el); root.classList.add("gm-live"); app.playing = true; S.setMode({ scene: view.scene, camera: view.camera, frame, sun: view.sun, rays: view.rays, shadows: view.shadows }); S.tune({ dim: 0, focusBlur: 0, exposure: 1.1, ...view.look }, 0); });
    if (gone) return; gm.focus?.(); say(C.start, 6000); announce(`${C.start} ${KIND_TEXT[kind][0]}`);
    timers.push(setInterval(() => { if (!ended && document.visibilityState === "visible") call("practice", { action: "game_beat", play_id: play.play_id, lives: G.lives, checkpoint: G.checkpoint, paused }).then((r) => { if (r?.locked) shut(); }).catch(() => {}); }, 20000));
  }
  function say(t, ms = 4600) { hud.say(t); clearTimeout(spoke); spoke = setTimeout(() => hud.say(""), ms); }
  function frame(dt, t) {
    if (paused) { view.frame(0, t, null); return; }
    held = Math.max(0, held - dt); let ev = [];
    if (kind === "dodge") { const kx = way("l", "r"), ky = way("d", "u"); ev = G.step(dt, { kx, ky, x: ptr.used ? ptr.nx * G.hx * 1.45 : null, y: ptr.used ? ptr.ny * G.hy * 1.5 : null }); }
    else if (kind === "puzzle") { ev = G.step(dt); if (ptr.used && !G.testing) { const c = view.under(ptr.nx, ptr.ny); if (c && c !== view.sel) view.pick(c); } }
    else { hoverT += dt; if (ptr.used && !view.over) { const f = view.seek(ptr.nx, ptr.ny, easy ? 170 : 46); view.target = f; } if (easy && !ptr.used && !view.target) view.nearest(); if ((ptr.down || keys.has("fire") || (easy && view.target && view.target.d < 0.8)) && !G.over && view.intro > 0.35 && G.cool <= 0) { if (!view.target && !ptr.used) view.nearest(); if (G.fire(view.target, view.aim.clone())) { view.shoot(); fx("fire"); } } ev = G.step(dt); }
    if (ev.length) { view.event(ev); for (const e of ev) heard(e); } hud.update(G, view); view.frame(dt, t, ptr);
  }
  function heard(e) {
    if (e.e === "fell" && hoverT < 0.05) return; if (e.e === "fell") hoverT = 0; if (["come", "drop"].includes(e.e)) return; fx(e.e);
    if (e.e === "hit") { hud.hurt(); announce(`${G.lives} ${G.lives === 1 ? "life" : "lives"} left`); } else if (e.e === "checkpoint") say(C.mid); else if (e.e === "boss") say(C.boss, 7000); else if (e.e === "won" || e.e === "lost") finish(e.e === "won");
  }
  function doTest() { if (!G || paused || ended) return; if (G.test()) { fx("test"); view.testing?.(); } }
  function doHint() { if (!G || paused || ended) return; const c = G.hint(); if (c) { fx("mend"); view.locked(c); hud.update(G, view); } }
  async function finish(won) {
    ended = true; app.playing = false; root.classList.remove("gm-live"); hud.over(); if (won) say(C.won, 9000);
    const sent = (async () => { for (let n = 0; ; n++) try { return await call("practice", { action: "game_end", play_id: play.play_id, won, lives: G.lives, checkpoint: G.checkpoint }); } catch (e) { if (n > 3 || e.code === "signed_out" || (e.status && e.status < 500 && e.code !== "too_soon")) return null; await wait(1500 * (n + 1)); } })();
    await wait(won ? (reduceMotion() ? 2200 : view.endMs || 5200) : 2400); const st = await sent; if (gone) return; if (st) app.data.story = st;
    const last = won && o.chapter === 6 && !o.replay && !o.test, tail = won ? (last ? el("p", { class: "gm-next" }, T.next) : null) : o.test || o.replay ? null : el("p", { class: "gm-next" }, "A little more practice opens another try, and you'll start from " + (G.checkpoint ? "halfway." : "the beginning."));
    const c = card(`after ${won ? "won" : "lost"}`, el("h1", {}, won ? (last ? "The end, for now" : C.name) : "Not this time"), el("p", { class: "gm-story" }, won ? C.after : C.lost), tail, st ? null : el("p", { class: "gm-err" }, "This couldn't be saved just now, so the chapter may ask to be played again."), el("div", { class: "row" }, btn("Carry on", () => close({ won, chapter: o.chapter }), "primary"), o.test || o.replay ? btn("Play it again", () => { stop(); view.dispose(); S.setMode(null); gm.remove(); root.classList.remove("gm-on"); playChapter(app, host, o, done); }) : null)); gm.append(c); c.querySelector(".primary").focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- pause
  let menu = null;
  function pause(on) {
    if (ended || !S?.mode || on === paused) return; paused = on; keys.clear(); ptr.down = false; root.classList.toggle("gm-live", !on); menu?.remove(); menu = null; if (!on) { gm.focus?.(); return; }
    const tog = (t, get, set) => { const b = btn(t, () => { set(!get()); b.setAttribute("aria-pressed", String(get())); }, "small"); b.setAttribute("aria-pressed", String(get())); return b; };
    menu = card("pause", el("h1", {}, "Paused"), el("div", { class: "gm-how" }, el("p", {}, KIND_TEXT[kind][0]), el("p", {}, KIND_TEXT[kind][1])), el("div", { class: "row" }, btn("Keep playing", () => pause(false), "primary"), btn("Leave for now", () => leave(), "ghost")), el("div", { class: "row" }, tog("Sound", () => !!getPrefs().sound, (v) => { setPref("sound", v); }), tog("Less motion", () => reduceMotion(), (v) => { setPref("motion", v ? "reduce" : "full"); view.calm = v; })), el("p", { class: "gm-small" }, "Leaving doesn't cost anything. You can come back to this chapter any time."),
      app.data.story?.tester ? el("div", { class: "row gm-test" }, el("span", {}, "Tester"), btn("Refill lives", () => { G.lives = 5; hud.update(G, view); }, "small"), btn("To halfway", () => { G.jump("checkpoint"); if (kind === "puzzle") view.load(); pause(false); }, "small"), btn("To the ending", () => { G.jump("end"); if (kind === "puzzle") view.load(); pause(false); }, "small")) : null); gm.append(menu); menu.querySelector(".primary").focus({ preventScroll: true });
  }
  /** The teacher locked the games: stop kindly, keep the place. */
  function shut() {
    if (ended || gone) return; ended = true; paused = true; app.playing = false; menu?.remove(); menu = null; keys.clear(); root.classList.remove("gm-live"); if (app.data.story) app.data.story.mode = "off";
    const c = card("pause", el("h1", {}, "Time to stop"), el("p", { class: "gm-story" }, "Your teacher has locked the games for now. Your place in the story is saved."), el("div", { class: "row" }, btn("Back to practice", () => close(null), "primary"))); gm.append(c); c.querySelector(".primary").focus({ preventScroll: true }); announce("Your teacher has locked the games for now. Your place is saved.");
  }
  async function leave() { stop(); call("practice", { action: "game_beat", play_id: play.play_id, lives: G.lives, checkpoint: G.checkpoint }).catch(() => {}); menu?.remove(); close(null); }

  // ---------------------------------------------------------------- pointer and keys
  const at = (e) => { const b = gm.getBoundingClientRect(); ptr.nx = ((e.clientX - b.left) / b.width) * 2 - 1; ptr.ny = -(((e.clientY - b.top) / b.height) * 2 - 1); };
  gm.addEventListener("pointermove", (e) => { if (e.target.closest("button,.gm-card")) return; at(e);
    if (keyed) { keyed.x ??= e.clientX; keyed.y ??= e.clientY; if (keys.size || Math.hypot(e.clientX - keyed.x, e.clientY - keyed.y) < 60) return; keyed = null; } ptr.used = true; }); // a bump of the mouse never takes over from the keys
  gm.addEventListener("pointerdown", (e) => { if (e.target.closest("button,.gm-card") || !S?.mode || paused) return; at(e); keyed = null; ptr.used = true; ptr.down = true; if (kind === "puzzle" && !ended) { const c = view.under(ptr.nx, ptr.ny); if (c) { view.pick(c); turn(e.button === 2 || e.shiftKey ? -1 : 1); } } });
  addEventListener("pointerup", () => (ptr.down = false), { signal: undefined }); gm.addEventListener("contextmenu", (e) => { if (S?.mode) e.preventDefault(); });
  function turn(d) { const o2 = view.sel; if (o2 && G.turn(o2.c.x, o2.c.y, d)) { fx("turn"); view.turned(o2); } }
  const MAP = { ArrowLeft: "l", ArrowRight: "r", ArrowUp: "u", ArrowDown: "d", KeyA: "l", KeyD: "r", KeyW: "u", KeyS: "d", Space: "fire", Enter: "fire" };
  function kd(e) {
    if (!S?.mode || ended) return; if (e.key === "Escape" || e.code === "KeyP") { e.preventDefault(); e.stopPropagation(); return pause(!paused); } if (paused || e.metaKey || e.ctrlKey || e.altKey) return; const k = MAP[e.code], onB = e.target.closest?.("button"); if (!k && !["KeyT", "KeyH"].includes(e.code)) return; if (onB && k === "fire") return; e.preventDefault(); if (onB) onB.blur();
    if (kind === "puzzle") { if (e.code === "KeyT") return doTest(); if (e.code === "KeyH") return doHint(); ptr.used = false; if (k === "fire") { if (!e.repeat) { if (!view.sel) view.move(0, 0); turn(e.shiftKey ? -1 : 1); } } else view.move(k === "r" ? 1 : k === "l" ? -1 : 0, k === "d" ? 1 : k === "u" ? -1 : 0); return; }
    if (kind === "defend" && k !== "fire") { ptr.used = false; if (!e.repeat || held <= 0) { if (k === "u" || k === "d") view.nearest(); else view.next(k === "r" ? 1 : -1); held = 0.16; } return; } if (kind === "defend") { if (!e.repeat && !ptr.used && !view.target) view.nearest(); } if (k) { if (kind === "dodge" && k !== "fire") { ptr.used = false; if (!e.repeat || !keyed) keyed = {}; } if (!e.repeat) { keys.delete(k); keys.add(k); } }
  }
  const ku = (e) => keys.delete(MAP[e.code]), blur = () => { keys.clear(); ptr.down = false; }, hide = () => { if (document.hidden) pause(true); };
  addEventListener("keydown", kd, true); addEventListener("keyup", ku); addEventListener("blur", blur); document.addEventListener("visibilitychange", hide);
  if (location.hostname === "127.0.0.1") globalThis.__game = { get G() { return G; }, get view() { return view; }, pause, ptr, keys, begin, ready };
  return { close: () => close(null) };
}

// ------------------------------------------------------------------ what is on screen while playing, drawn in the world's own hand
function makeHud(world, kind, C, on) {
  const H = HUD[world], life = Array.from({ length: 5 }, () => html("span", { class: "gm-life" }, `<svg viewBox="${H.box}" aria-hidden="true"><path d="${H.life}"/></svg>`)), guard = el("span", { class: "gm-guards" });
  const route = html("div", { class: "gm-route", role: "img", "aria-label": "How far along you are" }, `<svg viewBox="${H.rbox}" aria-hidden="true"><path class="r0" d="${H.route}"/><path class="r1" pathLength="1" d="${H.route}"/><g class="rend"><path d="${H.end}"/></g><g class="rmark"><path d="${H.mark}"/></g></svg>`), line = route.querySelector(".r0"), done = route.querySelector(".r1"), mk = route.querySelector(".rmark"), end = route.querySelector(".rend"), voice = el("p", { class: "gm-say", "aria-hidden": "true" }), lives = el("div", { class: "gm-lives", role: "img" }, ...life, guard), hurt = el("div", { class: "gm-hurt", "aria-hidden": "true" });
  const hintB = el("button", { class: "w-btn small gm-hint", type: "button", onclick: on.hint }, "Hint"), testB = el("button", { class: "w-btn primary gm-go", type: "button", onclick: on.test }, C.go || "Test"), tools = kind === "puzzle" ? el("div", { class: "gm-tools" }, hintB, testB) : null, bossE = kind === "defend" ? el("div", { class: "gm-boss", "aria-hidden": "true" }) : null;
  const box = el("div", { class: "gm-hud" }, hurt, lives, route, el("button", { class: "w-btn ghost small gm-pause", type: "button", onclick: on.pause }, "Pause"), voice, bossE, tools); let L = -1, g0 = -1, p0 = -1, len = 0;
  return {
    el: box, say(t) { if (t) voice.textContent = t; voice.classList.toggle("on", !!t); }, hurt() { hurt.classList.remove("on"); void hurt.offsetWidth; hurt.classList.add("on"); lives.classList.remove("shake"); void lives.offsetWidth; lives.classList.add("shake"); }, over() { box.classList.add("over"); },
    update(G) {
      if (G.lives !== L) { L = G.lives; life.forEach((n, i) => n.classList.toggle("lit", i < L)); lives.setAttribute("aria-label", `${L} of 5 lives`); } if (G.guard !== g0) { g0 = G.guard; clear(guard).append(...Array.from({ length: g0 }, () => el("i"))); }
      const p = Math.round(G.progress * 400) / 400; if (p !== p0) { len ||= line.getTotalLength?.() || 0; if (!len) return; p0 = p; done.style.strokeDasharray = `${p} 1`; const q = line.getPointAtLength(len * p), q2 = line.getPointAtLength(len * Math.min(1, p + 0.01)), q0 = line.getPointAtLength(len * Math.max(0, p - 0.01)), e = line.getPointAtLength(len); mk.setAttribute("transform", `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${world === "space" ? ((Math.atan2(q2.y - q0.y, q2.x - q0.x) * 180) / Math.PI + 90).toFixed(0) : 0})`); end.setAttribute("transform", `translate(${e.x} ${e.y})`); }
      if (tools) { hintB.hidden = !G.hints; hintB.textContent = G.hints > 1 ? `Hint (${G.hints})` : "Hint"; testB.disabled = !!G.testing || !!G.over; } if (bossE && G.boss && bossE.childElementCount === 0) bossE.append(...[0, 1, 2].map(() => el("i"))); if (bossE && G.boss) [0, 1, 2].forEach((i) => bossE.children[i].classList.toggle("out", !!G.boss.parts[i].dead));
    },
  };
}
