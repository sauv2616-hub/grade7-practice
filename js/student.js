// Student screens: sign in, home, the Arena, practice. Students never see a grade, level, score, percent, rank or count.
import { activity, ApiError, call, currentSession, setSignedOutHandler, signOut, storeSession } from "./api.js";
import { announce, clear, el } from "./dom.js";
import { mountWidget } from "./widgets/index.js";
import { calculatorTool } from "./calculator.js";

const app = document.getElementById("app");
const topbar = document.getElementById("topbar");

setSignedOutHandler((why) => showSignIn(why === "idle" ? "You were signed out after 15 minutes without activity. Sign in again to keep going." : "Please sign in again."));

function logoutButton() {
  return el("button", { class: "btn ghost small", type: "button", onclick: async () => { await signOut(); showSignIn("You are signed out."); } }, "Log out");
}

function setTop(signedIn, extra) {
  clear(topbar);
  topbar.append(el("div", { class: "brand" }, el("span", { class: "dot", "aria-hidden": "true" }), "Practice"), el("div", { class: "spacer" }));
  if (extra) topbar.append(extra);
  if (signedIn) topbar.append(el("button", { class: "btn ghost small", type: "button", onclick: () => showHome() }, "Home"), logoutButton());
}

function friendlyError(e) {
  if (e instanceof ApiError) {
    if (e.code === "offline") return e.message;
    if (e.code === "signed_out") return "You were signed out. Please sign in again.";
  }
  return "Something went wrong. Please try again.";
}

// ------------------------------------------------------------------ sign in

function showSignIn(note) {
  setTop(false);
  const id = el("input", { class: "text", id: "sid", type: "text", inputmode: "numeric", autocomplete: "username", maxlength: "3", "aria-describedby": "sid-help" });
  const pin = el("input", { class: "text pin", id: "spin", type: "password", inputmode: "numeric", autocomplete: "current-password", maxlength: "6" });
  const err = el("p", { class: "error", role: "alert" });
  const btn = el("button", { class: "btn", type: "submit" }, "Sign in");
  const form = el("form", { class: "card stack", style: "max-width:420px;margin:30px auto" },
    el("h1", {}, "Sign in"),
    note ? el("p", { class: "notice" }, note) : null,
    el("div", {}, el("label", { class: "field", for: "sid" }, "Your ID number"), id, el("div", { id: "sid-help", class: "muted small" }, "The number your teacher gave you.")),
    el("div", {}, el("label", { class: "field", for: "spin" }, "Your 6-digit PIN"), pin),
    err, btn,
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.textContent = "";
    const n = id.value.trim(), p = pin.value.trim();
    if (!/^\d{1,3}$/.test(n) || +n < 1 || +n > 120) { err.textContent = "Type your ID number (1 to 120)."; id.focus(); return; }
    if (!/^\d{6}$/.test(p)) { err.textContent = "Your PIN has 6 digits."; pin.focus(); return; }
    btn.disabled = true;
    try {
      const d = await call("auth", { action: "student_login", number: +n, pin: p }, { auth: false });
      storeSession(d, "student");
      showHome();
    } catch (e2) {
      btn.disabled = false;
      if (e2.code === "locked") err.textContent = "This account is locked for 15 minutes after too many tries. Ask your teacher to unlock it.";
      else if (e2.code === "wrong_pin" || e2.status === 401 || e2.status === 400) err.textContent = "That ID and PIN don't match. Check them and try again.";
      else err.textContent = friendlyError(e2);
      pin.value = "";
      pin.focus();
    }
  });
  clear(app).append(form);
  id.focus();
}

// ------------------------------------------------------------------ home

let homeData = null;
let subjectView = null;
let arenaIntroShown = false;

async function showHome(subject) {
  setTop(true);
  subjectView = subject ?? null;
  clear(app).append(el("p", { class: "muted" }, "Loading…"));
  try {
    homeData = await call("practice", { action: "home" });
  } catch (e) {
    if (e.code === "signed_out") return;
    clear(app).append(el("p", { class: "error" }, friendlyError(e)), el("button", { class: "btn", onclick: () => showHome(subject) }, "Try again"));
    return;
  }
  // First sign-in (or a new one from the teacher): go straight to the Arena intro, once per visit.
  if (!subject && homeData.arena?.open && !homeData.arena.open.started && !arenaIntroShown) { arenaIntroShown = true; showArenaIntro(); return; }
  renderHome();
}

function renderHome() {
  const d = homeData;
  const root = el("div", { class: "stack" });
  if (!subjectView) {
    root.append(el("h1", {}, "Welcome back!"));
    if (d.arena?.open) root.append(arenaCard(d.arena.open));
    if (d.arena?.results && d.arena.new_results) root.append(arenaResultsCard(d.arena.results, true));
    for (const f of d.feedback) root.append(feedbackCard(f));
    root.append(
      el("div", { class: "goal" },
        el("div", { class: "row" }, el("strong", {}, "This week's practice"), el("span", { class: "spacer" })),
        el("div", { class: "goalbar", role: "img", "aria-label": d.goal >= 1 ? "Weekly goal reached" : "Progress toward this week's goal" }, el("span", { style: `width:${Math.max(3, Math.round(d.goal * 100))}%` })),
        d.goal >= 1 ? el("p", { class: "small", style: "margin:8px 0 0" }, "You reached this week's goal. Great effort!") : null,
      ),
      el("button", { class: "btn keep", type: "button", onclick: () => startRound({ mode: "keep" }) }, "Keep practising"),
      el("div", { class: "big-choice" },
        el("button", { class: "big-btn math", type: "button", onclick: () => { subjectView = "math"; renderHome(); } }, el("span", { class: "icon", "aria-hidden": "true" }, "➗"), "Math"),
        el("button", { class: "big-btn lang", type: "button", onclick: () => { subjectView = "language"; renderHome(); } }, el("span", { class: "icon", "aria-hidden": "true" }, "✏️"), "Language"),
      ),
      d.arena?.results && !d.arena.new_results && !d.arena.open
        ? el("p", { class: "small", style: "text-align:center" }, el("a", { href: "#", onclick: (e) => { e.preventDefault(); showArenaResults(d.arena.results); } }, "See my Arena results"))
        : null,
    );
  } else {
    root.append(
      el("div", { class: "row" },
        el("button", { class: "btn ghost small", type: "button", onclick: () => { subjectView = null; renderHome(); } }, "← Back"),
        el("h1", { style: "margin:0" }, subjectView === "math" ? "Math" : "Language")),
      el("button", { class: "btn keep", type: "button", onclick: () => startRound({ mode: "keep", subject: subjectView }) }, `Keep practising ${subjectView === "math" ? "math" : "language"}`),
    );
    const skills = d.skills.filter((s) => s.subject === subjectView);
    const strands = [...new Set(skills.map((s) => s.strand))];
    for (const st of strands) {
      const box = el("section", { class: "strand" }, el("h3", {}, st.replace(/^[A-Z]\d?\.\s*/, "")));
      for (const s of skills.filter((x) => x.strand === st)) {
        box.append(el("button", { class: "skill", type: "button", onclick: () => startRound({ mode: "skill", skill_id: s.id }) },
          el("span", { class: "name" }, s.title, el("span", { class: "code" }, s.code)),
          s.review_due ? el("span", { class: "tag review" }, "Review") : null,
          el("span", { class: `tag ${s.label.split(" ")[0]}` }, s.label)));
      }
      root.append(box);
    }
  }
  clear(app).append(root);
}

function feedbackCard(f) {
  const card = el("div", { class: "card feedback-card stack" },
    el("strong", {}, f.got_it ? "Your teacher read your writing: Got it!" : "Your teacher read your writing: Try again"),
    el("p", { class: "muted small", style: "margin:0" }, f.prompt),
    el("blockquote", { style: "margin:0;padding-left:10px;border-left:3px solid #d9e0ee" }, f.response),
    f.comment ? el("p", { style: "margin:0" }, f.comment) : null,
    el("button", { class: "btn small ghost", type: "button", onclick: async () => { card.remove(); try { await call("practice", { action: "seen", ids: [f.id] }); } catch { /* shown again next time */ } } }, "OK"),
  );
  return card;
}

// ------------------------------------------------------------------ practice

let round = null;

async function startRound(opts) {
  clear(app).append(el("p", { class: "muted" }, "Getting your questions ready…"));
  try {
    const p = await call("practice", { action: "plan", ...opts });
    const queue = [];
    for (const it of p.items) for (let i = 0; i < it.count; i++) queue.push({ skill_id: it.skill_id, review: it.review });
    round = { queue, done: 0, total: queue.length, opts };
    nextQuestion();
  } catch (e) {
    if (e.code === "signed_out") return;
    clear(app).append(el("p", { class: "error" }, e.code === "no_skill" ? "There's nothing to practise here yet." : friendlyError(e)), el("button", { class: "btn", onclick: () => showHome() }, "Home"));
  }
}

async function nextQuestion() {
  if (!round || round.done >= round.total) return roundDone();
  const item = round.queue[round.done];
  let q;
  try {
    q = await call("practice", { action: "next", skill_id: item.skill_id, review: item.review });
  } catch (e) {
    if (e.code === "signed_out") return;
    clear(app).append(el("p", { class: "error" }, friendlyError(e)), el("button", { class: "btn", onclick: nextQuestion }, "Try again"));
    return;
  }
  renderQuestion(q);
}

function renderQuestion(q) {
  const started = Date.now();
  const progress = el("div", { class: "progress", role: "progressbar", "aria-label": "How far into this round", "aria-valuemin": "0", "aria-valuemax": String(round.total), "aria-valuenow": String(round.done) },
    el("span", { style: `width:${Math.round((round.done / round.total) * 100)}%` }));
  const prompt = el("div", { class: "prompt" }); prompt.innerHTML = q.prompt;
  const diagram = el("div", { class: "diagram" }); if (q.svg) diagram.innerHTML = q.svg;
  const area = el("div", { class: "answer-area" });
  const fb = el("div", { "aria-live": "polite" });
  const checkBtn = el("button", { class: "btn", type: "button" }, "Check");
  const hintBtn = el("button", { class: "btn ghost", type: "button" }, "Hint");
  const nextBtn = el("button", { class: "btn green hidden", type: "button" }, round.done + 1 >= round.total ? "Finish" : "Next question");
  const tool = q.calculator ? calculatorTool() : null;
  const actions = el("div", { class: "actions" }, checkBtn, hintBtn, nextBtn, tool ? tool.button : null);
  const card = el("div", { class: "card qcard" },
    el("div", { class: "muted small", style: "margin-bottom:6px" }, q.skill_title), prompt, q.svg ? diagram : null, area, actions, tool ? tool.panel : null, fb);
  clear(app).append(el("div", { class: "stack" }, progress, card));

  let busy = false;
  const widget = mountWidget(area, q.widget, { onEnter: () => check() });
  setTimeout(() => widget.focus?.(), 50);

  const finish = () => {
    widget.lock();
    checkBtn.classList.add("hidden"); hintBtn.classList.add("hidden");
    nextBtn.classList.remove("hidden");
    nextBtn.focus();
    round.done += 1;
    progress.firstChild.style.width = `${Math.round((round.done / round.total) * 100)}%`;
    progress.setAttribute("aria-valuenow", String(round.done));
  };

  function showHelp(r) {
    const box = el("div", { class: `fb ${r.correct ? "good" : r.level ? "help" : "info"}` }, el("div", { class: "msg" }, r.message || ""));
    if (r.note) box.append(el("p", { style: "margin:6px 0 0" }, r.note));
    if (r.nudge) { const p = el("p", { style: "margin:6px 0 0" }); p.innerHTML = r.nudge; box.append(p); }
    if (r.worked) {
      const w = el("div", { class: "worked" }, el("div", { class: "small muted" }, "Example"));
      const wp = el("div"); wp.innerHTML = r.worked.prompt; w.append(wp);
      if (r.worked.svg) { const s = el("div", { class: "diagram" }); s.innerHTML = r.worked.svg; w.append(s); }
      const ol = el("ol", { class: "steps" }); for (const s of r.worked.steps) { const li = el("li"); li.innerHTML = s; ol.append(li); }
      w.append(ol);
      box.append(w, el("p", { class: "small", style: "margin:8px 0 0" }, "Now try your question again."));
    }
    if (r.explain) {
      const ol = el("ol", { class: "steps" }); for (const s of r.explain) { const li = el("li"); li.innerHTML = s; ol.append(li); }
      box.append(ol);
    }
    if (r.special) box.append(el("div", { class: "special" }, "⭐ " + r.special));
    clear(fb).append(box);
    announce(box.textContent || "");
  }

  async function check() {
    if (busy || checkBtn.classList.contains("hidden")) return;
    const resp = widget.get();
    if (resp === null || resp === undefined) {
      clear(fb).append(el("div", { class: "fb info" }, widget.writing ? "Write your sentences first." : "Enter an answer first."));
      return;
    }
    busy = true; checkBtn.disabled = true;
    try {
      if (widget.writing) {
        const r = await call("practice", { action: "writing", instance_id: q.instance_id, text: resp.text, checks: resp.checks });
        if (!r.accepted) { clear(fb).append(el("div", { class: "fb info" }, r.message)); return; }
        const box = el("div", { class: "fb good" }, el("div", { class: "msg" }, r.message), el("p", { class: "small", style: "margin:6px 0" }, "Compare your writing with these examples:"));
        for (const mdl of r.models) { const p = el("p", { style: "margin:4px 0;padding-left:10px;border-left:3px solid #1f8a5b" }); p.innerHTML = mdl; box.append(p); }
        clear(fb).append(box);
        finish();
        return;
      }
      const r = await call("practice", { action: "answer", instance_id: q.instance_id, response: resp, time_ms: Date.now() - started });
      if (r.unreadable) { clear(fb).append(el("div", { class: "fb info" }, r.message)); return; }
      showHelp(r);
      if (r.done) finish();
    } catch (e) {
      if (e.code === "signed_out") return;
      if (e.code === "already_done") { finish(); return; }
      clear(fb).append(el("div", { class: "fb info" }, friendlyError(e)));
    } finally {
      busy = false; checkBtn.disabled = false;
    }
  }

  checkBtn.addEventListener("click", check);
  hintBtn.addEventListener("click", async () => {
    if (busy) return;
    busy = true; hintBtn.disabled = true;
    try {
      const r = await call("practice", { action: "hint", instance_id: q.instance_id, time_ms: Date.now() - started });
      showHelp(r);
      if (r.done) finish();
    } catch (e) {
      if (e.code !== "signed_out") clear(fb).append(el("div", { class: "fb info" }, friendlyError(e)));
    } finally { busy = false; hintBtn.disabled = false; }
  });
  nextBtn.addEventListener("click", () => nextQuestion());
}

function roundDone() {
  const msgs = ["Round complete. Nice effort!", "You finished the round. Well done!", "That's a round done. Great work!"];
  clear(app).append(el("div", { class: "card round-done stack" },
    el("div", { class: "icon", "aria-hidden": "true" }, "🎉"),
    el("h1", {}, msgs[Math.floor(Math.random() * msgs.length)]),
    el("div", { class: "row", style: "justify-content:center" },
      el("button", { class: "btn green", type: "button", onclick: () => startRound(round.opts.mode === "skill" ? round.opts : { mode: "keep" }) }, "Keep practising"),
      el("button", { class: "btn ghost", type: "button", onclick: () => showHome() }, "Home"))));
}

// ------------------------------------------------------------------ the Arena (placement check)
// No hints and no right/wrong while it runs. At the end the student sees two plain lists, never a level.

function arenaCard(a) {
  return el("div", { class: "card arena-card stack" },
    el("div", { class: "row" }, el("span", { class: "arena-icon", "aria-hidden": "true" }, "🎯"), el("h2", { style: "margin:0" }, "The Arena")),
    el("p", { style: "margin:0" }, a.from_teacher ? "Your teacher would like you to do the Arena." : "A quick check to find the best place for you to start."),
    a.started ? el("div", { class: "progress", role: "img", "aria-label": "How far through the Arena" }, el("span", { style: `width:${Math.max(4, Math.round((a.done / a.total) * 100))}%` })) : null,
    el("button", { class: "btn", type: "button", onclick: () => (a.started ? arenaQuestion() : showArenaIntro()) }, a.started ? "Keep going" : "Start the Arena"),
  );
}

function showArenaIntro() {
  setTop(true);
  clear(app).append(el("div", { class: "card stack arena-intro", style: "max-width:560px;margin:20px auto" },
    el("div", { class: "arena-icon big", "aria-hidden": "true" }, "🎯"),
    el("h1", { style: "margin:0" }, "Welcome to the Arena"),
    el("p", {}, "You'll answer questions from different math and language skills. This helps the site find the right place for you to start practising."),
    el("ul", {},
      el("li", {}, "There are no hints, and you won't see if each answer is right. Just do your best."),
      el("li", {}, "Some questions may be hard. If you haven't learned something yet, choose “I haven't learned this yet”. That's OK!"),
      el("li", {}, "It takes about one class period. You can stop and come back later: your place is saved.")),
    el("div", { class: "row" },
      el("button", { class: "btn green", type: "button", onclick: () => arenaQuestion() }, "Start"),
      el("button", { class: "btn ghost", type: "button", onclick: () => renderHomeOrLoad() }, "Later")),
  ));
}

function renderHomeOrLoad() { if (homeData) renderHome(); else showHome(); }

async function arenaQuestion(prefetched) {
  setTop(true);
  let q = prefetched;
  if (!q) {
    clear(app).append(el("p", { class: "muted" }, "Getting your next question ready…"));
    try { q = await call("practice", { action: "arena_next" }); } catch (e) {
      if (e.code === "signed_out") return;
      clear(app).append(el("p", { class: "error" }, e.code === "no_arena" ? "There's no Arena waiting for you right now." : friendlyError(e)), el("button", { class: "btn", onclick: () => showHome() }, "Home"));
      return;
    }
  }
  if (q.done) return showArenaResults(q.results, true);
  renderArenaQuestion(q);
}

function renderArenaQuestion(q) {
  const started = Date.now();
  const pct = Math.max(3, Math.round((q.progress.done / q.progress.total) * 100));
  const progress = el("div", { class: "progress", role: "img", "aria-label": "How far through the Arena" }, el("span", { style: `width:${pct}%` }));
  const prompt = el("div", { class: "prompt" }); prompt.innerHTML = q.prompt;
  const diagram = el("div", { class: "diagram" }); if (q.svg) diagram.innerHTML = q.svg;
  const area = el("div", { class: "answer-area" });
  const fb = el("div", { "aria-live": "polite" });
  const submitBtn = el("button", { class: "btn", type: "button" }, "Submit");
  const notYetBtn = el("button", { class: "btn ghost", type: "button" }, "I haven't learned this yet");
  const arenaTool = q.calculator ? calculatorTool() : null;
  const card = el("div", { class: "card qcard" },
    el("div", { class: "row small muted", style: "margin-bottom:6px" }, el("span", {}, "🎯 The Arena"), el("span", { class: "spacer" }), el("span", {}, q.skill_title)),
    prompt, q.svg ? diagram : null, area, el("div", { class: "actions" }, submitBtn, notYetBtn, arenaTool ? arenaTool.button : null), arenaTool ? arenaTool.panel : null, fb);
  clear(app).append(el("div", { class: "stack" }, progress, card));
  let busy = false;
  const widget = mountWidget(area, q.widget, { onEnter: () => send(false) });
  setTimeout(() => widget.focus?.(), 50);

  async function send(skip) {
    if (busy) return;
    const resp = skip ? null : widget.get();
    if (!skip && (resp === null || resp === undefined)) { clear(fb).append(el("div", { class: "fb info" }, "Enter an answer first, or choose “I haven't learned this yet”.")); return; }
    busy = true; submitBtn.disabled = true; notYetBtn.disabled = true;
    try {
      const r = await call("practice", { action: "arena_answer", instance_id: q.instance_id, time_ms: Date.now() - started, ...(skip ? { skip: true } : { response: resp }) });
      if (r.unreadable) { clear(fb).append(el("div", { class: "fb info" }, r.message)); return; }
      widget.lock();
      announce("Answer saved.");
      await arenaQuestion(r);
    } catch (e) {
      if (e.code === "signed_out") return;
      if (e.code === "arena_closed") { showHome(); return; }
      clear(fb).append(el("div", { class: "fb info" }, friendlyError(e)));
    } finally { busy = false; submitBtn.disabled = false; notYetBtn.disabled = false; }
  }
  submitBtn.addEventListener("click", () => send(false));
  notYetBtn.addEventListener("click", () => send(true));
}

function skillList(items, empty) {
  if (!items.length) return el("p", { class: "muted small", style: "margin:0" }, empty);
  return el("ul", { class: "arena-list" }, ...items.map((x) => el("li", {}, x.title)));
}

function arenaResultsCard(res, isNew) {
  const card = el("div", { class: "card stack arena-results" },
    el("h2", { style: "margin:0" }, isNew ? "🎯 Your Arena results" : "🎯 Arena results"),
    el("div", { class: "arena-cols" },
      el("div", { class: "stack" }, el("h3", { style: "margin:0" }, "💪 Skills you're strong in"), skillList(res.strong, "Keep practising: these will grow!")),
      el("div", { class: "stack" }, el("h3", { style: "margin:0" }, "🌱 Skills to work on"), skillList(res.work_on, "Nothing here right now. Great work!"))),
  );
  if (isNew) card.append(el("button", { class: "btn small ghost", type: "button", onclick: async () => { card.remove(); try { await call("practice", { action: "arena_seen" }); homeData.arena.new_results = false; } catch { /* shown again next time */ } } }, "OK"));
  return card;
}

function showArenaResults(res, justFinished) {
  setTop(true);
  const root = el("div", { class: "stack", style: "max-width:720px;margin:0 auto" });
  if (justFinished) root.append(el("div", { class: "card round-done stack" }, el("div", { class: "icon", "aria-hidden": "true" }, "🎉"), el("h1", { style: "margin:0" }, "You finished the Arena!"), el("p", { style: "margin:0" }, "Your practice now starts in the right place for each skill.")));
  root.append(arenaResultsCard(res, false),
    el("div", { class: "row", style: "justify-content:center" },
      el("button", { class: "btn green", type: "button", onclick: () => startRound({ mode: "keep" }) }, "Start practising"),
      el("button", { class: "btn ghost", type: "button", onclick: () => showHome() }, "Home")));
  clear(app).append(root);
  if (justFinished) call("practice", { action: "arena_seen" }).catch(() => { /* shown again on home */ });
}

// ------------------------------------------------------------------ start

if (currentSession()?.role === "student") showHome(); else showSignIn();
void activity;
