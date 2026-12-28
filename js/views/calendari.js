// Calendari: vista mensual amb esdeveniments i tasques amb data.
import * as store from "../store.js";
import { esc, today, ymd, addDays, mondayOf, parseYmd, MONTHS, DOW, DAYS, cap } from "../util.js";
import { eventsOn, tasksOn, eventForm, taskForm, toggleTask, repeatLabel, setClass, setMark } from "../forms.js";

let cur = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();
let sel = today();
// Conjunts amagats amb la llegenda.
const hidden = new Set();
const shown = (e) => !hidden.has(e.calendar);

export const calendari = {
  id: "calendari", label: "Calendari",
  icon: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  badge: () => "",

  render(el) {
    const first = ymd(new Date(cur.y, cur.m, 1));
    const start = mondayOf(first);
    const days = [];
    for (let i = 0; i < 42; i++) days.push(addDays(start, i));
    // Si l'última fila és tota del mes següent, no es mostra.
    const rows = parseYmd(days[35]).getMonth() === cur.m ? 6 : 5;
    const t = today();

    const cells = days.slice(0, rows * 7).map((d) => {
      const ev = eventsOn(d).filter(shown), tk = tasksOn(d);
      const pills = [...ev.map((e) => `<span class="pill ev ${setClass(e)}">${setMark(e)}${esc(e.title)}</span>`), ...tk.map((x) => `<span class="pill tk${x.completedAt ? " done" : ""}">${esc(x.title)}</span>`)];
      const dt = parseYmd(d);
      return `<button class="day${dt.getMonth() !== cur.m ? " out" : ""}${d === t ? " today" : ""}${d === sel ? " sel" : ""}" data-day="${d}" aria-label="${dt.getDate()} de ${MONTHS[dt.getMonth()]}">
        <span class="d">${dt.getDate()}</span>${pills.slice(0, 3).join("")}${pills.length > 3 ? `<span class="pill more">+${pills.length - 3} més</span>` : ""}</button>`;
    }).join("");

    const sd = parseYmd(sel);
    const all = eventsOn(sel), sev = all.filter(shown), stk = tasksOn(sel);
    const away = all.length - sev.length;

    el.innerHTML = `
      <div class="head"><div><div class="lab">Esdeveniments i tasques</div><h1>Calendari<em>.</em></h1></div></div>
      <div class="cal-head">
        <button class="btn ico" data-nav="-1" aria-label="Mes anterior">‹</button>
        <h2>${MONTHS[cur.m]} ${cur.y}</h2>
        <button class="btn sm" data-nav="0">Avui</button>
        <button class="btn ico" data-nav="1" aria-label="Mes següent">›</button>
      </div>
      <div class="chips cal-sets" role="group" aria-label="Conjunts que es mostren">${store.CALENDARS.map(([id, name]) => `<button class="chip set-${id}${hidden.has(id) ? "" : " on"}" data-set="${id}" aria-pressed="${!hidden.has(id)}"><span class="mark" aria-hidden="true">${name[0]}</span>${name}</button>`).join("")}</div>
      <div class="cal">${DOW.map((d) => `<div class="dow">${d}</div>`).join("")}${cells}</div>

      <div class="card daypanel">
        <div class="bar" style="justify-content:space-between;margin-bottom:8px">
          <h3 style="margin:0">${cap(DAYS[sd.getDay()])} ${sd.getDate()} de ${MONTHS[sd.getMonth()]}</h3>
          <div class="bar" style="margin:0"><button class="btn sm" data-addtask>+ Tasca</button><button class="btn sm pri" data-addev>+ Esdeveniment</button></div>
        </div>
        <div class="list">
          ${sev.map((e) => `<div class="item ${setClass(e)}"><span class="chip ev">${e.allDay ? "tot el dia" : esc(e.start.slice(11, 16))}</span><div class="t" data-ev="${e.id}">${setMark(e)}${esc(e.title)}<small>${esc([e.location, repeatLabel(e)].filter(Boolean).join(" · "))}</small></div></div>`).join("")}
          ${stk.map((x) => `<div class="item${x.completedAt ? " done" : ""}"><button class="chk" role="checkbox" aria-checked="${!!x.completedAt}" aria-label="Marca com a feta" data-toggle="${x.id}"></button><div class="t" data-tk="${x.id}">${esc(x.title)}<small>${x.dueTime ? esc(x.dueTime) : "Tasca"}</small></div></div>`).join("")}
          ${away ? `<div class="empty">${away} ${away === 1 ? "esdeveniment amagat" : "esdeveniments amagats"} pel filtre.</div>` : !sev.length && !stk.length ? '<div class="empty">Res programat aquest dia.</div>' : ""}
        </div>
      </div>`;

    el.onclick = (e) => {
      const nav = e.target.closest("[data-nav]");
      if (nav) {
        const n = Number(nav.dataset.nav);
        if (n === 0) { const d = new Date(); cur = { y: d.getFullYear(), m: d.getMonth() }; sel = today(); }
        else { const d = new Date(cur.y, cur.m + n, 1); cur = { y: d.getFullYear(), m: d.getMonth() }; }
        return calendari.render(el);
      }
      const set = e.target.closest("[data-set]")?.dataset.set;
      if (set) {
        if (!hidden.delete(set)) hidden.add(set);
        calendari.render(el);
        el.querySelector(`[data-set="${set}"]`).focus();
        return;
      }
      const day = e.target.closest("[data-day]");
      if (day) { sel = day.dataset.day; const d = parseYmd(sel); cur = { y: d.getFullYear(), m: d.getMonth() }; return calendari.render(el); }
      if (e.target.closest("[data-addev]")) return eventForm(null, { date: sel });
      if (e.target.closest("[data-addtask]")) return taskForm(null, { dueDate: sel });
      const ev = e.target.closest("[data-ev]");
      if (ev) return eventForm(store.get("events", ev.dataset.ev));
      const tg = e.target.closest("[data-toggle]");
      if (tg) { const x = store.get("tasks", tg.dataset.toggle); if (x) toggleTask(x); return; }
      const tk = e.target.closest("[data-tk]");
      if (tk) taskForm(store.get("tasks", tk.dataset.tk));
    };
  },
};
