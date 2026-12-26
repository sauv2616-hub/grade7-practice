// Battle requests, shared by every world: the notice on the home screen, the list of battles, and playing one.
// Students see student numbers only, never names. Each world supplies the scene, the card and its own buttons.
import { call } from "../api.js?v=202612252156";
import { clear, el } from "../dom.js?v=202612252156";
import { askQuestion, friendlyError } from "./flows.js?v=202612252156";
import { pause, sound } from "./core.js?v=202612252156";

const who = (n) => `Student ${n}`;
const secs = (ms) => `${(ms / 1000).toFixed(1)} seconds`;
export const hasNews = (d) => { const n = d.battles?.news; return !!(n && (n.requests.length || n.ties.length || n.results.length)); };

/** The most pressing battle news, as a note on the home screen. Null when there is none. */
export function duelNote(app, btn, cls) {
  const n = app.data.battles?.news; if (!hasNews(app.data)) return null;
  const go = (x) => app.go("battle", { id: x.battle_id }), note = (t, p, ...b) => el("aside", { class: `${cls} duel-note` }, el("strong", {}, t), p ? el("p", {}, p) : null, el("div", { class: "row" }, ...b));
  if (n.requests.length) return note(`${who(n.requests[0].number)} wants to battle you`, n.requests.length > 1 ? "More requests are waiting too." : "Answer five questions whenever you're ready.", btn("Accept", () => app.go("battle", { accept: n.requests[0].battle_id }), "small primary"), btn("See battles", () => app.go("battle-lobby"), "small"));
  if (n.ties.length) return note(`You're tied with ${who(n.ties[0].number).toLowerCase()}`, "One timed question decides it.", btn("Break the tie", () => go(n.ties[0]), "small primary"));
  return note(`Your battle with ${who(n.results[0].number).toLowerCase()} is finished`, "", btn("See the result", () => go(n.results[0]), "small primary"));
}

/** Everything about battling classmates, for the inside of a world's card. */
export function lobbyBody(app, btn) {
  const id = app.screenId, box = el("div", { class: "duel" }, el("p", { role: "status" }, "Looking up your battles…"));
  const load = async () => {
    let d; try { d = await call("practice", { action: "battle_inbox" }); } catch (e) { if (e.code !== "signed_out") clear(box).append(el("p", { role: "alert" }, friendlyError(e))); return; }
    if (app.screenId !== id) return; clear(box);
    const err = el("p", { class: "duel-err", role: "alert" });
    if (d.on) {
      const num = el("input", { class: "duel-num", type: "text", inputmode: "numeric", maxlength: "3", id: "duel-num", autocomplete: "off" });
      const ask = async (e) => { e.preventDefault(); const v = num.value.trim(); if (!/^\d{1,3}$/.test(v)) { err.textContent = "Type a student number."; num.focus(); return; } app.go("battle", { number: Number(v) }); };
      const f = el("form", { class: "duel-ask" }, el("label", { for: "duel-num" }, "Student number"), num, el("button", { class: "w-btn primary", type: "submit" }, "Start a battle")); f.addEventListener("submit", ask);
      box.append(el("p", {}, `You answer five questions first, then they get your request. They play their five when they sign in. ${d.cross ? "You can battle other classes too." : "You can battle anyone in your class."}`), f, err);
    } else box.append(el("p", {}, "Your teacher hasn't opened classmate battles yet."));
    const list = (title, rows) => { if (rows.length) box.append(el("h2", {}, title), el("ul", { class: "duel-list" }, ...rows)); };
    const row = (t, small, ...b) => el("li", {}, el("div", {}, el("strong", {}, t), small ? el("span", {}, small) : null), el("div", { class: "row" }, ...b));
    const close = (x) => async () => { try { await call("practice", { action: "battle_decline", battle_id: x.battle_id }); app.refresh(true); load(); } catch (e) { err.textContent = friendlyError(e); if (!err.isConnected) box.prepend(err); } };
    if (d.on) {
      const turn = { play: "Your turn: finish your questions", tie: "You're tied. One timed question decides it.", wait: "Waiting for them to play" };
      list("Requests for you", d.open.filter((x) => x.step === "accept").map((x) => row(who(x.number), "wants to battle you", btn("Accept", () => app.go("battle", { accept: x.battle_id }), "small primary"), btn("No thanks", close(x), "small ghost"))));
      list("Going on now", d.open.filter((x) => x.step !== "accept").map((x) => row(who(x.number), turn[x.step], x.step === "wait" ? null : btn(x.step === "tie" ? "Break the tie" : "Continue", () => app.go("battle", { id: x.battle_id }), "small primary"))));
      list("Not today", d.declined.map((x) => row(who(x.number), "said no thanks this time")));
    }
    list("Past battles", d.past.map((x) => row(x.kind === "computer" ? "The computer" : x.number === null ? "A classmate" : who(x.number), `${x.unread ? "New result" : x.winner === "me" ? "You won" : x.winner === "draw" ? "A draw" : "They won"}${x.tied && !x.unread ? ", on a tie breaker" : ""}. ${new Date(x.at).toLocaleDateString("en-CA", { month: "long", day: "numeric" })}`, x.kind === "challenge" ? btn(x.unread ? "See the result" : "Look back", () => app.go("battle", { id: x.battle_id }), `small ${x.unread ? "primary" : ""}`) : null)));
    if (!d.past.length) box.append(el("p", { class: "duel-quiet" }, "Your finished battles will be listed here."));
  };
  load(); return box;
}

/** Plays (or continues, or reads) one battle request. arg: { number } to ask someone, { accept: id }, or { id }. */
export async function runChallenge(app, arg, btn) {
  const scr = app.worldModule.battleScreen(app, true); let st, shown = 0;
  scr.onLeave(() => app.go("battle-lobby"));
  const post = (action, b = {}) => call("practice", { action, battle_id: st?.battle_id ?? arg.id ?? arg.accept, ...b });
  const say = (...k) => { const n = el("div", { class: "wx-result result duel-say" }, ...k); scr.put(n); n.querySelector("button")?.focus({ preventScroll: true }); };
  const draw = (b) => {
    if (b) st = b; const v = st.view, up = (m) => (m || []).filter(Boolean).length;
    scr.render({ kind: "challenge", view: { round: v.round, round_ms_left: null, winner: v.winner, msgs: [], title: v.step === "play" ? `Question ${v.round} of ${v.total}` : v.step === "tie" ? "Tie breaker" : "Battle", me: { name: "You", progress: up(v.me), shield_used: true, streak: 0 }, them: { name: who(v.them_number), progress: up(v.them) } } });
    if (v.me.length > shown && b) { if (v.me[v.me.length - 1]) scr.roundResult({ me: { result: "hit" }, them: {} }); } shown = v.me.length;
  };
  const back = () => btn("Back to battles", () => app.go("battle-lobby"), "ghost");
  try { st = arg.number !== undefined ? await call("practice", { action: "battle_request", number: arg.number }) : await post(arg.accept ? "battle_accept" : "battle_state"); }
  catch (e) { if (e.code !== "signed_out" && scr.alive()) say(el("p", { role: "alert" }, friendlyError(e)), el("div", { class: "row" }, back())); return; }
  if (!scr.alive()) return;
  shown = st.view.me.length; draw();
  while (scr.alive() && st.view.step === "play") {
    let q; try { q = await post("battle_question"); } catch (e) { if (e.code === "signed_out") return; if (e.code !== "already_answered") { say(el("p", { role: "alert" }, friendlyError(e)), el("div", { class: "row" }, back())); return; } }
    if (!scr.alive()) return;
    if (q) await askQuestion(app, scr, q, { mode: "battle", last: false, onBattle: draw });
    if (!scr.alive()) return;
    if (!q) draw(await post("battle_state"));
  }
  app.refresh(true);
  if (st.view.step === "accept") return say(el("h2", {}, `${who(st.view.them_number)} wants to battle you`), el("div", { class: "row" }, btn("Accept", () => app.go("battle", { accept: st.battle_id }), "primary"), back()));
  if (st.view.step === "tie") {
    await new Promise((ok) => say(el("h2", {}, "It's a tie!"), el("p", {}, "One question decides it. You get one try and no hints, and the clock starts when you press the button. If you're both right, the faster one wins."), el("div", { class: "row" }, btn("Start the clock", ok, "primary"), btn("Later", () => app.go("battle-lobby"), "ghost"))));
    let r; try { r = await post("battle_tie"); } catch (e) { if (e.code !== "signed_out") say(el("p", { role: "alert" }, friendlyError(e)), el("div", { class: "row" }, back())); return; }
    if (!scr.alive()) return;
    if (r.question) { const a = await askQuestion(app, scr, r.question, { mode: "tie", ms: r.question.ms_left, send: (response) => post("battle_tie_answer", { response }) }); if (!scr.alive()) return; r = a.battle; }
    draw(r); app.refresh(true);
  }
  end();
  function end() {
    const v = st.view, them = who(v.them_number), marks = (t, m) => el("p", { class: "duel-marks" }, el("span", {}, t), ...m.map((x) => el("i", { class: x ? "lit" : "", role: "img", "aria-label": x ? "right" : "missed" }, x ? "✓" : ""))), line = (n, t) => (t?.ok ? `${n} right in ${secs(t.ms)}.` : `${n} didn't get it.`);
    if (v.step === "wait") return say(el("h2", {}, v.tie ? "Your time is in" : "Your half is done"), el("p", {}, v.tie ? `${line("You were", v.tie.me).replace("You were didn't", "You didn't")} You'll see who won once student ${v.them_number} has had a turn.` : `Your request is on its way to student ${v.them_number}. You'll see the result here once they've played.`), el("div", { class: "row" }, back()));
    if (v.step === "closed") return say(el("p", {}, v.closed === "expired" ? "This battle ran out of time." : "This battle was called off."), el("div", { class: "row" }, back()));
    sound.play(v.winner === "me" ? "done" : "press");
    say(el("h2", {}, v.winner === "me" ? "You win!" : v.winner === "draw" ? "A perfect draw" : `${them} wins this one`), marks("You", v.me), marks(them, v.them),
      v.tie ? el("p", {}, `Tie breaker: ${line("you were", v.tie.me).replace("you were didn't", "you didn't")} ${line(`${them} was`, v.tie.them).replace(" was didn't", " didn't")}`) : null, el("p", {}, v.winner === "them" ? "Every question you answered still counts as practice." : "Well played."),
      el("div", { class: "row" }, app.data.battles?.classmates ? btn("Battle again", () => app.go("battle", { number: v.them_number }), "primary") : null, back()));
  }
  void pause;
}
