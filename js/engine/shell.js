// The behaviour every 3D world shares: loading, the opening shot, moving between places, the question screen, contests,
// rewards, class goal and settings. It owns no look at all: each world passes its own words, camera views, scene and hooks, and
// styles everything in its own stylesheet, so no two worlds share a layout.
import { duelNote, hasNews, lobbyBody } from "../worlds/duel.js?v=202612252156";
import { clear, el } from "../dom.js?v=202612252156";
import { homeStory } from "../games/panel.js?v=202612252156";
import { outfit } from "../games/story.js?v=202612252156";
import { callSign, CATEGORY_OF, groupByStrand, groupStage, likelyNext, loadCss, MESSAGES, reduceMotion, REWARDS, sound, stageOf, strandKey, worn } from "../worlds/core.js?v=202612252156";

const add = (p, ...k) => { p.append(...k.flat(3).filter((x) => x !== null && x !== undefined && x !== false)); return p; };

/** spec: see any world file for a full example. X (passed to hooks) holds S, hud, tags, btn, tag, add, go helpers. */
export function makeWorld(spec) {
  const { key, W, places, growth } = spec; let last = "", opened = false, zoneNow = null, cos0 = null;
  const X = { S: null, root: null, hud: null, tags: null, add, el, sound, stageOf, groupStage, worn: (c, cat) => worn(key, c, cat) };
  const btn = X.btn = (text, on, cls = "") => el("button", { class: `w-btn ${cls}`, type: "button", onclick: () => { sound.play(spec.sounds.press); on(); } }, text);
  const listOf = X.listOf = (app, k) => groupByStrand(app.data.skills).get(k) || [];
  const stagesOf = (app) => Object.fromEntries([...groupByStrand(app.data.skills)].map(([k, l]) => [k, groupStage(l)]));
  const mark = X.mark = (n) => spec.mark(n), views = () => spec.views(X.S);
  const homeBtn = X.homeBtn = (app) => btn(W.home, () => app.go("home"), "ghost small back");
  const dive = X.dive = (app, opts, meta = {}) => app.go("practice", { opts, meta });
  const look = (app, cos) => { if (X.S) spec.wear(X.S, { a: worn(key, cos || app.data.cosmetics, "a"), b: worn(key, cos || app.data.cosmetics, "b"), c: worn(key, cos || app.data.cosmetics, "c"), look: app.data.rewards?.look || 0 }); };

  async function enter(app, host) {
    document.body.className = spec.body; clear(host);
    const root = X.root = el("div", { class: "wx" }); X.tags = el("div", { class: "wx-tags" }); X.hud = el("div", { class: "wx-hud" });
    const bar = el("i"), load = el("div", { class: "wx-load", role: "status" }, el("strong", {}, spec.name), el("span", {}, W.loading), el("div", { class: "wx-bar" }, bar));
    host.append(root); await loadCss(spec.css); root.append(load);
    try { X.S = await spec.build(root, { stages: stagesOf(app), onProgress: (f) => (bar.style.width = `${Math.round(f * 100)}%`) }); } catch (e) { console.error(e); X.S = null; }
    const S = X.S; root.classList.toggle("no3d", !S); root.append(X.tags, X.hud); look(app); S?.setGoal(app.data.class_goal?.stage || 0); sound.ambience(spec.sounds.ambience); load.remove();
    if (S && !opened && !reduceMotion()) { opened = true; await opening(); } else if (S) S.glide(views().home, 0);
  }
  async function opening() {
    const S = X.S, card = el("div", { class: "wx-title" }, el("h1", {}, spec.name), el("p", {}, W.tagline), el("button", { class: "w-btn ghost small", type: "button" }, "Skip")); X.root.append(card);
    let gone = false; const skip = () => { gone = true; S.skip(); }; addEventListener("keydown", skip); addEventListener("pointerdown", skip); card.querySelector("button").addEventListener("click", skip);
    const shots = spec.opening(S); S.look.fade.value = 1; await S.glide(shots[0], 0); S.tune({ fade: 0 }, 1500);
    for (const s of shots.slice(1)) { if (gone || !X.S) break; if (!s.cut) { await S.glide(s, s.ms); continue; } S.tune({ fade: 1 }, 500); S.glide({ pos: S.pos.clone(), at: S.at.clone(), fov: S.fov }, 520); await new Promise((r) => setTimeout(r, 540)); if (gone || !X.S) break; await S.glide(s, 0); S.tune({ fade: 0 }, 900); }
    if (X.S) { S.tune({ fade: 0 }, gone ? 300 : 0); if (gone) S.glide(views().home, 0); }
    removeEventListener("keydown", skip); removeEventListener("pointerdown", skip); card.classList.add("gone"); setTimeout(() => card.remove(), 700);
  }
  function leave() { sound.stop(); X.S?.destroy(); X.S = X.root = X.hud = X.tags = null; last = ""; }

  function show(app, name, view, { dim = 0, blur = 0, ms = 2100, shift = [0, 0] } = {}) {
    if (!X.hud) return; const S = X.S; clear(X.hud); clear(X.tags); X.hud.className = `wx-hud s-${name}`;
    if (S) { S.unpinAll(); S.showOther?.(name === "duel"); S.tune({ dim, focusBlur: blur, exposure: spec.exposure * (spec.brighter?.[name] || 1) }, 900); S.shift = S.narrow ? [0, 0] : shift; if (view) S.glide(view, last === name && name !== "zone" ? 900 : view.ms || ms); S.speed = dim ? 0.45 : 1; spec.onShow?.(S, name); } last = name;
  }
  const tag = X.tag = (target, node, o) => { X.tags.append(node); if (X.S && target) X.S.pin(node, target, o); return node; };

  // ---------------------------------------------------------------- home
  function home(app) {
    const d = app.data; show(app, "home", views().home); const next = likelyNext(d.skills), lit = Math.round((d.goal ?? 0) * 10);
    for (const s of ["math", "language"]) if (d.skills.some((k) => k.subject === s)) tag(X.S?.spots[s], el("button", { class: `wx-beacon ${s}`, type: "button", onclick: () => { sound.play(spec.sounds.move); app.go("explore", s); } }, el("i", { class: "wx-dot", "aria-hidden": "true" }), el("strong", {}, W[s]), el("span", {}, W.choose)), spec.pin?.[s] || { clamp: [90, 16, 190, 16] });
    if (X.S) tag(X.S.spots.goal, el("button", { class: "wx-beacon quiet", type: "button", onclick: () => app.go("goal") }, el("i", { class: "wx-dot", "aria-hidden": "true" }), el("strong", {}, W.goalName)), spec.pin?.goal || { clamp: [80, 16, 260, 16] });
    add(X.hud, el("nav", { class: "wx-nav", "aria-label": "Places" }, btn(W.contests, () => app.go("battle-menu"), hasNews(d) ? "has-news" : ""), btn(W.refit, () => app.go("rewards")), X.S ? null : btn(W.goalName, () => app.go("goal")), btn(W.cabin, () => app.go("me"))),
      el("section", { class: "wx-main" }, el("div", { class: "wx-next" }, el("h1", {}, next ? places[strandKey(next)]?.name || W.anywhere : W.anywhere), el("p", {}, next ? `${W.nextUp} ${next.title}` : W.pick),
        el("div", { class: "wx-week", role: "img", "aria-label": d.goal >= 1 ? "This week's goal is reached" : "Progress toward this week's goal" }, ...Array.from({ length: 10 }, (_, i) => el("i", { class: i < lit ? "lit" : "" })))), next ? btn(W.go, () => dive(app, { mode: "keep" }), "primary wx-go") : null));
    const a = d.arena;
    if (a?.open) add(X.hud, el("aside", { class: "wx-note" }, el("strong", {}, a.open.started ? W.checkHalf : W.checkFirst), el("p", {}, a.open.from_teacher ? W.checkTeacher : W.checkWhy), btn(a.open.started ? "Continue" : "Start", () => app.go("placement"), "small")));
    else if (a?.results && a.new_results) add(X.hud, el("aside", { class: "wx-note" }, el("strong", {}, W.checkIn), btn("Read it", () => app.go("placement-results"), "small")));
    else { const n = duelNote(app, btn, "wx-note"); if (n) X.hud.append(n); }
    const door = homeStory(app, { world: key }); if (door) X.hud.append(door); X.S?.setStory?.(d.story?.done || [], 0, outfit(key, d.story?.wearing).colour);
    spec.homeExtra?.(app, X);
  }

  // ---------------------------------------------------------------- subjects, places, skills
  function explore(app, arg) {
    if (places[arg]) return zone(app, arg);
    const subj = arg === "language" || arg === "math" ? arg : null, groups = [...groupByStrand(app.data.skills)].filter(([, l]) => !subj || l[0].subject === subj);
    show(app, "chart", views().chart?.(subj)); add(X.hud, el("header", { class: "wx-head" }, homeBtn(app), el("h1", {}, subj ? W[subj] : W.anywhere))); const plain = el("div", { class: "wx-plain" }); if (!X.S) X.hud.append(plain);
    for (const [k, l] of groups) {
      const p = places[k] || { name: l[0].strand, about: "" }, g = groupStage(l);
      const b = el("button", { class: `wx-place g${g}`, type: "button", onclick: () => { sound.play(spec.sounds.move); zone(app, k); } }, mark(g), el("strong", {}, p.name), el("span", {}, p.about), l.some((s) => s.review_due) ? el("em", {}, W.review) : null);
      if (X.S?.zones[k]) tag(X.S.zones[k].label || X.S.zones[k].at, b, spec.pin?.place || { ay: 1, clamp: [150, 14, 100, 14] }); else plain.append(b);
    }
    add(X.hud, el("footer", { class: "wx-foot" }, btn(subj ? W[`any_${subj}`] : W.any, () => dive(app, { mode: "keep", subject: subj || undefined }), "primary")));
  }
  function zone(app, k) {
    const l = listOf(app, k), p = places[k]; zoneNow = k; show(app, "zone", views().zone?.(k), { shift: spec.shift?.zone || [0, 0] });
    const go = (s) => { sound.play(spec.sounds.move); dive(app, { mode: "skill", skill_id: s.id }, { skill: s }); };
    add(X.hud, el("section", { class: "wx-panel" }, el("div", { class: "wx-head" }, btn(W.back, () => app.go("explore", k[0] === "L" ? "language" : "math"), "ghost small back"), el("h1", {}, p.name), el("p", {}, p.about)),
      el("ul", { class: "wx-skills" }, ...l.map((s, i) => { const n = stageOf(s), b = el("button", { class: `wx-skill g${n}`, type: "button", style: `--i:${i};--n:${l.length}`, onclick: () => go(s) }, spec.skillMark ? spec.skillMark(s, n, i) : mark(n), el("strong", {}, s.title), el("span", {}, s.review_due ? "Needs a second look" : growth[n])); return el("li", { style: `--i:${i};--n:${l.length}` }, b); })),
      btn(W.here, () => { const s = likelyNext(l); if (s) go(s); }, "primary")));
  }

  // ---------------------------------------------------------------- the question screen
  // the answer box takes the keyboard as it opens, which can scroll the question out of sight: put the start back in view
  const toTop = (box) => { const p = box.querySelector(".paper"); p.scrollTop = 0; setTimeout(() => (p.scrollTop = 0), 90); };
  const help = (kind, body) => el("div", { class: `wx-help h-${kind}` }, el("div", { class: "wx-help-tab" }, W.help[kind] || "Note"), body);
  function sheet(left, right) { const status = el("p", { class: "status", role: "status" }), host = el("div", { class: "q-host" }), side = el("div", { class: "wx-side", "aria-hidden": "true" }), box = el("main", { class: "wx-sheet" }, el("div", { class: "wx-bezel" }, left, right), side, el("div", { class: "paper" }, status, host)); return { status, host, side, box }; }
  function frame(app, meta) {
    const id = app.screenId, placing = meta.kind === "placement", sk = meta.skill || app.data.skills.find((s) => s.id === meta.skill_id) || null, prog = el("div", { class: "wx-prog", role: "img", "aria-label": "How far through this round you are" }), title = el("strong", {}, placing ? W.checking : W.round);
    let at = sk ? strandKey(sk) : null; const view = (k) => views().ask(k), D = spec.dims.ask;
    show(app, "ask", view(at), { dim: D[0], blur: D[1], shift: spec.shift?.ask || [0, 0] }); const q = sheet(el("div", {}, title, prog), btn(placing ? W.pause : W.stop, () => app.go("home"), "ghost small")); X.hud.append(q.box); if (at) { title.textContent = places[at]?.name || W.round; spec.side?.(q.side, at, sk, X); }
    return {
      host: q.host, labels: { check: "Check", hint: "Hint", next: "Next question", finish: W.finish, submit: "Save my answer", notYet: "I haven't learned this yet" }, alive: () => app.screenId === id && !!X.hud, help,
      status(t, err) { q.status.textContent = t || ""; if (err) q.host.append(btn(W.home, () => app.go("home"))); },
      setProgress(done, total) { const n = Math.min(total, 40); if (prog.childElementCount !== n) { clear(prog); for (let i = 0; i < n; i++) prog.append(el("i")); } [...prog.children].forEach((c, i) => c.classList.toggle("lit", i < Math.round((done * n) / Math.max(1, total)))); },
      setQuestion(p) { q.status.textContent = ""; clear(q.host).append(p); toTop(q.box); }, questionHeader: (x) => el("div", { class: "q-skill" }, x.skill_title),
      onSkill(x) { const s = app.data.skills.find((y) => y.title === x.skill_title); if (!s) return; const k = strandKey(s); title.textContent = places[k]?.name || W.round; clear(q.side); spec.side?.(q.side, k, s, X); if (k !== at) { at = k; X.S?.glide(view(k), 2600); } },
      effect(kind) {
        if (kind === "correct") { sound.play(spec.sounds.right); const S = X.S; if (S) { S.tune({ dim: D[0] * 0.3 }, 350); setTimeout(() => app.screenId === id && X.S?.tune({ dim: D[0] }, 1500), 1000); S.celebrate?.(at); if (at) { const n = groupStage(listOf(app, at)); S.setZone(at, Math.min(3, n + 1), 1); setTimeout(() => X.S?.setZone(at, n, 1), 2800); } } q.box.classList.remove("bright"); void q.box.offsetWidth; q.box.classList.add("bright"); }
        else if (kind === "saved" || kind === "hint") sound.play(spec.sounds.press);
      },
    };
  }
  function roundDone(app, f, { again }) {
    sound.play(spec.sounds.done); X.S?.tune({ dim: 0, focusBlur: 0, exposure: spec.exposure * (spec.brighter?.done || 1.2) }, 1600); if (X.S) { X.S.speed = 1; X.S.shift = [0, 0]; } clear(X.tags); X.hud.className = "wx-hud s-done";
    clear(X.hud).append(el("section", { class: "wx-main done" }, el("div", { class: "wx-next" }, el("h1", {}, W.doneTitle), el("p", {}, W.doneText)), el("div", { class: "row" }, btn(W.again, again, "primary"), btn(W.home, () => app.go("home"), "ghost")))); X.hud.querySelector(".primary").focus();
  }

  // ---------------------------------------------------------------- placement check
  const card = (cls, ...k) => add(el("section", { class: `wx-card ${cls}` }), ...k);
  function placementIntro(app) {
    const a = app.data.arena?.open; show(app, "card", views().check, { dim: spec.dims.card[0], blur: spec.dims.card[1] });
    add(X.hud, card("", el("h1", {}, W.checkTitle), el("p", {}, a?.from_teacher ? W.checkTeacher : W.checkLong), el("ul", {}, el("li", {}, "There are no hints, and you won't see if each answer is right. Just do your best."), el("li", {}, "If you haven't learned something yet, say so. That's perfectly fine."), el("li", {}, "It takes about one class period. You can stop and come back: your place is kept.")), el("div", { class: "row" }, btn(a?.started ? "Continue" : W.checkStart, () => app.go("placement-run"), "primary"), btn("Later", () => app.go("home"), "ghost"))));
  }
  function placementResults(app, res, done) {
    show(app, "card", views().results, { dim: spec.dims.card[0], blur: spec.dims.card[1] }); const list = (x, none) => (x?.length ? el("ul", {}, ...x.map((s) => el("li", {}, s.title))) : el("p", {}, none));
    add(X.hud, card("big", el("h1", {}, done ? W.checkDone : W.checkYours), done ? el("p", {}, "Your practice now starts at the right place for each skill.") : null, el("div", { class: "wx-two" }, el("div", {}, el("h2", {}, W.strong), list(res?.strong, "Keep going: these will grow.")), el("div", {}, el("h2", {}, W.workOn), list(res?.work_on, "Nothing here right now. Great work!"))), el("div", { class: "row" }, btn(W.go, () => dive(app, { mode: "keep" }), "primary"), btn(W.home, () => app.go("home"), "ghost"))));
  }

  // ---------------------------------------------------------------- contests
  function battleMenu(app) {
    const on = app.data.battles?.classmates; show(app, "duel", views().duel, { dim: 0.15 });
    add(X.hud, card("big low", homeBtn(app), el("h1", {}, W.duelTitle), el("p", {}, W.duelText), el("ul", {}, el("li", {}, W.duelStreak), el("li", {}, W.duelShield), on ? el("li", {}, "Live battle: you and a classmate play at the same moment. You both need to press the button.") : null, on ? el("li", {}, "Pick a classmate: type their student number. You each answer five in your own time.") : null), el("div", { class: "row" }, btn("Against the computer", () => app.go("battle", "computer"), "primary"), on ? btn("Live battle", () => app.go("battle", "classmate")) : null, btn(on ? "Pick a classmate" : "Past battles", () => app.go("battle-lobby"), hasNews(app.data) ? "has-news" : ""))));
  }
  function battleLobby(app) {
    show(app, "duel", views().duel, { dim: 0.3 });
    add(X.hud, card("big low lobby", btn("Back", () => app.go("battle-menu"), "ghost small back"), el("h1", {}, app.data.battles?.classmates ? "Pick a classmate" : "Past battles"), lobbyBody(app, btn)));
  }
  function battleScreen(app, turns) {
    const id = app.screenId; let onLeave = () => {}, onShield = () => {}, onMsg = () => {}; show(app, "duel", views().duel, { dim: 0.2 }); X.hud.classList.add("fight"); if (turns) X.hud.classList.add("turns");
    const crew = (c) => el("div", { class: `wx-crew ${c}` }, el("strong", {}), el("div", { class: "wx-five", role: "img" }), el("p", { class: "wx-say" })), me = crew("me"), them = crew("them"), round = el("strong", {}, W.duelRound), burst = el("span", { class: "wx-burst" }), shield = el("button", { class: "w-btn small sh", type: "button", onclick: () => onShield() }, W.shield), wait = el("p", { class: "status hidden", role: "status" }, "Waiting for the other player…");
    const q = sheet(el("div", {}, round, burst), el("div", { class: "row" }, shield, el("button", { class: "w-btn ghost small", type: "button", onclick: () => onLeave() }, "Leave"))); q.box.querySelector(".paper").append(wait);
    add(X.hud, el("div", { class: "wx-crews" }, them, me), q.box, el("div", { class: "wx-says", role: "group", "aria-label": "Send a message" }, ...MESSAGES.map((m, i) => el("button", { type: "button", onclick: () => onMsg(i) }, m))));
    const five = (c, n) => { const b = c.querySelector(".wx-five"); clear(b); for (let i = 0; i < 5; i++) b.append(el("i", { class: i < n ? "lit" : "" })); b.setAttribute("aria-label", `${n} of 5 lit`); }; five(me, 0); five(them, 0);
    const flash = (c, r) => { if (r.result !== "hit") return; c.classList.add(r.blocked ? "blocked" : "hit"); if (!r.blocked) X.S?.duelHit?.(c === me); sound.play(r.blocked ? spec.sounds.press : spec.sounds.right); setTimeout(() => c.classList.remove("hit", "blocked"), 1100); };
    return {
      labels: { check: "Check", hint: "Hint", next: "Continue", finish: "Continue", submit: "Check", notYet: "" }, alive: () => app.screenId === id && !!X.hud, setQuestion(p) { q.status.textContent = ""; clear(q.host).append(p); toTop(q.box); }, questionHeader: (x) => el("div", { class: "q-skill" }, x.skill_title), help, effect() {}, setProgress() {}, status(t) { q.status.textContent = t || ""; },
      put(n) { q.status.textContent = ""; clear(q.host).append(n); toTop(q.box); }, onLeave(f) { onLeave = f; }, onShield(f) { onShield = f; }, onMessage(f) { onMsg = f; }, notice(t, fatal) { q.status.textContent = t; if (fatal) q.host.append(btn("Back", () => app.go("battle-menu"))); },
      searching(on) { clear(q.host); if (on) q.host.append(el("p", {}, "Looking for a classmate. They need to press “Live battle” too.")); them.classList.toggle("away", on); }, waiting(on) { wait.classList.toggle("hidden", !on); },
      render(st) { const v = st.view; if (!v) return; me.querySelector("strong").textContent = v.me.name || callSign(key, v.me.sign); them.querySelector("strong").textContent = (v.them.name || callSign(key, v.them.sign)) + (st.kind === "computer" ? " (computer)" : ""); five(me, v.me.progress); five(them, v.them.progress);
        round.textContent = v.title || `Round ${v.round}${v.round_ms_left !== null && !v.winner ? `, ${Math.ceil(v.round_ms_left / 1000)} seconds left` : ""}`; shield.disabled = v.me.shield_used || v.me.answered; shield.textContent = v.me.shield_up ? W.shieldUp : v.me.shield_used ? W.shieldUsed : W.shield; burst.textContent = v.me.streak >= 2 ? W.burst : "";
        for (const [c, mine] of [[me, true], [them, false]]) { const m = [...v.msgs].reverse().find((x) => !!x.mine === mine); c.querySelector(".wx-say").textContent = m ? MESSAGES[m.code] || "" : ""; } },
      roundResult(r) { flash(me, r.me); setTimeout(() => flash(them, r.them), 650); },
      finish(v, again) { const won = v.winner === "me", draw = v.winner === "draw"; sound.play(won ? spec.sounds.done : spec.sounds.press); shield.disabled = true; clear(q.host).append(el("div", { class: "wx-result" }, el("h2", {}, won ? W.won : draw ? W.draw : W.lost), el("p", {}, v.forfeit === "them" ? "The other player had to leave." : won ? "Well played." : draw ? "You were perfectly matched." : "Every question you answered still counts as practice."), el("div", { class: "row" }, btn("Go again", again, "primary"), btn("Back", () => app.go("battle-menu"), "ghost")))); },
    };
  }

  // ---------------------------------------------------------------- rewards, class goal, settings
  const glyph = X.glyph = (g) => (g ? el("span", { class: "wx-glyph", html: `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${spec.glyphs[g]}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>` }) : null);
  function rewards(app) {
    const rw = app.data.rewards || { unlocked: 0, toward: 0, look: 0 }, R = REWARDS[key]; let cos = structuredClone(app.data.cosmetics || {}); cos[key] ||= {};
    show(app, "refit", views().refit, { shift: spec.shift?.refit || [0, 0] }); const badge = el("div", { class: "wx-badge" }), draw = () => { look(app, cos); clear(badge); const e = glyph(worn(key, cos, "c").glyph); if (e) badge.append(e); }; if (X.S) tag(X.S.spots.badge, badge, {}); else X.hud.append(badge);
    const panel = el("section", { class: "wx-panel refit" }, el("div", { class: "wx-head" }, homeBtn(app), el("h1", {}, R.looks[rw.look] || R.looks[0]), el("p", {}, W.refitText)), rw.unlocked < 12 ? el("div", { class: "wx-gauge", role: "img", "aria-label": "Progress toward the next reward" }, el("i", { style: `width:${Math.max(3, Math.round(rw.toward * 100))}%` })) : null);
    for (const c of ["a", "b", "c"]) {
      const row = el("div", { class: "wx-parts", role: "radiogroup", "aria-label": R.cats[c] });
      for (const k of [0, ...Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => CATEGORY_OF(n) === c)]) {
        const it = k ? R.items[k] : R.base[c], locked = k > rw.unlocked, b = el("button", { class: "wx-part", type: "button", role: "radio", disabled: locked, "aria-checked": String((cos[key][c] ?? 0) === k), "aria-label": locked ? "Not found yet" : it.name }, el("i", { style: it.color && !locked ? `background:${it.color}` : "" }, !locked && it.glyph ? glyph(it.glyph) : null), el("span", {}, locked ? "Not yet" : it.name));
        b.addEventListener("click", async () => { cos[key][c] = k; row.querySelectorAll(".wx-part").forEach((x) => x.setAttribute("aria-checked", String(x === b))); sound.play(spec.sounds.press); draw(); try { cos = structuredClone(await app.saveCosmetics(cos)); cos[key] ||= {}; } catch { /* stays for this visit */ } }); row.append(b);
      }
      add(panel, el("h2", {}, R.cats[c]), row);
    }
    X.hud.append(panel); draw(); cos0 = cos;
  }
  function unlocked(app, n) { const it = REWARDS[key].items[n]; if (!it || !X.root) return; sound.play("unlock"); const t = el("aside", { class: "wx-note toast", role: "status" }, el("strong", {}, W.newPart), el("p", {}, it.name), el("div", { class: "row" }, btn("See it", () => { t.remove(); app.go("rewards"); }, "small"), btn("Later", () => t.remove(), "ghost small"))); X.root.append(t); setTimeout(() => t.remove(), 12000); }
  function goal(app) {
    const g = app.data.class_goal || { stage: 0, fraction: 0, stages: 8 }, part = g.fraction * g.stages, w = g.complete ? 1 : part - Math.floor(part); show(app, "goal", views().goal, { ms: 3200 }); X.S?.setGoal(g.stage);
    add(X.hud, el("section", { class: "wx-main" }, el("div", { class: "wx-next" }, el("h1", {}, g.complete ? W.goalDone : W.goalTitle), el("p", {}, g.complete ? "Your class built all of it together." : W.goalText), g.complete ? null : el("div", { class: "wx-gauge", role: "img", "aria-label": "Progress on the next part" }, el("i", { style: `width:${Math.max(3, Math.round(w * 100))}%` }))), btn(W.home, () => app.go("home"), "ghost")));
  }
  function me(app) {
    const p = app.prefs(), opt = (k, v, t) => { const b = el("button", { class: "w-btn small", type: "button", "aria-pressed": String(p[k] === v) }, t); b.addEventListener("click", () => { app.setPref(k, v); X.S?.kick(); me(app); }); return b; };
    show(app, "card", views().me, { dim: spec.dims.card[0], blur: spec.dims.card[1] });
    add(X.hud, card("", homeBtn(app), el("h1", {}, `${W.you} ${app.data.number}`), el("h2", {}, "Motion"), el("div", { class: "row" }, opt("motion", "auto", "Match my device"), opt("motion", "reduce", "Less"), opt("motion", "full", "Full")), el("h2", {}, "Sound"), el("div", { class: "row" }, opt("sound", false, "Off"), opt("sound", true, "On")), el("hr"), el("p", {}, "Your practice is the same in every world."), el("div", { class: "row" }, btn("Change world", () => app.go("worlds")), btn("Log out", () => app.signOut(), "ghost")), el("p", {}, el("a", { class: "credits-link", href: "credits.html" }, "Credits"))));
  }
  function updated(app, quiet) { if (!X.root) return; look(app); if (X.S) { for (const [k, n] of Object.entries(stagesOf(app))) X.S.setZone(k, n, 1); X.S.setGoal(app.data.class_goal?.stage || 0); } if (!quiet && app.screen === "home") home(app); }
  /** A clear stage for the story: everything of the home screen put away, the world still there behind. */
  function host(app, name) { if (name) show(app, name, name === "play" ? null : views().home, { dim: name === "story" ? 0.55 : 0, blur: name === "story" ? 0.35 : 0 }); return { world: key, S: X.S, root: X.root, hud: X.hud }; }
  void zoneNow; void cos0;
  return { enter, leave, home, explore, frame, roundDone, placementIntro, placementResults, battleMenu, battleLobby, battleScreen, rewards, goal, me, updated, unlocked, host };
}
