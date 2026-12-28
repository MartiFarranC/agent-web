// Avui: resum del dia i captura ràpida.
import * as store from "../store.js";
import { esc, today, addDays, mondayOf, prettyDate, relDate, DAYS, MONTHS, parseYmd, cap, toast, layout } from "../util.js";
import { tasksOn, eventsOn, toggleTask, taskForm, eventForm, noteForm, setClass, setMark } from "../forms.js";

const recurs = (t) => t.repeat === "DAILY" || t.repeat === "WEEKLY";
/** Tasques endarrerides que encara s'han de fer. */
const overdueOn = (day) => store.list("tasks").filter((t) => !t.completedAt && t.dueDate && t.dueDate < day && !recurs(t));

const brief = (s) => (s.length > 80 ? s.slice(0, 80).trimEnd() + "…" : s);

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? "Bona nit" : h < 13 ? "Bon dia" : h < 20 ? "Bona tarda" : "Bona nit";
}

export const avui = {
  id: "avui", label: "Avui",
  icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  badge: () => overdueOn(today()).length + tasksOn(today()).filter((t) => !t.completedAt).length || "",

  render(el) {
    const day = today();
    const d = parseYmd(day);
    const overdue = overdueOn(day);
    const todays = tasksOn(day);
    const events = eventsOn(day);
    const pend = todays.filter((t) => !t.completedAt).length + overdue.length;
    const week = mondayOf(day);
    const workouts = store.list("workouts");
    const weekW = workouts.filter((w) => w.date >= week && w.date <= addDays(week, 6));
    const lastW = [...workouts].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    const lastBody = [...store.list("body")].filter((b) => b.weightKg).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    const notes = [...store.list("notes")].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, 3);

    const taskRow = (t) => `<div class="item${t.completedAt ? " done" : ""}" data-key="t-${t.id}">
      <button class="chk" role="checkbox" aria-checked="${!!t.completedAt}" aria-label="Feta: ${esc(t.title)}" data-toggle="${t.id}"></button>
      <button type="button" class="t" data-task="${t.id}">${esc(t.title)}${t.dueDate < day && !recurs(t) && !t.completedAt ? `<small class="late">Endarrerida · ${esc(relDate(t.dueDate))}</small>` : t.dueTime ? `<small>${esc(t.dueTime)}</small>` : ""}</button></div>`;

    el.innerHTML = `
      <div class="head"><div>
        <div class="lab">${esc(cap(DAYS[d.getDay()]))} ${d.getDate()} de ${MONTHS[d.getMonth()]}</div>
        <h1>${greeting()}<em>.</em></h1>
        <p>${pend ? `Tens ${pend} ${pend === 1 ? "tasca" : "tasques"} per fer.` : "No tens tasques pendents per avui."}</p>
      </div></div>

      <form class="bar" data-quick>
        <label class="f grow">Apunta una cosa<input name="q" autocomplete="off"></label>
        <label class="f">Desa-ho com a<select name="kind"><option value="task">Tasca per avui</option><option value="idea">Idea</option></select></label>
        <button class="btn pri" type="submit">Afegeix</button>
      </form>

      <div class="grid two today">
        <section class="sect"><h2>Tasques</h2>
          <div class="list" data-fit="avui-tasques">${[...overdue, ...todays].map(taskRow).join("") || '<p class="empty">Cap tasca per avui. Apunta-la a dalt.</p>'}</div>
        </section>
        <section class="sect"><h2>Esdeveniments</h2>
          <div class="list" data-fit="avui-esdeveniments">${events.map((e) => `<div class="item" data-key="e-${e.id}"><button type="button" class="t ev ${setClass(e)}" data-event="${e.id}">${setMark(e)}${esc(e.title)}<small>${e.allDay ? "Tot el dia" : esc(e.start.slice(11, 16) + "–" + e.end.slice(11, 16))}${e.location ? " · " + esc(e.location) : ""}</small></button></div>`).join("") || '<div class="empty"><p>Cap esdeveniment avui.</p><button type="button" class="btn sm" data-addev>+ Esdeveniment</button></div>'}</div>
        </section>
        <section class="sect"><h2>Cos</h2>
          <div class="stats">
            <div class="stat"><span class="lab">Aquesta setmana</span><b>${weekW.length}<small>${weekW.length === 1 ? "sessió" : "sessions"}</small></b></div>
            <div class="stat"><span class="lab">Pes</span><b>${lastBody ? `${String(lastBody.weightKg).replace(".", ",")}<small>kg</small>` : "–"}</b></div>
          </div>
          <p class="hint">${lastW ? `Última sessió: ${esc(lastW.title)}, ${esc(relDate(lastW.date))}.` : "Encara no hi ha cap sessió."} <a href="#/cos">Obre Cos</a></p>
        </section>
        <section class="sect"><h2>Idees recents</h2>
          <div class="list" data-fit="avui-idees" data-trim>${notes.map((n) => `<div class="item" data-key="n-${n.id}"><button type="button" class="t" data-note="${n.id}">${esc(n.title || brief(n.body))}<small>${esc(prettyDate(n.updatedAt.slice(0, 10)))}</small></button></div>`).join("") || '<div class="empty"><p>Encara no hi ha cap idea.</p><button type="button" class="btn sm" data-addnote>+ Idea</button></div>'}</div>
        </section>
      </div>`;

    layout(el);

    el.onclick = (e) => {
      const tg = e.target.closest("[data-toggle]");
      if (tg) { const t = store.get("tasks", tg.dataset.toggle); if (t) toggleTask(t); return; }
      const tk = e.target.closest("[data-task]");
      if (tk) return taskForm(store.get("tasks", tk.dataset.task));
      const ev = e.target.closest("[data-event]");
      if (ev) return eventForm(store.get("events", ev.dataset.event));
      const nt = e.target.closest("[data-note]");
      if (nt) return noteForm(store.get("notes", nt.dataset.note));
      if (e.target.closest("[data-addev]")) return eventForm(null, { date: day });
      if (e.target.closest("[data-addnote]")) return noteForm();
    };
    el.querySelector("[data-quick]").onsubmit = (e) => {
      e.preventDefault();
      const f = e.target;
      const q = f.q.value.trim();
      if (!q) { f.q.focus(); return; }
      f.q.value = "";
      if (f.kind.value === "idea") store.save("notes", { body: q });
      else store.save("tasks", { title: q, dueDate: day, repeat: "NONE" });
      toast(f.kind.value === "idea" ? "Idea guardada" : "Tasca afegida");
    };
  },
};
