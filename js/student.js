// Student app: sign in, choose a world, then everything happens inside that world.
// Three worlds (Deep Space, Explorer's Field Journal, Adventure Map) present exactly the same learning:
// the same questions, help, ladder, rewards, battles and class goal. Only the look and movement differ.
// Students never see a grade, level, score, percent, rank or count.
import { activity, call, currentSession, setSignedOutHandler, signOut, storeSession } from "./api.js";
import { clear, el } from "./dom.js";
import { friendlyError, runBattle, runPlacement, runRound } from "./worlds/flows.js";
import { getPrefs, setPref, sound } from "./worlds/core.js";
import { artImg } from "./worlds/art.js";

const root = document.getElementById("root");
const WORLDS = {
  space: { name: "Deep Space", line: "Command your own ship across a vast galaxy.", load: () => import("./worlds/space.js") },
  journal: { name: "Explorer's Field Journal", line: "Fill a naturalist's journal with your discoveries.", load: () => import("./worlds/journal.js") },
  map: { name: "Adventure Map", line: "Chart a forgotten realm, one quest at a time.", load: () => import("./worlds/map.js") },
};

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
      case "battle": return runBattle(app, arg);
      case "rewards": return W.rewards(app);
      case "goal": return W.goal(app);
      case "me": return W.me(app);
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

setSignedOutHandler((why) => {
  sound.stop();
  app.worldModule?.leave?.(app);
  app.worldModule = null; app.world = null;
  showSignIn(why === "idle" ? "You were signed out after 15 minutes without activity. Sign in again to keep going." : "Please sign in again.");
});

// ------------------------------------------------------------------ sign in (before a world is chosen)

function plainShell() {
  document.body.className = "plain";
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
    if (!/^\d{1,3}$/.test(n) || +n < 1 || +n > 120) { err.textContent = "Type your ID number (1 to 120)."; id.focus(); return; }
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
  main.append(form);
  id.focus();
}

// ------------------------------------------------------------------ choosing a world

function worldPreview(key) {
  // Small drawings so each choice already looks like its world.
  const stars = Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 73) % 300}" cy="${(i * 37) % 160}" r="${i % 5 === 0 ? 1.2 : 0.6}" fill="#fff" opacity="${0.4 + (i % 3) * 0.2}"/>`).join("");
  const art = {
    space: `<svg viewBox="0 0 300 160" aria-hidden="true"><defs><radialGradient id="pv-p" cx=".35" cy=".35"><stop offset="0" stop-color="#8fd3ff"/><stop offset=".55" stop-color="#2459b8"/><stop offset="1" stop-color="#0a1633"/></radialGradient><radialGradient id="pv-n" cx=".5" cy=".5"><stop offset="0" stop-color="#d0368a" stop-opacity=".55"/><stop offset="1" stop-color="#d0368a" stop-opacity="0"/></radialGradient></defs><rect width="300" height="160" fill="#04060f"/><ellipse cx="230" cy="40" rx="90" ry="50" fill="url(#pv-n)"/>${stars}<circle cx="110" cy="100" r="58" fill="url(#pv-p)"/><ellipse cx="110" cy="100" rx="95" ry="16" fill="none" stroke="#9cc7ff" stroke-opacity=".55" stroke-width="3" transform="rotate(-14 110 100)"/><path d="M232 112l26 -6-26-6-8 6z" fill="#cfd8e6"/><circle cx="222" cy="106" r="3" fill="#3ff2ff"/></svg>`,
    journal: `<svg viewBox="0 0 300 160" aria-hidden="true"><rect width="300" height="160" fill="#5a3b24"/><rect x="22" y="14" width="256" height="134" rx="6" fill="#3d2616"/><rect x="30" y="18" width="118" height="124" fill="#f1e7cc"/><rect x="152" y="18" width="118" height="124" fill="#efe3c4"/><path d="M150 18v124" stroke="#c9b68e" stroke-width="3"/><g fill="none" stroke="#2b2118" stroke-width="1.2"><path d="M60 110c10-30 30-50 60-60M70 98c-8-6-14-4-18 0M80 86c-8-8-16-6-20-2M92 74c-6-8-14-8-18-4M104 64c-4-8-12-10-16-6"/><path d="M200 60c18-20 44-10 40 14-4 22-34 30-46 14-10-14 4-30 20-26 12 4 12 18 2 20"/></g><path d="M205 60c18-20 44-10 40 14" fill="none" stroke="#b18b4b" stroke-width="5" opacity=".35"/><text x="168" y="120" font-family="Georgia,serif" font-style="italic" font-size="11" fill="#2b2118">Nautilus</text><rect x="44" y="118" width="64" height="16" fill="#8e3b2a" opacity=".85" transform="rotate(-4 76 126)"/><text x="52" y="130" font-family="Georgia,serif" font-size="9" fill="#f1e7cc" transform="rotate(-4 76 126)">SET OUT</text></svg>`,
    map: `<svg viewBox="0 0 300 160" aria-hidden="true"><rect width="300" height="160" fill="#e9dcb8"/><path d="M30 40c30-26 90-30 130-16s90 4 110 30-6 70-40 84-100 10-140 0S4 70 30 40z" fill="#efe4c4" stroke="#3b2816" stroke-width="1.4"/><g fill="#efe4c4" stroke="#3b2816" stroke-width="1.1">${[[150, 70], [166, 66], [182, 72], [198, 66]].map(([x, y]) => `<path d="M${x - 11} ${y + 12}L${x} ${y - 10}L${x + 11} ${y + 12}"/>`).join("")}</g><g fill="#66753c" stroke="#3b2816" stroke-width=".6">${[[60, 80], [70, 86], [80, 78], [66, 94], [88, 90], [76, 100]].map(([x, y]) => `<path d="M${x} ${y - 8}l5 10h-10z"/>`).join("")}</g><path d="M40 120c30-10 50 6 80 -4s60 8 90-2" fill="none" stroke="#3d6478" stroke-width="2"/><g transform="translate(230 110)"><path d="M-8 12v-18h16v18" fill="#efe4c4" stroke="#3b2816"/><path d="M-10 -6l10-10 10 10" fill="#8e2f1f" stroke="#3b2816"/></g><path d="M120 120 L150 100 L190 90" fill="none" stroke="#8e2f1f" stroke-dasharray="3 4" stroke-width="1.5"/><text x="150" y="30" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="13" fill="#3b2816">The Forgotten Realm</text></svg>`,
  };
  return art[key];
}

function showWorldPicker(changing) {
  const main = plainShell();
  document.body.className = "plain picker";
  const h = el("div", { class: "picker-head" },
    el("h1", {}, changing ? "Choose a world" : "Choose your world"),
    el("p", { class: "muted" }, "Your practice is the same in every world. Pick the one you like best. You can change it any time."));
  const grid = el("div", { class: "picker-grid" });
  for (const [key, w] of Object.entries(WORLDS)) {
    const card = el("button", { class: `picker-card pk-${key}`, type: "button", "aria-label": `${w.name}. ${w.line}` });
    const art = el("div", { class: "picker-art" });
    const painted = artImg(`picker.${key}`, { cls: "picker-img", fallback: () => { art.innerHTML = worldPreview(key); return null; } });
    if (painted) art.append(painted); else art.innerHTML = worldPreview(key);
    card.append(art, el("div", { class: "picker-text" }, el("strong", {}, w.name), el("span", {}, w.line)));
    if (app.data?.world === key) card.append(el("span", { class: "picker-current" }, "Your world now"));
    card.addEventListener("click", async () => {
      grid.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try { await app.setWorld(key); } catch (e) {
        grid.querySelectorAll("button").forEach((b) => (b.disabled = false));
        main.append(el("p", { class: "error" }, friendlyError(e)));
      }
    });
    grid.append(card);
  }
  main.append(h, grid);
  if (changing && app.data?.world) main.append(el("p", { style: "text-align:center" }, el("button", { class: "btn ghost", type: "button", onclick: () => enterWorld(app.data.world) }, "Keep my world")));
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
  if (!app.data.world) return showWorldPicker(false);
  enterWorld(app.data.world);
}

if (currentSession()?.role === "student") start(); else showSignIn();
void activity;
