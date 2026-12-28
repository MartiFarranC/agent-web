// Arrencada: inici de sessió, menú lateral, rutes per hash (#/idees…) i repintat quan canvien les dades.
import * as store from "./store.js";
import * as cloud from "./cloud.js";
import { $, ask, move, repaint, focusKey, refocus, checkFit, isFit, showError, clearErrors } from "./util.js";
import { avui } from "./views/avui.js";
import { idees } from "./views/idees.js";
import { cos } from "./views/cos.js";
import { calendari } from "./views/calendari.js";
import { tasques } from "./views/tasques.js";
import { dades } from "./views/dades.js";

// Per afegir una pestanya nova: crea una vista amb { id, label, icon, badge, render(el) } i afegeix-la aquí.
const TABS = [avui, idees, cos, calendari, tasques, dades];

const current = () => {
  const id = location.hash.replace(/^#\/?/, "");
  return TABS.find((t) => t.id === id) || TABS[0];
};

let lastId = null;
function renderNav(tab) {
  const bar = $("#nav i")?.getBoundingClientRect();
  $("#nav").innerHTML = TABS.map((t) => {
    const b = t.badge ? t.badge() : "";
    return `<a href="#/${t.id}" class="${t === tab ? "on" : ""}"${t === tab ? ' aria-current="page"' : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true">${t.icon}</svg><span>${t.label}</span>${b ? `<span class="n">${b}</span>` : ""}${t === tab ? "<i></i>" : ""}</a>`;
  }).join("");
  // La ratlla salmó va de la secció vella a la nova.
  const now = $("#nav i").getBoundingClientRect();
  if (bar && (bar.left !== now.left || bar.top !== now.top)) move($("#nav i"), [{ transform: `translate(${bar.left - now.left}px, ${bar.top - now.top}px)` }, { transform: "none" }], { duration: 300 });
}

/** Encara no se sap si hi ha dades: el primer cop en un navegador, fins que acaba la primera sincronització. */
const loading = () => { const s = cloud.getStatus(); return !s.at && ["idle", "syncing"].includes(s.state) && !Object.keys(store.COLLECTIONS).some((c) => store.all(c).length); };
let wasLoading = false;

function render() {
  const inside = !!store.userId();
  $("#login").hidden = inside;
  $("#app").hidden = !inside;
  if (!inside) { $("#view").innerHTML = ""; lastId = null; document.title = "Agent"; return; }
  const tab = current();
  checkFit();
  renderNav(tab);
  const main = $("#view");
  // En repintar (també quan arriben canvis d'un altre aparell) es conserva el que s'està escrivint a la vista.
  const field = lastId === tab.id && document.activeElement?.closest?.("[data-quick] [name=q], [data-q]");
  const typing = field && { sel: field.matches("[data-q]") ? "[data-q]" : "[data-quick] [name=q]", value: field.value, at: field.selectionStart };
  const kind = lastId === tab.id && $("[data-quick] [name=kind]", main)?.value;
  const active = lastId === tab.id && main.contains(document.activeElement) ? focusKey(document.activeElement) : null;
  main.onclick = null;
  wasLoading = loading();
  if (wasLoading) {
    main.innerHTML = `<div class="head"><h1>${tab.label}<em>.</em></h1></div><div class="loading" role="status"><p>Carregant les dades…</p><i></i><i></i><i></i></div>`;
    document.title = `${tab.label} · Agent`; lastId = null;
    return;
  }
  if (lastId === tab.id) repaint(main, () => tab.render(main)); else tab.render(main);
  if (kind) $("[data-quick] [name=kind]", main).value = kind;
  if (typing) {
    const input = $(typing.sel, main);
    input.value = typing.value;
    input.focus(); input.setSelectionRange(typing.at, typing.at);
  } else if (active && !$("dialog[open]")) refocus(active);
  document.title = `${tab.label} · Agent`;
  if (lastId !== tab.id) {
    window.scrollTo({ top: 0, behavior: "instant" });
    // El Calendari porta la seva pròpia entrada.
    if (tab !== calendari) [...main.children].slice(0, 6).forEach((n, i) => move(n, [{ opacity: 0.4, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { delay: i * 35 }));
    lastId = tab.id;
  }
}

let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; render(); });
}

/* ---------- Estat de la sincronització ---------- */

let warned = "", cannotSave = false;
$("#retry").onclick = () => cloud.sync();
function renderStatus(s) {
  const n = store.pendingCount();
  const waiting = n ? ` ${n} ${n === 1 ? "canvi pendent" : "canvis pendents"} de pujar.` : "";
  $("#sync").textContent = { idle: "", syncing: "Sincronitzant…", offline: "Sense connexió.", error: "No s'ha pogut sincronitzar." }[s.state]
    ?? `Sincronitzat a les ${s.at.toLocaleTimeString("ca", { hour: "2-digit", minute: "2-digit" })}`;
  if (wasLoading && !loading()) schedule();
  if (s.state === "syncing") return;
  const sync = s.state === "offline" ? `Sense connexió.${waiting}` : s.state === "error" ? `No s'ha pogut sincronitzar: ${s.message.trim()}.${waiting}` : "";
  const text = [sync, cannotSave && "Aquest navegador no pot desar la còpia local: no ho permet o és ple. Allibera espai per no perdre canvis."].filter(Boolean).join(" ");
  $("#retry").hidden = !sync;
  if (text !== warned) { warned = text; $("#notice span").textContent = text; $("#notice").hidden = !text; if (isFit()) schedule(); }
}
cloud.onStatus(renderStatus);

$("#login form").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, btn = $("[type=submit]", f), err = $(".err", f);
  if (btn.disabled) return;
  err.textContent = ""; clearErrors(f);
  if (!f.password.value) showError(f, { field: "password", text: "Escriu la contrasenya." });
  if (!f.email.value.trim()) showError(f, { field: "email", text: "Escriu el correu." });
  if ($("[aria-invalid]", f)) return;
  btn.disabled = true; btn.textContent = "Entrant…";
  const problem = await cloud.signIn(f.email.value.trim(), f.password.value).catch((x) => x.message);
  btn.disabled = false; btn.textContent = "Entra";
  if (problem) { err.textContent = problem; f.password.focus(); }
  else f.password.value = "";
};
$("#show").onclick = (e) => {
  const input = $("#login [name=password]"), show = input.type === "password";
  input.type = show ? "text" : "password";
  e.target.textContent = show ? "Amaga" : "Mostra";
  e.target.setAttribute("aria-label", show ? "Amaga la contrasenya" : "Mostra la contrasenya");
};
// L'enllaç no pot fer servir el hash, que és la ruta.
$(".skip").onclick = (e) => { e.preventDefault(); $("#view").focus(); };
$("#logout").onclick = () => leave();
/** Tanca la sessió i avisa si hi ha canvis que es perdrien. */
async function leave() {
  const left = await cloud.signOut();
  if (left) ask({
    title: `Vols perdre ${left} ${left === 1 ? "canvi" : "canvis"}?`,
    text: "Encara no s'han pogut pujar a la base de dades. Si tanques la sessió ara, es perdran.",
    action: "Tanca i perd els canvis",
    onYes: () => cloud.signOut(true),
  });
}
window.addEventListener("agent:leave", leave);

store.load();
store.onChange(schedule);
store.onFailure(() => { cannotSave = true; renderStatus(cloud.getStatus()); });
window.addEventListener("hashchange", render);
// Les gràfiques depenen de l'amplada i, a l'ordinador, les pàgines i el calendari també de l'alçada. Al mòbil, el teclat només canvia l'alçada i no ha de repintar res.
let resizing;
const fit = () => (innerWidth > 860 ? `${innerWidth}×${innerHeight}×${getComputedStyle(document.documentElement).fontSize}` : `${innerWidth}`);
let size = fit();
window.addEventListener("resize", () => {
  if (fit() === size) return;
  size = fit();
  clearTimeout(resizing); resizing = setTimeout(schedule, 150);
});
render();
cloud.sync();
// Amb la lletra definitiva, les línies fan una altra mida i es torna a repartir.
document.fonts.ready.then(() => { if (isFit()) schedule(); });
