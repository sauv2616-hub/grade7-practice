// Teacher screens: sign in / first-time setup, dashboard, students, marking queue, question review, settings and export.
import { call, currentSession, passwordSignIn, setSignedOutHandler, signOut } from "./api.js?v=202612252317";
import { clear, el } from "./dom.js?v=202612252317";
import { drawGraph } from "./shared/charts.js?v=202612252317";
import { mountWidget } from "./widgets/index.js?v=202612252317";

const app = document.getElementById("app");
const topbar = document.getElementById("topbar");
let tab = "dashboard";

setSignedOutHandler((why) => showSignIn(why === "idle" ? "You were signed out after 15 minutes without activity." : "Please sign in again."));

// Dark mode: follows the computer's setting until the teacher picks one; the choice is remembered on this device.
const THEME = "g7.teacher.theme", darkOS = matchMedia("(prefers-color-scheme: dark)");
const themeNow = () => { let t = null; try { t = localStorage.getItem(THEME); } catch { /* storage blocked */ } return t === "dark" || t === "light" ? t : darkOS.matches ? "dark" : "light"; };
function applyTheme() { const t = themeNow(); document.documentElement.dataset.theme = t; const b = document.querySelector(".theme-btn"); if (b) b.textContent = t === "dark" ? "Light mode" : "Dark mode"; }
darkOS.addEventListener("change", applyTheme);

function setTop(signedIn) {
  clear(topbar);
  topbar.append(el("div", { class: "brand" }, el("span", { class: "dot", "aria-hidden": "true" }), "Practice for teachers"), el("div", { class: "spacer" }),
    el("button", { class: "btn ghost small theme-btn", type: "button", onclick: () => { try { localStorage.setItem(THEME, themeNow() === "dark" ? "light" : "dark"); } catch { /* storage blocked */ } applyTheme(); } }));
  applyTheme();
  if (signedIn) topbar.append(el("button", { class: "btn ghost small", type: "button", onclick: async () => { await signOut(); showSignIn("You are signed out."); } }, "Log out"));
}

function errText(e) {
  if (e?.message && e.message !== e.code) return e.message;
  return { offline: "Can't reach the server. Check your connection.", not_teacher: "This account is not a teacher account.", signed_out: "Please sign in again." }[e?.code] || "Something went wrong. Please try again.";
}

function modal(title, body, actions = []) {
  const back = el("div", { class: "modal-back", role: "dialog", "aria-modal": "true", "aria-label": title });
  const box = el("div", { class: "modal stack" }, el("h2", {}, title), body, el("div", { class: "row" }, ...actions, el("button", { class: "btn ghost", type: "button", onclick: () => back.remove() }, "Close")));
  back.append(box);
  back.addEventListener("click", (e) => { if (e.target === back) back.remove(); });
  document.body.append(back);
  box.querySelector("button, input, select")?.focus();
  return back;
}

function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const a = el("a", { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const fmtDate = (iso) => (iso ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso)) : "—");
const est = (v) => (v === null || v === undefined ? "not enough practice yet" : `Grade ${v}`);
const pct = (v) => (v === null || v === undefined ? "—" : `${v}%`);

// ------------------------------------------------------------------ sign in and setup

function showSignIn(note) {
  setTop(false);
  const email = el("input", { class: "text", type: "email", id: "te", autocomplete: "username" });
  const pw = el("input", { class: "text", type: "password", id: "tp", autocomplete: "current-password" });
  const err = el("p", { class: "error", role: "alert" });
  const form = el("form", { class: "card stack", style: "max-width:440px;margin:30px auto" },
    el("h1", {}, "Teacher sign in"), note ? el("p", { class: "notice" }, note) : null,
    el("div", {}, el("label", { class: "field", for: "te" }, "Email"), email),
    el("div", {}, el("label", { class: "field", for: "tp" }, "Password"), pw),
    err, el("button", { class: "btn", type: "submit" }, "Sign in"),
    el("p", { class: "small muted" }, "First time here? ", el("a", { href: "#", onclick: (e) => { e.preventDefault(); showSetup(); } }, "Set up your teacher account"), "."),
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); err.textContent = "";
    try {
      await passwordSignIn(email.value.trim(), pw.value);
      await call("teacher", { action: "whoami" });
      showMain();
    } catch (e2) { err.textContent = errText(e2); if (e2.code === "not_teacher") await signOut(); }
  });
  clear(app).append(form); email.focus();
}

function showSetup() {
  setTop(false);
  const email = el("input", { class: "text", type: "email", id: "se", autocomplete: "username" });
  const code = el("input", { class: "text", type: "text", id: "sc", autocomplete: "off", spellcheck: "false" });
  const pw = el("input", { class: "text", type: "password", id: "sp", autocomplete: "new-password", minlength: "10" });
  const pw2 = el("input", { class: "text", type: "password", id: "sp2", autocomplete: "new-password" });
  const err = el("p", { class: "error", role: "alert" });
  const form = el("form", { class: "card stack", style: "max-width:480px;margin:30px auto" },
    el("h1", {}, "Set up your teacher account"),
    el("p", { class: "small muted" }, "Use your own email address and the teacher code you were given. You choose your own password; nobody else sees it."),
    el("div", {}, el("label", { class: "field", for: "se" }, "Email"), email),
    el("div", {}, el("label", { class: "field", for: "sc" }, "Teacher code"), code),
    el("div", {}, el("label", { class: "field", for: "sp" }, "New password (at least 10 characters)"), pw),
    el("div", {}, el("label", { class: "field", for: "sp2" }, "Type the password again"), pw2),
    err, el("button", { class: "btn", type: "submit" }, "Create my account"),
    el("p", { class: "small" }, el("a", { href: "#", onclick: (e) => { e.preventDefault(); showSignIn(); } }, "Back to sign in")),
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); err.textContent = "";
    if (pw.value.length < 10) { err.textContent = "Use at least 10 characters."; return; }
    if (pw.value !== pw2.value) { err.textContent = "The two passwords don't match."; return; }
    try {
      await call("auth", { action: "teacher_setup", email: email.value.trim(), password: pw.value, code: code.value.trim() }, { auth: false });
      showSignIn("Your account is ready. Sign in with your email and new password.");
    } catch (e2) { err.textContent = errText(e2); }
  });
  clear(app).append(form); email.focus();
}

// ------------------------------------------------------------------ main layout

function showMain() {
  setTop(true);
  const tabs = [["dashboard", "Dashboard"], ["students", "Students"], ["review", "Question review"], ["settings", "Settings & export"]];
  const bar = el("div", { class: "tabs", role: "tablist" }, ...tabs.map(([k, l]) => el("button", { type: "button", role: "tab", "aria-selected": String(k === tab), onclick: () => { tab = k; showMain(); } }, l)));
  const body = el("div");
  clear(app).append(bar, body);
  ({ dashboard: viewDashboard, students: viewStudents, marking: viewMarking, review: viewReview, settings: viewSettings })[tab](body);
}

// ------------------------------------------------------------------ dashboard

const filters = { period: "week", class_code: "", include_test: true };

async function viewDashboard(root) {
  const periodSel = el("select", { class: "text", style: "max-width:200px", "aria-label": "Period" }, ...[["week", "This week"], ["month", "This month"], ["year", "School year"]].map(([v, l]) => el("option", { value: v, selected: v === filters.period }, l)));
  const classSel = el("select", { class: "text", style: "max-width:180px", "aria-label": "Class" }, el("option", { value: "" }, "All classes"), ...["7A", "7B", "7C", "7D"].map((c) => el("option", { value: c, selected: c === filters.class_code }, c)));
  const testCb = el("input", { type: "checkbox", checked: filters.include_test });
  periodSel.onchange = () => { filters.period = periodSel.value; viewDashboard(clear(root)); };
  classSel.onchange = () => { filters.class_code = classSel.value; viewDashboard(clear(root)); };
  testCb.onchange = () => { filters.include_test = testCb.checked; viewDashboard(clear(root)); };
  root.append(el("div", { class: "row", style: "margin-bottom:12px" }, periodSel, classSel, el("label", { class: "small" }, testCb, " Include test accounts")),
    el("p", { class: "legend-note" }, "Weeks run Monday to Sunday, Toronto time. Hours count active practice time only; story play is shown separately and is never part of practice hours. Accuracy = right on the first try. Predicted level = the level each skill's practice has settled at (Grade 7 easy = 7.0, medium = 7.3, hard = 7.7), middle value across skills; it starts from the placement check and firms up with practice (confidence low / medium / high). Est. math / Est. language = the brief's estimate, shown after 15 questions in a skill. Both are a practice guide, not a report card mark."));
  const box = el("div", {}, el("p", { class: "muted" }, "Loading…"));
  root.append(box);
  let d;
  try { d = await call("teacher", { action: "dashboard", ...filters, class_code: filters.class_code || null }); } catch (e) { clear(box).append(el("p", { class: "error" }, errText(e))); return; }
  const t = d.totals;
  const kpi = (v, l) => el("div", { class: "kpi" }, el("div", { class: "v" }, String(v)), el("div", { class: "l" }, l));
  const subj = (name, s) => el("div", { class: "kpi" }, el("div", { class: "v" }, s.average === null ? "—" : `Grade ${s.average}`), el("div", { class: "l" }, `${name}: average estimate. Below Grade 7: ${s.below} · At: ${s.at} · Above: ${s.above} · Not enough practice yet: ${s.without_estimate}`));
  clear(box).append(
    el("div", { class: "kpis" }, kpi(t.students, "Students"), kpi(t.hours, "Hours (active)"), kpi(t.play_hours ?? 0, "Story play (hours)"), kpi(t.questions, "Questions"), kpi(pct(t.accuracy), "Accuracy (first try)"),
      kpi(t.predicted_math === null ? "—" : `Grade ${t.predicted_math}`, "Math: average predicted level"), kpi(t.predicted_language === null ? "—" : `Grade ${t.predicted_language}`, "Language: average predicted level"),
      subj("Math", t.math), subj("Language", t.language)),
    el("div", { class: "row", style: "align-items:flex-start;margin-top:12px" },
      el("div", { class: "card", style: "flex:1 1 280px" }, el("h3", {}, "Strongest skills"), t.strongest.length ? el("ol", {}, ...t.strongest.map((s) => el("li", {}, s))) : el("p", { class: "muted small" }, "Not enough practice yet (needs 10+ questions in a skill).")),
      el("div", { class: "card", style: "flex:1 1 280px" }, el("h3", {}, "Weakest skills"), t.weakest.length ? el("ol", {}, ...t.weakest.map((s) => el("li", {}, s))) : el("p", { class: "muted small" }, "Not enough practice yet."))),
    weeklyChart(d.weekly), studentTable(d.students),
  );
}

function weeklyChart(weekly) {
  const card = el("div", { class: "card chart", style: "margin-top:12px" }, el("h3", {}, "Weekly practice"));
  if (!weekly.length) { card.append(el("p", { class: "muted" }, "No weeks in this period yet.")); return card; }
  const cats = weekly.map((w) => w.week.slice(5));
  card.insertAdjacentHTML("beforeend", drawGraph("double", { categories: cats, series: [{ name: "Questions ÷ 10", values: weekly.map((w) => Math.round(w.questions / 10 * 10) / 10) }, { name: "Hours", values: weekly.map((w) => w.hours) }] }, { title: "", yLabel: "", width: 700, height: 280 }));
  card.append(el("p", { class: "legend-note" }, "Each pair of bars is one week (the date shown is that Monday). Questions are shown divided by 10 so both fit on one scale."));
  return card;
}

function predCell(level, conf) {
  if (level === null || level === undefined) return el("span", { class: "muted" }, "—");
  return el("span", {}, `Grade ${level.toFixed(1)}`, el("span", { class: `pill ${conf === "high" ? "ok" : conf === "medium" ? "" : "warn"}`, style: "margin-left:6px", title: "How sure: grows with practice" }, conf));
}

function studentTable(rows) {
  const cols = [["number", "ID"], ["class_code", "Class"], ["hours", "Hours"], ["questions", "Questions"], ["accuracy", "Accuracy"], ["predicted_math", "Predicted math"], ["predicted_language", "Predicted language"], ["est_math", "Est. math"], ["est_language", "Est. language"], ["strongest", "Strongest skill"], ["weakest", "Weakest skill"], ["play_minutes", "Play time (min)"], ["last_active", "Last active"]];
  let sortKey = "number", asc = true;
  const wrap = el("div", { class: "card tbl-wrap", style: "margin-top:12px" }, el("h3", {}, "Students"));
  const table = el("table", { class: "grid" });
  wrap.append(table, el("p", { class: "legend-note" }, "Click a row to see the student's details. Click a heading to sort."));
  function render() {
    const sorted = [...rows].sort((a, b) => { const x = a[sortKey], y = b[sortKey]; const c = (x ?? -1) > (y ?? -1) ? 1 : (x ?? -1) < (y ?? -1) ? -1 : 0; return asc ? c : -c; });
    clear(table).append(el("thead", {}, el("tr", {}, ...cols.map(([k, l]) => el("th", { scope: "col", tabindex: "0", "aria-sort": k === sortKey ? (asc ? "ascending" : "descending") : "none", onclick: () => { asc = sortKey === k ? !asc : true; sortKey = k; render(); }, onkeydown: (e) => { if (e.key === "Enter") { asc = sortKey === k ? !asc : true; sortKey = k; render(); } } }, l + (k === sortKey ? (asc ? " ▲" : " ▼") : ""))))),
      el("tbody", {}, ...sorted.map((r) => el("tr", { tabindex: "0", style: "cursor:pointer", onclick: () => showStudent(r.id), onkeydown: (e) => { if (e.key === "Enter") showStudent(r.id); } },
        el("td", {}, String(r.number), r.is_test ? el("span", { class: "pill warn", style: "margin-left:6px" }, "test") : null), el("td", {}, r.class_code), el("td", {}, String(r.hours)), el("td", {}, String(r.questions)), el("td", {}, pct(r.accuracy)),
        el("td", {}, predCell(r.predicted_math, r.predicted_math_confidence)), el("td", {}, predCell(r.predicted_language, r.predicted_language_confidence)),
        el("td", {}, est(r.est_math)), el("td", {}, est(r.est_language)), el("td", {}, r.strongest ?? "—"), el("td", {}, r.weakest ?? "—"), el("td", {}, String(r.play_minutes ?? 0)), el("td", {}, fmtDate(r.last_active))))));
    if (!rows.length) table.append(el("tr", {}, el("td", { colspan: String(cols.length), class: "muted" }, "No students yet. Add them in the Students tab.")));
  }
  render();
  return wrap;
}

async function showStudent(id) {
  const body = el("div", {}, el("p", { class: "muted" }, "Loading…"));
  const m = modal("Student", body);
  m.querySelector(".modal").style.maxWidth = "900px";
  let d;
  try { d = await call("teacher", { action: "student_detail", student_id: id, period: filters.period }); } catch (e) { clear(body).append(el("p", { class: "error" }, errText(e))); return; }
  const s = d.student;
  m.querySelector("h2").textContent = `Student ${s.number} (${s.class_code})${s.is_test ? " · test account" : ""}`;
  clear(body).append(
    el("div", { class: "kpis" }, ...[[s.hours, "Hours"], [s.questions, "Questions"], [pct(s.accuracy), "Accuracy"], [s.hints, "Hints used"], [d.predicted.math.level === null ? "—" : `Grade ${d.predicted.math.level.toFixed(1)} (${d.predicted.math.confidence})`, "Predicted math"], [d.predicted.language.level === null ? "—" : `Grade ${d.predicted.language.level.toFixed(1)} (${d.predicted.language.confidence})`, "Predicted language"], [est(s.est_math), "Est. math"], [est(s.est_language), "Est. language"]].map(([v, l]) => el("div", { class: "kpi" }, el("div", { class: "v", style: "font-size:1.1rem" }, String(v)), el("div", { class: "l" }, l)))),
    el("p", { class: "legend-note" }, d.note),
    el("h3", { style: "margin-top:12px" }, "By strand"),
    el("table", { class: "grid" }, el("tr", {}, el("th", {}, "Subject"), el("th", {}, "Strand"), el("th", {}, "Estimate (middle value of its skills)")), ...d.strands.map((x) => el("tr", {}, el("td", {}, x.subject), el("td", {}, x.strand), el("td", {}, est(x.estimate))))),
    el("h3", { style: "margin-top:12px" }, "By skill (this period)"),
    el("div", { class: "tbl-wrap" }, el("table", { class: "grid" }, el("tr", {}, ...["Code", "Skill", "Level now", "Questions", "Accuracy", "Hints", "Estimate (after 15 questions)"].map((h) => el("th", {}, h))),
      ...d.skills.map((k) => el("tr", {}, el("td", {}, k.code), el("td", {}, k.title), el("td", {}, k.level_now === null ? "—" : `Grade ${k.level_now.toFixed(1)}${k.from_arena && k.total_questions < 3 ? " (placement)" : ""}`), el("td", {}, String(k.questions)), el("td", {}, pct(k.accuracy)), el("td", {}, String(k.hints)), el("td", {}, est(k.estimate)))))),
    el("h3", { style: "margin-top:12px" }, "Common mistakes"),
    d.mistakes.length ? el("ul", {}, ...d.mistakes.map((x) => el("li", {}, `${x.mistake} (${x.skill}): ${x.times}`))) : el("p", { class: "muted small" }, "None recorded in this period."),
    el("h3", { style: "margin-top:12px" }, "Last 10 sessions"),
    el("table", { class: "grid" }, el("tr", {}, ...["Started", "Ended", "Active minutes", "Questions", "How it ended"].map((h) => el("th", {}, h))), ...d.sessions.map((x) => el("tr", {}, el("td", {}, fmtDate(x.started)), el("td", {}, fmtDate(x.ended)), el("td", {}, String(x.minutes)), el("td", {}, String(x.questions)), el("td", {}, x.how_ended)))),
  );
}

// ------------------------------------------------------------------ students

async function viewStudents(root) {
  const num = el("input", { class: "text", type: "text", inputmode: "numeric", style: "max-width:120px", "aria-label": "Student ID (1–120)", placeholder: "ID 1–120" });
  const cls = el("select", { class: "text", style: "max-width:120px", "aria-label": "Class" }, ...["7A", "7B", "7C", "7D"].map((c) => el("option", { value: c }, c)));
  const isTest = el("input", { type: "checkbox", checked: true });
  const err = el("span", { class: "error small", role: "alert" });
  const addBtn = el("button", { class: "btn", type: "button" }, "Add student");
  root.append(el("div", { class: "card stack" }, el("h2", {}, "Add a student"),
    el("p", { class: "small muted" }, "Pick an ID (1–120) and a class. The site makes a 6-digit PIN and shows it once. Keep the ID-to-name list in your own spreadsheet; names never go in this site."),
    el("div", { class: "row" }, num, cls, el("label", { class: "small" }, isTest, " Test account (sees unreviewed questions; can be cleared)"), addBtn, err)));
  const listBox = el("div", { class: "card", style: "margin-top:12px" }, el("p", { class: "muted" }, "Loading…"));
  root.append(listBox);
  addBtn.onclick = async () => {
    err.textContent = "";
    const n = Number(num.value);
    if (!Number.isInteger(n) || n < 1 || n > 120) { err.textContent = "ID must be 1 to 120."; return; }
    try {
      const r = await call("teacher", { action: "create_student", number: n, class_code: cls.value, is_test: isTest.checked });
      showPin(r.student.number, r.pin, "New student");
      num.value = "";
      loadList();
    } catch (e) { err.textContent = errText(e); }
  };
  async function loadList() {
    let rows;
    try { rows = await call("teacher", { action: "list_students" }); } catch (e) { clear(listBox).append(el("p", { class: "error" }, errText(e))); return; }
    const t = el("table", { class: "grid" }, el("tr", {}, ...["ID", "Class", "Status", "Placement check", "Actions"].map((h) => el("th", {}, h))));
    for (const s of rows) {
      const moveSel = el("select", { "aria-label": `Move student ${s.number} to class` }, ...["7A", "7B", "7C", "7D"].map((c) => el("option", { value: c, selected: c === s.class_code }, c)));
      moveSel.onchange = async () => { await act({ action: "move_class", student_id: s.id, class_code: moveSel.value }); };
      const act = async (body, after) => { try { const r = await call("teacher", body); after?.(r); loadList(); } catch (e) { alert(errText(e)); } };
      const arenaOpen = s.arena?.status === "open";
      const actions = el("div", { class: "row" },
        s.arena ? el("button", { class: "btn small ghost", type: "button", onclick: () => showArenaResults(s.id) }, "Placement results") : null,
        arenaOpen
          ? el("button", { class: "btn small ghost", type: "button", onclick: () => confirmBox(`Cancel the open placement check for student ${s.number}? Starting points already set stay as they are.`, "Cancel placement check", () => act({ action: "arena_cancel", student_id: s.id })) }, "Cancel placement check")
          : el("button", { class: "btn small ghost", type: "button", onclick: () => act({ action: "arena_assign", student_ids: [s.id] }) }, "Assign placement check"),
        el("button", { class: "btn small ghost", type: "button", onclick: () => confirmBox(`Reset the PIN for student ${s.number}? The old PIN stops working and they are signed out.`, "Reset PIN", () => act({ action: "reset_pin", student_id: s.id }, (r) => showPin(s.number, r.pin, "New PIN"))) }, "Reset PIN"),
        s.locked ? el("button", { class: "btn small orange", type: "button", onclick: () => act({ action: "unlock", student_id: s.id }) }, "Unlock") : null,
        moveSel,
        el("button", { class: "btn small ghost", type: "button", onclick: () => act({ action: "set_active", student_id: s.id, active: !s.active }) }, s.active ? "Deactivate" : "Reactivate"),
        el("button", { class: "btn small ghost", type: "button", onclick: () => act({ action: "set_test", student_id: s.id, is_test: !s.is_test }) }, s.is_test ? "Mark as real student" : "Mark as test"),
        s.is_test ? el("button", { class: "btn small ghost", type: "button", onclick: () => typedConfirm(`Clear all practice data for test account ${s.number}? This can't be undone.`, "CLEAR", () => act({ action: "clear_practice", student_id: s.id, confirm: "CLEAR" })) }, "Clear practice data") : null,
        s.is_test ? el("button", { class: "btn small danger", type: "button", onclick: () => typedConfirm(`Delete test account ${s.number} completely? This frees the ID and can't be undone.`, "DELETE", () => act({ action: "delete_test_student", student_id: s.id, confirm: "DELETE" })) }, "Delete") : null);
      t.append(el("tr", {}, el("td", {}, String(s.number)), el("td", {}, s.class_code),
        el("td", {}, s.active ? el("span", { class: "pill ok" }, "active") : el("span", { class: "pill" }, "deactivated"), s.locked ? el("span", { class: "pill bad", style: "margin-left:4px" }, "locked") : null, s.is_test ? el("span", { class: "pill warn", style: "margin-left:4px" }, "test") : null),
        el("td", {}, arenaCell(s.arena)),
        el("td", {}, actions)));
    }
    const arenaCls = el("select", { class: "text", style: "max-width:110px", "aria-label": "Class for the placement check" }, ...["7A", "7B", "7C", "7D"].map((c) => el("option", { value: c }, c)));
    const arenaMsg = el("span", { class: "small muted", role: "status" });
    const arenaRow = el("div", { class: "row", style: "margin:4px 0 12px" },
      el("span", { class: "small" }, "Assign the placement check to a whole class:"), arenaCls,
      el("button", { class: "btn small", type: "button", onclick: async () => {
        try {
          const r = await call("teacher", { action: "arena_assign", class_code: arenaCls.value });
          arenaMsg.textContent = `Assigned to ${r.assigned} student${r.assigned === 1 ? "" : "s"}${r.already ? ` (${r.already} already had one open)` : ""}.`;
          setTimeout(loadList, 1200);
        } catch (e) { arenaMsg.textContent = errText(e); }
      } }, "Assign placement check"), arenaMsg);
    clear(listBox).append(el("h2", {}, `Students (${rows.length})`), arenaRow, rows.length ? el("div", { class: "tbl-wrap" }, t) : el("p", { class: "muted" }, "No students yet."),
      el("div", { class: "row", style: "margin-top:12px" }, el("button", { class: "btn small danger", type: "button", onclick: () => typedConfirm("Clear practice data for ALL test accounts? Real students are not affected. This can't be undone.", "CLEAR", async () => { try { await call("teacher", { action: "clear_practice", all_test: true, confirm: "CLEAR" }); loadList(); } catch (e) { alert(errText(e)); } }) }, "Clear practice data for all test accounts")));
  }
  loadList();
}

function arenaCell(a) {
  if (!a) return el("span", { class: "small muted" }, "not yet");
  if (a.status === "done") return el("span", { class: "pill ok" }, "done");
  return el("span", { class: "pill warn" }, a.done ? `in progress ${a.done}/${a.total}` : "waiting");
}

/** What the placement check found for one student. Teachers see the grade level found for each skill. */
async function showArenaResults(studentId) {
  let d;
  try { d = await call("teacher", { action: "arena_results", student_id: studentId }); } catch (e) { alert(errText(e)); return; }
  const body = el("div", { class: "stack" });
  if (!d.runs.length) body.append(el("p", { class: "muted" }, "No placement check yet."));
  d.runs.forEach((r, i) => {
    const when = r.finished_at ? `finished ${new Date(r.finished_at).toLocaleDateString()}` : r.started_at ? `in progress (${r.done} of ${r.total} skills)` : "not started";
    const t = el("table", { class: "grid" }, el("tr", {}, ...["Skill", "Strand", "Level found", "Right", ""].map((h) => el("th", {}, h))));
    for (const k of r.skills) {
      t.append(el("tr", {},
        el("td", {}, k.title), el("td", { class: "small" }, k.strand.replace(/^[A-Z]\d?\.\s*/, "")),
        el("td", {}, k.found ?? (k.done ? "—" : "not tested yet")),
        el("td", {}, k.asked ? `${k.right} of ${k.asked}` : "", k.not_yet ? el("div", { class: "small muted" }, `${k.not_yet} not learned yet`) : null),
        el("td", {}, k.strong === true ? el("span", { class: "pill ok" }, "strong") : k.strong === false ? el("span", { class: "pill warn" }, "work on") : "")));
    }
    body.append(el("details", { open: i === 0 },
      el("summary", {}, `${r.reason === "teacher" ? "Assigned by a teacher" : "First sign-in"}, ${when}`),
      el("p", { class: "small muted" }, "Strongest first. “Level found” is the highest step answered right; that skill's practice starts there. Skills not in the placement check start at Grade 7 easy."),
      el("div", { class: "tbl-wrap" }, t)));
  });
  modal(`Placement results: student ${d.number} (${d.class_code})`, body).querySelector(".modal")?.classList.add("wide");
}

function showPin(number, pin, title) {
  modal(title, el("div", { class: "stack" }, el("p", {}, `Student ID: `, el("strong", {}, String(number))), el("p", {}, "PIN:"), el("div", { class: "pinbox", "aria-label": `PIN ${pin.split("").join(" ")}` }, pin),
    el("p", { class: "notice" }, "Write this PIN down now and give it to the student. It is stored scrambled and can't be shown again. If it's lost, reset it.")));
}

function confirmBox(text, label, onYes) {
  const m = modal("Please confirm", el("p", {}, text), [el("button", { class: "btn", type: "button", onclick: () => { m.remove(); onYes(); } }, label)]);
}
function typedConfirm(text, word, onYes) {
  const input = el("input", { class: "text", type: "text", "aria-label": `Type ${word} to confirm` });
  const go = el("button", { class: "btn danger", type: "button", disabled: true }, "Confirm");
  input.oninput = () => { go.disabled = input.value.trim() !== word; };
  const m = modal("Please confirm", el("div", { class: "stack" }, el("p", {}, text), el("label", { class: "field" }, `Type ${word} to confirm`), input), [go]);
  go.onclick = () => { m.remove(); onYes(); };
}

// ------------------------------------------------------------------ marking queue

async function viewMarking(root) {
  root.append(el("p", { class: "muted" }, "Loading…"));
  let d, s;
  try { [d, s] = await Promise.all([call("teacher", { action: "queue_list" }), call("teacher", { action: "settings_get" })]); } catch (e) { clear(root).append(el("p", { class: "error" }, errText(e))); return; }
  const on = s.settings.marking_queue_enabled !== false;
  const toggle = el("button", { class: `btn small ${on ? "ghost" : "green"}`, type: "button", onclick: async () => { await call("teacher", { action: "settings_set", key: "marking_queue_enabled", value: !on }); viewMarking(clear(root)); } }, on ? "Turn the queue off" : "Turn the queue on");
  clear(root).append(el("div", { class: "row" }, el("h2", { style: "margin:0" }, `Writing to mark (${d.items.length})`), el("span", { class: "spacer" }), el("span", { class: "small muted" }, on ? "Queue is on: students' open writing comes here." : "Queue is off: students don't get open-writing tasks."), toggle),
    el("p", { class: "small muted" }, "Writing shows the student ID only and is deleted at the end of the school year. Marking moves the student's practice level for that skill: Got it counts as right, Try again as a miss."));
  if (!d.items.length) { root.append(el("p", { class: "card muted" }, "Nothing to mark right now.")); return; }
  for (const it of d.items) {
    const commentSel = (gotIt) => el("select", { class: "text", style: "max-width:320px", "aria-label": "Comment" }, el("option", { value: "" }, "Choose a comment…"), ...d.comments.filter((c) => c.for_got_it === gotIt).map((c) => el("option", { value: c.code, title: c.student_text }, c.label)));
    const goodSel = commentSel(true), againSel = commentSel(false);
    const err = el("span", { class: "error small" });
    const card = el("div", { class: "card stack", style: "margin-top:10px" },
      el("div", { class: "small muted" }, `Student ${it.number} · ${it.class_code} · ${it.skill} · ${fmtDate(it.created_at)}`),
      el("div", { class: "small" }, it.prompt),
      el("blockquote", { class: "quote" }, it.response),
      el("div", { class: "row" }, goodSel, el("button", { class: "btn green small", type: "button", onclick: () => mark(true, goodSel.value) }, "Got it")),
      el("div", { class: "row" }, againSel, el("button", { class: "btn orange small", type: "button", onclick: () => mark(false, againSel.value) }, "Try again")), err);
    async function mark(gotIt, code) {
      if (!code) { err.textContent = "Choose a comment first."; return; }
      try { await call("teacher", { action: "queue_mark", id: it.id, got_it: gotIt, comment_code: code }); card.remove(); } catch (e) { err.textContent = errText(e); }
    }
    root.append(card);
  }
}

// ------------------------------------------------------------------ question review

async function viewReview(root) {
  root.append(el("p", { class: "muted" }, "Loading…"));
  let list;
  try { list = await call("teacher", { action: "review_list" }); } catch (e) { clear(root).append(el("p", { class: "error" }, errText(e))); return; }
  const subjSel = el("select", { class: "text", style: "max-width:200px", "aria-label": "Subject" }, el("option", { value: "math" }, "Math"), el("option", { value: "language" }, "Language"));
  const body = el("div"), all = el("div", { class: "card stack approve-all" });
  const drawAll = () => {
    const steps = list.flatMap((s) => s.grades.flatMap((g) => g.steps)), left = steps.filter((x) => !x.approved).length, msg = el("p", { class: "small", role: "status" });
    clear(all).append(el("p", {}, left ? `${left} of ${steps.length} steps still need approval. Students can't practise a step until it's approved.` : "Every question step is approved. Students can practise all of them, except any you've turned off."));
    if (left) all.append(el("div", { class: "row" }, el("button", { class: "btn green", type: "button", onclick: () => confirmBox("Approve every math and language question, in every grade and difficulty? Students can start using them right away. Steps you turned off stay off, and you can still turn any step off later.", "Approve all questions", async () => {
      msg.textContent = "Approving…";
      try { await call("teacher", { action: "review_approve_all", confirm: "ALL" }); list = await call("teacher", { action: "review_list" }); render(); } catch (e) { msg.textContent = errText(e); }
    }) }, "Approve all questions"), msg));
  };
  clear(root).append(el("div", { class: "row" }, el("h2", { style: "margin:0" }, "Question review"), el("span", { class: "spacer" }), subjSel),
    el("p", { class: "small muted" }, "Preview samples for any step, then approve it or turn it off. Real students only get approved steps; test accounts get every step that is on. Grades shown as skipped have no matching expectation."), all, body);
  const render = () => {
    drawAll();
    clear(body);
    for (const s of list.filter((x) => x.subject === subjSel.value)) {
      const steps = s.grades.flatMap((g) => g.steps);
      const approved = steps.filter((x) => x.approved).length;
      const card = el("details", { class: "card", style: "margin-top:8px" }, el("summary", { style: "cursor:pointer;font-weight:650" }, `${s.code} · ${s.title} `, el("span", { class: `pill ${approved === steps.length ? "ok" : approved ? "warn" : ""}` }, `${approved}/${steps.length} approved`)));
      card.append(el("p", { class: "small muted" }, `Students see: “${s.student_title}”.${s.skipped_grades.length ? ` Skipped grades (no matching expectation): ${s.skipped_grades.join(", ")}.` : ""}`),
        el("div", { class: "row" }, el("button", { class: "btn small green", type: "button", onclick: async () => { await call("teacher", { action: "review_set", skill_id: s.id, grade: "all", difficulty: "all", approved: true }); list = await call("teacher", { action: "review_list" }); render(); } }, "Approve every step of this skill")));
      const t = el("table", { class: "grid" }, el("tr", {}, ...["Grade", "Expectation", "Easy", "Medium", "Hard"].map((h) => el("th", {}, h))));
      for (const g of s.grades) {
        t.append(el("tr", {}, el("td", {}, String(g.grade)), el("td", { class: "small" }, `${g.expectation} · ${g.source}`),
          ...g.steps.map((st) => el("td", {}, el("div", { class: "row", style: "gap:4px" },
            el("button", { class: "btn small ghost", type: "button", onclick: () => preview(s, g.grade, st.difficulty) }, "Preview"),
            el("button", { class: `btn small ${st.approved ? "green" : "ghost"}`, type: "button", "aria-pressed": String(st.approved), onclick: async () => { await call("teacher", { action: "review_set", skill_id: s.id, grade: g.grade, difficulty: st.difficulty, approved: !st.approved }); st.approved = !st.approved; render(); } }, st.approved ? "Approved ✓" : "Approve"),
            el("button", { class: `btn small ${st.enabled ? "ghost" : "danger"}`, type: "button", onclick: async () => { await call("teacher", { action: "review_set", skill_id: s.id, grade: g.grade, difficulty: st.difficulty, enabled: !st.enabled }); st.enabled = !st.enabled; render(); } }, st.enabled ? "Turn off" : "Off: turn on"))))));
      }
      card.append(el("div", { class: "tbl-wrap" }, t));
      body.append(card);
    }
  };
  subjSel.onchange = render;
  render();
}

async function preview(skill, grade, difficulty) {
  const body = el("div", {}, el("p", { class: "muted" }, "Loading…"));
  const m = modal(`${skill.code} · Grade ${grade} · ${difficulty}`, body);
  m.querySelector(".modal").style.maxWidth = "860px";
  let d;
  try { d = await call("teacher", { action: "review_preview", skill_id: skill.id, grade, difficulty, count: 3 }); } catch (e) { clear(body).append(el("p", { class: "error" }, errText(e))); return; }
  clear(body).append(el("p", { class: "small muted" }, `${d.expectation} · ${d.source}`));
  d.samples.forEach((s, i) => {
    const card = el("div", { class: "card stack sample", style: "margin-top:8px" }, el("div", { class: "small muted" }, `Sample ${i + 1} · ${s.template}`));
    const p = el("div", { class: "prompt" }); p.innerHTML = s.prompt; card.append(p);
    if (s.svg) { const sv = el("div", { class: "diagram" }); sv.innerHTML = s.svg; card.append(sv); }
    const area = el("div"); card.append(area);
    try { mountWidget(area, s.widget, { onEnter() {} }); } catch { area.textContent = "(answer area)"; }
    const help = el("details", {}, el("summary", {}, "Hint, explanation, answer and common mistakes"),
      el("p", {}, el("strong", {}, "Hint: "), s.hint),
      el("ol", { class: "steps" }, ...s.explain.map((x) => { const li = el("li"); li.innerHTML = x; return li; })),
      el("p", {}, el("strong", {}, "Answer: "), s.answer),
      s.mistakes.length ? el("ul", { class: "small" }, ...s.mistakes.map((x) => el("li", {}, el("strong", {}, x.code.replace(/_/g, " ") + ": "), x.nudge))) : null);
    card.append(help);
    body.append(card);
  });
}

// ------------------------------------------------------------------ settings and export

/**
 * Google Sheets without linking a Google account to this site: the table is copied, and a blank sheet opens in the
 * teacher's own account to paste it into.
 */
async function sheetBox(period, label) {
  const body = el("div", { class: "stack" }, el("p", { class: "muted" }, "Getting the table ready…")), box = modal("Open in Google Sheets", body); let r;
  try { r = await call("teacher", { action: "export_csv", period }); } catch (e) { clear(body).append(el("p", { class: "error" }, errText(e))); return; }
  if (!box.isConnected) return;
  // a cell that starts like a formula is kept as plain text, and a tab or new line can't break the columns
  const cell = (v) => { const t = String(v).replace(/[\t\r\n]+/g, " "); return /^[=+\-@]/.test(t) && !/^-?\d/.test(t) ? "'" + t : t; }, lines = [...r.table.map((x) => x.map(cell)), [], [cell(r.note)]];
  const table = document.createElement("table"); r.table.forEach((x, n) => { const tr = table.insertRow(); x.forEach((v) => { const c = n ? tr.insertCell() : tr.appendChild(document.createElement("th")); c.textContent = cell(v); }); }); table.insertRow(); table.insertRow().insertCell().textContent = cell(r.note);
  const text = lines.map((x) => x.join("\t")).join("\n"), keys = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ V" : "Ctrl + V", msg = el("p", { class: "small", role: "status" });
  const go = el("button", { class: "btn", type: "button", onclick: async () => {
    try {
      if (globalThis.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([table.outerHTML], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]); else await navigator.clipboard.writeText(text);
    } catch { msg.textContent = "This browser didn't allow copying. Close this and use Download CSV; in Google Sheets choose File, then Import."; return; }
    msg.textContent = `Copied. In the new sheet, press ${keys}.`; window.open("https://sheets.new", "_blank", "noopener");
  } }, "Copy and open a new sheet");
  clear(body).append(el("p", {}, `${label}: ${r.table.length - 1} ${r.table.length === 2 ? "student" : "students"}.`), el("ol", { class: "steps" }, el("li", {}, "Click the button. It copies the table and opens a blank Google Sheet."), el("li", {}, `Click the first cell (A1) and press ${keys}.`)), el("div", { class: "row" }, go), msg, el("p", { class: "small muted" }, "The sheet is made in whichever Google account you're signed in to. This site never connects to your account.")); go.focus();
}

async function viewSettings(root) {
  root.append(el("p", { class: "muted" }, "Loading…"));
  let s;
  try { s = await call("teacher", { action: "settings_get" }); } catch (e) { clear(root).append(el("p", { class: "error" }, errText(e))); return; }
  clear(root);
  const goals = el("div", { class: "card stack" }, el("h2", {}, "Weekly practice goal"), el("p", { class: "small muted" }, "Students see a bar fill up as they practise during the week (Monday to Sunday). They never see the number."));
  for (const c of s.classes) {
    const inp = el("input", { class: "text", type: "text", inputmode: "numeric", value: String(c.weekly_goal_minutes), style: "max-width:110px", "aria-label": `${c.code} goal minutes` });
    const msg = el("span", { class: "small muted" });
    goals.append(el("div", { class: "row" }, el("strong", { style: "min-width:40px" }, c.code), inp, el("span", {}, "minutes a week"), el("button", { class: "btn small ghost", type: "button", onclick: async () => { try { await call("teacher", { action: "class_goal_set", class_code: c.code, minutes: Number(inp.value) }); msg.textContent = "Saved."; } catch (e) { msg.textContent = errText(e); } } }, "Save"), msg));
  }
  const setting = (key, label, help) => {
    const inp = el("input", { class: "text", type: "text", value: String(s.settings[key] ?? ""), style: "max-width:110px", "aria-label": label });
    const msg = el("span", { class: "small muted" });
    return el("div", { class: "stack" }, el("div", { class: "row" }, el("span", { style: "min-width:260px" }, label), inp, el("button", { class: "btn small ghost", type: "button", onclick: async () => { try { await call("teacher", { action: "settings_set", key, value: Number(inp.value) }); msg.textContent = "Saved."; } catch (e) { msg.textContent = errText(e); } } }, "Save"), msg), el("div", { class: "small muted" }, help));
  };
  const enc = el("div", { class: "card stack", style: "margin-top:12px" }, el("h2", {}, "Encouragement messages"),
    setting("encouragement_min_students", "Students who must have tried a hard question", "“Only a few students have solved this” appears only after at least this many students tried that kind of hard question. Lower it for testing."),
    setting("encouragement_few_share", "“A few” means fewer than this share", "For example 0.25 means fewer than 1 in 4 of those students solved it first try without help."),
    setting("special_message_every", "At most one special message every … questions", "Kind feedback appears after every answer; special messages are rarer."));
  const period = el("select", { class: "text", style: "max-width:180px", "aria-label": "Export period" }, el("option", { value: "year" }, "School year"), el("option", { value: "month" }, "This month"), el("option", { value: "week" }, "This week"));
  const exp = el("div", { class: "card stack", style: "margin-top:12px" }, el("h2", {}, "Export and backup"),
    el("p", { class: "small muted" }, "One row per student: ID, class, hours, questions, accuracy, estimates, strongest and weakest skills, last active. There are no names in it; match IDs to names in your own spreadsheet."),
    el("div", { class: "row" }, period, el("button", { class: "btn", type: "button", onclick: () => sheetBox(period.value, period.selectedOptions[0].textContent) }, "Open in Google Sheets"), el("button", { class: "btn ghost", type: "button", onclick: async () => { const r = await call("teacher", { action: "export_csv", period: period.value }); download(r.filename, r.csv, "text/csv;charset=utf-8"); } }, "Download CSV"),
      el("button", { class: "btn ghost", type: "button", onclick: async () => { const r = await call("teacher", { action: "backup" }); download(r.filename, r.json, "application/json"); } }, "Download full backup (JSON)")));
  const codeCard = el("div", { class: "card stack", style: "margin-top:12px" }, el("h2", {}, "Teacher code"),
    el("p", { class: "small muted" }, "Anyone with the teacher code can make a teacher account (on the sign-in page: Set up your teacher account). Share it only with teachers. If it gets out, make a new one: the old code stops working at once, and existing teacher accounts keep working."),
    el("button", { class: "btn small ghost", type: "button", onclick: () => confirmBox("Make a new teacher code? The current code stops working right away.", "Make a new code", async () => {
      try {
        const r = await call("teacher", { action: "setup_code_new", confirm: "NEW" });
        modal("New teacher code", el("div", { class: "stack" }, el("div", { class: "pinbox", "aria-label": `Code ${r.code.split("").join(" ")}` }, r.code),
          el("p", { class: "notice" }, "Write this down or save it in a password manager now. It is stored scrambled and can't be shown again. Capitals, lowercase and dashes all work when typing it.")));
      } catch (e) { alert(errText(e)); }
    }) }, "Make a new teacher code"));
  // Worlds: classmate battles and the shared class goal (students' worlds draw it as a station, an island or an isle).
  const worlds = el("div", { class: "card stack", style: "margin-top:12px" }, el("h2", {}, "Battles and class goals"),
    el("p", { class: "small muted" }, "Students choose a world (Deep Sea, Outer Space, Wizarding Academy or Forester’s Field Guide); the questions are the same in all four. Battles against the computer are always on. Classmate battles come in two kinds. In a live battle, two students in the same class press Live battle at the same time and see only made-up call signs. Or a student types another student's number and plays five questions; the other student accepts when they next sign in and plays theirs. Each answers at their own level, a tie is settled by one timed question, and they see student numbers, never names. “Other classes too” lets students pick someone in another class; it must be on for both classes. Live battles always stay inside a class. The class goal fills as anyone in the class finishes questions; students see it as a picture, never as a number."));
  for (const c of s.classes) {
    const bmsg = el("span", { class: "small muted" });
    const tog = el("input", { type: "checkbox", "aria-label": `${c.code} classmate battles` }); tog.checked = !!c.battles_classmates;
    tog.addEventListener("change", async () => { try { await call("teacher", { action: "class_battles_set", class_code: c.code, on: tog.checked }); bmsg.textContent = tog.checked ? "Classmate battles on." : "Classmate battles off."; } catch (e) { bmsg.textContent = errText(e); tog.checked = !tog.checked; } });
    const cross = el("input", { type: "checkbox", "aria-label": `${c.code} can battle other classes` }); cross.checked = !!c.battles_cross; cross.disabled = !tog.checked;
    tog.addEventListener("change", () => { cross.disabled = !tog.checked; });
    cross.addEventListener("change", async () => { try { await call("teacher", { action: "class_battles_set", class_code: c.code, cross: cross.checked }); bmsg.textContent = cross.checked ? `${c.code} can battle other classes that have this on.` : `${c.code} battles stay in ${c.code}.`; } catch (e) { bmsg.textContent = errText(e); cross.checked = !cross.checked; } });
    const target = el("input", { class: "text", type: "text", inputmode: "numeric", value: String(c.goal_target), style: "max-width:110px", "aria-label": `${c.code} class goal size` });
    const gmsg = el("span", { class: "small muted" });
    const pctDone = Math.round((c.goal?.fraction ?? 0) * 100);
    worlds.append(el("div", { class: "stack", style: "border-top:1px solid var(--line);padding-top:10px" },
      el("div", { class: "row" }, el("strong", { style: "min-width:40px" }, c.code), el("label", { class: "row", style: "gap:6px" }, tog, "Classmate battles"), el("label", { class: "row", style: "gap:6px" }, cross, "Other classes too"), bmsg),
      el("div", { class: "row" }, el("span", {}, "Class goal:"), target, el("span", {}, "questions"),
        el("button", { class: "btn small ghost", type: "button", onclick: async () => { try { await call("teacher", { action: "class_shared_goal_set", class_code: c.code, target: Number(target.value) }); gmsg.textContent = "Saved."; } catch (e) { gmsg.textContent = errText(e); } } }, "Save"),
        el("button", { class: "btn small ghost", type: "button", onclick: () => confirmBox(`Start a new class goal for ${c.code}? The class's picture starts again from the beginning.`, "Start a new goal", async () => { try { await call("teacher", { action: "class_shared_goal_set", class_code: c.code, restart: true }); gmsg.textContent = "New goal started."; } catch (e) { gmsg.textContent = errText(e); } }) }, "Start a new goal"), gmsg),
      el("div", { class: "small muted" }, `So far: ${c.goal_count} of ${c.goal_target} questions (${pctDone}%), since ${new Date(c.goal_started_at).toLocaleDateString("en-CA")}.`)));
  }
  // Story games: a lock, how much of the time may be games, and whether past games can be played again.
  const story = el("div", { class: "card stack", style: "margin-top:12px" }, el("h2", {}, "Story games"),
    el("p", { class: "small muted" }, "Practice opens short story games (about 3 minutes each). Games never earn points. The time setting uses measured time: at 80% practice, 3 minutes of play needs 12 minutes of practice first. Only real tries count, and leaving a question open doesn't add up. Locking stops every game within about 20 seconds, even one being played. Nothing is lost: students keep earning, and their place in the story waits."));
  const rows = [];
  for (const c of s.classes) {
    const msg = el("span", { class: "small muted", role: "status" }), lock = el("input", { type: "checkbox", "aria-label": `${c.code} lock games` }); lock.checked = !!c.games_locked;
    const share = el("select", { class: "text", style: "width:260px;flex:none", "aria-label": `${c.code} practice and game time` }, ...[...new Set([10, 20, 30, 40, 50, c.games_share ?? 20])].sort((a, b) => a - b).map((v) => el("option", { value: String(v) }, `${100 - v}% practice, ${v}% games`)));
    const pick = el("select", { class: "text", style: "max-width:260px", "aria-label": `${c.code} which games` }, ...[["new", "New chapters only"], ["all", "New chapters and past games"]].map(([v, t]) => el("option", { value: v }, t)));
    share.value = String(c.games_share ?? 20); pick.value = c.games_mode === "all" ? "all" : "new"; const dim = () => { share.disabled = pick.disabled = lock.checked; }; dim();
    const save = async (body, back, done) => { msg.textContent = "Saving…"; try { await call("teacher", { action: "class_games_set", class_code: c.code, ...body }); msg.textContent = done; } catch (e) { msg.textContent = errText(e); back(); } dim(); };
    let s0 = share.value, p0 = pick.value;
    lock.addEventListener("change", () => save({ locked: lock.checked }, () => { lock.checked = !lock.checked; }, lock.checked ? "Games locked." : "Games open."));
    share.addEventListener("change", () => save({ share: Number(share.value) }, () => { share.value = s0; }, "Saved.").then(() => { s0 = share.value; }));
    pick.addEventListener("change", () => save({ mode: pick.value }, () => { pick.value = p0; }, "Saved.").then(() => { p0 = pick.value; }));
    rows.push((on) => { if (lock.checked === on) return; lock.checked = on; return save({ locked: on }, () => { lock.checked = !on; }, on ? "Games locked." : "Games open."); });
    story.append(el("div", { class: "row", style: "border-top:1px solid var(--line);padding-top:10px" }, el("strong", { style: "min-width:40px" }, c.code), el("label", { class: "row", style: "gap:6px" }, lock, "Lock games"), share, pick, msg));
  }
  story.append(el("div", { class: "row" }, el("button", { class: "btn small ghost", type: "button", onclick: () => rows.forEach((f) => f(true)) }, "Lock all classes"), el("button", { class: "btn small ghost", type: "button", onclick: () => rows.forEach((f) => f(false)) }, "Unlock all classes")));
  root.append(goals, story, worlds, enc, exp, codeCard);
}

// ------------------------------------------------------------------ start

if (currentSession()?.role === "teacher") showMain(); else showSignIn();
