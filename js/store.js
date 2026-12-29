// Dades de la web. La còpia bona és a Supabase (cloud.js hi envia i en baixa els canvis); al navegador hi ha una
// còpia (localStorage) perquè la pàgina obri de seguida i funcioni sense connexió. S'exporten en el mateix JSON que l'app.
// Notes, tasques i esdeveniments segueixen l'esquema de l'app, versió 1. Les sessions de cos i el pes són només
// d'aquesta web i s'exporten en fitxers apart (web_workouts.json, web_body.json).

export const SCHEMA_VERSION = 1;
const PREFIX = "agent.cloud.";
// La web antiga (martifarranc.github.io/agent/) comparteix navegador i domini amb aquesta.
const OLD_PREFIX = "agent.web.";

// Mesures de la bàscula, a part del pes.
export const BODY_METRICS = [
  "bmi", "bodyFatPct", "fatMassKg", "subcutaneousFatPct", "visceralFat", "musclePct", "muscleMassKg", "skeletalMusclePct", "skeletalMuscleKg",
  "bonePct", "boneMassKg", "fatFreeMassKg", "waterPct", "waterMassKg", "proteinPct", "proteinMassKg", "metabolicAge", "bmrKcal",
];

// Conjunts d'esdeveniments: [valor a la base de dades, nom].
export const CALENDARS = [["festius", "Festius"], ["vacances", "Vacances"], ["aniversaris", "Aniversaris"]];

// Camps propis de cada col·lecció. Un camp que no hi sigui no s'exporta, perquè l'app llegeix en mode estricte.
export const COLLECTIONS = {
  notes: { app: true, file: "notes.json", fields: ["title", "body", "tags"] },
  tasks: { app: true, file: "tasks.json", fields: ["title", "details", "dueDate", "dueTime", "repeat", "remindMinutesBefore", "completedAt"] },
  events: { app: true, file: "events.json", fields: ["title", "start", "end", "timeZone", "allDay", "location", "details", "repeat", "calendar"] },
  workouts: { app: false, file: "web_workouts.json", fields: ["date", "title", "minutes", "exercises", "note"] },
  profile: { app: false, file: "web_profile.json", fields: ["birthDate", "sex", "heightCm"] },
  body: { app: false, file: "web_body.json", fields: ["date", "weightKg", "waistCm", ...BODY_METRICS, "note"] },
};
const COMMON = ["id", "createdAt", "updatedAt", "deletedAt"];

export const fieldsOf = (col) => [...COMMON, ...COLLECTIONS[col].fields];

const data = {};
// Canvis que encara no són al servidor: { "tasks/id": marca }. La marca canvia a cada edició, i així un
// element editat mentre s'enviava continua pendent.
let dirty = {};
const listeners = new Set();
let failure = () => {};
/** Avisa quan el navegador no deixa desar (ple o sense permís). */
export function onFailure(fn) { failure = fn; }

function read(col, prefix = PREFIX) {
  try {
    const raw = localStorage.getItem(prefix + col);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function write(col) {
  try { localStorage.setItem(PREFIX + col, JSON.stringify(data[col])); return true; }
  catch { failure(); return false; }
}

export function load() {
  for (const c of Object.keys(COLLECTIONS)) data[c] = read(c);
  try { dirty = JSON.parse(localStorage.getItem(PREFIX + "dirty")) || {}; } catch { dirty = {}; }
}
// Una altra pestanya ha canviat les dades: es rellegeixen perquè cap de les dues trepitgi l'altra.
window.addEventListener("storage", (e) => {
  if (e.key === null || (e.key.startsWith(PREFIX) && e.key !== PREFIX + "auth")) { load(); emit(); }
});
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { listeners.forEach((fn) => fn()); }

/* ---------- Pendents d'enviar i usuari ---------- */

let onDirtyFn = () => {};
export function onDirty(fn) { onDirtyFn = fn; }
function saveDirty() { try { localStorage.setItem(PREFIX + "dirty", JSON.stringify(dirty)); } catch { failure(); } }
function mark(col, ids) {
  for (const id of ids) dirty[`${col}/${id}`] = uuid();
  saveDirty();
  onDirtyFn();
}
export const pendingCount = () => Object.keys(dirty).length;
export const pendingOf = (col) => all(col).filter((x) => dirty[`${col}/${x.id}`]).map((item) => ({ item: { ...item }, mark: dirty[`${col}/${item.id}`] }));
export function markSent(col, changes) {
  for (const { item, mark: m } of changes) if (dirty[`${col}/${item.id}`] === m) delete dirty[`${col}/${item.id}`];
  saveDirty();
}

/** Substitueix la còpia local pel que hi ha al servidor, sense tocar els canvis pendents. */
export function applyRemote(remote) {
  let changed = false;
  for (const [col, items] of Object.entries(remote)) {
    const waiting = all(col).filter((x) => dirty[`${col}/${x.id}`]);
    const next = [...items.filter((x) => !dirty[`${col}/${x.id}`]), ...waiting].sort((a, b) => (a.id < b.id ? -1 : 1));
    if (JSON.stringify(next) === JSON.stringify(data[col])) continue;
    data[col] = next; write(col); changed = true;
  }
  if (changed) emit();
}

export const userId = () => { try { return localStorage.getItem(PREFIX + "user"); } catch { return null; } };
/** Entra un usuari (null per sortir). Si no és el mateix d'abans, la còpia local es buida. */
export function setUser(id) {
  const last = localStorage.getItem(PREFIX + "lastUser");
  if (!id || (last && last !== id)) clearLocal();
  if (id) { localStorage.setItem(PREFIX + "user", id); localStorage.setItem(PREFIX + "lastUser", id); }
  else { localStorage.removeItem(PREFIX + "user"); localStorage.removeItem(PREFIX + "lastUser"); }
  emit();
}
/** La sessió ha caducat: es demana entrar una altra vegada i es conserva la còpia local. */
export function expireUser() { localStorage.removeItem(PREFIX + "user"); emit(); }

/** Un sol cop per navegador, passa aquí el que hi hagi desat la web antiga. Retorna quants elements n'ha tret. */
export function adoptOldSite() {
  if (localStorage.getItem(PREFIX + "adopted")) return 0;
  let n = 0;
  for (const col of Object.keys(COLLECTIONS)) {
    const old = read(col, OLD_PREFIX).filter((x) => x && validId(x.id) && !x.deletedAt && !get(col, x.id)).map((x) => clean(col, x));
    if (!old.length) continue;
    data[col].push(...old); write(col); mark(col, old.map((x) => x.id));
    n += old.length;
  }
  localStorage.setItem(PREFIX + "adopted", nowIso());
  if (n) emit();
  return n;
}

export const isoSeconds = (v) => new Date(v).toISOString().replace(/\.\d{3}Z$/, "Z");
export const nowIso = () => isoSeconds(Date.now());
/** Hora d'un canvi, sempre posterior a la versió anterior encara que el rellotge d'aquest aparell vagi endarrerit. */
const changeTime = (prev) => (prev && prev >= nowIso() ? isoSeconds(Date.parse(prev) + 1000) : nowIso());
const validId = (id) => typeof id === "string" && /^[\w-]+$/.test(id);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); }));

export const all = (col) => data[col] || [];
export const list = (col) => all(col).filter((x) => !x.deletedAt);
export const get = (col, id) => all(col).find((x) => x.id === id);

/** Crea o actualitza. Retorna false si no s'ha pogut desar al navegador. */
export function save(col, item) {
  const arr = data[col];
  const i = arr.findIndex((x) => x.id === item.id);
  const now = changeTime(arr[i]?.updatedAt);
  const next = i >= 0 ? { ...arr[i], ...item, updatedAt: now } : { ...item, id: item.id || uuid(), createdAt: now, updatedAt: now };
  if (i >= 0) arr[i] = next; else arr.push(next);
  const ok = write(col);
  mark(col, [next.id]);
  emit();
  return ok;
}

/** Esborrat lògic: l'element es queda amb deletedAt, com a l'app, perquè una sincronització no el ressusciti. */
export function remove(col, id) {
  const it = get(col, id);
  if (!it) return;
  const now = changeTime(it.updatedAt);
  it.deletedAt = now; it.updatedAt = now;
  write(col); mark(col, [id]); emit();
}

/** Desfà un esborrat. */
export const restore = (col, id) => save(col, { id, deletedAt: undefined });

/** Buida la còpia d'aquest navegador, amb els pendents inclosos. El servidor no es toca. */
export function clearLocal() {
  for (const c of Object.keys(COLLECTIONS)) { data[c] = []; try { localStorage.removeItem(PREFIX + c); } catch { /* sense accés */ } }
  dirty = {}; saveDirty();
  emit();
}

const empty = (v) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

const cleanExercises = (list) => (Array.isArray(list) ? list : []).filter((x) => x && x.name).map((x) => {
  const out = { name: String(x.name) };
  for (const k of ["sets", "reps", "kg"]) if (!empty(x[k]) && Number.isFinite(Number(x[k]))) out[k] = Number(x[k]);
  return out;
});

/** Element net: només camps de l'esquema, sense buits ni valors per defecte. */
export function clean(col, it) {
  const keep = fieldsOf(col);
  const out = {};
  for (const k of keep) {
    const v = it[k];
    if (empty(v)) continue;
    if (k === "repeat" && v === "NONE") continue;
    if (k === "allDay" && v === false) continue;
    if (k === "calendar" && !CALENDARS.some(([id]) => id === v)) continue;
    out[k] = k === "exercises" ? cleanExercises(v) : v;
  }
  return out;
}

/** Fitxers que entén l'app. En rebutja tota la còpia si n'hi troba algun de desconegut. */
export const appFiles = () => Object.entries(COLLECTIONS).filter(([, d]) => d.app).map(([c, d]) => ({ name: d.file, text: JSON.stringify(exportFile(c), null, 2) }));

/** Un esdeveniment tal com l'entén l'app, que rebutja «calendar» i «YEARLY». Els dos només van a la còpia de tot. */
function forApp({ calendar, ...e }) {
  if (e.repeat === "YEARLY") delete e.repeat;
  return e;
}
/** El contrari: si un fitxer de l'app porta un esdeveniment que ja hi és, conserva el que l'app no pot dir. */
function keepWebOnly(item, mine) {
  if (mine.calendar && !item.calendar) item.calendar = mine.calendar;
  if (mine.repeat === "YEARLY" && !item.repeat) item.repeat = "YEARLY";
}

/** Fitxer solt d'una col·lecció, en el format de l'app si és una de les seves. */
export function exportFile(col) {
  const file = exportCollection(col);
  return col === "events" ? { ...file, items: file.items.map(forApp) } : file;
}

/** Contingut complet d'una col·lecció, ordenat per id perquè els diffs siguin petits. */
export function exportCollection(col) {
  const items = all(col).map((x) => clean(col, x)).sort((a, b) => (a.id < b.id ? -1 : 1));
  return { schemaVersion: SCHEMA_VERSION, collection: col, items };
}

export function exportBundle() {
  const collections = {};
  for (const c of Object.keys(COLLECTIONS)) collections[c] = exportCollection(c);
  return { agentWebBundle: 1, exportedAt: nowIso(), collections };
}

/** Fusiona un fitxer d'una col·lecció: per cada id guanya l'element amb updatedAt més recent. */
function mergeCollection(col, file, report, fromBundle = false) {
  if (!COLLECTIONS[col]) { report.skipped.push(`${col}: col·lecció desconeguda`); return; }
  if (file.schemaVersion !== SCHEMA_VERSION) { report.skipped.push(`${col}: versió d'esquema ${file.schemaVersion}, aquesta web només entén la ${SCHEMA_VERSION}`); return; }
  if (!Array.isArray(file.items)) { report.skipped.push(`${col}: no té llista d'elements`); return; }
  const ids = new Set();
  for (const it of file.items) {
    if (!it || !validId(it.id)) { report.skipped.push(`${col}: element sense un id vàlid`); return; }
    if (ids.has(it.id)) { report.skipped.push(`${col}: id repetit ${it.id}`); return; }
    ids.add(it.id);
  }
  const changed = [];
  for (const it of file.items) {
    const mine = get(col, it.id);
    const item = clean(col, it);
    if (!item.createdAt) item.createdAt = nowIso();
    if (!item.updatedAt) item.updatedAt = item.createdAt;
    if (mine && col === "events" && !fromBundle) keepWebOnly(item, mine);
    if (!mine) { data[col].push(item); changed.push(item.id); report.added++; }
    else if (String(item.updatedAt) > String(mine.updatedAt || "")) { data[col][data[col].indexOf(mine)] = item; changed.push(item.id); report.updated++; }
  }
  write(col);
  if (changed.length) mark(col, changed);
}

/** Importa el text d'un fitxer JSON (una col·lecció o un paquet). */
export function importText(text) {
  const report = { added: 0, updated: 0, skipped: [] };
  let json;
  try { json = JSON.parse(text); } catch { report.skipped.push("No és un JSON vàlid"); return report; }
  if (json && json.agentWebBundle === 1 && json.collections) {
    for (const [col, f] of Object.entries(json.collections)) mergeCollection(col, f, report, true);
  } else if (json && typeof json.collection === "string") {
    mergeCollection(json.collection, json, report);
  } else report.skipped.push("No s'ha reconegut el format");
  emit();
  return report;
}
