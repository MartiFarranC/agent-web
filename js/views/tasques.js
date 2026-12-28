// Tasques: to-do amb data, hora, repetició i avís.
import * as store from "../store.js";
import { esc, today, relDate } from "../util.js";
import { taskForm, toggleTask } from "../forms.js";

let filter = "pending";
const FILTERS = [["pending", "Pendents"], ["today", "Avui"], ["soon", "Properes"], ["nodate", "Sense data"], ["done", "Fetes"], ["all", "Totes"]];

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

    el.innerHTML = `
      <div class="head"><div><div class="lab">${counts.pending} pendents</div><h1>Tasques<em>.</em></h1><p>Una llista, sense soroll.</p></div>
        <button class="btn pri" data-new>+ Nova tasca</button></div>
      <form class="bar" data-quick><input name="q" placeholder="Nova tasca i Enter…" aria-label="Nova tasca" style="flex:1;min-width:220px"></form>
      <div class="chips" style="margin-bottom:14px">${FILTERS.map(([f, l]) => `<button class="chip${f === filter ? " on" : ""}" data-f="${f}">${l} · ${counts[f]}</button>`).join("")}</div>
      <div class="card"><div class="list">${shown.map((t) => {
        const late = t.dueDate && t.dueDate < day && !t.completedAt && t.repeat !== "DAILY" && t.repeat !== "WEEKLY";
        const rep = t.repeat === "DAILY" ? "cada dia" : t.repeat === "WEEKLY" ? "cada setmana" : "";
        return `<div class="item${t.completedAt ? " done" : ""}">
          <button class="chk" role="checkbox" aria-checked="${!!t.completedAt}" aria-label="Marca com a feta" data-toggle="${t.id}"></button>
          <div class="t" data-id="${t.id}">${esc(t.title)}${t.details ? `<small>${esc(t.details.split("\n")[0])}</small>` : ""}</div>
          <div class="chips">${rep ? `<span class="chip">↻ ${rep}</span>` : ""}${t.dueDate ? `<span class="chip${late ? " late" : ""}">${esc(relDate(t.dueDate))}${t.dueTime ? " " + esc(t.dueTime) : ""}</span>` : ""}</div></div>`;
      }).join("") || '<div class="empty">No hi ha res en aquesta llista.</div>'}</div></div>`;

    el.querySelector("[data-new]").onclick = () => taskForm();
    el.querySelector("[data-quick]").onsubmit = (e) => {
      e.preventDefault();
      const q = e.target.q.value.trim();
      e.target.q.value = "";
      if (q) store.save("tasks", { title: q, repeat: "NONE" });
    };
    el.onclick = (e) => {
      const f = e.target.closest("[data-f]");
      if (f) { filter = f.dataset.f; return tasques.render(el); }
      const tg = e.target.closest("[data-toggle]");
      if (tg) { const t = store.get("tasks", tg.dataset.toggle); if (t) toggleTask(t); return; }
      const t = e.target.closest("[data-id]");
      if (t) taskForm(store.get("tasks", t.dataset.id));
    };
  },
};
