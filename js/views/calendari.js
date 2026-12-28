// Calendari: el mes en setmanes, amb els esdeveniments com a cintes i el dia obert dins de la seva setmana.
// render() pinta l'estat tal com és, sense moviment. El moviment l'afegeixen les accions (paint), perquè un repintat
// per sincronització no torni a animar res.
import * as store from "../store.js";
import { $, $$, esc, today, ymd, addDays, diffDays, mondayOf, parseYmd, MONTHS, DOW, DAYS, cap, still, move as animate, layout, isFit } from "../util.js";
import { eventsOn, tasksOn, eventForm, taskForm, toggleTask, repeatLabel, setClass, setMark } from "../forms.js";

// Files d'esdeveniments per setmana. A l'ordinador depèn de l'alçada de la finestra (fitWeeks).
let LANES = 3;

const monthOf = (day) => { const d = parseYmd(day); return { y: d.getFullYear(), m: d.getMonth() }; };
let cur = monthOf(today());
/** Hi ha lloc per tenir sempre un dia obert al costat del mes. */
const wide = () => isFit() && innerWidth >= 1200;
/** Dia obert, o null. */
let sel = innerWidth > 860 && innerWidth < 1200 ? null : today();
// Conjunts amagats amb la llegenda.
const hidden = new Set();
const shown = (e) => !hidden.has(e.calendar);

/* ---------- Dibuix ---------- */

/** Cintes d'una setmana i quantes files ocupen: cada tram de dies seguits d'un element, col·locat a la primera fila lliure. */
function ribbons(days, events, tasks) {
  const runs = new Map();
  const list = [];
  days.forEach((d, i) => {
    for (const [kind, items] of [["ev", events[i]], ["tk", tasks[i]]]) for (const item of items) {
      const key = `${kind}/${item.id}`;
      const run = runs.get(key);
      if (run && run.to === i - 1) { run.to = i; continue; }
      const next = { key, kind, item, from: i, to: i };
      runs.set(key, next); list.push(next);
    }
  });
  // Primer les llargues; en cas d'empat es manté l'ordre del dia.
  list.sort((a, b) => (b.to - b.from) - (a.to - a.from) || a.from - b.from);
  const lanes = [];
  for (const r of list) {
    let lane = lanes.findIndex((used) => used.slice(r.from, r.to + 1).every((x) => !x));
    if (lane < 0) lane = lanes.push(Array(7).fill(false)) - 1;
    lanes[lane].fill(true, r.from, r.to + 1);
    r.lane = lane;
  }
  const more = days.map((_, i) => lanes.slice(LANES).filter((used) => used[i]).length);
  const html = list.filter((r) => r.lane < LANES).map((r) => {
    const { item, kind } = r;
    const at = `style="grid-column:${r.from + 1}/${r.to + 2};grid-row:${r.lane + 2}" data-rib="${r.key}/${days[r.from]}"`;
    if (kind === "tk") return `<span class="rib tk${item.completedAt ? " done" : ""}" ${at}>${esc(item.title)}</span>`;
    const time = !item.allDay && r.from === r.to ? `<time>${esc(item.start.slice(11, 16))}</time>` : "";
    return `<span class="rib ${setClass(item)}" ${at}>${setMark(item)}${time}${esc(item.title)}</span>`;
  }).join("") + more.map((n, i) => (n ? `<span class="rib-more" style="grid-column:${i + 1};grid-row:${isFit() ? 1 : LANES + 2}">+${n}</span>` : "")).join("");
  return { html, lanes: Math.min(LANES, Math.max(1, lanes.length)) };
}

/** Reparteix l'alçada lliure de la finestra entre les setmanes. Retorna l'alçada de cada una, o null al mòbil. */
function fitWeeks(box, count) {
  if (!isFit()) { LANES = 3; return null; }
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const top = box.getBoundingClientRect().top + scrollY;
  const bottom = parseFloat(getComputedStyle(box.closest(".main")).paddingBottom);
  const free = Math.floor((innerHeight - top - bottom) / count);
  const day = 2.375 * rem + 10, lane = 1.5 * rem + 3;
  LANES = Math.min(5, Math.max(0, Math.floor((free - day) / lane)));
  return Math.max(free, Math.ceil(day));
}

function weekHtml(days, t) {
  const events = days.map((d) => eventsOn(d).filter(shown)), tasks = days.map(tasksOn);
  const cells = days.map((d, i) => {
    const dt = parseYmd(d), n = events[i].length + tasks[i].length;
    const cls = [dt.getMonth() !== cur.m && "out", d < t && "past", d === t && "today", d === sel && "sel", i > 4 && "end"].filter(Boolean).join(" ");
    return `<button class="day ${cls}" style="grid-column:${i + 1}" data-day="${d}" aria-expanded="${d === sel}"${d === t ? ' aria-current="date"' : ""} aria-label="${DAYS[dt.getDay()]} ${dt.getDate()} de ${MONTHS[dt.getMonth()]}${n ? `, ${n} ${n === 1 ? "cosa" : "coses"}` : ""}">${d === sel ? '<i class="cursor"></i>' : ""}<span class="d">${dt.getDate()}</span></button>`;
  }).join("");
  const { html, lanes } = ribbons(days, events, tasks);
  return `<div class="week${lanes ? "" : " bare"}" style="--lanes:${lanes}" data-week="${days[0]}">${cells}${html}</div>${!isFit() && days.includes(sel) ? panelHtml(sel) : ""}`;
}

function when(day) {
  const n = diffDays(today(), day);
  if (n === 0) return "avui";
  if (Math.abs(n) === 1) return n > 0 ? "demà" : "ahir";
  return n > 0 ? `d'aquí a ${n} dies` : `fa ${-n} dies`;
}

function panelHtml(day) {
  const d = parseYmd(day);
  const all = eventsOn(day), events = all.filter(shown), tasks = tasksOn(day);
  const away = all.length - events.length;
  return `<section class="open" aria-label="${DAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}">
    <div class="open-day"><b>${d.getDate()}</b><span>${cap(DAYS[d.getDay()])}<small>${when(day)}</small></span></div>
    <div class="open-list" data-fit="dia-${day}">
      ${events.map((e) => `<button class="thing ${setClass(e)}" data-ev="${e.id}"><span class="when">${e.allDay ? "tot el dia" : esc(e.start.slice(11, 16))}</span><span class="what">${setMark(e)}${esc(e.title)}<small>${esc([e.location, repeatLabel(e)].filter(Boolean).join(" · "))}</small></span></button>`).join("")}
      ${tasks.map((x) => `<div class="thing tk${x.completedAt ? " done" : ""}"><button class="chk" role="checkbox" aria-checked="${!!x.completedAt}" aria-label="Feta: ${esc(x.title)}" data-toggle="${x.id}"></button><button class="what" data-tk="${x.id}">${esc(x.title)}<small>${x.dueTime ? esc(x.dueTime) : "Tasca"}</small></button></div>`).join("")}
      ${away ? `<p>${away} ${away === 1 ? "esdeveniment amagat" : "esdeveniments amagats"} pel filtre.</p>` : !events.length && !tasks.length ? "<p>Res programat aquest dia.</p>" : ""}
    </div>
    <div class="open-acts"><button class="btn sm" data-addev>+ Esdeveniment</button><button class="btn sm" data-addtask>+ Tasca</button></div>
  </section>`;
}

/* ---------- Moviment ---------- */

const move = (node, frames, opts = {}) => animate(node, frames, { duration: 420, ...opts });
const boxes = (root, sel, key) => new Map($$(sel, root).map((n) => [n.dataset[key], n.getBoundingClientRect()]));

/** Canvi de mes: les setmanes velles surten per un costat i les noves entren per l'altre, una darrere l'altra. */
function slideMonth(el, old, dir, offset = 0) {
  const cal = $(".cal", el);
  move($(".cal-title span", el), [{ transform: `translateY(${dir * 100}%)` }, { transform: "none" }], { duration: 520 });
  if (still()) return;
  const w = cal.clientWidth;
  old.classList.add("leaving"); old.inert = true; old.style.transform = ""; old.style.top = `${$(".weeks", el).offsetTop}px`;
  cal.append(old);
  const weeks = (root) => [...root.children].filter((n) => n.matches(".week, .open"));
  weeks(old).forEach((n, i) => move(n, [{ transform: `translateX(${offset}px)` }, { transform: `translateX(${-dir * w}px)` }], { delay: i * 28, fill: "both" }));
  weeks($(".weeks", el)).forEach((n, i) => move(n, [{ transform: `translateX(${dir * w + offset}px)` }, { transform: "none" }], { delay: i * 28 }));
  setTimeout(() => old.remove(), 640);
}

/** Tot el que ja hi era va del lloc on era al nou; les cintes noves es despleguen. */
function settle(el, before) {
  for (const w of $$(".week", el)) {
    const b = before.weeks.get(w.dataset.week);
    const dy = b ? b.top - w.getBoundingClientRect().top : 0;
    if (dy) move(w, [{ transform: `translateY(${dy}px)` }, { transform: "none" }]);
  }
  // Les cintes es mouen dins de la setmana, que ja porta el seu desplaçament.
  for (const r of $$(".rib", el)) {
    const lane = before.lanes.get(r.dataset.rib);
    if (lane === undefined) move(r, [{ transform: "scaleX(0)" }, { transform: "none" }]);
    else if (lane !== r.offsetTop) move(r, [{ transform: `translateY(${lane - r.offsetTop}px)` }, { transform: "none" }]);
  }
  const cursor = $(".cursor", el);
  if (cursor && before.cursor) {
    // Es compara amb la posició dins de la quadrícula, sense comptar el que s'estan movent les setmanes.
    const now = place(cursor);
    move(cursor, [{ transform: `translate(${before.cursor.x - now.x}px, ${before.cursor.y - now.y}px)` }, { transform: "none" }], { duration: 480 });
  } else if (cursor) move(cursor, [{ transform: "scale(0)" }, { transform: "none" }]);
}
function place(node) {
  const day = node.closest(".day"), week = node.closest(".week");
  return { x: day.offsetLeft, y: week.offsetTop };
}
const snapshot = (el) => ({
  weeks: boxes(el, ".week", "week"),
  lanes: new Map($$(".rib", el).map((r) => [r.dataset.rib, r.offsetTop])),
  cursor: $(".cursor", el) && place($(".cursor", el)),
});

function unfold(el, dir) {
  const panel = $(".open", el);
  if (!panel) return;
  move(panel, [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0)" }]);
  move($(".open-day b", panel), [{ transform: `translateY(${dir >= 0 ? 60 : -60}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520 });
  $$(".open-list > *, .open-acts > *", panel).forEach((n, i) => move(n, [{ transform: "translateY(14px)", opacity: 0 }, { transform: "none", opacity: 1 }], { delay: 70 + i * 45 }));
}

/* ---------- Accions ---------- */

function goMonth(el, target, { day = null, offset = 0 } = {}) {
  const dir = Math.sign((target.y - cur.y) * 12 + target.m - cur.m);
  if (!dir) return;
  const old = $(".weeks", el), rail = $(".rail i", el)?.getBoundingClientRect();
  // Amb el dia al costat, en canviar de mes s'obre avui o el dia 1.
  if (!day && wide()) { const t = today(), m = monthOf(t); day = m.y === target.y && m.m === target.m ? t : ymd(new Date(target.y, target.m, 1)); }
  cur = target; sel = day;
  calendari.render(el);
  const bar = $(".rail i", el);
  if (rail) move(bar, [{ transform: `translateX(${rail.left - bar.getBoundingClientRect().left}px)` }, { transform: "none" }], { duration: 520 });
  slideMonth(el, old, dir, offset);
  if (day) unfold(el, dir);
}
const shift = (n) => { const d = new Date(cur.y, cur.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; };

/** Obre un dia, o el tanca si ja era obert. */
function openDay(el, day, { toggle = true } = {}) {
  const m = monthOf(day);
  if (m.y !== cur.y || m.m !== cur.m) goMonth(el, m, { day });
  else {
    const dir = sel && sel > day ? -1 : 1;
    const before = snapshot(el);
    sel = toggle && sel === day ? null : day;
    calendari.render(el);
    settle(el, before);
    unfold(el, dir);
  }
  $(`.weeks [data-day="${day}"]`, el)?.focus({ preventScroll: true });
  if (sel && !isFit()) $(".open", el).scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" });
}

async function toggleSet(el, set) {
  if (hidden.delete(set)) {
    const before = snapshot(el);
    calendari.render(el); settle(el, before);
  } else {
    hidden.add(set);
    const out = $$(`.rib.set-${set}`, el).map((r) => move(r, [{ transform: "none" }, { transform: "scaleX(0)" }], { duration: 200, easing: "ease-in", fill: "both" }));
    await Promise.allSettled(out.map((a) => a?.finished));
    // Mentrestant es pot haver canviat de pestanya.
    if (!$(".cal", el)) return;
    const before = snapshot(el);
    calendari.render(el); settle(el, before);
  }
  $(`[data-set="${set}"]`, el).focus({ preventScroll: true });
}

/** Lliscar amb el dit: el mes segueix el moviment i canvia si s'ha arrossegat prou. */
function swipe(el, cal) {
  let from = null, dx = 0;
  const weeks = $(".weeks", cal);
  cal.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" && e.isPrimary) { from = { x: e.clientX, y: e.clientY }; dx = 0; } });
  cal.addEventListener("pointermove", (e) => {
    if (!from || !e.isPrimary) return;
    dx = e.clientX - from.x;
    if (Math.abs(dx) > 8) weeks.style.transform = `translateX(${dx}px)`;
  });
  const end = (e) => {
    if (!from || !e.isPrimary) return;
    from = null;
    if (Math.abs(dx) <= 8) return;
    // El clic que ve després d'arrossegar no ha d'obrir cap dia.
    cal.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => cal.removeEventListener("click", stop, { capture: true }), 60);
    if (e.type === "pointerup" && Math.abs(dx) > 56) return goMonth(el, shift(dx < 0 ? 1 : -1), { offset: dx });
    weeks.style.transform = "";
    move(weeks, [{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 300 });
  };
  const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
  cal.addEventListener("pointerup", end);
  cal.addEventListener("pointercancel", end);
}

const KEYS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

export const calendari = {
  id: "calendari", label: "Calendari",
  icon: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  badge: () => "",

  render(el) {
    const entering = !$(".cal", el);
    const start = mondayOf(ymd(new Date(cur.y, cur.m, 1)));
    const last = ymd(new Date(cur.y, cur.m + 1, 0));
    const t = today();
    const mondays = [];
    for (let d = start; d <= last; d = addDays(d, 7)) mondays.push(d);

    el.innerHTML = `
      <div class="cal-top">
        <div><div class="lab">Calendari ${cur.y}</div><h1 class="cal-title" aria-label="${MONTHS[cur.m]} ${cur.y}"><span>${cap(MONTHS[cur.m])}<em>.</em></span></h1></div>
        <div class="cal-sets" role="group" aria-label="Conjunts que es mostren">${store.CALENDARS.map(([id, name]) => `<button class="set-${id}" data-set="${id}" aria-pressed="${!hidden.has(id)}"><span class="mark" aria-hidden="true">${name[0]}</span>${name}</button>`).join("")}</div>
        <div class="cal-nav">
          <button data-nav="-1" aria-label="Mes anterior" title="Mes anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H4M11 5l-7 7 7 7"/></svg></button>
          <button data-nav="0">Avui</button>
          <button data-nav="1" aria-label="Mes següent" title="Mes següent"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17M13 5l7 7-7 7"/></svg></button>
        </div>
      </div>
      <div class="rail" role="group" aria-label="Mesos de ${cur.y}">${MONTHS.map((m, i) => `<button data-month="${i}" aria-label="${m}"${i === cur.m ? ' aria-current="true"' : ""}>${m.slice(0, 3)}</button>`).join("")}<i style="left:${(cur.m * 100) / 12}%"></i></div>
      <div class="month${isFit() && sel ? " with" : ""}"><div class="cal"><div class="dows" aria-hidden="true">${DOW.map((d) => `<span>${d}</span>`).join("")}</div><div class="weeks"></div></div>${isFit() && sel ? panelHtml(sel) : ""}</div>`;
    const box = $(".weeks", el), height = fitWeeks(box, mondays.length);
    if (height) box.style.setProperty("--week", `${height}px`);
    box.innerHTML = mondays.map((d) => weekHtml([0, 1, 2, 3, 4, 5, 6].map((i) => addDays(d, i)), t)).join("");
    layout(el);

    const cal = $(".cal", el);
    swipe(el, cal);
    cal.onkeydown = (e) => {
      const day = e.target.dataset.day;
      if (day && KEYS[e.key]) { e.preventDefault(); openDay(el, addDays(day, KEYS[e.key]), { toggle: false }); }
    };
    if (entering) {
      move($(".cal-title span", el), [{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 600 });
      $$(".week", el).forEach((w, i) => move(w, [{ transform: "translateY(24px)", opacity: 0 }, { transform: "none", opacity: 1 }], { delay: i * 45 }));
      $$(".rib", el).forEach((r, i) => move(r, [{ transform: "scaleX(0)" }, { transform: "none" }], { delay: 200 + i * 30 }));
    }

    el.onclick = (e) => {
      const at = (name) => e.target.closest(`[data-${name}]`)?.dataset[name];
      const nav = at("nav"), month = at("month"), set = at("set"), day = at("day");
      if (nav === "0") {
        if (sel === today() && $(".today", el)) return;
        return openDay(el, today(), { toggle: false });
      }
      if (nav) { goMonth(el, shift(Number(nav))); $(`[data-nav="${nav}"]`, el).focus({ preventScroll: true }); return; }
      if (month) { goMonth(el, { y: cur.y, m: Number(month) }); $(`[data-month="${month}"]`, el).focus({ preventScroll: true }); return; }
      if (set) return toggleSet(el, set);
      if (day) return openDay(el, day);
      if (at("addev") !== undefined) return eventForm(null, { date: sel });
      if (at("addtask") !== undefined) return taskForm(null, { dueDate: sel });
      if (at("ev")) return eventForm(store.get("events", at("ev")));
      if (at("toggle")) { const x = store.get("tasks", at("toggle")); if (x) toggleTask(x); return; }
      if (at("tk")) taskForm(store.get("tasks", at("tk")));
    };
  },
};
