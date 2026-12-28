// Ajudes comunes: text segur, dates en català i diàlegs.

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const ZONE = "Europe/Madrid";
export const MONTHS = ["gener", "febrer", "març", "abril", "maig", "juny", "juliol", "agost", "setembre", "octubre", "novembre", "desembre"];
export const DOW = ["dl", "dt", "dc", "dj", "dv", "ds", "dg"];
export const DAYS = ["diumenge", "dilluns", "dimarts", "dimecres", "dijous", "divendres", "dissabte"];

const p2 = (n) => String(n).padStart(2, "0");
/** Data local com a AAAA-MM-DD. */
export const ymd = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const today = () => ymd(new Date());
export const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
/** Dia de la setmana amb dilluns = 0. */
export const dowMon = (s) => (parseYmd(s).getDay() + 6) % 7;
export const mondayOf = (s) => addDays(s, -dowMon(s));
export const diffDays = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);

export function prettyDate(s, withYear = false) {
  if (!s) return "";
  const d = parseYmd(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}.${withYear ? " " + d.getFullYear() : ""}`;
}
export function relDate(s) {
  const n = diffDays(today(), s);
  if (n === 0) return "avui";
  if (n === 1) return "demà";
  if (n === -1) return "ahir";
  if (n > 1 && n < 7) return DAYS[parseYmd(s).getDay()];
  return prettyDate(s, parseYmd(s).getFullYear() !== new Date().getFullYear());
}
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function num(v) {
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

let toastTimer;
/** Avís breu a baix. Amb undo hi surt «Desfés» i dura més; s'atura mentre el ratolí o el focus hi són. */
export function toast(msg, undo) {
  const t = $("#toast");
  t.textContent = msg;
  const hide = () => { clearTimeout(toastTimer); t.classList.remove("show"); $("button", t)?.remove(); };
  if (undo) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = "Desfés";
    b.onclick = () => { hide(); undo(); };
    t.append(b);
  }
  t.classList.add("show");
  const wait = () => { clearTimeout(toastTimer); toastTimer = setTimeout(hide, undo ? 8000 : 4000); };
  t.onpointerenter = t.onfocusin = () => clearTimeout(toastTimer);
  t.onpointerleave = t.onfocusout = wait;
  wait();
}

/* ---------- Moviment ---------- */

export const EASE = "cubic-bezier(.2, .8, .2, 1)";
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const move = (node, frames, opts = {}) => (still() || !node ? null : node.animate(frames, { duration: 240, easing: EASE, fill: "backwards", ...opts }));

/** Repinta i porta cada element amb data-key del lloc on era al nou. Els que no hi eren apareixen. */
export function repaint(el, paint) {
  const spots = () => new Map($$("[data-key]", el).map((n) => [n.dataset.key, n]));
  const before = new Map([...spots()].map(([k, n]) => [k, n.getBoundingClientRect()]).filter(([, r]) => r.width));
  paint();
  if (still()) return;
  for (const [k, n] of spots()) {
    const old = before.get(k);
    if (n.hidden) continue;
    if (!old) { move(n, [{ opacity: 0.4, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }]); continue; }
    const now = n.getBoundingClientRect();
    if (!now.width) continue;
    const dx = old.left - now.left, dy = old.top - now.top;
    if (dx || dy) move(n, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }]);
  }
}

/* ---------- Una pantalla per secció ---------- */

// A l'ordinador cap secció no fa baixar la pàgina: el que no hi cap passa a la pàgina següent.
// Si la finestra és molt baixa o la lletra molt gran, torna a ser una pàgina normal.
const rootRem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
export const isFit = () => document.documentElement.classList.contains("fit");
export function checkFit() {
  document.documentElement.classList.toggle("fit", innerWidth > 860 && innerHeight >= 28 * rootRem());
}

const pages = new Map();
const ARROW = { "-1": "M21 12H4M11 5l-7 7 7 7", 1: "M3 12h17M13 5l7 7-7 7" };

/**
 * Reparteix en pàgines els elements de cada [data-fit]. S'ha de cridar al final de cada render.
 * Amb data-trim no hi ha pàgines: només es veuen els que hi caben.
 */
export function layout(el) {
  if (!isFit()) return;
  el.classList.remove("tall");
  for (const box of $$("[data-fit]", el)) paginate(box);
  // Per si encara no hi cap: val més poder baixar que perdre res.
  el.classList.toggle("tall", el.scrollHeight > el.clientHeight + 1);
}

function paginate(box) {
  const items = [...box.children], key = box.dataset.fit;
  if (!items.length) return;
  const measure = () => items.map((n) => ({ top: n.offsetTop, end: n.offsetTop + n.offsetHeight }));
  const room = () => box.clientHeight + 1;
  const fits = () => { const all = measure(); return Math.max(...all.map((s) => s.end)) - all[0].top <= room(); };
  if (fits()) return;
  // Abans de fer pàgines, s'ensenya menys text de cada element (.dense).
  box.classList.add("dense");
  if (fits()) return;
  let pager = null;
  if (box.dataset.trim === undefined) {
    pager = document.createElement("div");
    pager.className = "pager"; pager.setAttribute("role", "group"); pager.setAttribute("aria-label", "Pàgines");
    pager.innerHTML = [-1, 1].map((n) => `<button type="button" data-page="${key}${n}" aria-label="${n < 0 ? "Pàgina anterior" : "Pàgina següent"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARROW[n]}"/></svg></button>`).join('<span role="status"></span>');
    box.after(pager);
  }
  const spots = measure(), starts = [0];
  spots.forEach((s, i) => {
    const first = spots.findIndex((x) => x.top === s.top), from = starts[starts.length - 1];
    if (s.end - spots[from].top > room() && first > from) starts.push(first);
  });
  const show = (n) => {
    const at = Math.max(0, Math.min(n, starts.length - 1));
    items.forEach((x, i) => { x.hidden = i < starts[at] || i >= (starts[at + 1] ?? items.length); });
    if (!pager) return;
    pages.set(key, at);
    $("span", pager).textContent = `${at + 1} / ${starts.length}`;
    // aria-disabled i no disabled: en arribar a l'última pàgina no s'ha de perdre el focus.
    const [prev, next] = $$("button", pager);
    prev.setAttribute("aria-disabled", at === 0); next.setAttribute("aria-disabled", at === starts.length - 1);
  };
  show(pager ? pages.get(key) || 0 : 0);
  if (pager) $$("button", pager).forEach((b, i) => {
    b.onclick = () => {
      if (b.getAttribute("aria-disabled") === "true") return;
      const dir = i ? 1 : -1;
      show(pages.get(key) + dir);
      items.filter((x) => !x.hidden).forEach((x, j) => move(x, [{ transform: `translateX(${dir * 32}px)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], { delay: Math.min(j, 8) * 20 }));
    };
  });
}

/** Parts d'una secció, com pestanyes. parts = [[id, nom]] */
export const partsHtml = (parts, on, label) => `<div class="chips filters parts" role="group" aria-label="${label}">${parts.map(([id, name]) => `<button type="button" class="chip${id === on ? " on" : ""}" aria-pressed="${id === on}" data-part="${id}">${name}</button>`).join("")}</div>`;

/* ---------- Diàlegs ---------- */

// Cada diàleg afegeix una entrada a l'historial perquè «Enrere» el tanqui en lloc de canviar de pestanya.
let opened = null, entry = false;
function pushEntry() { if (!entry) { entry = true; history.pushState({ dialog: true }, ""); } }
window.addEventListener("popstate", () => {
  if (!entry) return;
  entry = false;
  opened?.leave();
});

/**
 * Posa el diàleg a la pàgina i en retorna la funció per tancar-lo.
 * blocked() diu si tancar-lo ara faria perdre feina; en aquest cas no es tanca.
 */
function mountDialog(dlg, blocked = () => false) {
  const from = document.activeElement;
  const key = from?.closest?.("#view") && focusKey(from);
  document.body.appendChild(dlg);
  const close = () => {
    if (opened?.dlg !== dlg) return;
    opened = null;
    dlg.close(); dlg.remove();
    // La pàgina es pot haver repintat: es torna el focus a l'element equivalent.
    if (from?.isConnected) from.focus({ preventScroll: true }); else if (key) refocus(key);
    // Si s'obre un altre diàleg tot seguit, aprofita la mateixa entrada.
    setTimeout(() => { if (!opened && entry) { entry = false; history.back(); } });
  };
  const leave = () => { if (blocked()) pushEntry(); else close(); };
  opened = { dlg, leave };
  $("[data-cancel]", dlg).onclick = leave;
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); leave(); });
  // Només tanca si el clic comença a fora: seleccionar text i deixar anar fora no ha de perdre el que s'ha escrit.
  let outside = false;
  dlg.addEventListener("pointerdown", (e) => { outside = e.target === dlg; });
  dlg.addEventListener("click", (e) => { if (outside && e.target === dlg) leave(); });
  const title = $("h2", dlg);
  title.id = "dlg-title"; title.tabIndex = -1;
  dlg.setAttribute("aria-labelledby", title.id);
  pushEntry();
  dlg.showModal();
  title.focus();
  return close;
}

/** Diàleg només de lectura. onClick(event, close) rep els clics de dins. */
export function openPanel({ title, html, onClick }) {
  const dlg = document.createElement("dialog");
  dlg.innerHTML = `<div class="panel"><h2>${esc(title)}</h2>${html}<div class="acts"><button type="button" class="btn" data-cancel>Tanca</button></div></div>`;
  const close = mountDialog(dlg);
  if (onClick) $(".panel", dlg).addEventListener("click", (e) => onClick(e, close));
}

/** Pregunta abans d'una acció que no es pot desfer. El botó diu què farà. */
export function ask({ title, text, action, onYes }) {
  const dlg = document.createElement("dialog");
  dlg.innerHTML = `<div class="panel"><h2>${esc(title)}</h2><p class="mut">${esc(text)}</p><div class="acts">
    <button type="button" class="btn" data-cancel>Cancel·la</button><button type="button" class="btn dng full" data-yes>${esc(action)}</button></div></div>`;
  const close = mountDialog(dlg);
  $("[data-yes]", dlg).onclick = () => { close(); onYes(); };
}

/** Marca un camp amb un error i el text a sota, o el treu si no hi ha text. */
function fieldError(input, text) {
  const label = input.closest("label");
  $(".err", label)?.remove();
  input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby");
  if (!text) return;
  const p = document.createElement("span");
  p.className = "err"; p.id = `err-${input.name}`; p.textContent = text;
  label.append(p);
  input.setAttribute("aria-invalid", "true"); input.setAttribute("aria-describedby", p.id);
}
/** Mostra un error de formulari { field, text } al costat del camp i hi porta el focus. */
export function showError(form, { field, text }) {
  const input = form.elements[field];
  for (let d = input.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
  fieldError(input, text);
  input.focus();
  input.addEventListener("input", () => fieldError(input), { once: true });
}
export const clearErrors = (form) => $$("[aria-invalid]", form).forEach((i) => fieldError(i));

/** Diàleg modal amb un formulari. onSubmit retorna un error { field, text } o res. */
export function openForm({ title, html, submitLabel = "Desa", onDelete, onSubmit, onOpen }) {
  const dlg = document.createElement("dialog");
  dlg.innerHTML = `<form method="dialog" novalidate>
    <h2>${esc(title)}</h2>
    ${html}
    <div class="acts">
      ${onDelete ? '<button type="button" class="btn dng sp" data-del>Esborra</button>' : ""}
      <button type="button" class="btn" data-cancel>Cancel·la</button>
      <button type="submit" class="btn pri">${esc(submitLabel)}</button>
    </div>
    <div class="acts" data-unsaved role="alert" hidden></div></form>`;
  const form = $("form", dlg);
  const state = () => JSON.stringify([...new FormData(form)]);
  let initial;
  const [acts, unsaved] = $$(".acts", dlg);
  const close = mountDialog(dlg, () => {
    if (state() === initial) return false;
    acts.hidden = true; unsaved.hidden = false;
    unsaved.innerHTML = `<span class="sp">Hi ha canvis sense desar.</span><button type="button" class="btn dng" data-drop>Descarta'ls</button><button type="button" class="btn" data-keep>Continua editant</button>`;
    $("[data-drop]", dlg).onclick = close;
    $("[data-keep]", dlg).onclick = () => { acts.hidden = false; unsaved.hidden = true; $("input, textarea", form).focus(); };
    $("[data-keep]", dlg).focus();
    return true;
  });
  const del = $("[data-del]", dlg);
  if (del) del.onclick = () => { close(); onDelete(); };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearErrors(form);
    const err = onSubmit(form);
    if (err) showError(form, err); else close();
  });
  if (onOpen) onOpen(form);
  initial = state();
  // En editar, el focus es queda al títol perquè al mòbil no surti el teclat abans d'hora.
  if (!onDelete) $("input:not([type=hidden]),textarea,select", form)?.focus();
  return dlg;
}

/* ---------- Focus ---------- */

/** Com tornar a trobar un control després de repintar: els seus data-* i, si ja no hi és, la posició entre els iguals. */
export function focusKey(node) {
  const names = [...node.attributes].filter((a) => a.name.startsWith("data-")).map((a) => a.name);
  if (!names.length) return null;
  const kind = names.map((n) => `[${n}]`).join("");
  return { exact: names.map((n) => `[${n}="${CSS.escape(node.getAttribute(n))}"]`).join(""), kind, at: $$(kind, $("#view")).indexOf(node) };
}
export function refocus(key) {
  const view = $("#view");
  const same = $$(key.kind, view);
  ($(key.exact, view) || same[Math.min(key.at, same.length - 1)] || view).focus({ preventScroll: true });
}

export const formData = (form) => Object.fromEntries(new FormData(form).entries());

/** Amplada de la vista. Les gràfiques es dibuixen a la mida real perquè el text no s'encongeixi ni s'engrandeixi. */
export const viewWidth = () => $("#view").clientWidth || 480;
const inDialog = () => Math.min(480, innerWidth - 60);
const dec = (v) => String(Math.round(v * 100) / 100).replace(".", ",");

/** Gràfica de línia amb punts. points = [{x: dia AAAA-MM-DD, y: nombre}] */
export function lineChart(points, { unit = "", label = "Evolució", w = inDialog(), h = 220 } = {}) {
  if (!points.length) return "";
  const pad = { l: 44, r: 14, t: 14, b: 26 };
  const xs = points.map((p) => parseYmd(p.x).getTime());
  const ys = points.map((p) => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 864e5 * 3; x1 += 864e5 * 3; }
  const lo = Math.min(...ys), hi = Math.max(...ys);
  // Marques en passos rodons: 0,5, 1, 2, 5, 10…
  const raw = Math.max(hi - lo, 1) / 3, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].find((k) => k * mag >= raw) * mag;
  const y0 = Math.floor(lo / step) * step;
  let y1 = Math.ceil(hi / step) * step;
  if (y1 === y0) y1 += step;
  const X = (t) => pad.l + ((t - x0) / (x1 - x0)) * (w - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - y0) / (y1 - y0)) * (h - pad.t - pad.b);
  const ticks = Array.from({ length: Math.round((y1 - y0) / step) + 1 }, (_, i) => y0 + step * i);
  const grid = ticks.map((v) => `<line class="ax" x1="${pad.l}" x2="${w - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pad.l - 6}" y="${Y(v) + 4}" text-anchor="end">${dec(v)}</text>`).join("");
  const d = points.map((p, i) => `${i ? "L" : "M"}${X(parseYmd(p.x).getTime()).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ");
  const dots = points.map((p) => `<circle class="dot" cx="${X(parseYmd(p.x).getTime()).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4"><title>${esc(prettyDate(p.x, true))}: ${String(p.y).replace(".", ",")} ${esc(unit)}</title></circle>`).join("");
  const first = points[0], last = points[points.length - 1];
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(`${label}: de ${dec(first.y)} ${unit} el ${prettyDate(first.x, true)} a ${dec(last.y)} ${unit} el ${prettyDate(last.x, true)}. ${points.length} registres.`)}">
    ${grid}
    <text x="${pad.l}" y="${h - 6}">${esc(prettyDate(first.x))}</text>
    <text x="${w - pad.r}" y="${h - 6}" text-anchor="end">${esc(prettyDate(last.x))}</text>
    <path class="ln" d="${d}"/>${dots}</svg>`;
}

/** Barres amb etiqueta per columna. bars = [{label, v}] */
export function barChart(bars, { label = "", w = 480, h = 220 } = {}) {
  const pad = { l: 0, r: 0, t: 24, b: 26 };
  const max = Math.max(1, ...bars.map((b) => b.v));
  const bw = (w - pad.l - pad.r) / bars.length;
  // Les etiquetes que no hi caben se salten, sempre comptant des de l'última.
  const every = bw < 50 ? 2 : 1;
  const Y = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  const cols = bars.map((b, i) => {
    const x = pad.l + i * bw + bw * 0.18;
    const hh = h - pad.b - Y(b.v);
    return `<rect class="cb${b.v ? "" : " z"}" x="${x.toFixed(1)}" y="${(b.v ? Y(b.v) : h - pad.b - 3).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${(b.v ? hh : 3).toFixed(1)}"><title>${esc(b.label)}: ${b.v}</title></rect>
      ${b.v ? `<text class="val" x="${(x + bw * 0.32).toFixed(1)}" y="${(Y(b.v) - 6).toFixed(1)}" text-anchor="middle">${b.v}</text>` : ""}
      ${(bars.length - 1 - i) % every ? "" : `<text x="${(x + bw * 0.32).toFixed(1)}" y="${h - 8}" text-anchor="middle">${esc(b.label)}</text>`}`;
  }).join("");
  const top = `<line class="ax" x1="0" x2="${w}" y1="${h - pad.b}" y2="${h - pad.b}"/>`;
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(`${label}: ${bars.map((b) => `${b.label}, ${b.v}`).join("; ")}.`)}">${top}${cols}</svg>`;
}
