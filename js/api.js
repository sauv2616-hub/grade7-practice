// Talks to the server functions. Keeps the sign-in in this browser tab only (sessionStorage),
// refreshes it before it expires, and signs out after 15 minutes with no activity.
import { ANON_KEY, IDLE_MINUTES, REGION, SUPABASE_URL } from "./config.js?v=202612252156";

const KEY = "g7p.session";
let session = load();
let idleTimer = null;
let onSignedOut = () => {};

function load() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch { return null; }
}
function save(s) {
  session = s;
  if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY);
}

export function currentSession() { return session; }
export function setSignedOutHandler(fn) { onSignedOut = fn; }

export function storeSession(data, role) {
  const expiresAt = data.expires_at ? data.expires_at * 1000 : Date.now() + (data.expires_in || 900) * 1000;
  save({ access: data.access_token, refresh: data.refresh_token, expiresAt, role, lastActive: Date.now() });
  armIdle();
}

async function refreshIfNeeded() {
  if (!session) return;
  if (session.expiresAt - Date.now() > 90_000) return;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: session.refresh }),
  });
  if (!res.ok) { signedOut(); throw new ApiError(401, "signed_out"); }
  const d = await res.json();
  storeSession(d, session.role);
}

export class ApiError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}

/** Calls a server function. Everything is POST with a JSON body. */
export async function call(fn, body = {}, { auth = true, raw = false } = {}) {
  if (auth) await refreshIfNeeded();
  const headers = { "Content-Type": "application/json", apikey: ANON_KEY, "x-region": REGION };
  headers.Authorization = `Bearer ${auth && session ? session.access : ANON_KEY}`;
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, { method: "POST", headers, body: JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "offline", "Can't reach the server. Check your internet connection and try again.");
  }
  if (raw && res.ok) return res;
  let data = null;
  try { data = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) {
    if (res.status === 401 && auth && data?.error === "signed_out") signedOut();
    throw new ApiError(res.status, data?.error || "error", data?.message);
  }
  return data;
}

/** Teacher sign-in uses the normal email + password sign-in. */
export async function passwordSignIn(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, d.error_code || "bad_login", "That email and password don't match.");
  storeSession(d, "teacher");
  return d;
}

/** Direct read through the database rules (used by teacher screens for simple lists). */
export async function rest(path) {
  await refreshIfNeeded();
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: ANON_KEY, Authorization: `Bearer ${session?.access}` } });
  if (!res.ok) throw new ApiError(res.status, "error");
  return res.json();
}

export async function signOut() {
  const s = session;
  save(null);
  clearTimeout(idleTimer);
  if (s?.role === "student") {
    try {
      await fetch(`${SUPABASE_URL}/functions/v1/auth`, {
        method: "POST", headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: `Bearer ${s.access}`, "x-region": REGION },
        body: JSON.stringify({ action: "logout" }),
      });
    } catch { /* offline: the server also times out idle sessions */ }
  } else if (s) {
    try {
      await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: "POST", headers: { apikey: ANON_KEY, Authorization: `Bearer ${s.access}` } });
    } catch { /* ignore */ }
  }
}

function signedOut() {
  save(null);
  clearTimeout(idleTimer);
  onSignedOut();
}

// ------------------------------------------------------------------ inactivity

function armIdle() {
  clearTimeout(idleTimer);
  if (!session) return;
  const left = session.lastActive + IDLE_MINUTES * 60_000 - Date.now();
  idleTimer = setTimeout(async () => {
    await signOut();
    onSignedOut("idle");
  }, Math.max(1000, left));
}

let lastPing = 0;
let pendingInput = false;
/** Call on any user input. Keeps the session alive and lets the server count active time. */
export function activity() {
  if (!session) return;
  session.lastActive = Date.now();
  save(session);
  armIdle();
  pendingInput = true;
}
// While the student is typing or dragging on one question, send a small heartbeat every 30 s.
setInterval(() => {
  if (!session || session.role !== "student" || !pendingInput) return;
  if (Date.now() - lastPing < 30_000) return;
  pendingInput = false;
  lastPing = Date.now();
  call("practice", { action: "ping", ...(globalThis.__g7playing?.() ? { playing: true } : {}) }).catch(() => {});
}, 5000);

for (const ev of ["pointerdown", "keydown", "touchstart", "input", "wheel"]) {
  addEventListener(ev, activity, { passive: true, capture: true });
}
if (session) {
  if (Date.now() - session.lastActive > IDLE_MINUTES * 60_000) { save(null); } else armIdle();
}
