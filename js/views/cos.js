// Cos: mapa de músculs, galeria de màquines i mesures.
import * as store from "../store.js";
import { esc, today, addDays, mondayOf, prettyDate, openForm, openPanel, formData, num, lineChart, barChart, diffDays } from "../util.js";
import { MUSCLES, musclesOf, keyOf, bodyMap, machineArt } from "../muscles.js";

const fmt = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
const fmt2 = (n) => String(Math.round(n * 100) / 100).replace(".", ",");
const withUnit = (n, unit) => fmt2(n) + (unit ? " " + unit : "");

// Mesures en l'ordre en què es veuen. Cada una té una xifra principal i, si cal, la mateixa dada en una altra unitat.
const METRICS = [
  ["Pes", ["weightKg", "kg"]],
  ["Greix corporal", ["bodyFatPct", "%"], ["fatMassKg", "kg"]],
  ["Massa muscular", ["muscleMassKg", "kg"], ["musclePct", "%"]],
  ["Múscul esquelètic", ["skeletalMuscleKg", "kg"], ["skeletalMusclePct", "%"]],
  ["Greix visceral", ["visceralFat", ""]],
  ["Greix subcutani", ["subcutaneousFatPct", "%"]],
  ["Aigua corporal", ["waterPct", "%"], ["waterMassKg", "kg"]],
  ["Proteïna", ["proteinPct", "%"], ["proteinMassKg", "kg"]],
  ["Massa òssia", ["boneMassKg", "kg"], ["bonePct", "%"]],
  ["Pes sense greix", ["fatFreeMassKg", "kg"]],
  ["IMC", ["bmi", ""]],
  ["Edat metabòlica", ["metabolicAge", "anys"]],
  ["Metabolisme basal", ["bmrKcal", "kcal"]],
  ["Cintura", ["waistCm", "cm"]],
];
const FIELDS = METRICS.flatMap(([label, ...vals]) => vals.map(([key, unit]) => ({ key, unit, label })));

// El que hi ha triat a la pàgina es conserva quan es repinta.
let muscle = null, reading = null, metric = "weightKg";

function exRow(x = {}) {
  return `<div class="ex-row">
    <input name="ex_name" placeholder="Exercici" value="${esc(x.name || "")}" aria-label="Exercici">
    <input name="ex_sets" inputmode="numeric" placeholder="Sèries" value="${x.sets ?? ""}" aria-label="Sèries">
    <input name="ex_reps" inputmode="numeric" placeholder="Reps" value="${x.reps ?? ""}" aria-label="Repeticions">
    <input name="ex_kg" inputmode="decimal" placeholder="kg" value="${x.kg ?? ""}" aria-label="Pes en kg">
    <button type="button" class="btn ico" data-rm aria-label="Treu la fila">×</button></div>`;
}

function workoutForm(w) {
  openForm({
    title: w ? "Edita la sessió" : "Nova sessió",
    html: `
      <div class="row">
        <label class="f">Dia<input type="date" name="date" value="${w?.date || today()}"></label>
        <label class="f">Durada (min)<input name="minutes" inputmode="numeric" value="${w?.minutes ?? ""}" placeholder="60"></label>
      </div>
      <label class="f">Nom de la sessió<input name="title" value="${esc(w?.title || "")}" placeholder="Pit i tríceps" required></label>
      <div><div class="lab" style="margin-bottom:8px">Exercicis</div><div data-rows>${(w?.exercises?.length ? w.exercises : [{}]).map(exRow).join("")}</div>
        <button type="button" class="btn sm" data-add>+ Afegeix un exercici</button></div>
      <label class="f">Notes<textarea name="note" style="min-height:60px">${esc(w?.note || "")}</textarea></label>`,
    onDelete: w ? () => store.remove("workouts", w.id) : null,
    onSubmit(form) {
      const f = formData(form);
      if (!f.title.trim()) return "Posa un nom a la sessió.";
      if (!f.date) return "Posa el dia.";
      const names = [...form.querySelectorAll("[name=ex_name]")];
      const rows = [...form.querySelectorAll(".ex-row")];
      const exercises = [];
      for (let i = 0; i < rows.length; i++) {
        const name = names[i].value.trim();
        const get = (n) => num(rows[i].querySelector(`[name=${n}]`).value);
        if (!name) continue;
        exercises.push({ name, sets: get("ex_sets"), reps: get("ex_reps"), kg: get("ex_kg") });
      }
      const minutes = num(f.minutes);
      store.save("workouts", { ...(w ? { id: w.id } : {}), date: f.date, title: f.title.trim(), minutes: minutes && minutes > 0 ? Math.round(minutes) : undefined, exercises: exercises.length ? exercises : undefined, note: f.note.trim() || undefined });
    },
    onOpen(form) {
      form.addEventListener("click", (e) => {
        if (e.target.closest("[data-add]")) form.querySelector("[data-rows]").insertAdjacentHTML("beforeend", exRow());
        const rm = e.target.closest("[data-rm]");
        if (rm && form.querySelectorAll(".ex-row").length > 1) rm.closest(".ex-row").remove();
      });
    },
  });
}

function bodyForm(b) {
  openForm({
    title: b ? "Edita les mesures" : "Registra mesures",
    html: `
      <div class="row">
        <label class="f">Dia<input type="date" name="date" value="${b?.date || today()}"></label>
        <label class="f">Pes (kg)<input name="w" inputmode="decimal" value="${b?.weightKg ?? ""}" placeholder="68,5"></label>
        <label class="f">Cintura (cm)<input name="c" inputmode="decimal" value="${b?.waistCm ?? ""}"></label>
      </div>
      <details class="more"${FIELDS.some((f) => store.BODY_METRICS.includes(f.key) && b?.[f.key]) ? " open" : ""}><summary>Dades de la bàscula</summary><div class="row">
        ${FIELDS.filter((f) => store.BODY_METRICS.includes(f.key)).map((f) => `<label class="f">${f.label}${f.unit ? ` (${f.unit})` : ""}<input name="${f.key}" inputmode="decimal" value="${b?.[f.key] ?? ""}"></label>`).join("")}
      </div></details>
      <label class="f">Nota<input name="note" value="${esc(b?.note || "")}"></label>`,
    onDelete: b ? () => store.remove("body", b.id) : null,
    onSubmit(form) {
      const f = formData(form);
      const w = num(f.w), c = num(f.c);
      if (!f.date) return "Posa el dia.";
      const extra = Object.fromEntries(store.BODY_METRICS.map((k) => [k, num(f[k])]));
      if ([w, c, ...Object.values(extra)].every((v) => v === undefined)) return "Escriu almenys una mesura.";
      const bad = FIELDS.find(({ key, unit }) => extra[key] !== undefined && (extra[key] <= 0 || (unit === "%" && extra[key] > 100)));
      if (bad) return `Revisa «${bad.label}»: sembla fora de rang.`;
      if ((w !== undefined && (w < 20 || w > 400)) || (c !== undefined && (c < 20 || c > 300))) return "Revisa els valors: semblen fora de rang.";
      store.save("body", { ...(b ? { id: b.id } : {}), date: f.date, weightKg: w, waistCm: c, ...extra, note: f.note.trim() || undefined });
    },
  });
}

/* ---------- Màquines i músculs ---------- */

const better = (a, b) => (a.kg || 0) - (b.kg || 0) || (a.reps || 0) - (b.reps || 0);
const load = (x) => (x.kg ? `${fmt(x.kg)} kg${x.reps ? " × " + x.reps : ""}` : x.reps ? `${x.reps} reps` : "Sense pes");
const daysAgo = (day) => { const n = diffDays(day, today()); return n <= 0 ? "avui" : n === 1 ? "ahir" : `fa ${n} dies`; };

/** Una entrada per exercici, amb tots els registres (el més recent primer) i el rècord. */
function machines(workouts) {
  const map = new Map();
  for (const w of workouts) for (const x of w.exercises || []) {
    const key = keyOf(x.name);
    if (!map.has(key)) map.set(key, { key, name: x.name, ...musclesOf(x.name), log: [] });
    map.get(key).log.push({ ...x, date: w.date, workout: w.id });
  }
  for (const m of map.values()) m.best = m.log.reduce((a, b) => (better(b, a) > 0 ? b : a));
  return [...map.values()].sort((a, b) => better(b.best, a.best));
}

/** Què se sap d'un múscul a partir dels exercicis registrats. */
function muscleInfo(id, list) {
  const main = list.filter((m) => m.main.includes(id)), sec = list.filter((m) => m.sec.includes(id));
  const log = [...main, ...sec].flatMap((m) => m.log);
  const last = log.reduce((d, x) => (x.date > d ? x.date : d), "");
  const n = last ? diffDays(last, today()) : null;
  return {
    main, sec, last,
    level: n === null ? 0 : n <= 7 ? 3 : n <= 30 ? 2 : 1,
    recent: new Set(log.filter((x) => diffDays(x.date, today()) < 30).map((x) => x.workout)).size,
  };
}

function machinePanel(m) {
  const names = (ids) => ids.map((id) => MUSCLES[id]).join(", ");
  const byDay = new Map();
  for (const x of m.log) if (x.kg) byDay.set(x.date, Math.max(x.kg, byDay.get(x.date) || 0));
  const points = [...byDay].map(([x, y]) => ({ x, y })).sort((a, b) => (a.x < b.x ? -1 : 1));
  openPanel({
    title: m.name,
    html: `${m.main.length ? `<p class="mut" style="margin:0">${esc(names(m.main))}${m.sec.length ? ` · també ${esc(names(m.sec).toLowerCase())}` : ""}</p>` : ""}
      ${points.length > 1 ? lineChart(points, { unit: "kg" }) : ""}
      <div class="list">${m.log.map((x) => `<button type="button" class="line" data-w="${x.workout}"><span>${load(x)}${x.sets ? ` · ${x.sets} ${x.sets === 1 ? "sèrie" : "sèries"}` : ""}</span><small>${esc(prettyDate(x.date, true))}${x === m.best ? " · rècord" : ""}</small></button>`).join("")}</div>`,
    onClick(e, close) {
      const w = e.target.closest("[data-w]");
      if (w) { close(); workoutForm(store.get("workouts", w.dataset.w)); }
    },
  });
}

const LEVELS = ["Sense registres", "Fa més de 30 dies", "Últims 30 dies", "Últims 7 dies"];

function muscleSection(list) {
  const info = Object.fromEntries(Object.keys(MUSCLES).map((id) => [id, muscleInfo(id, list)]));
  if (!muscle) {
    const trained = Object.keys(MUSCLES).filter((id) => info[id].main.length);
    muscle = trained.sort((a, b) => (info[a].last < info[b].last ? 1 : -1))[0] || "pit";
  }
  const it = info[muscle];
  const top = it.main[0];
  const rows = [...it.main.map((m) => [m, "Principal"]), ...it.sec.map((m) => [m, "Secundari"])];
  return `<section class="card muscles"><h2>Músculs</h2>
    <div class="mapcol">${bodyMap((id) => info[id].level, muscle)}
      <div class="legend">${LEVELS.map((l, i) => `<span><i class="s${i}"></i>${l}</span>`).reverse().join("")}</div></div>
    <div class="infocol">
      <div class="chips" role="group" aria-label="Tria un múscul">${Object.entries(MUSCLES).map(([id, l]) => `<button type="button" class="chip${id === muscle ? " on" : ""}" aria-pressed="${id === muscle}" data-m="${id}">${l}</button>`).join("")}</div>
      <h3>${MUSCLES[muscle]}</h3>
      ${rows.length ? `<div class="facts">
          <div><span class="lab">Màxim</span><b>${top?.best.kg ? fmt(top.best.kg) + "<small>kg</small>" : "–"}</b><small>${top?.best.kg ? esc(top.name) : "Cap exercici principal amb pes"}</small></div>
          <div><span class="lab">Últim cop</span><b>${diffDays(it.last, today()) > 0 ? diffDays(it.last, today()) + "<small>dies</small>" : "Avui"}</b><small>${esc(prettyDate(it.last, true))}</small></div>
          <div><span class="lab">En 30 dies</span><b>${it.recent}</b><small>${it.recent === 1 ? "sessió" : "sessions"}</small></div>
        </div>
        <div class="list">${rows.map(([m, role]) => `<button type="button" class="line" data-x="${esc(m.key)}"><span>${esc(m.name)}<small>${role}</small></span><span>${load(m.best)}<small>${daysAgo(m.log[0].date)}</small></span></button>`).join("")}</div>`
      : '<div class="empty">Encara no hi ha cap exercici registrat que treballi aquest múscul.</div>'}
    </div></section>`;
}

function gallery(list) {
  return `<section class="sec"><h2>Màquines</h2>${list.length ? `<div class="gallery">${list.map((m) => `
    <button type="button" class="card machine" data-x="${esc(m.key)}">${machineArt(m.art)}
      <span class="name">${esc(m.name)}</span>
      <span class="max">${m.best.kg ? `${fmt(m.best.kg)}<small>kg${m.best.reps ? " × " + m.best.reps : ""}</small>` : m.best.reps ? `${m.best.reps}<small>reps</small>` : "–"}</span>
      <span class="meta">Rècord del ${esc(prettyDate(m.best.date, true))}</span>
      <span class="meta">${m.main.length ? esc(m.main.map((id) => MUSCLES[id]).join(", ")) : "Múscul sense assignar"}</span>
    </button>`).join("")}</div>` : '<div class="card empty">Quan registris exercicis en una sessió, aquí hi sortirà cada màquina.</div>'}</section>`;
}

/* ---------- Mesures ---------- */

function measures(body) {
  if (!body.length) return '<section class="sec"><h2>Mesures</h2><div class="card empty">Registra les dades de la bàscula per veure-les aquí.</div></section>';
  const b = body.find((x) => x.id === reading) || body[0];
  const older = body.slice(body.indexOf(b) + 1);
  const tiles = METRICS.map(([label, ...vals]) => {
    const [first, second] = vals.filter(([k]) => b[k] !== undefined);
    if (!first) return "";
    const [key, unit] = first;
    const prev = older.find((x) => x[key] !== undefined);
    const d = prev && Math.round((b[key] - prev[key]) * 100) / 100;
    const notes = [second && withUnit(b[second[0]], second[1]), prev && (d ? `${d > 0 ? "+" : "−"}${fmt2(Math.abs(d))} des del ${prettyDate(prev.date)}` : `igual que el ${prettyDate(prev.date)}`)].filter(Boolean);
    return `<button type="button" class="stat${key === metric ? " on" : ""}" aria-pressed="${key === metric}" data-k="${key}"><span class="lab">${label}</span><b>${fmt2(b[key])}${unit ? `<small>${unit}</small>` : ""}</b>${notes.map((n) => `<small>${n}</small>`).join("")}</button>`;
  }).join("");
  return `<section class="sec"><div class="sechead"><h2>Mesures</h2>
      <select data-day aria-label="Dia de les mesures">${body.map((x) => `<option value="${esc(x.id)}"${x === b ? " selected" : ""}>${esc(prettyDate(x.date, true))}</option>`).join("")}</select>
      <button type="button" class="btn sm" data-b="${esc(b.id)}">Edita</button></div>
    <div class="stats">${tiles}</div>
    <p class="mut hint">Són dades de tot el cos: la bàscula no les separa per múscul. Toca'n una per veure'n l'evolució.${b.note ? `<br>Nota: ${esc(b.note)}` : ""}</p></section>`;
}

export const cos = {
  id: "cos", label: "Cos",
  icon: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  badge: () => "",

  render(el) {
    const day = today();
    const wk = mondayOf(day);
    const workouts = store.list("workouts").sort((a, b) => (a.date < b.date ? 1 : -1));
    const body = store.list("body").sort((a, b) => (a.date < b.date ? 1 : -1));
    const thisWeek = workouts.filter((w) => w.date >= wk && w.date <= addDays(wk, 6));
    const minutes = thisWeek.reduce((s, w) => s + (w.minutes || 0), 0);
    const list = machines(workouts);

    const weights = body.filter((b) => b.weightKg).reverse();
    const lastW = weights[weights.length - 1];
    const ref = lastW && weights.find((b) => diffDays(b.date, lastW.date) <= 30 && b !== lastW);
    const delta = lastW && ref ? lastW.weightKg - ref.weightKg : null;

    const shown = FIELDS.find((f) => f.key === metric);
    const series = body.filter((b) => b[metric] !== undefined && diffDays(b.date, day) <= 120).map((b) => ({ x: b.date, y: b[metric] })).reverse();

    const bars = [];
    for (let i = 7; i >= 0; i--) {
      const s = addDays(wk, -7 * i);
      bars.push({ label: prettyDate(s).replace(/\.$/, ""), v: workouts.filter((w) => w.date >= s && w.date <= addDays(s, 6)).length });
    }

    el.innerHTML = `
      <div class="head"><div><div class="lab">Entrenament i mesures</div><h1>Cos<em>.</em></h1><p>Els teus músculs, les màquines i les mesures.</p></div>
        <div class="bar" style="margin:0"><button class="btn" data-body>Registra mesures</button><button class="btn pri" data-new>+ Nova sessió</button></div></div>

      <div class="stats">
        <div class="stat"><span class="lab">Sessions aquesta setmana</span><b>${thisWeek.length}</b></div>
        <div class="stat"><span class="lab">Minuts aquesta setmana</span><b>${minutes}<small>min</small></b></div>
        <div class="stat"><span class="lab">Pes actual</span><b>${lastW ? fmt(lastW.weightKg) : "–"}<small>kg</small></b></div>
        <div class="stat"><span class="lab">Canvi en 30 dies</span><b>${delta === null ? "–" : (delta > 0 ? "+" : "") + fmt(delta)}<small>kg</small></b></div>
      </div>

      ${muscleSection(list)}
      ${gallery(list)}
      ${measures(body)}

      <div class="charts">
        <div class="card"><h3>${shown.label}${shown.unit ? ` (${shown.unit})` : ""}</h3>${series.length ? lineChart(series, { unit: shown.unit }) : '<div class="empty">Cap registre els últims 120 dies.</div>'}</div>
        <div class="card"><h3>Sessions per setmana</h3>${barChart(bars)}</div>
      </div>`;

    el.querySelector("[data-new]").onclick = () => workoutForm();
    el.querySelector("[data-body]").onclick = () => bodyForm();
    const days = el.querySelector("[data-day]");
    if (days) days.onchange = () => { reading = days.value; cos.render(el); el.querySelector("[data-day]").focus(); };
    el.onclick = (e) => {
      const hit = (name) => e.target.closest(`[data-${name}]`)?.dataset[name];
      const again = (sel) => { cos.render(el); el.querySelector(sel).focus({ preventScroll: true }); };
      const m = hit("m"), x = hit("x"), k = hit("k"), b = hit("b");
      if (m) { muscle = m; again(`button[data-m="${m}"]`); }
      else if (x) machinePanel(list.find((i) => i.key === x));
      else if (k) { metric = k; again(`[data-k="${k}"]`); }
      else if (b) bodyForm(store.get("body", b));
    };
  },
};
