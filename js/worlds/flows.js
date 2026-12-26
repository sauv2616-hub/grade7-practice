// The learning flows, shared by all three worlds: a practice round, the placement check and battles.
// Each world supplies only the look (a "frame" to put questions in, help notes, effects). The questions,
// help, marking and ladder are the same everywhere, so no world is easier or harder than another.
import { ApiError, call } from "../api.js?v=202612252143";
import { announce, clear, el } from "../dom.js?v=202612252143";
import { mountWidget } from "../widgets/index.js?v=202612252143";
import { calculatorTool } from "../calculator.js?v=202612252143";
import { awardLine } from "../games/panel.js?v=202612252143";
import { pause, sound } from "./core.js?v=202612252143";

export function friendlyError(e) {
  if (e instanceof ApiError) {
    if (e.code === "offline") return e.message;
    if (e.code === "signed_out") return "You were signed out. Please sign in again.";
    if (e.code === "no_skill") return "There's nothing to practise here yet. Your teacher needs to open these questions first.";
    if (e.message && e.message !== e.code && e.status < 500) return e.message;
  }
  return "Something went wrong. Please try again.";
}

function htmlNode(tag, cls, html) { const n = el(tag, { class: cls }); n.innerHTML = html; return n; }

/**
 * One question inside a world's frame. Returns a promise that settles when the student moves on.
 * opts: { mode: "practice" | "placement" | "battle" | "tie", last: boolean, onBattle(view) }
 * "tie" is a battle's timed tie breaker: one try, no hints; ms is the time left and send(response) hands it in.
 */
export function askQuestion(app, frame, q, opts) {
  return new Promise((resolveQ) => {
    const L = frame.labels;
    const started = Date.now();
    const placement = opts.mode === "placement", tie = opts.mode === "tie";
    let clock = null;
    const prompt = htmlNode("div", "q-prompt", q.prompt);
    const display = q.svg ? el("div", { class: "q-display" }, htmlNode("div", "diagram", q.svg)) : null;
    const area = el("div", { class: "answer-area" });
    const fb = el("div", { class: "q-feedback", "aria-live": "polite" });
    const checkBtn = el("button", { class: "w-btn primary", type: "button" }, placement ? L.submit : tie ? "Lock it in" : L.check);
    const hintBtn = placement
      ? el("button", { class: "w-btn ghost", type: "button" }, L.notYet)
      : el("button", { class: "w-btn ghost", type: "button" }, L.hint);
    if (tie) hintBtn.classList.add("hidden");
    const nextBtn = el("button", { class: "w-btn go hidden", type: "button" }, opts.last ? L.finish : L.next);
    const tool = q.calculator ? calculatorTool() : null;
    if (tool) tool.button.classList.add("w-btn", "ghost", "calc-btn");
    const actions = el("div", { class: "q-actions" }, checkBtn, hintBtn, nextBtn, tool ? tool.button : null);
    const panel = el("div", { class: "q-panel" },
      frame.questionHeader ? frame.questionHeader(q) : el("div", { class: "q-skill" }, q.skill_title),
      tie ? (clock = el("p", { class: "q-clock", role: "timer" })) : null, prompt, display, area, actions, tool ? tool.panel : null, fb);
    frame.setQuestion(panel);
    let busy = false, finished = false;
    const widget = mountWidget(area, q.widget, { onEnter: () => check() });
    setTimeout(() => widget.focus?.(), 60);

    const done = () => {
      if (finished) return;
      finished = true;
      widget.lock();
      checkBtn.classList.add("hidden"); hintBtn.classList.add("hidden");
      if (opts.autoNext) { resolveQ(); return; }
      nextBtn.classList.remove("hidden");
      nextBtn.focus();
    };

    function show(r, kind) {
      const body = el("div", { class: "help-body" });
      if (r.message) body.append(el("div", { class: "help-msg" }, r.message));
      if (r.note) body.append(el("p", {}, r.note));
      if (r.nudge) body.append(htmlNode("p", "", r.nudge));
      if (r.worked) {
        const w = el("div", { class: "worked" }, el("div", { class: "worked-label" }, "Example"));
        w.append(htmlNode("div", "", r.worked.prompt));
        if (r.worked.svg) w.append(el("div", { class: "q-display" }, htmlNode("div", "diagram", r.worked.svg)));
        const ol = el("ol", { class: "steps" }); for (const s of r.worked.steps) ol.append(htmlNode("li", "", s));
        w.append(ol, el("p", { class: "small" }, "Now try your question again."));
        body.append(w);
      }
      if (r.explain) { const ol = el("ol", { class: "steps" }); for (const s of r.explain) ol.append(htmlNode("li", "", s)); body.append(ol); }
      if (r.special) body.append(el("div", { class: "special" }, "⭐ " + r.special));
      if (r.done && r.award) { const a = awardLine(r.award); if (a) body.append(a); if (app.data?.story) Object.assign(app.data.story, { points: r.award.total, gauge: r.award.gauge, need: r.award.need, ready: r.award.ready }); }
      clear(fb).append(frame.help(kind, body));
      announce(body.textContent || "");
    }

    async function check() {
      if (busy || finished) return;
      const resp = widget.get();
      if (resp === null || resp === undefined) {
        clear(fb).append(frame.help("info", el("div", { class: "help-body" }, placement ? "Enter an answer first, or choose “" + L.notYet + "”." : "Enter an answer first.")));
        return;
      }
      busy = true; checkBtn.disabled = true;
      try {
        if (placement) return await placementSend(false, resp);
        if (tie) return await tieSend(resp);
        const r = await call("practice", { action: "answer", instance_id: q.instance_id, response: resp, time_ms: Date.now() - started });
        if (r.unreadable) { clear(fb).append(frame.help("info", el("div", { class: "help-body" }, r.message))); return; }
        if (r.battle) opts.onBattle?.(r.battle);
        show(r, r.correct ? "good" : r.level ? "help" : "info");
        if (r.correct) { frame.effect(r.message && !r.level ? "correct" : "correct"); }
        else frame.effect("miss");
        if (r.done) { if (!r.correct) frame.effect("explained"); done(); opts.onDone?.(r); }
      } catch (e) {
        if (e.code === "signed_out") return;
        if (e.code === "already_done") { done(); return; }
        clear(fb).append(frame.help("info", el("div", { class: "help-body" }, friendlyError(e))));
      } finally { busy = false; checkBtn.disabled = false; }
    }

    async function tieSend(resp) {
      try {
        const r = await opts.send(resp);
        if (r.unreadable) { clear(fb).append(frame.help("info", el("div", { class: "help-body" }, r.message))); return; }
        clearInterval(tick); clock.textContent = "";
        show({ message: r.correct ? "Right!" : resp === null ? "Time's up." : "Not this time.", explain: r.correct ? null : r.explain }, r.correct ? "good" : "info");
        if (r.correct) frame.effect("correct");
        done(); result = r;
      } catch (e) {
        if (e.code === "signed_out") return;
        clear(fb).append(frame.help("info", el("div", { class: "help-body" }, friendlyError(e))));
        if (e.code === "already_done") { clearInterval(tick); done(); }
      } finally { busy = false; checkBtn.disabled = false; }
    }
    let result, tick;
    if (tie) {
      const run = () => {
        if (!frame.alive()) return clearInterval(tick);
        const left = Math.max(0, Math.ceil((opts.ms - (Date.now() - started)) / 1000)); if (!finished) { clock.textContent = `${left} seconds left`; clock.classList.toggle("low", left <= 15); }
        if (left <= 0 && !busy && !finished) { busy = true; checkBtn.disabled = true; tieSend(null); }
      };
      tick = setInterval(run, 250); run();
    }

    async function placementSend(skip, resp) {
      try {
        const r = await call("practice", { action: "arena_answer", instance_id: q.instance_id, time_ms: Date.now() - started, ...(skip ? { skip: true } : { response: resp }) });
        if (r.unreadable) { clear(fb).append(frame.help("info", el("div", { class: "help-body" }, r.message))); return; }
        finished = true; widget.lock();
        announce("Answer saved.");
        frame.effect("saved");
        resolveQ(r);
      } catch (e) {
        if (e.code === "signed_out") return;
        if (e.code === "arena_closed") { app.go("home"); return; }
        clear(fb).append(frame.help("info", el("div", { class: "help-body" }, friendlyError(e))));
      } finally { busy = false; checkBtn.disabled = false; hintBtn.disabled = false; }
    }

    checkBtn.addEventListener("click", check);
    hintBtn.addEventListener("click", async () => {
      if (busy || finished) return;
      busy = true; hintBtn.disabled = true;
      if (placement) { await placementSend(true); return; }
      try {
        const r = await call("practice", { action: "hint", instance_id: q.instance_id, time_ms: Date.now() - started });
        if (r.battle) opts.onBattle?.(r.battle);
        if (r.level === 1) r.message = r.message || "Here's a hint.";
        show(r, "help");
        frame.effect("hint");
        if (r.done) { done(); opts.onDone?.(r); }
      } catch (e) {
        if (e.code !== "signed_out") clear(fb).append(frame.help("info", el("div", { class: "help-body" }, friendlyError(e))));
      } finally { busy = false; hintBtn.disabled = false; }
    });
    nextBtn.addEventListener("click", () => resolveQ(result));
  });
}

// ------------------------------------------------------------------ a practice round

export async function runRound(app, opts, meta = {}) {
  const W = app.worldModule;
  const frame = W.frame(app, { kind: "practice", ...meta, subject: opts.subject, skill_id: opts.skill_id });
  frame.status("Getting your questions ready…");
  let plan;
  try { plan = await call("practice", { action: "plan", ...opts }); } catch (e) {
    if (e.code === "signed_out") return;
    frame.status(friendlyError(e), true);
    return;
  }
  const queue = [];
  for (const it of plan.items) for (let i = 0; i < it.count; i++) queue.push({ skill_id: it.skill_id, review: it.review });
  frame.setProgress(0, queue.length);
  for (let i = 0; i < queue.length; i++) {
    if (!frame.alive()) return;
    let q;
    try { q = await call("practice", { action: "next", skill_id: queue[i].skill_id, review: queue[i].review }); } catch (e) {
      if (e.code === "signed_out") return;
      frame.status(friendlyError(e), true);
      return;
    }
    frame.onSkill?.(q);
    await askQuestion(app, frame, q, { mode: "practice", last: i + 1 >= queue.length, onDone: () => frame.setProgress(i + 1, queue.length) });
  }
  if (!frame.alive()) return;
  sound.play("unlock");
  W.roundDone(app, frame, { again: () => runRound(app, opts.mode === "skill" ? opts : { mode: "keep", subject: opts.subject }, meta) });
  app.storyAfterRound?.();
  app.refresh(true);
}

// ------------------------------------------------------------------ the placement check (was "the Arena")

export async function runPlacement(app) {
  const W = app.worldModule;
  const frame = W.frame(app, { kind: "placement" });
  for (;;) {
    if (!frame.alive()) return;
    frame.status("Getting your next question ready…");
    let q;
    try { q = await call("practice", { action: "arena_next" }); } catch (e) {
      if (e.code === "signed_out") return;
      frame.status(e.code === "no_arena" ? "There's nothing waiting here right now." : friendlyError(e), true);
      return;
    }
    while (q && !q.done) {
      frame.setProgress(q.progress.done, q.progress.total);
      const r = await askQuestion(app, frame, q, { mode: "placement" });
      if (!r) return;
      q = r;
    }
    if (q?.done) {
      call("practice", { action: "arena_seen" }).catch(() => {});
      await app.refresh(true);
      W.placementResults(app, q.results, true);
      return;
    }
  }
}

// ------------------------------------------------------------------ battles

/**
 * Runs a battle. kind: "computer" | "classmate". The world supplies battleScreen(app) with:
 *   render(state), questionHost(), searching(on, cancel), roundResult(last), finish(view, again)
 */
export async function runBattle(app, kind) {
  const W = app.worldModule;
  const scr = W.battleScreen(app);
  let st, seenRound = 0, leaving = false, pollTimer = null;
  const stop = () => { if (pollTimer) clearTimeout(pollTimer); pollTimer = null; };
  scr.onLeave(async () => {
    if (st?.status === "active" && !st.view?.winner) {
      if (!confirm("Leave this battle? It will count as a win for the other side.")) return;
    }
    leaving = true; stop();
    if (st && (st.status === "active" || st.status === "waiting")) { try { await call("practice", { action: "battle_leave", battle_id: st.battle_id }); } catch { /* gone */ } }
    app.go("battle-menu");
  });
  scr.onShield(async () => {
    if (!st) return;
    try { st = await call("practice", { action: "battle_shield", battle_id: st.battle_id }); sound.play("shield"); scr.render(st); } catch (e) { scr.notice(friendlyError(e)); }
  });
  scr.onMessage(async (code) => {
    if (!st) return;
    try { st = await call("practice", { action: "battle_msg", battle_id: st.battle_id, code }); scr.render(st); } catch { /* too fast: ignore */ }
  });

  try {
    st = await call("practice", { action: kind === "computer" ? "battle_start" : "battle_find" });
  } catch (e) {
    if (e.code === "signed_out") return;
    scr.notice(friendlyError(e), true);
    return;
  }

  // Waiting for a classmate
  if (st.status === "waiting") {
    scr.searching(true);
    const t0 = Date.now();
    while (!leaving && st.status === "waiting") {
      await new Promise((r) => (pollTimer = setTimeout(r, 2000)));
      if (leaving || !scr.alive()) return;
      try { st = await call("practice", { action: "battle_state", battle_id: st.battle_id }); } catch (e) { if (e.code === "signed_out") return; }
      if (st.status === "cancelled") { scr.searching(false); scr.notice(Date.now() - t0 > 170000 ? "Nobody else is looking for a battle right now. Try again later, or battle the computer." : "The search was stopped.", true); return; }
    }
    scr.searching(false);
  }

  const handle = (s) => {
    if (!s || !s.view) return;
    st = s;
    scr.render(st);
    if (st.view.last && st.view.last.round > seenRound) { seenRound = st.view.last.round; scr.roundResult(st.view.last, st.view); }
  };
  handle(st);

  while (!leaving && scr.alive() && st.view && !st.view.winner) {
    if (st.need_question) {
      let q;
      try { q = await call("practice", { action: "battle_question", battle_id: st.battle_id }); } catch (e) {
        if (e.code === "signed_out") return;
        if (e.code === "already_answered" || e.code === "battle_over") { q = null; } else { scr.notice(friendlyError(e)); await pause(1500); }
      }
      if (q) {
        let questionRound = q.round;
        await askQuestion(app, scr, q, { mode: "battle", last: false, onBattle: (b) => handle(b) });
        if (!scr.alive() || leaving) return;
        // After the help is done: move on if the round already closed, else wait for the other side.
        if (st.view.round === questionRound && !st.view.winner) scr.waiting(true);
      }
    }
    if (st.view.winner) break;
    // Waiting for the other player (or polling the clock)
    await new Promise((r) => (pollTimer = setTimeout(r, kind === "computer" ? 300 : 1800)));
    if (leaving || !scr.alive()) return;
    try { handle(await call("practice", { action: "battle_state", battle_id: st.battle_id })); } catch (e) { if (e.code === "signed_out") return; }
    if (st.need_question) scr.waiting(false);
  }
  stop();
  if (!leaving && scr.alive() && st.view?.winner) {
    scr.waiting(false);
    scr.finish(st.view, () => runBattle(app, kind));
    app.refresh(true);
  }
}
