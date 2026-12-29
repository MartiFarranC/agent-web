// Dades: còpia, importació, esborrat i sessió.
import * as store from "../store.js";
import * as cloud from "../cloud.js";
import { esc, ask, toast, layout, partsHtml } from "../util.js";
import { zip, unzip } from "../zip.js";

const json = (obj) => new Blob([JSON.stringify(obj, null, 2) + "\n"], { type: "application/json" });
const stamp = () => new Date().toISOString().slice(0, 10);

function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const WEB_FILES = Object.values(store.COLLECTIONS).map((d) => d.file);
let lastReport = "", wipeError = "";
let part = "copies";
const PARTS = [["copies", "Còpies"], ["sessio", "Sessió i esborrat"]];
const LABELS = { notes: "Idees", tasks: "Tasques", events: "Esdeveniments", workouts: "Sessions de cos", body: "Mesures", profile: "Perfil" };

export const dades = {
  id: "dades", label: "Dades",
  icon: '<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6"/>',
  badge: () => "",

  render(el) {
    el.innerHTML = `
      <div class="head"><div><div class="lab">Còpia i importació</div><h1>Dades<em>.</em></h1>
        <p>Es desen a la teva base de dades i es veuen igual a tots els aparells on entris.</p></div></div>

      ${partsHtml(PARTS, part, "Parts de Dades")}
      <div class="grid two places">${part === "copies" ? `
        <section class="sect"><h2>Què hi ha desat</h2><table class="t"><tbody>
          ${Object.keys(store.COLLECTIONS).map((c) => `<tr><th scope="row">${LABELS[c]}</th><td>${store.list(c).length}</td></tr>`).join("")}
        </tbody></table></section>

        <section class="sect"><h2>Exporta</h2>
          <p class="mut">La còpia de tot serveix per recuperar aquesta web.</p>
          <button type="button" class="btn pri" data-bundle>Baixa la còpia de tot</button>
          <p class="mut">El ZIP per a l'app porta idees, tasques i esdeveniments, però no els conjunts ni la repetició anual.</p>
          <button type="button" class="btn" data-app>Baixa el ZIP per a l'app</button>
          <details class="more"><summary>Baixa només una part</summary>
          <div class="chips">${Object.keys(store.COLLECTIONS).map((c) => `<button type="button" class="chip" data-exp="${c}">${LABELS[c]}</button>`).join("")}</div></details>
        </section>

        <section class="sect"><h2>Importa</h2>
          <p class="mut">Tria una còpia d'aquesta web o el ZIP que exporta l'app. Si un element ja hi és, es queda el més recent.</p>
          <label class="btn file">Tria els fitxers<input type="file" class="sr" accept=".json,.zip,application/json,application/zip" multiple data-imp></label>
          <div class="mut" role="status">${lastReport}</div>
        </section>` : `

        <section class="sect"><h2>Sessió</h2>
          <p class="mut">En sortir, la còpia d'aquest navegador s'esborra. A la base de dades hi continua tot.</p>
          <button type="button" class="btn" data-leave>Tanca la sessió</button>
        </section>

        <section class="sect"><h2>Esborra-ho tot</h2>
          <p class="mut">Buida la base de dades, i per tant tots els aparells. No es pot desfer: abans baixa una còpia de tot.</p>
          <button type="button" class="btn dng" data-wipe>Esborra totes les dades…</button>
          <div class="err" role="alert">${wipeError}</div>
        </section>`}
      </div>`;
    layout(el);

    el.querySelector("details")?.addEventListener("toggle", () => layout(el));
    const on = (name, type, run) => { const n = el.querySelector(`[data-${name}]`); if (n) n[type] = run; };
    on("bundle", "onclick", () => download(`agent-web-${stamp()}.json`, json(store.exportBundle())));
    on("app", "onclick", () => download(`agent-${stamp()}.zip`, zip(store.appFiles())));
    el.onclick = (e) => {
      const p = e.target.closest("[data-part]");
      if (p) { part = p.dataset.part; dades.render(el); el.querySelector(`[data-part="${part}"]`).focus({ preventScroll: true }); return; }
      const x = e.target.closest("[data-exp]");
      if (x) download(store.COLLECTIONS[x.dataset.exp].file, json(store.exportFile(x.dataset.exp)));
    };
    on("imp", "onchange", async (e) => {
      const lines = [];
      let added = 0, updated = 0;
      for (const f of e.target.files) {
        const warn = (s) => lines.push(`<span class="err">${esc(f.name)}: ${esc(s)}</span>`);
        let texts = [];
        try {
          if (/\.zip$/i.test(f.name)) {
            const entries = await unzip(await f.arrayBuffer());
            const known = entries.filter((x) => WEB_FILES.includes(x.name));
            const other = entries.filter((x) => !WEB_FILES.includes(x.name)).map((x) => x.name);
            texts = known.map((x) => x.text);
            if (other.length) lines.push(`Només són de l'app i no s'han importat: ${esc(other.join(", "))}.`);
          } else texts = [await f.text()];
        } catch (err) { warn(err.message); }
        for (const text of texts) {
          const r = store.importText(text);
          added += r.added; updated += r.updated;
          r.skipped.forEach(warn);
        }
      }
      lastReport = `<b>${added}</b> afegits, <b>${updated}</b> actualitzats.${lines.length ? "<br>" + lines.join("<br>") : ""}`;
      dades.render(el);
      if (!lines.length) toast("Importació feta");
    });
    on("wipe", "onclick", () => {
      const n = Object.keys(store.COLLECTIONS).reduce((sum, c) => sum + store.list(c).length, 0);
      ask({
        title: `Vols esborrar ${n} ${n === 1 ? "element" : "elements"}?`,
        text: "S'esborraran de la base de dades i de tots els aparells. No es pot desfer.",
        action: "Esborra-ho tot",
        async onYes() {
          wipeError = "";
          try { await cloud.wipe(); toast("Dades esborrades"); }
          catch { wipeError = "No s'han pogut esborrar. Comprova la connexió i torna-ho a provar."; }
          if (el.querySelector("[data-wipe]")) dades.render(el);
        },
      });
    });
    on("leave", "onclick", () => window.dispatchEvent(new Event("agent:leave")));
  },
};
