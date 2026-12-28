// Cos: sessions d'entrenament, pes i rècords.
import * as store from "../store.js";
import { esc, today, addDays, mondayOf, prettyDate, relDate, openForm, formData, num, lineChart, barChart, diffDays } from "../util.js";

const fmt = (n) => String(Math.round(n * 10) / 10).replace(".", ",");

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
    title: b ? "Edita el registre" : "Registra el pes",
    html: `
      <div class="row">
        <label class="f">Dia<input type="date" name="date" value="${b?.date || today()}"></label>
        <label class="f">Pes (kg)<input name="w" inputmode="decimal" value="${b?.weightKg ?? ""}" placeholder="68,5"></label>
        <label class="f">Cintura (cm)<input name="c" inputmode="decimal" value="${b?.waistCm ?? ""}"></label>
      </div>
      <label class="f">Nota<input name="note" value="${esc(b?.note || "")}"></label>`,
    onDelete: b ? () => store.remove("body", b.id) : null,
    onSubmit(form) {
      const f = formData(form);
      const w = num(f.w), c = num(f.c);
      if (!f.date) return "Posa el dia.";
      if (w === undefined && c === undefined) return "Escriu el pes o la cintura.";
      if ((w !== undefined && (w < 20 || w > 400)) || (c !== undefined && (c < 20 || c > 300))) return "Revisa els valors: semblen fora de rang.";
      store.save("body", { ...(b ? { id: b.id } : {}), date: f.date, weightKg: w, waistCm: c, note: f.note.trim() || undefined });
    },
  });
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

    const weights = body.filter((b) => b.weightKg).sort((a, b) => (a.date < b.date ? -1 : 1));
    const lastW = weights[weights.length - 1];
    const ref = lastW && weights.find((b) => diffDays(b.date, lastW.date) <= 30 && b !== lastW);
    const delta = lastW && ref ? lastW.weightKg - ref.weightKg : null;
    const series = weights.filter((b) => diffDays(b.date, day) <= 120).map((b) => ({ x: b.date, y: b.weightKg }));

    const bars = [];
    for (let i = 7; i >= 0; i--) {
      const s = addDays(wk, -7 * i);
      bars.push({ label: prettyDate(s).replace(/\.$/, ""), v: workouts.filter((w) => w.date >= s && w.date <= addDays(s, 6)).length });
    }

    const prs = new Map();
    for (const w of workouts) for (const x of w.exercises || []) {
      if (!x.kg) continue;
      const k = x.name.toLowerCase();
      const cur = prs.get(k);
      if (!cur || x.kg > cur.kg || (x.kg === cur.kg && w.date > cur.date)) prs.set(k, { name: x.name, kg: x.kg, reps: x.reps, date: w.date });
    }
    const prList = [...prs.values()].sort((a, b) => b.kg - a.kg).slice(0, 12);

    el.innerHTML = `
      <div class="head"><div><div class="lab">Entrenament i mesures</div><h1>Cos<em>.</em></h1><p>Sessions, pes i els teus màxims, tot en un lloc.</p></div>
        <div class="bar" style="margin:0"><button class="btn" data-body>Registra el pes</button><button class="btn pri" data-new>+ Nova sessió</button></div></div>

      <div class="stats">
        <div class="stat"><span class="lab">Sessions aquesta setmana</span><b>${thisWeek.length}</b></div>
        <div class="stat"><span class="lab">Minuts aquesta setmana</span><b>${minutes}<small>min</small></b></div>
        <div class="stat"><span class="lab">Pes actual</span><b>${lastW ? fmt(lastW.weightKg) : "–"}<small>kg</small></b></div>
        <div class="stat"><span class="lab">Canvi en 30 dies</span><b>${delta === null ? "–" : (delta > 0 ? "+" : "") + fmt(delta)}<small>kg</small></b></div>
      </div>

      <div class="charts">
        <div class="card"><h3>Pes</h3>${series.length ? lineChart(series, { unit: "kg" }) : '<div class="empty">Registra el pes per veure l\'evolució.</div>'}</div>
        <div class="card"><h3>Sessions per setmana</h3>${barChart(bars)}</div>
      </div>

      <div class="grid">
        <div class="card"><h3>Últimes sessions</h3><div class="list">${workouts.slice(0, 12).map((w) => `
          <div class="item"><div class="t" data-w="${w.id}">${esc(w.title)}<small>${esc(relDate(w.date))}${w.minutes ? " · " + w.minutes + " min" : ""}${w.exercises?.length ? " · " + w.exercises.length + (w.exercises.length === 1 ? " exercici" : " exercicis") : ""}</small></div></div>`).join("") || '<div class="empty">Cap sessió registrada.</div>'}</div></div>
        <div class="card"><h3>Rècords per exercici</h3>${prList.length ? `<table class="t"><thead><tr><th>Exercici</th><th>Màxim</th><th>Quan</th></tr></thead><tbody>${prList.map((p) => `<tr><td>${esc(p.name)}</td><td>${fmt(p.kg)} kg${p.reps ? " × " + p.reps : ""}</td><td class="mut">${esc(prettyDate(p.date, true))}</td></tr>`).join("")}</tbody></table>` : '<div class="empty">Quan registris exercicis amb pes, aquí hi sortiran els màxims.</div>'}</div>
        <div class="card"><h3>Registres de pes</h3><div class="list">${body.slice(0, 10).map((b) => `
          <div class="item"><div class="t" data-b="${b.id}">${b.weightKg ? fmt(b.weightKg) + " kg" : ""}${b.weightKg && b.waistCm ? " · " : ""}${b.waistCm ? "cintura " + fmt(b.waistCm) + " cm" : ""}<small>${esc(relDate(b.date))}${b.note ? " · " + esc(b.note) : ""}</small></div></div>`).join("") || '<div class="empty">Cap registre.</div>'}</div></div>
      </div>`;

    el.querySelector("[data-new]").onclick = () => workoutForm();
    el.querySelector("[data-body]").onclick = () => bodyForm();
    el.onclick = (e) => {
      const w = e.target.closest("[data-w]");
      if (w) return workoutForm(store.get("workouts", w.dataset.w));
      const b = e.target.closest("[data-b]");
      if (b) bodyForm(store.get("body", b.dataset.b));
    };
  },
};
