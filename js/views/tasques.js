// Tasques: to-do amb data, hora, repetició i avís.
import * as store from "../store.js";
import { esc, today, relDate, repaint, toast, layout } from "../util.js";
import { taskForm, toggleTask } from "../forms.js";

let filter = "pending";
const FILTERS = [["pending", "Pendents"], ["today", "Avui"], ["soon", "Properes"], ["nodate", "Sense data"], ["done", "Fetes"], ["all", "Totes"]];
// Les pendents se separen per quan toquen. En pantalles amples, cada grup és una columna.
const GROUPS = [["today", "Avui i endarrerides"], ["soon", "Properes"], ["nodate", "Sense data"]];
const EMPTY = { pending: "No et queda cap tasca pendent.", today: "Cap tasca per avui.", soon: "Cap tasca amb data més endavant.", nodate: "Cap tasca sense data.", done: "Encara no has marcat cap tasca com a feta.", all: "Encara no hi ha cap tasca. Escriu-ne una a dalt." };

const key = (t) => `${t.dueDate || "9999-99-99"} ${t.dueTime || "99:99"}`;

function pick(tasks, f, day) {
  switch (f) {
    case "pending": return tasks.filter((t) => !t.completedAt);
    case "today": return tasks.filter((t) => !t.completedAt && t.dueDate && t.dueDate <= day);
    case "soon": return tasks.filter((t) => !t.completedAt && t.dueDate && t.dueDate > day);
    case "nodate": return tasks.filter((t) => !t.completedAt && !t.dueDate);
    case "done": return tasks.filter((t) => t.completedAt);
    default: return tasks;
  }
}

export const tasques = {
  id: "tasques", label: "Tasques",
  icon: '<path d="M4 6.5l1.8 1.8L9 5M4 12.5l1.8 1.8L9 11M4 18.5l1.8 1.8L9 17M13 7h7M13 13h7M13 19h7"/>',
  badge: () => store.list("tasks").filter((t) => !t.completedAt).length || "",

  render(el) {
    const day = today();
    const all = store.list("tasks");
    const shown = pick(all, filter, day).sort((a, b) => (filter === "done" ? (a.completedAt < b.completedAt ? 1 : -1) : key(a) < key(b) ? -1 : 1));
    const counts = Object.fromEntries(FILTERS.map(([f]) => [f, pick(all, f, day).length]));

    const row = (t) => {
      const late = t.dueDate && t.dueDate < day && !t.completedAt && t.repeat !== "DAILY" && t.repeat !== "WEEKLY";
      const rep = t.repeat === "DAILY" ? "cada dia" : t.repeat === "WEEKLY" ? "cada setmana" : "";
      return `<div class="item${t.completedAt ? " done" : ""}" data-key="${t.id}">
        <button class="chk" role="checkbox" aria-checked="${!!t.completedAt}" aria-label="Feta: ${esc(t.title)}" data-toggle="${t.id}"></button>
        <button type="button" class="t" data-id="${t.id}">${esc(t.title)}${t.details ? `<small>${esc(t.details.split("\n")[0])}</small>` : ""}</button>
        <div class="meta">${rep ? `<span class="chip">↻ ${rep}</span>` : ""}${t.dueDate ? `<span class="chip${late ? " late" : ""}">${late ? "Endarrerida · " : ""}${esc(relDate(t.dueDate))}${t.dueTime ? " " + esc(t.dueTime) : ""}</span>` : ""}</div></div>`;
    };

    el.innerHTML = `
      <div class="head"><div><div class="lab">${counts.pending} ${counts.pending === 1 ? "pendent" : "pendents"}</div><h1>Tasques<em>.</em></h1><p class="tag">Una llista, sense soroll.</p></div>
        <button class="btn pri" data-new>+ Nova tasca</button></div>
      <form class="bar" data-quick><label class="f grow">Tasca ràpida, sense data<input name="q" autocomplete="off"></label><button class="btn" type="submit">Afegeix</button></form>
      <div class="chips filters" role="group" aria-label="Quines tasques es mostren">${FILTERS.map(([f, l]) => `<button type="button" class="chip${f === filter ? " on" : ""}" aria-pressed="${f === filter}" data-f="${f}">${l} · ${counts[f]}</button>`).join("")}</div>
      ${!shown.length ? `<p class="empty">${EMPTY[filter]}</p>`
        : filter === "pending" ? `<div class="groups">${GROUPS.map(([f, l]) => [f, l, pick(shown, f, day)]).filter(([, , items]) => items.length).map(([f, l, items]) => `<section class="sect"><h2>${l}</h2><div class="list" data-fit="tasques-${f}">${items.map(row).join("")}</div></section>`).join("")}</div>`
        : `<div class="list ruled" data-fit="tasques-${filter}">${shown.map(row).join("")}</div>`}`;

    layout(el);

    el.querySelector("[data-new]").onclick = () => taskForm();
    el.querySelector("[data-quick]").onsubmit = (e) => {
      e.preventDefault();
      const q = e.target.q.value.trim();
      if (!q) { e.target.q.focus(); return; }
      e.target.q.value = "";
      store.save("tasks", { title: q, repeat: "NONE" });
      toast("Tasca afegida");
    };
    el.onclick = (e) => {
      const f = e.target.closest("[data-f]");
      if (f) { filter = f.dataset.f; repaint(el, () => tasques.render(el)); el.querySelector(`[data-f="${filter}"]`).focus({ preventScroll: true }); return; }
      const tg = e.target.closest("[data-toggle]");
      if (tg) { const t = store.get("tasks", tg.dataset.toggle); if (t) toggleTask(t); return; }
      const t = e.target.closest("[data-id]");
      if (t) taskForm(store.get("tasks", t.dataset.id));
    };
  },
};
