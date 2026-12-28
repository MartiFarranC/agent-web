// Idees: notes amb etiquetes i cerca.
import * as store from "../store.js";
import { esc, prettyDate } from "../util.js";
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
      <div class="head"><div><div class="lab">${notes.length} guardades</div><h1>Idees<em>.</em></h1><p>Tot el que et passa pel cap, abans que se t'oblidi.</p></div>
        <button class="btn pri" data-new>+ Nova idea</button></div>
      <div class="bar">
        <input type="search" placeholder="Cerca…" value="${esc(query)}" data-q aria-label="Cerca">
        <div class="chips">${tags.map((t) => `<button class="chip${t === tag ? " on" : ""}" data-tag="${esc(t)}">#${esc(t)}</button>`).join("")}</div>
      </div>
      ${shown.length ? `<div class="notes">${shown.map((n) => `
        <button class="card note" data-id="${n.id}">
          ${n.title ? `<h3>${esc(n.title)}</h3>` : ""}<p>${esc(n.body)}</p>
          <div class="chips">${(n.tags || []).map((t) => `<span class="chip">#${esc(t)}</span>`).join("")}</div>
          <span class="lab">${esc(prettyDate(n.updatedAt.slice(0, 10), true))}</span>
        </button>`).join("")}</div>` : `<div class="empty">${notes.length ? "Cap idea coincideix amb la cerca." : "Encara no hi ha cap idea. Prem «Nova idea» per començar."}</div>`}`;

    el.querySelector("[data-new]").onclick = () => noteForm(null, tag ? { tags: [tag] } : {});
    const qi = el.querySelector("[data-q]");
    qi.oninput = () => { query = qi.value; const pos = qi.selectionStart; idees.render(el); const n = el.querySelector("[data-q]"); n.focus(); n.setSelectionRange(pos, pos); };
    el.onclick = (e) => {
      const t = e.target.closest("[data-tag]");
      if (t) { tag = tag === t.dataset.tag ? "" : t.dataset.tag; return idees.render(el); }
      const c = e.target.closest("[data-id]");
      if (c) noteForm(store.get("notes", c.dataset.id));
    };
  },
};
