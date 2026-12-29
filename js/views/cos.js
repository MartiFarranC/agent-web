// Cos: mapa de músculs, galeria de màquines i mesures.
import * as store from "../store.js";
import { esc, today, addDays, mondayOf, prettyDate, relDate, openForm, openPanel, formData, num, lineChart, barChart, viewWidth, diffDays, repaint, layout, partsHtml, isFit } from "../util.js";
import { removeWithUndo } from "../forms.js";
import { MUSCLES, musclesOf, keyOf, bodyMap } from "../muscles.js";
import { machineArt } from "../machines.js";
import { LEVELS as GRADES, SOURCES, AGES, referenceOf, rate } from "../standards.js";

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
let part = "musculs", muscle = null, reading = null, metric = "weightKg", allMachines = false, allSessions = false;
const PARTS = [["musculs", "Músculs"], ["nivell", "Nivell"], ["maquines", "Màquines"], ["mesures", "Mesures"], ["sessions", "Sessions"]];
const FEW_MACHINES = 8, FEW_SESSIONS = 5;

function exRow(x = {}) {
  return `<div class="ex-row">
    <label class="f">Exercici<input name="ex_name" list="ex-names" value="${esc(x.name || "")}" autocomplete="off"></label>
    <label class="f">Sèries<input name="ex_sets" inputmode="numeric" value="${x.sets ?? ""}"></label>
    <label class="f">Reps<input name="ex_reps" inputmode="numeric" value="${x.reps ?? ""}"></label>
    <label class="f">Kg<input name="ex_kg" inputmode="decimal" value="${x.kg ?? ""}"></label>
    <button type="button" class="btn ico" data-rm aria-label="Treu l'exercici" title="Treu l'exercici">×</button></div>`;
}

function workoutForm(w) {
  const known = [...new Map(store.list("workouts").flatMap((x) => x.exercises || []).map((x) => [keyOf(x.name), x.name])).values()].sort();
  openForm({
    title: w ? "Edita la sessió" : "Nova sessió",
    html: `
      <div class="row">
        <label class="f">Dia<input type="date" name="date" value="${w?.date || today()}"></label>
        <label class="f">Durada (min)<input name="minutes" inputmode="numeric" value="${w?.minutes ?? ""}"></label>
      </div>
      <label class="f">Nom de la sessió (obligatori)<input name="title" value="${esc(w?.title || "")}" required></label>
      <div role="group" aria-label="Exercicis"><div class="lab">Exercicis</div><datalist id="ex-names">${known.map((n) => `<option value="${esc(n)}">`).join("")}</datalist><div data-rows>${(w?.exercises?.length ? w.exercises : [{}]).map(exRow).join("")}</div>
        <button type="button" class="btn sm" data-add>+ Afegeix un exercici</button></div>
      <label class="f">Notes<textarea name="note" class="short">${esc(w?.note || "")}</textarea></label>`,
    onDelete: w ? () => removeWithUndo("workouts", w.id, "Sessió esborrada") : null,
    onSubmit(form) {
      const f = formData(form);
      if (!f.title.trim()) return { field: "title", text: "Posa un nom a la sessió." };
      if (!f.date) return { field: "date", text: "Posa el dia." };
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
        if (e.target.closest("[data-add]")) {
          form.querySelector("[data-rows]").insertAdjacentHTML("beforeend", exRow());
          form.querySelector(".ex-row:last-child input").focus();
        }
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
        <label class="f">Pes (kg)<input name="w" inputmode="decimal" value="${b?.weightKg ?? ""}"></label>
        <label class="f">Cintura (cm)<input name="c" inputmode="decimal" value="${b?.waistCm ?? ""}"></label>
      </div>
      <details class="more"${FIELDS.some((f) => store.BODY_METRICS.includes(f.key) && b?.[f.key]) ? " open" : ""}><summary>Dades de la bàscula</summary><div class="row">
        ${FIELDS.filter((f) => store.BODY_METRICS.includes(f.key)).map((f) => `<label class="f">${f.label}${f.unit ? ` (${f.unit})` : ""}<input name="${f.key}" inputmode="decimal" value="${b?.[f.key] ?? ""}"></label>`).join("")}
      </div></details>
      <label class="f">Nota<input name="note" value="${esc(b?.note || "")}"></label>`,
    onDelete: b ? () => removeWithUndo("body", b.id, "Mesures esborrades") : null,
    onSubmit(form) {
      const f = formData(form);
      const w = num(f.w), c = num(f.c);
      if (!f.date) return { field: "date", text: "Posa el dia." };
      const extra = Object.fromEntries(store.BODY_METRICS.map((k) => [k, num(f[k])]));
      if ([w, c, ...Object.values(extra)].every((v) => v === undefined)) return { field: "w", text: "Escriu almenys una mesura." };
      const bad = FIELDS.find(({ key, unit }) => extra[key] !== undefined && (extra[key] <= 0 || (unit === "%" && extra[key] > 100)));
      if (bad) return { field: bad.key, text: bad.unit === "%" ? "Ha de ser més gran que 0 i com a màxim 100." : "Ha de ser més gran que 0." };
      if (w !== undefined && (w < 20 || w > 400)) return { field: "w", text: "Escriu un pes entre 20 i 400 kg." };
      if (c !== undefined && (c < 20 || c > 300)) return { field: "c", text: "Escriu una mida entre 20 i 300 cm." };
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
    html: `${m.main.length ? `<p class="mut">${esc(names(m.main))}${m.sec.length ? ` · també ${esc(names(m.sec).toLowerCase())}` : ""}</p>` : ""}
      ${points.length > 1 ? lineChart(points, { unit: "kg", label: m.name }) : ""}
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
  const ago = it.last ? diffDays(it.last, today()) : 0;
  const rows = [...it.main.map((m) => [m, "Principal"]), ...it.sec.map((m) => [m, "Secundari"])];
  return `<section class="sect muscles"><h2 class="sr">Músculs</h2>
    <div class="mapcol">${bodyMap((id) => info[id].level, muscle)}
      <div class="legend">${LEVELS.map((l, i) => `<span><i class="s${i}"></i>${l}</span>`).reverse().join("")}</div></div>
    <div class="infocol">
      <div class="chips" role="group" aria-label="Tria un múscul">${Object.entries(MUSCLES).map(([id, l]) => `<button type="button" class="chip${id === muscle ? " on" : ""}" aria-pressed="${id === muscle}" data-m="${id}">${l}</button>`).join("")}</div>
      <h3>${MUSCLES[muscle]}</h3>
      ${rows.length ? `<div class="facts">
          <div><span class="lab">Màxim</span><b>${top?.best.kg ? fmt(top.best.kg) + "<small>kg</small>" : "–"}</b><small>${top?.best.kg ? esc(top.name) : "Cap exercici principal amb pes"}</small></div>
          <div><span class="lab">Últim cop</span><b>${ago > 1 ? `${ago}<small>dies</small>` : ago === 1 ? "Ahir" : "Avui"}</b><small>${esc(prettyDate(it.last, true))}</small></div>
          <div><span class="lab">En 30 dies</span><b>${it.recent}</b><small>${it.recent === 1 ? "sessió" : "sessions"}</small></div>
        </div>
        <div class="list" data-fit="cos-${muscle}">${rows.map(([m, role]) => `<button type="button" class="line" data-x="${esc(m.key)}"><span>${esc(m.name)}<small>${role}</small></span><span>${load(m.best)}<small>${daysAgo(m.log[0].date)}</small></span></button>`).join("")}</div>`
      : '<div class="empty">Encara no hi ha cap exercici registrat que treballi aquest múscul.</div>'}
    </div></section>`;
}

/* ---------- Nivell de força ---------- */

const ageOn = (birth, day) => Number(day.slice(0, 4)) - Number(birth.slice(0, 4)) - (day.slice(5) < birth.slice(5) ? 1 : 0);

/** Dades per comparar i què hi falta. */
function whoAmI(body) {
  const p = store.list("profile")[0] || {};
  const who = { sex: p.sex, age: p.birthDate && ageOn(p.birthDate, today()), weightKg: body.find((b) => b.weightKg)?.weightKg };
  return { p, who, ready: !!(p.sex && p.birthDate) };
}

function profileForm({ p }) {
  openForm({
    title: "Les teves dades",
    html: `<p class="mut">Serveixen per comparar els teus rècords amb gent com tu.</p>
      <label class="f">Data de naixement<input type="date" name="birth" value="${esc(p.birthDate || "")}" max="${today()}"></label>
      <label class="f">Sexe de les taules<select name="sex"><option value="">Tria'l</option>${[["home", "Home"], ["dona", "Dona"]].map(([v, l]) => `<option value="${v}"${p.sex === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>`,
    onSubmit(form) {
      const f = formData(form);
      if (!f.birth) return { field: "birth", text: "Posa la data de naixement." };
      const age = ageOn(f.birth, today());
      if (age < 18 || age > 100) return { field: "birth", text: "Les taules són per a gent de 18 anys o més." };
      if (!f.sex) return { field: "sex", text: "Tria amb quines taules et compares." };
      store.save("profile", { id: "me", birthDate: f.birth, sex: f.sex, deletedAt: undefined });
    },
  });
}

/**
 * Nivell de cada múscul: el del millor exercici en què és el principal. Si no n'hi ha cap, el del millor en què ajuda,
 * marcat com a indirecte.
 */
function grades(list, who) {
  const direct = {}, helper = {};
  for (const m of list) {
    const r = rate(m.name, m.log, who);
    if (!r) continue;
    for (const id of m.main) (direct[id] ||= []).push({ m, ...r });
    for (const id of m.sec) (helper[id] ||= []).push({ m, ...r, indirect: true });
  }
  const out = { ...helper, ...direct };
  for (const all of Object.values(out)) all.sort((a, b) => b.pct - a.pct || b.level - a.level);
  return out;
}

/** Què cal fer perquè un múscul sense nivell directe en tingui, dins del que mesura l'estudi. */
const NEXT = {
  biceps: "Registra un rècord de curl de bíceps i tindrà nivell directe.",
  avantbracos: "L'estudi no mesura cap exercici d'avantbraços. Amb un rècord de curl de bíceps tindrà un nivell indirecte.",
};
const noStudy = (id) => NEXT[id] || "L'estudi de referència no mesura cap exercici que el treballi com a principal.";

const meter = (level) => `<span class="meter" aria-hidden="true">${GRADES.map((_, i) => `<i class="${i <= level ? `sl${level + 1}` : ""}"></i>`).join("")}</span>`;
const missing = (r) => (r.level > 3 ? "Ja ets al nivell més alt" : `Et falten ${fmt(Math.max(0.1, Math.ceil((r.cuts[r.level] - r.rm) * 10) / 10))} kg per a «${GRADES[r.level + 1]}»`);

function levelSection(list, me) {
  if (!me.ready || !me.who.weightKg) return `<section class="sect"><h2>Nivell</h2><p class="empty">${me.ready ? "Falta el teu pes: registra'l amb «Registra mesures»." : "Per dir-te com estàs a cada múscul cal saber l'edat i el sexe."}${me.ready ? "" : '<br><button type="button" class="btn pri" data-who>Posa les teves dades</button>'}</p></section>`;
  const { who } = me, all = grades(list, who);
  const ids = Object.keys(MUSCLES).filter((id) => all[id]).sort((a, b) => !!all[a][0].indirect - !!all[b][0].indirect || all[b][0].pct - all[a][0].pct);
  const none = Object.keys(MUSCLES).filter((id) => !all[id]);
  return `<section class="sect muscles"><h2 class="sr">Nivell</h2>
    <div class="mapcol">${bodyMap((id) => (all[id] ? `l${all[id][0].level + 1}${all[id][0].indirect ? " ind" : ""}` : 0))}
      <div class="legend">${GRADES.map((l, i) => `<span><i class="sl${i + 1}"></i>${l}</span>`).join("")}<span><i class="ind"></i>Indirecte</span><span><i class="s0"></i>Sense nivell</span></div></div>
    <div class="infocol">
      <div class="who"><span>${who.sex === "home" ? "Home" : "Dona"}, ${who.age} anys, ${fmt(who.weightKg)} kg</span><button type="button" class="btn sm" data-who>Edita</button></div>
      ${ids.length ? `<div class="list" data-fit="cos-nivell">${ids.map((id) => { const r = all[id][0]; return `<button type="button" class="line grade" data-g="${id}"><span>${MUSCLES[id]}<small>${r.indirect ? "Indirecte: " : ""}${esc(r.m.name)}, ${fmt(r.from.kg)} kg${r.from.reps > 1 ? ` × ${r.from.reps}` : ""}</small></span><span><b>${GRADES[r.level]}</b>${meter(r.level)}</span></button>`; }).join("")}</div>`
      : '<p class="empty">Encara no hi ha cap rècord que es pugui comparar.</p>'}
      ${who.age < AGES[0] || who.age > AGES[1] ? `<p class="hint">L'estudi és de gent de ${AGES[0]} a ${AGES[1]} anys. A la teva edat, el nivell és menys precís.</p>` : ""}
      ${none.length ? `<p class="hint">Sense nivell: ${none.map((id) => MUSCLES[id].toLowerCase()).join(", ")}.</p>` : ""}
      <button type="button" class="link" data-how>Com es calcula</button>
    </div></section>`;
}

function levelPanel(id, list, who) {
  const rated = grades(list, who)[id] || [];
  const others = list.filter((m) => m.main.includes(id) && !rated.some((r) => r.m === m));
  openPanel({
    title: MUSCLES[id],
    html: (rated[0]?.indirect ? `<p>Nivell indirecte: en aquests exercicis el múscul només ajuda, i el nivell és menys segur. ${noStudy(id)}</p>` : "") + (rated.length ? rated.map((r, n) => `<section><h3>${esc(r.m.name)}: ${GRADES[r.level]}</h3>
        <p class="mut">${r.from.reps > 1 ? `${load(r.from)}, uns ${fmt(r.rm)} kg a una repetició` : `Rècord de ${fmt(r.rm)} kg`}. Supera el ${r.pct} % de la gent de referència. ${missing(r)}.${n ? "" : rated.length > 1 ? " És el que compta per al múscul." : ""}</p>
        <table class="t cuts"><tbody>${GRADES.map((g, i) => `<tr${i === r.level ? ' class="on" aria-current="true"' : ""}><th scope="row"><i class="sl${i + 1}"></i>${g}</th><td>${i ? `des de ${fmt(r.cuts[i - 1])} kg` : `menys de ${fmt(r.cuts[0])} kg`}</td></tr>`).join("")}</tbody></table></section>`).join("")
      : `<p>${noStudy(id)}</p>`)
      + (others.length ? `<p class="mut">Sense comparar: ${others.map((m) => esc(m.name)).join(", ")}. ${others.some((m) => referenceOf(m.name)) ? "Falta un registre amb pes i 12 repeticions o menys." : "L'estudi de referència no inclou aquest exercici."}</p>` : ""),
  });
}

function howPanel() {
  openPanel({
    title: "Com es calcula el nivell",
    html: `<p>A tots els músculs et compares amb la mateixa gent: estudiants de ${AGES[0]} a ${AGES[1]} anys d'un curs universitari de força, del teu sexe i amb un pes com el teu. L'estudi va mesurar 1.095 homes i 371 dones.</p>
      <p>Cada nivell és una cinquena part d'aquesta gent: «Baix» és el 20 % que aixeca menys i «Excel·lent», el 20 % que aixeca més.</p>
      <p>L'estudi té press de banca, press d'espatlles, jalón, curl de bíceps i premsa de cames. Els altres exercicis no compten. Si un múscul en té més d'un, compta el millor.</p>
      <p>Si un múscul no és el principal en cap d'aquests exercicis però hi ajuda, el nivell surt com a «Indirecte». És menys segur: diu com vas a l'exercici, no al múscul sol.</p>
      <p class="mut">És orientatiu. Els estudiants van fer 10 repeticions i d'aquí s'estima el màxim. Van fer servir barra per al pit i les espatlles, i cada màquina marca els quilos a la seva manera.</p>
      <ul class="sources">${SOURCES.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join("")}</ul>`,
  });
}

function gallery(list) {
  const day = today();
  const shown = allMachines || isFit() ? list : list.slice(0, FEW_MACHINES);
  return `<section class="sect"><h2 class="sr">Màquines</h2>${list.length ? `<div class="gallery" data-fit="cos-maquines">${shown.map((m) => `
    <button type="button" class="card machine" data-x="${esc(m.key)}" data-key="${esc(m.key)}">${machineArt(m.art)}
      <span class="name">${esc(m.name)}</span>
      <span class="max">${m.best.kg ? `${fmt(m.best.kg)}<small>kg${m.best.reps ? " × " + m.best.reps : ""}</small>` : m.best.reps ? `${m.best.reps}<small>reps</small>` : "–"}</span>
      <span class="meta">Rècord del ${esc(prettyDate(m.best.date, m.best.date.slice(0, 4) !== day.slice(0, 4)))}</span>
      <span class="meta">${m.main.length ? esc(m.main.map((id) => MUSCLES[id]).join(", ")) : "Múscul sense assignar"}</span>
    </button>`).join("")}</div>${!isFit() && list.length > FEW_MACHINES ? `<button type="button" class="btn sm after" data-all="machines" aria-expanded="${allMachines}">${allMachines ? "Mostra'n menys" : `Mostra les ${list.length} màquines`}</button>` : ""}` : '<p class="empty">Quan registris exercicis en una sessió, aquí hi sortirà cada màquina.</p>'}</section>`;
}

/* ---------- Mesures ---------- */

function measures(body, chart) {
  if (!body.length) return '<section class="sect"><h2>Mesures</h2><p class="empty">Registra el pes o les dades de la bàscula per veure-les aquí.</p></section>';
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
  return `<section class="sect mesures"><div class="sechead"><h2>Mesures</h2>
      <select data-day aria-label="Dia de les mesures">${body.map((x) => `<option value="${esc(x.id)}"${x === b ? " selected" : ""}>${esc(prettyDate(x.date, true))}</option>`).join("")}</select>
      <button type="button" class="btn sm" data-b="${esc(b.id)}">Edita</button></div>
    <div class="measures">${chart}<div class="stats" data-fit="cos-mesures">${tiles}</div></div>
    <p class="mut hint">Tria una mesura per veure'n l'evolució a la gràfica. Són dades de tot el cos: la bàscula no les separa per múscul.${b.note ? `<br>Nota: ${esc(b.note)}` : ""}</p></section>`;
}

/* ---------- Sessions ---------- */

function sessions(workouts, bars) {
  const shown = allSessions || isFit() ? workouts : workouts.slice(0, FEW_SESSIONS);
  return `<section class="sect sessions"><h2 class="sr">Sessions</h2>${workouts.length ? `<div class="grid two">
      <div><h3>Per setmana</h3>${barChart(bars, { label: "Sessions per setmana", w: viewWidth() >= 760 ? viewWidth() / 2 - 20 : viewWidth() })}</div>
      <div><h3>Últimes</h3><div class="list" data-fit="cos-sessions">${shown.map((w) => `<button type="button" class="line" data-w="${esc(w.id)}" data-key="w-${esc(w.id)}"><span>${esc(w.title)}<small>${[w.minutes && `${w.minutes} min`, w.exercises?.length && `${w.exercises.length} ${w.exercises.length === 1 ? "exercici" : "exercicis"}`].filter(Boolean).join(" · ")}</small></span><small>${esc(relDate(w.date))}</small></button>`).join("")}</div>
      ${!isFit() && workouts.length > FEW_SESSIONS ? `<button type="button" class="btn sm after" data-all="sessions" aria-expanded="${allSessions}">${allSessions ? "Mostra'n menys" : `Mostra les ${workouts.length} sessions`}</button>` : ""}</div>
    </div>` : '<p class="empty">Encara no hi ha cap sessió. Registra la primera amb «Nova sessió».</p>'}</section>`;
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
    const me = whoAmI(body);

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

    const chart = `<div class="evo"><h3>${shown.label}${shown.unit ? ` (${shown.unit})` : ""}, últims 120 dies</h3>${series.length ? lineChart(series, { unit: shown.unit, label: shown.label, w: isFit() || innerWidth >= 1200 ? viewWidth() / 2 - 24 : viewWidth(), h: isFit() ? Math.max(180, Math.min(innerHeight - 360, innerHeight * 0.44, viewWidth() / 3)) : 240 }) : '<p class="empty">Cap registre els últims 120 dies.</p>'}</div>`;

    el.innerHTML = `
      <div class="head"><div><div class="lab">Entrenament i mesures</div><h1>Cos<em>.</em></h1><p class="tag">Els teus músculs, les màquines i les mesures.</p></div>
        <div class="bar"><button class="btn" data-body>Registra mesures</button><button class="btn pri" data-new>+ Nova sessió</button></div></div>

      ${partsHtml(PARTS, part, "Parts de Cos")}
      ${part === "musculs" ? muscleSection(list) : part === "nivell" ? levelSection(list, me) : part === "maquines" ? gallery(list) : part === "mesures" ? measures(body, chart) : `<div class="stats week-stats">
        <div class="stat"><span class="lab">Sessions</span><b>${thisWeek.length}</b><small>aquesta setmana</small></div>
        <div class="stat"><span class="lab">Temps</span><b>${minutes}<small>min</small></b><small>aquesta setmana</small></div>
        <div class="stat"><span class="lab">Pes</span><b>${lastW ? `${fmt(lastW.weightKg)}<small>kg</small>` : "–"}</b><small>${lastW ? esc(relDate(lastW.date)) : "sense registres"}</small></div>
        <div class="stat"><span class="lab">Canvi de pes</span><b>${delta === null ? "–" : `${delta > 0 ? "+" : delta < 0 ? "−" : ""}${fmt(Math.abs(delta))}<small>kg</small>`}</b><small>en 30 dies</small></div>
      </div>
      ${sessions(workouts, bars)}`}`;
    layout(el);

    el.querySelector("[data-new]").onclick = () => workoutForm();
    el.querySelector("[data-body]").onclick = () => bodyForm();
    const days = el.querySelector("[data-day]");
    if (days) days.onchange = () => { reading = days.value; cos.render(el); el.querySelector("[data-day]").focus(); };
    el.onclick = (e) => {
      const hit = (name) => e.target.closest(`[data-${name}]`)?.dataset[name];
      const again = (sel) => { repaint(el, () => cos.render(el)); el.querySelector(sel).focus({ preventScroll: true }); };
      const m = hit("m"), x = hit("x"), k = hit("k"), b = hit("b"), w = hit("w"), more = hit("all"), p = hit("part"), g = hit("g");
      if (p) { part = p; again(`[data-part="${p}"]`); }
      else if (hit("who") !== undefined) profileForm(me);
      else if (hit("how") !== undefined) howPanel();
      else if (g || (m && part === "nivell")) levelPanel(g || m, list, me.who);
      else if (m) { muscle = m; again(`button[data-m="${m}"]`); }
      else if (x) machinePanel(list.find((i) => i.key === x));
      else if (k) { metric = k; again(`[data-k="${k}"]`); }
      else if (b) bodyForm(store.get("body", b));
      else if (w) workoutForm(store.get("workouts", w));
      else if (more) {
        if (more === "machines") allMachines = !allMachines; else allSessions = !allSessions;
        again(`[data-all="${more}"]`);
      }
    };
  },
};
