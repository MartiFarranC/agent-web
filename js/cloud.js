// Sessió i sincronització amb Supabase. Les vistes només parlen amb store.js: aquí s'envien els canvis
// pendents i es baixa el que hi ha al servidor.
import * as store from "./store.js";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const { createClient } = globalThis.supabase;
// Clau de sessió pròpia: altres webs del mateix domini fan servir el mateix projecte.
const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: "agent.cloud.auth", detectSessionInUrl: false } });

const TABLES = { notes: "agent_notes", tasks: "agent_tasks", events: "agent_events", workouts: "agent_workouts", body: "agent_body", profile: "agent_profile" };
const RENAMED = { events: { start: "starts_at", end: "ends_at" }, workouts: { date: "day" }, body: { date: "day" } };
const INSTANTS = ["createdAt", "updatedAt", "deletedAt", "completedAt"];
const PAGE = 1000, BATCH = 200, EVERY = 60_000;

const column = (col, field) => RENAMED[col]?.[field] || field.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());

function toRow(col, item) {
  const row = {};
  for (const f of store.fieldsOf(col)) row[column(col, f)] = item[f] ?? null;
  if ("repeat" in row) row.repeat ||= "NONE";
  if ("all_day" in row) row.all_day = !!row.all_day;
  return row;
}
function fromRow(col, row) {
  const item = {};
  for (const f of store.fieldsOf(col)) {
    let v = row[column(col, f)];
    if (v === null || v === undefined) continue;
    if (INSTANTS.includes(f)) v = store.isoSeconds(v);
    else if (f === "dueTime") v = v.slice(0, 5);
    else if (f === "start" || f === "end") v = v.slice(0, 16);
    item[f] = v;
  }
  return store.clean(col, item);
}

/* ---------- Estat ---------- */

/** state: "idle" | "syncing" | "ok" | "offline" | "error" */
let status = { state: "idle", at: null, message: "" };
const watchers = new Set();
export const getStatus = () => status;
export function onStatus(fn) { watchers.add(fn); }
function setStatus(next) { status = { ...status, ...next }; watchers.forEach((fn) => fn(status)); }

const isNetwork = (e) => !navigator.onLine || e?.name === "AuthRetryableFetchError" || /fetch|network|load failed/i.test(e?.message || "");

/* ---------- Sincronització ---------- */

async function send(col, changes) {
  const { error, status: http } = await db.from(TABLES[col]).upsert(changes.map((c) => toRow(col, c.item)), { onConflict: "id" });
  if (!error) { store.markSent(col, changes); return null; }
  // Un element que la base de dades rebutja no ha d'aturar els altres.
  if (http === 400 || http === 409) {
    if (changes.length === 1) return error;
    let last = null;
    for (const c of changes) last = (await send(col, [c])) || last;
    return last;
  }
  throw error;
}

async function push() {
  let rejected = null;
  for (const col of Object.keys(TABLES)) {
    const changes = store.pendingOf(col);
    for (let i = 0; i < changes.length; i += BATCH) rejected = (await send(col, changes.slice(i, i + BATCH))) || rejected;
  }
  return rejected;
}

async function fetchAll(col) {
  const rows = [];
  for (;;) {
    const { data, error } = await db.from(TABLES[col]).select("*").order("id").range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows.map((r) => fromRow(col, r));
  }
}

let running = null, again = false, timer;

async function run() {
  const user = store.userId();
  if (!user) return;
  setStatus({ state: "syncing" });
  try {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    if (!data.session) { store.expireUser(); setStatus({ state: "idle", message: "" }); return; }
    const rejected = await push();
    const cols = Object.keys(TABLES);
    const remote = await Promise.all(cols.map(fetchAll));
    if (store.userId() !== user) return;
    store.applyRemote(Object.fromEntries(cols.map((c, i) => [c, remote[i]])));
    if (store.adoptOldSite()) again = true;
    if (rejected) setStatus({ state: "error", at: new Date(), message: `La base de dades ha rebutjat un canvi: ${rejected.message}` });
    else setStatus({ state: "ok", at: new Date(), message: "" });
  } catch (e) {
    if (isNetwork(e)) setStatus({ state: "offline", message: "" });
    else setStatus({ state: "error", message: e.message || String(e) });
  }
}

/** Envia i baixa. Si ja n'hi ha una en marxa, en fa una altra en acabar perquè no quedi cap canvi fora. */
export function sync() {
  clearTimeout(timer);
  if (running) { again = true; return running; }
  running = (async () => {
    do { again = false; await run(); } while (again && store.userId());
  })().finally(() => { running = null; });
  return running;
}

store.onDirty(() => { clearTimeout(timer); timer = setTimeout(sync, 400); });
const ifVisible = () => { if (document.visibilityState === "visible" && store.userId()) sync(); };
document.addEventListener("visibilitychange", ifVisible);
window.addEventListener("focus", ifVisible);
window.addEventListener("online", ifVisible);
window.addEventListener("offline", () => setStatus({ state: "offline", message: "" }));
setInterval(ifVisible, EVERY);

/** Esborra-ho tot, també del servidor. Llança un error si no es pot. */
export async function wipe() {
  if (running) await running;
  for (const table of Object.values(TABLES)) {
    const { error } = await db.from(table).delete().not("id", "is", null);
    if (error) throw error;
  }
  store.clearLocal();
}

/* ---------- Sessió ---------- */

/** Retorna un text d'error, o null si ha entrat. */
export async function signIn(email, password) {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) {
    if (isNetwork(error)) return "No s'ha pogut connectar. Comprova la connexió i torna-ho a provar.";
    if (error.code === "invalid_credentials") return "El correu o la contrasenya no són correctes.";
    if (error.status === 429) return "Massa intents seguits. Espera uns minuts.";
    return error.message;
  }
  store.setUser(data.user.id);
  sync();
  return null;
}

/** Tanca la sessió només aquí i treu la còpia local. Retorna quants canvis es perdrien si no es força. */
export async function signOut(force = false) {
  if (!force) {
    await sync();
    const left = store.pendingCount();
    if (left) return left;
  }
  store.setUser(null);
  await db.auth.signOut({ scope: "local" });
  setStatus({ state: "idle", at: null, message: "" });
  return 0;
}

// Si el servidor invalida la sessió es torna a demanar la contrasenya, però els canvis pendents es conserven.
db.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT" && store.userId()) store.expireUser(); });
