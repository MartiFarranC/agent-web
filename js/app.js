// Arrencada: inici de sessió, menú lateral, rutes per hash (#/idees…) i repintat quan canvien les dades.
import * as store from "./store.js";
import * as cloud from "./cloud.js";
import { $, toast } from "./util.js";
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
  $("#nav").innerHTML = TABS.map((t) => {
    const b = t.badge ? t.badge() : "";
    return `<a href="#/${t.id}" class="${t === tab ? "on" : ""}"${t === tab ? ' aria-current="page"' : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true">${t.icon}</svg><span>${t.label}</span>${b ? `<span class="n">${b}</span>` : ""}</a>`;
  }).join("");
}

function render() {
  const inside = !!store.userId();
  $("#login").hidden = inside;
  $("#app").hidden = !inside;
  if (!inside) { $("#view").innerHTML = ""; lastId = null; document.title = "Agent"; return; }
  const tab = current();
  renderNav(tab);
  const main = $("#view");
  // En repintar (també quan arriben canvis d'un altre aparell) es conserva el que s'està escrivint a la vista.
  const field = lastId === tab.id && document.activeElement?.closest?.("[data-quick] [name=q], [data-q]");
  const typing = field && { sel: field.matches("[data-q]") ? "[data-q]" : "[data-quick] [name=q]", value: field.value, at: field.selectionStart };
  const kind = lastId === tab.id && $("[data-quick] [name=kind]", main)?.value;
  main.onclick = null;
  tab.render(main);
  if (kind) $("[data-quick] [name=kind]", main).value = kind;
  if (typing) {
    const input = $(typing.sel, main);
    input.value = typing.value;
    input.focus(); input.setSelectionRange(typing.at, typing.at);
  }
  document.title = `${tab.label} · Agent`;
  if (lastId !== tab.id) { window.scrollTo(0, 0); lastId = tab.id; }
}

let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; render(); });
}

/* ---------- Estat de la sincronització ---------- */

let warned = "";
function renderStatus(s) {
  const n = store.pendingCount();
  const waiting = n ? ` ${n} ${n === 1 ? "canvi pendent" : "canvis pendents"} de pujar.` : "";
  $("#sync").textContent = { idle: "", syncing: "Sincronitzant…", offline: "Sense connexió.", error: "No s'ha pogut sincronitzar." }[s.state]
    ?? `Sincronitzat a les ${s.at.toLocaleTimeString("ca", { hour: "2-digit", minute: "2-digit" })}`;
  if (s.state === "syncing") return;
  const text = s.state === "offline" ? `Sense connexió.${waiting}` : s.state === "error" ? `No s'ha pogut sincronitzar: ${s.message.trim()}.${waiting}` : "";
  if (text !== warned) { warned = text; $("#notice").textContent = text; $("#notice").hidden = !text; }
}
cloud.onStatus(renderStatus);

$("#login form").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target, btn = $("button", f), err = $(".err", f);
  if (!f.email.value.trim() || !f.password.value) { err.textContent = "Escriu el correu i la contrasenya."; return; }
  btn.disabled = true; err.textContent = "";
  const problem = await cloud.signIn(f.email.value.trim(), f.password.value).catch((x) => x.message);
  btn.disabled = false;
  if (problem) err.textContent = problem;
  else f.password.value = "";
};
$("#logout").onclick = () => leave();
/** Tanca la sessió i avisa si hi ha canvis que es perdrien. */
async function leave() {
  const left = await cloud.signOut();
  if (left && confirm(`Hi ha ${left} ${left === 1 ? "canvi" : "canvis"} sense pujar que es perdran. Vols sortir igualment?`)) await cloud.signOut(true);
}
window.addEventListener("agent:leave", leave);

store.load();
store.onChange(schedule);
store.onFailure(() => toast("No s'ha pogut desar: el navegador no ho permet o és ple"));
window.addEventListener("hashchange", render);
render();
cloud.sync();
