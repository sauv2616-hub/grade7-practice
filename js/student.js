// Student app: sign in, choose a world, then everything happens inside that world.
// Four worlds (Deep Sea, Outer Space, Wizarding Academy, Forester's Field Guide) present exactly the same learning:
// the same questions, help, ladder, rewards, battles and class goal. Only the look and movement differ.
// Students never see a grade, level, score, percent, rank or count.
import { activity, call, currentSession, setSignedOutHandler, signOut, storeSession } from "./api.js?v=202612252156";
import { clear, el } from "./dom.js?v=202612252156";
import { friendlyError, runBattle, runPlacement, runRound } from "./worlds/flows.js?v=202612252156";
import { runChallenge } from "./worlds/duel.js?v=202612252156";
import { getPrefs, setPref, sound } from "./worlds/core.js?v=202612252156";
import { play, shopScreen, storyScreen } from "./games/panel.js?v=202612252156";

const root = document.getElementById("root");
const WORLDS = {
  sea: { name: "Deep Sea", line: "Take a research sub into water nobody has mapped.", enter: "Dive in", load: () => import("./worlds/sea.js?v=202612252156") },
  space: { name: "Outer Space", line: "Fly between planets and light up their dark sides.", enter: "Launch", load: () => import("./worlds/cosmos.js?v=202612252156") },
  wizard: { name: "Wizarding Academy", line: "Wake a sleeping library, one chamber at a time.", enter: "Step inside", load: () => import("./worlds/academy.js?v=202612252156") },
  forest: { name: "Forester’s Field Guide", line: "Draw what you find, and watch it come alive.", enter: "Set out", load: () => import("./worlds/forest.js?v=202612252156") },
  // Put away: students who had this world choose a new one the next time they sign in. All progress stays.
  map: { name: "Adventure Map", line: "Chart a forgotten realm, one quest at a time.", hidden: true, load: () => import("./worlds/map.js?v=202612252156") },
};
/** The forest took over from the first field journal, so its students carry straight on. */
const MOVED = { journal: "forest" };

const app = {
  data: null,
  world: null,
  worldModule: null,
  screen: null,
  async go(screen, arg) {
    app.screen = screen;
    app.screenId = (app.screenId || 0) + 1;
    const W = app.worldModule;
    if (!W) return;
    window.scrollTo(0, 0);
    switch (screen) {
      case "home": return W.home(app);
      case "explore": return W.explore(app, arg);
      case "practice": return runRound(app, arg.opts, arg.meta);
      case "placement": return W.placementIntro(app);
      case "placement-run": return runPlacement(app);
      case "placement-results": return W.placementResults(app, app.data.arena.results, false);
      case "battle-menu": return W.battleMenu(app);
      case "battle-lobby": return W.battleLobby ? W.battleLobby(app) : W.battleMenu(app);
      case "battle": return typeof arg === "object" ? runChallenge(app, arg, (t, on, cls = "") => el("button", { class: `w-btn ${cls}`, type: "button", onclick: on }, t)) : runBattle(app, arg);
      case "rewards": return W.rewards(app);
      case "goal": return W.goal(app);
      case "me": return W.me(app);
      case "story": return app.data.story ? storyScreen(app, W.host(app, "story")) : W.home(app);
      case "shop": return app.data.story ? shopScreen(app, W.host(app, "shop")) : W.home(app);
      case "play": return play(app, W.host(app, "play"), arg);
      case "worlds": return showWorldPicker(true);
      default: return W.home(app);
    }
  },
  /** Reloads the student's home data (skills, rewards, class goal). quiet: don't redraw. */
  async refresh(quiet) {
    try {
      const before = app.data?.rewards?.unlocked ?? 0;
      app.data = await call("practice", { action: "home" });
      if ((app.data.rewards?.unlocked ?? 0) > before) app.worldModule?.unlocked?.(app, app.data.rewards.unlocked);
      app.worldModule?.updated?.(app, quiet);
    } catch (e) { if (e.code !== "signed_out" && !quiet) throw e; }
    return app.data;
  },
  async setWorld(w) {
    await call("practice", { action: "world_set", world: w });
    app.data.world = w;
    await enterWorld(w);
  },
  async saveCosmetics(c) {
    const r = await call("practice", { action: "cosmetics_set", cosmetics: c });
    app.data.cosmetics = r.cosmetics;
    return r.cosmetics;
  },
  /** When a round has opened the next chapter, the finished round offers it. */
  storyAfterRound() { const st = app.data?.story, row = document.querySelector(".done .row"); if (!st?.ready || st.finished || st.mode === "off" || !row) return; const b = el("button", { class: "w-btn st-next", type: "button", onclick: () => app.go("play", { chapter: st.chapter }) }, "Play the next chapter"); row.prepend(b); },
  prefs: getPrefs,
  setPref,
  async signOut() {
    sound.stop();
    app.worldModule?.leave?.(app);
    app.worldModule = null; app.world = null;
    await signOut();
    showSignIn("You are signed out.");
  },
  WORLDS,
};

globalThis.__g7playing = () => !!app.playing;
setSignedOutHandler((why) => {
  sound.stop();
  app.worldModule?.leave?.(app);
  app.worldModule = null; app.world = null;
  showSignIn(why === "idle" ? "You were signed out after 15 minutes without activity. Sign in again to keep going." : "Please sign in again.");
});

// ------------------------------------------------------------------ sign in (before a world is chosen)

function plainShell() {
  document.body.className = "plain gate";
  clear(root);
  const main = el("main", { class: "wrap", id: "app", tabindex: "-1" });
  root.append(el("header", { class: "topbar" }, el("div", { class: "brand" }, el("span", { class: "dot", "aria-hidden": "true" }), "Practice")), main);
  return main;
}

function showSignIn(note) {
  const main = plainShell();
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
    if (!/^\d{1,3}$/.test(n) || +n < 0 || +n > 120) { err.textContent = "Type your ID number (1 to 120)."; id.focus(); return; }
    if (!/^\d{6}$/.test(p)) { err.textContent = "Your PIN has 6 digits."; pin.focus(); return; }
    btn.disabled = true;
    try {
      const d = await call("auth", { action: "student_login", number: +n, pin: p }, { auth: false });
      storeSession(d, "student");
      start();
    } catch (e2) {
      btn.disabled = false;
      if (e2.code === "locked") err.textContent = "This account is locked for 15 minutes after too many tries. Ask your teacher to unlock it.";
      else if (e2.code === "wrong_pin" || e2.status === 401 || e2.status === 400) err.textContent = "That ID and PIN don't match. Check them and try again.";
      else err.textContent = friendlyError(e2);
      pin.value = "";
      pin.focus();
    }
  });
  main.append(form, el("p", { class: "gate-foot" }, el("a", { href: "credits.html" }, "Credits")));
  id.focus();
}

// ------------------------------------------------------------------ choosing a world

/** Every world is a doorway: a still from its own scene, which starts to move when a student looks at it. */
function showWorldPicker(changing) {
  document.body.className = "picker";
  clear(root);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || getPrefs().motion === "reduce";
  const doors = el("div", { class: "pk-doors" }), err = el("p", { class: "pk-error", role: "alert" });
  for (const [key, w] of Object.entries(WORLDS)) {
    if (w.hidden) continue;
    const here = changing && app.data?.world === key;
    const door = el("button", { class: `pk-door pk-${key}`, type: "button" },
      el("img", { class: "pk-art", src: `art/picker/${key}.webp?v=202612252156`, alt: "" }),
      el("span", { class: "pk-text" }, el("strong", {}, w.name), el("span", { class: "pk-line" }, w.line), el("em", {}, here ? "Your world now" : w.enter)));
    let film = null;
    const play = () => {
      if (still) return;
      if (!film) { film = el("video", { class: "pk-art pk-film", src: `art/picker/${key}.webm?v=202612252156`, "aria-hidden": "true" }); Object.assign(film, { muted: true, playsInline: true }); film.addEventListener("playing", () => film.classList.add("on")); film.addEventListener("timeupdate", () => { if (film.currentTime > 7) film.classList.remove("on"); }); film.addEventListener("ended", () => { if (door.matches(":hover, :focus-visible")) { film.currentTime = 0; film.play().catch(() => {}); } }); door.querySelector("img").after(film); }
      film.play().catch(() => {});
    };
    const rest = () => { film?.classList.remove("on"); film?.pause(); };
    door.addEventListener("pointerenter", play); door.addEventListener("focus", play); door.addEventListener("pointerleave", rest); door.addEventListener("blur", rest);
    door.addEventListener("click", async () => {
      const all = doors.querySelectorAll("button"); all.forEach((b) => (b.disabled = true)); err.textContent = ""; door.classList.add("chosen");
      try { await app.setWorld(key); } catch (e) { all.forEach((b) => (b.disabled = false)); door.classList.remove("chosen"); err.textContent = friendlyError(e); }
    });
    doors.append(door);
  }
  root.append(el("main", { class: "pk", id: "app" },
    el("div", { class: "pk-head" }, el("h1", {}, changing ? "Choose a world" : "Choose your world"), el("p", {}, "Your practice and progress are the same in all of them, and you can switch any time."), err,
      changing && WORLDS[app.data?.world] && !WORLDS[app.data.world].hidden ? el("button", { class: "pk-keep", type: "button", onclick: () => enterWorld(app.data.world) }, "Keep my world") : null),
    doors));
}

// ------------------------------------------------------------------ entering a world

async function enterWorld(key) {
  const w = WORLDS[key] ?? WORLDS.space;
  app.worldModule?.leave?.(app);
  sound.stop();
  clear(root).append(el("p", { class: "muted", style: "padding:30px;text-align:center" }, "Loading your world…"));
  let mod;
  try { mod = (await w.load()).default; } catch (e) {
    console.error(e);
    clear(root).append(el("p", { class: "error", style: "padding:30px" }, "This world didn't load. Check your internet connection and try again."), el("button", { class: "btn", onclick: () => enterWorld(key) }, "Try again"));
    return;
  }
  app.world = key;
  app.worldModule = mod;
  await mod.enter(app, root);
  noPracticeNotice();
  // First sign-in (or a new placement from the teacher): go straight to the placement check, once per visit.
  if (app.data.arena?.open && !app.data.arena.open.started && !app._placementShown) { app._placementShown = true; return app.go("placement"); }
  app.go("home");
}

/** Real (non-test) students only get question sets a teacher has approved. If none are open yet, say so plainly. */
function noPracticeNotice() {
  document.querySelector(".no-practice")?.remove();
  if (app.data?.skills?.length) return;
  document.body.append(el("div", { class: "no-practice", role: "status" },
    el("strong", {}, "No practice is open yet."), " Your teacher needs to open the questions first. Check back soon!"));
}

async function start() {
  plainShell().append(el("p", { class: "muted" }, "Loading…"));
  try {
    app.data = await call("practice", { action: "home" });
  } catch (e) {
    if (e.code === "signed_out") return;
    const m = plainShell();
    m.append(el("p", { class: "error" }, friendlyError(e)), el("button", { class: "btn", onclick: start }, "Try again"));
    return;
  }
  app.data.world = MOVED[app.data.world] ?? app.data.world;
  if (!WORLDS[app.data.world] || WORLDS[app.data.world].hidden) return showWorldPicker(false);
  enterWorld(app.data.world);
}

if (currentSession()?.role === "student") start(); else showSignIn();
void activity;
