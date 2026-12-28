// Formularis i regles compartides per les vistes: tasques, esdeveniments i idees.
import * as store from "./store.js";
import { esc, openForm, formData, today, addDays, diffDays, ZONE, toast } from "./util.js";

const REPEATS = [["NONE", "No es repeteix"], ["DAILY", "Cada dia"], ["WEEKLY", "Cada setmana"]];
const EVENT_REPEATS = [...REPEATS, ["YEARLY", "Cada any"]];
const REMINDS = [["", "Sense avís"], ["0", "A l'hora"], ["5", "5 min abans"], ["10", "10 min abans"], ["30", "30 min abans"], ["60", "1 h abans"], ["1440", "1 dia abans"]];
const opts = (list, sel) => list.map(([v, l]) => `<option value="${v}"${String(sel ?? "") === v ? " selected" : ""}>${l}</option>`).join("");

/* ---------- Ocurrències (repeticions) ---------- */

export function taskOccursOn(t, day) {
  if (!t.dueDate || t.deletedAt) return false;
  const n = diffDays(t.dueDate, day);
  if (t.repeat === "DAILY") return n >= 0;
  if (t.repeat === "WEEKLY") return n >= 0 && n % 7 === 0;
  return n === 0;
}

export function eventSpan(e) {
  const first = e.start.slice(0, 10);
  let last = e.end.slice(0, 10);
  if ((e.allDay || e.end.slice(11) === "00:00") && last > first) last = addDays(last, -1);
  return [first, last];
}
/** El mateix dia i mes, uns anys després. El 29 de febrer passa al 28 si l'any no és de traspàs. */
function addYears(s, n) {
  const y = Number(s.slice(0, 4)) + n;
  const leap = new Date(y, 1, 29).getMonth() === 1;
  return `${String(y).padStart(4, "0")}${s.slice(4) === "-02-29" && !leap ? "-02-28" : s.slice(4)}`;
}
export function eventOccursOn(e, day) {
  if (e.deletedAt) return false;
  const [first, last] = eventSpan(e);
  const n = diffDays(first, day);
  if (e.repeat === "DAILY") return n >= 0;
  if (e.repeat === "WEEKLY") return n >= 0 && n % 7 === 0;
  if (e.repeat === "YEARLY") {
    // Un esdeveniment que passa el cap d'any pot haver començat l'any anterior.
    const years = Number(day.slice(0, 4)) - Number(first.slice(0, 4));
    return [years, years - 1].some((k) => k >= 0 && day >= addYears(first, k) && day <= addYears(last, k));
  }
  return day >= first && day <= last;
}
export const eventsOn = (day) => store.list("events").filter((e) => eventOccursOn(e, day)).sort((a, b) => (a.allDay ? "" : a.start.slice(11)) < (b.allDay ? "" : b.start.slice(11)) ? -1 : 1);
export const tasksOn = (day) => store.list("tasks").filter((t) => taskOccursOn(t, day)).sort((a, b) => (a.dueTime || "99") < (b.dueTime || "99") ? -1 : 1);

/** Text de la repetició d'un esdeveniment, o buit. */
export const repeatLabel = (e) => ({ DAILY: "cada dia", WEEKLY: "cada setmana", YEARLY: "cada any" }[e.repeat] || "");
const calendarName = (e) => store.CALENDARS.find(([id]) => id === e.calendar)?.[1];
/** Classe que dona el color del conjunt. */
export const setClass = (e) => (calendarName(e) ? `set-${e.calendar}` : "");
/** Inicial del conjunt, perquè no es distingeixi només pel color. */
export const setMark = (e) => {
  const name = calendarName(e);
  return name ? `<abbr class="mark" title="${name}" aria-label="${name}">${name[0]}</abbr>` : "";
};

/** Marca una tasca com a feta o la reobre. Les que es repeteixen passen a la propera data. */
export function toggleTask(t) {
  if (t.completedAt) { store.save("tasks", { id: t.id, completedAt: undefined }); return; }
  if ((t.repeat === "DAILY" || t.repeat === "WEEKLY") && t.dueDate) {
    const step = t.repeat === "DAILY" ? 1 : 7;
    const limit = t.dueDate > today() ? t.dueDate : today();
    let d = t.dueDate;
    do { d = addDays(d, step); } while (d <= limit);
    store.save("tasks", { id: t.id, dueDate: d });
    toast(`Feta. Torna ${d === addDays(today(), 1) ? "demà" : "el " + d}`);
    return;
  }
  store.save("tasks", { id: t.id, completedAt: store.nowIso() });
}

/* ---------- Tasca ---------- */

export function taskForm(t, defaults = {}) {
  const v = t || defaults;
  openForm({
    title: t ? "Edita la tasca" : "Nova tasca",
    html: `
      <label class="f">Títol<input name="title" value="${esc(v.title || "")}" required></label>
      <label class="f">Detalls<textarea name="details" style="min-height:70px">${esc(v.details || "")}</textarea></label>
      <div class="row">
        <label class="f">Data<input type="date" name="dueDate" value="${esc(v.dueDate || "")}"></label>
        <label class="f">Hora<input type="time" name="dueTime" value="${esc(v.dueTime || "")}"></label>
      </div>
      <div class="row">
        <label class="f">Repetició<select name="repeat">${opts(REPEATS, v.repeat || "NONE")}</select></label>
        <label class="f">Avís<select name="remind">${opts(REMINDS, v.remindMinutesBefore)}</select></label>
      </div>`,
    onDelete: t ? () => store.remove("tasks", t.id) : null,
    onSubmit(form) {
      const f = formData(form);
      const title = f.title.trim();
      if (!title) return "La tasca necessita un títol.";
      if (f.dueTime && !f.dueDate) return "Una hora límit necessita una data.";
      if (f.repeat !== "NONE" && !f.dueDate) return "Una repetició necessita una data.";
      if (f.remind !== "" && !f.dueTime) return "Un avís necessita una hora límit.";
      store.save("tasks", {
        ...(t ? { id: t.id } : {}),
        title, details: f.details.trim() || undefined,
        dueDate: f.dueDate || undefined, dueTime: f.dueTime || undefined,
        repeat: f.repeat, remindMinutesBefore: f.remind === "" ? undefined : Number(f.remind),
      });
    },
  });
}

/* ---------- Esdeveniment ---------- */

export function eventForm(e, defaults = {}) {
  const day = defaults.date || today();
  let sd = day, st = "09:00", ed = day, et = "10:00", allDay = false;
  if (e) {
    allDay = !!e.allDay;
    sd = e.start.slice(0, 10); st = e.start.slice(11, 16) || "09:00";
    ed = e.end.slice(0, 10); et = e.end.slice(11, 16) || "10:00";
    if (allDay) ed = addDays(ed, -1);
  }
  const dlg = openForm({
    title: e ? "Edita l'esdeveniment" : "Nou esdeveniment",
    html: `
      <label class="f">Títol<input name="title" value="${esc(e?.title || "")}" required></label>
      <label class="f" style="display:flex;gap:8px;align-items:center;flex-direction:row"><input type="checkbox" name="allDay"${allDay ? " checked" : ""}> Tot el dia</label>
      <div class="row">
        <label class="f">Inici<input type="date" name="sd" value="${sd}"></label>
        <label class="f tm">Hora d'inici<input type="time" name="st" value="${st}"></label>
      </div>
      <div class="row">
        <label class="f">Final<input type="date" name="ed" value="${ed}"></label>
        <label class="f tm">Hora de final<input type="time" name="et" value="${et}"></label>
      </div>
      <label class="f">Lloc<input name="location" value="${esc(e?.location || "")}"></label>
      <label class="f">Detalls<textarea name="details" style="min-height:70px">${esc(e?.details || "")}</textarea></label>
      <div class="row">
        <label class="f">Calendari<select name="calendar">${opts([["", "Cap"], ...store.CALENDARS], e?.calendar)}</select></label>
        <label class="f">Repetició<select name="repeat">${opts(EVENT_REPEATS, e?.repeat || "NONE")}</select></label>
      </div>`,
    onDelete: e ? () => store.remove("events", e.id) : null,
    onSubmit(form) {
      const f = formData(form);
      const title = f.title.trim();
      if (!title) return "L'esdeveniment necessita un títol.";
      if (!f.sd) return "Posa la data d'inici.";
      const all = form.elements.allDay.checked;
      const lastDay = f.ed || f.sd;
      let start, end;
      if (all) {
        if (lastDay < f.sd) return "El final ha de ser posterior a l'inici.";
        start = `${f.sd}T00:00`; end = `${addDays(lastDay, 1)}T00:00`;
      } else {
        start = `${f.sd}T${f.st || "09:00"}`;
        end = `${lastDay}T${f.et || "10:00"}`;
        if (end <= start) return "El final ha de ser posterior a l'inici.";
      }
      store.save("events", {
        ...(e ? { id: e.id } : {}),
        title, start, end, timeZone: e?.timeZone || ZONE, allDay: all,
        location: f.location.trim() || undefined, details: f.details.trim() || undefined, repeat: f.repeat, calendar: f.calendar || undefined,
      });
    },
    onOpen(form) {
      const sync = () => form.querySelectorAll(".tm").forEach((el) => { el.style.display = form.elements.allDay.checked ? "none" : ""; });
      form.elements.allDay.addEventListener("change", sync); sync();
      // Un aniversari es repeteix cada any: es tria sol, i es desfà si el conjunt canvia i ningú no ho ha tocat.
      const { calendar, repeat } = form.elements;
      let auto = false;
      repeat.addEventListener("change", () => { auto = false; });
      calendar.addEventListener("change", () => {
        if (calendar.value === "aniversaris" && repeat.value === "NONE") { repeat.value = "YEARLY"; auto = true; }
        else if (calendar.value !== "aniversaris" && auto) { repeat.value = "NONE"; auto = false; }
      });
    },
  });
  return dlg;
}

/* ---------- Idea (nota) ---------- */

export function noteForm(n, defaults = {}) {
  const v = n || defaults;
  openForm({
    title: n ? "Edita la idea" : "Nova idea",
    html: `
      <label class="f">Títol (opcional)<input name="title" value="${esc(v.title || "")}"></label>
      <label class="f">Idea<textarea name="body" required style="min-height:160px">${esc(v.body || "")}</textarea></label>
      <label class="f">Etiquetes, separades per comes<input name="tags" value="${esc((v.tags || []).join(", "))}" placeholder="app, cims, estudis"></label>`,
    onDelete: n ? () => store.remove("notes", n.id) : null,
    onSubmit(form) {
      const f = formData(form);
      if (!f.body.trim()) return "Escriu el text de la idea.";
      const tags = [...new Set(f.tags.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))];
      store.save("notes", { ...(n ? { id: n.id } : {}), title: f.title.trim() || undefined, body: f.body.trim(), tags: tags.length ? tags : undefined });
    },
  });
}
