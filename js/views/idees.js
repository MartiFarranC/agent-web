// Idees: notes amb etiquetes i cerca.
import * as store from "../store.js";
import { esc, prettyDate, repaint, layout } from "../util.js";
import { noteForm } from "../forms.js";

let query = "";
let tag = "";

export const idees = {
  id: "idees", label: "Idees",
  icon: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  badge: () => store.list("notes").length || "",

  render(el) {
    const notes = store.list("notes").sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    const tags = [...new Set(notes.flatMap((n) => n.tags || []))].sort();
    if (tag && !tags.includes(tag)) tag = "";
    const q = query.trim().toLowerCase();
    const shown = notes.filter((n) => (!tag || (n.tags || []).includes(tag)) && (!q || `${n.title || ""} ${n.body} ${(n.tags || []).join(" ")}`.toLowerCase().includes(q)));

    el.innerHTML = `
      <div class="head"><div><div class="lab">${notes.length} ${notes.length === 1 ? "guardada" : "guardades"}</div><h1>Idees<em>.</em></h1><p class="tag">Tot el que et passa pel cap, abans que se t'oblidi.</p></div>
        <button class="btn pri" data-new>+ Nova idea</button></div>
      <div class="bar">
        <label class="f search">Cerca a les idees<input type="search" value="${esc(query)}" data-q autocomplete="off"></label>
        <div class="chips" role="group" aria-label="Filtra per etiqueta">${tags.map((t) => `<button type="button" class="chip${t === tag ? " on" : ""}" aria-pressed="${t === tag}" data-tag="${esc(t)}">#${esc(t)}</button>`).join("")}</div>
      </div>
      ${shown.length ? `<div class="notes" data-fit="idees-${esc(tag)}-${esc(q)}">${shown.map((n) => `
        <button type="button" class="card note" data-id="${n.id}" data-key="${n.id}">
          ${n.title ? `<span class="name">${esc(n.title)}</span>` : ""}<span class="body">${esc(n.body)}</span>
          <span class="chips">${(n.tags || []).map((t) => `<span class="chip">#${esc(t)}</span>`).join("")}</span>
          <span class="lab">${esc(prettyDate(n.updatedAt.slice(0, 10), true))}</span>
        </button>`).join("")}</div>` : notes.length
        ? `<div class="empty"><p>Cap idea coincideix amb ${[q && `«${esc(query.trim())}»`, tag && `#${esc(tag)}`].filter(Boolean).join(" i ")}.</p><button type="button" class="btn sm" data-clear>Mostra-les totes</button></div>`
        : '<div class="empty"><p>Encara no hi ha cap idea. Desa-hi notes, llistes o enllaços i posa\'ls etiquetes per trobar-los.</p></div>'}`;

    layout(el);

    el.querySelector("[data-new]").onclick = () => noteForm(null, tag ? { tags: [tag] } : {});
    const qi = el.querySelector("[data-q]");
    qi.oninput = () => { query = qi.value; const pos = qi.selectionStart; repaint(el, () => idees.render(el)); const n = el.querySelector("[data-q]"); n.focus(); n.setSelectionRange(pos, pos); };
    el.onclick = (e) => {
      const t = e.target.closest("[data-tag]");
      if (t) { tag = tag === t.dataset.tag ? "" : t.dataset.tag; repaint(el, () => idees.render(el)); el.querySelector(`[data-tag="${CSS.escape(t.dataset.tag)}"]`).focus({ preventScroll: true }); return; }
      if (e.target.closest("[data-clear]")) { query = ""; tag = ""; repaint(el, () => idees.render(el)); el.querySelector("[data-q]").focus(); return; }
      const c = e.target.closest("[data-id]");
      if (c) noteForm(store.get("notes", c.dataset.id));
    };
  },
};
