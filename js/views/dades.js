// Dades: còpia, importació, esborrat i sessió.
import * as store from "../store.js";
import * as cloud from "../cloud.js";
import { esc, toast } from "../util.js";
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
let lastReport = "";
const LABELS = { notes: "Idees", tasks: "Tasques", events: "Esdeveniments", workouts: "Sessions de cos", body: "Registres de pes" };

export const dades = {
  id: "dades", label: "Dades",
  icon: '<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6"/>',
  badge: () => "",

  render(el) {
    el.innerHTML = `
      <div class="head"><div><div class="lab">Còpia i importació</div><h1>Dades<em>.</em></h1>
        <p>Es desen a la teva base de dades i es veuen igual a tots els aparells on entris.</p></div></div>

      <div class="grid">
        <div class="card"><h3>Què hi ha desat</h3><table class="t"><tbody>
          ${Object.keys(store.COLLECTIONS).map((c) => `<tr><td>${LABELS[c]}</td><td style="text-align:right"><b>${store.list(c).length}</b></td></tr>`).join("")}
        </tbody></table></div>

        <div class="card"><h3>Exporta</h3>
          <p class="mut" style="margin-top:0;font-size:14px">La còpia de tot serveix per recuperar aquesta web. El ZIP porta idees, tasques i esdeveniments, i s'importa des de la configuració de l'app. L'app encara no coneix els conjunts ni la repetició anual: només van a la còpia de tot.</p>
          <div class="bar" style="margin:0"><button class="btn pri" data-bundle>Còpia de tot</button><button class="btn" data-app>ZIP per a l'app</button></div>
          <div class="chips" style="margin-top:12px">${Object.entries(store.COLLECTIONS).map(([c, d]) => `<button class="chip" data-exp="${c}">${d.file}</button>`).join("")}</div>
        </div>

        <div class="card"><h3>Importa</h3>
          <p class="mut" style="margin-top:0;font-size:14px">Tria una còpia d'aquesta web o el ZIP que exporta l'app. Si un element ja hi és, es queda el més recent.</p>
          <input type="file" accept=".json,.zip,application/json,application/zip" multiple data-imp aria-label="Fitxers de còpia">
          <div class="mut" style="margin-top:10px;font-size:14px">${lastReport}</div>
        </div>

        <div class="card"><h3>Esborra-ho tot</h3>
          <p class="mut" style="margin-top:0;font-size:14px">Buida la base de dades, i per tant tots els aparells. No es pot desfer: abans exporta una còpia.</p>
          <button class="btn dng" data-wipe>Esborra totes les dades</button>
        </div>

        <div class="card"><h3>Sessió</h3>
          <p class="mut" style="margin-top:0;font-size:14px">En sortir, la còpia d'aquest navegador s'esborra. A la base de dades hi continua tot.</p>
          <button class="btn" data-leave>Tanca la sessió</button>
        </div>
      </div>`;

    el.querySelector("[data-bundle]").onclick = () => download(`agent-web-${stamp()}.json`, json(store.exportBundle()));
    el.querySelector("[data-app]").onclick = () => download(`agent-${stamp()}.zip`, zip(store.appFiles()));
    el.onclick = (e) => {
      const x = e.target.closest("[data-exp]");
      if (x) download(store.COLLECTIONS[x.dataset.exp].file, json(store.exportFile(x.dataset.exp)));
    };
    el.querySelector("[data-imp]").onchange = async (e) => {
      const lines = [];
      let added = 0, updated = 0;
      for (const f of e.target.files) {
        const warn = (s) => lines.push(`<span style="color:#ff8a73">${esc(f.name)}: ${esc(s)}</span>`);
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
    };
    el.querySelector("[data-wipe]").onclick = async () => {
      if (!confirm("Segur que vols esborrar totes les dades, a tots els aparells?")) return;
      try { await cloud.wipe(); toast("Dades esborrades"); } catch { toast("No s'han pogut esborrar. Comprova la connexió"); }
    };
    el.querySelector("[data-leave]").onclick = () => window.dispatchEvent(new Event("agent:leave"));
  },
};
