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
export function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

/** Posa el diàleg a la pàgina i en retorna la funció per tancar-lo. */
function mountDialog(dlg) {
  document.body.appendChild(dlg);
  const close = () => { dlg.close(); dlg.remove(); };
  $("[data-cancel]", dlg).onclick = close;
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  // Només tanca si el clic comença a fora: seleccionar text i deixar anar fora no ha de perdre el que s'ha escrit.
  let outside = false;
  dlg.addEventListener("pointerdown", (e) => { outside = e.target === dlg; });
  dlg.addEventListener("click", (e) => { if (outside && e.target === dlg) close(); });
  return close;
}

/** Diàleg només de lectura. onClick(event, close) rep els clics de dins. */
export function openPanel({ title, html, onClick }) {
  const dlg = document.createElement("dialog");
  dlg.innerHTML = `<div class="panel"><h2>${esc(title)}</h2>${html}<div class="acts"><button type="button" class="btn" data-cancel>Tanca</button></div></div>`;
  const close = mountDialog(dlg);
  if (onClick) $(".panel", dlg).addEventListener("click", (e) => onClick(e, close));
  dlg.showModal();
}

/** Diàleg modal amb un formulari. build(form) pinta els camps; onSubmit retorna un text d'error o res. */
export function openForm({ title, html, submitLabel = "Desa", onDelete, onSubmit, onOpen }) {
  const dlg = document.createElement("dialog");
  dlg.innerHTML = `<form method="dialog" novalidate>
    <h2>${esc(title)}</h2>
    ${html}
    <div class="err" role="alert"></div>
    <div class="acts">
      ${onDelete ? '<button type="button" class="btn dng sp" data-del>Esborra</button>' : ""}
      <button type="button" class="btn" data-cancel>Cancel·la</button>
      <button type="submit" class="btn pri">${esc(submitLabel)}</button>
    </div></form>`;
  const close = mountDialog(dlg);
  const form = $("form", dlg);
  const del = $("[data-del]", dlg);
  if (del) del.onclick = () => { if (confirm("Vols esborrar-ho?")) { onDelete(); close(); } };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = onSubmit(form);
    if (err) { $(".err", dlg).textContent = err; return; }
    close();
  });
  dlg.showModal();
  if (onOpen) onOpen(form);
  const first = $("input:not([type=hidden]),textarea,select", form);
  if (first) first.focus();
  return dlg;
}

export const formData = (form) => Object.fromEntries(new FormData(form).entries());

/** Gràfica de línia amb punts. points = [{x: dia AAAA-MM-DD, y: nombre}] */
export function lineChart(points, { unit = "", w = 560, h = 220 } = {}) {
  if (!points.length) return "";
  const pad = { l: 40, r: 14, t: 14, b: 26 };
  const xs = points.map((p) => parseYmd(p.x).getTime());
  const ys = points.map((p) => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 864e5 * 3; x1 += 864e5 * 3; }
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const span = Math.max(y1 - y0, 1);
  y0 -= span * 0.25; y1 += span * 0.25;
  const X = (t) => pad.l + ((t - x0) / (x1 - x0)) * (w - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - y0) / (y1 - y0)) * (h - pad.t - pad.b);
  const ticks = [0, 1, 2, 3].map((i) => y0 + ((y1 - y0) * i) / 3);
  const grid = ticks.map((v) => `<line class="ax" x1="${pad.l}" x2="${w - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pad.l - 6}" y="${Y(v) + 4}" text-anchor="end">${(Math.round(v * 10) / 10).toString().replace(".", ",")}</text>`).join("");
  const d = points.map((p, i) => `${i ? "L" : "M"}${X(parseYmd(p.x).getTime()).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ");
  const dots = points.map((p) => `<circle class="dot" cx="${X(parseYmd(p.x).getTime()).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4"><title>${esc(prettyDate(p.x, true))}: ${String(p.y).replace(".", ",")} ${esc(unit)}</title></circle>`).join("");
  const first = points[0], last = points[points.length - 1];
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Evolució de ${esc(points.length)} registres">
    ${grid}
    <text x="${pad.l}" y="${h - 6}">${esc(prettyDate(first.x))}</text>
    <text x="${w - pad.r}" y="${h - 6}" text-anchor="end">${esc(prettyDate(last.x))}</text>
    <path class="ln" d="${d}"/>${dots}</svg>`;
}

/** Barres amb etiqueta per columna. bars = [{label, v}] */
export function barChart(bars, { w = 560, h = 220 } = {}) {
  const pad = { l: 28, r: 8, t: 14, b: 26 };
  const max = Math.max(1, ...bars.map((b) => b.v));
  const bw = (w - pad.l - pad.r) / bars.length;
  const Y = (v) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  const cols = bars.map((b, i) => {
    const x = pad.l + i * bw + bw * 0.18;
    const hh = h - pad.b - Y(b.v);
    return `<rect class="cb${b.v ? "" : " z"}" x="${x.toFixed(1)}" y="${(b.v ? Y(b.v) : h - pad.b - 3).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${(b.v ? hh : 3).toFixed(1)}" rx="4"><title>${esc(b.label)}: ${b.v}</title></rect>
      <text x="${(x + bw * 0.32).toFixed(1)}" y="${h - 8}" text-anchor="middle">${esc(b.label)}</text>`;
  }).join("");
  const top = `<text x="${pad.l - 6}" y="${pad.t + 4}" text-anchor="end">${max}</text><text x="${pad.l - 6}" y="${h - pad.b + 4}" text-anchor="end">0</text><line class="ax" x1="${pad.l}" x2="${w - pad.r}" y1="${h - pad.b}" y2="${h - pad.b}"/>`;
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Sessions per setmana">${top}${cols}</svg>`;
}
