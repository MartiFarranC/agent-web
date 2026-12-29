# Agent, la web

Panell personal: Avui, Idees, Cos, Calendari, Tasques i Dades. HTML, CSS i JavaScript, sense compilar. L'app d'Android viu a part, al repositori `agent`.

El codi és públic. Les dades no: són a Supabase i només les pot llegir i canviar el compte propietari, després d'iniciar sessió.

## Publicar-la

**Settings → Pages → Deploy from a branch**, branca `main`, carpeta `/ (root)`. Cada canvi a `main` es publica sol a `https://martifarranc.github.io/agent-web/`.

## Com funciona

| Fitxer | Què fa |
| --- | --- |
| `js/config.js` | Adreça i clau pública del projecte de Supabase |
| `js/cloud.js` | Inici de sessió i sincronització |
| `js/store.js` | Dades en memòria, amb una còpia al navegador per obrir ràpid i sense connexió |
| `js/muscles.js` | Quins músculs treballa cada exercici i el dibuix del cos |
| `js/standards.js` | Nivell de força: taules de referència i càlcul |
| `js/machines.js` | Els dibuixos de les màquines |
| `js/views/` | Una vista per pestanya |
| `supabase/migrations/` | Taules i regles d'accés |
| `vendor/supabase.js` | `@supabase/supabase-js` 2.121.0, sense canvis |

- Els canvis pugen de seguida. Els d'un altre aparell arriben en tornar a la pàgina o, si és oberta, en menys d'un minut.
- Sense connexió es pot continuar treballant: els canvis queden pendents i pugen després. Si dos aparells canvien el mateix element, guanya el canvi més recent.
- El primer cop que s'entra en un navegador s'hi copia el que hi hagi desat la web antiga (`/agent/`).
- «Dades» exporta i importa en el format de l'app.

## Calendari

Un esdeveniment pot ser d'un conjunt, que li dona color i una inicial al costat del títol. La llegenda del Calendari els mostra o els amaga.

En prémer un dia, s'obre dins de la seva setmana; si es torna a prémer, es tanca. Es canvia de mes amb les fletxes, la tira de mesos o lliscant amb el dit, i amb les fletxes del teclat es va de dia en dia. Si el sistema demana menys moviment, no hi ha animacions.

| Conjunt | `calendar` | Color |
| --- | --- | --- |
| Festius (F) | `festius` | verd `#2fbf6b` |
| Vacances (V) | `vacances` | salmó `#ff5a36` |
| Aniversaris (A) | `aniversaris` | blau `#5aa9ff` |
| Cap | buit | sorra `#e8e2d6` |

- Un esdeveniment es pot repetir cada dia, cada setmana o cada any (`YEARLY`). Les tasques no tenen repetició anual.
- La repetició anual surt el mateix dia i mes a partir del primer any. El 29 de febrer surt el 28 quan l'any no és de traspàs.
- En triar «Aniversaris», el formulari posa «Cada any».

### Pendent de l'app

L'app d'Android llegeix `events.json` en mode estricte i no coneix `calendar` ni `YEARLY`. Fins que els admeti:

- La còpia de tot (`agent-web-*.json`) els porta i és l'única que ho recupera tot.
- El ZIP per a l'app i l'`events.json` solt no els porten. A l'app, un esdeveniment anual hi surt només el primer any.
- Si es torna a importar un `events.json` de l'app, els esdeveniments que ja hi ha conserven el conjunt i la repetició anual.

Quan l'app els admeti, cal treure `forApp` i `keepWebOnly` de `js/store.js`.

## Nivell de força

«Cos → Nivell» posa cada múscul en un de cinc nivells: Baix, Just, Mitjana, Bé i Excel·lent. Cada nivell és un 20 % de la gent de referència del mateix sexe. Compta el millor exercici en què el múscul és el principal.

- Tots els exercicis surten del mateix estudi (Piper et al., 2021 i 2022, CC BY 4.0), perquè la gent amb qui es compara sigui la mateixa: estudiants de 18 a 25 anys, per sexe i classe de pes. No s'hi han de barrejar altres fonts.
- Té press de banca, press d'espatlles, jalón, curl de bíceps i leg press. Els altres exercicis no donen nivell.
- Un múscul que no és el principal en cap d'aquests exercicis, però hi ajuda, surt amb nivell «Indirecte».
- L'alçada no hi intervé: l'estudi separa per pes. `height_cm` es conserva a la taula, però ara no es fa servir.
- Un registre sense repeticions es pren com a màxim d'una repetició. Amb 2 a 12, s'estima amb la fórmula de Brzycki.
- No s'hi poden copiar les taules de Strength Level: les seves condicions no ho permeten.

## Disseny

Els colors, les mides i les regles de forma són al començament de `css/style.css`. A part d'això:

- **Esborrar** no pregunta abans: es fa i l'avís de baix ofereix «Desfés» (`removeWithUndo`). Només es pregunta (`ask`) el que no té marxa enrere.
- **Formularis**: `onSubmit` retorna `{ field, text }` i l'error surt sota el camp. Tancar un formulari amb canvis demana si es descarten.
- **Diàlegs**: el botó «Enrere» del navegador els tanca.
- **Moviment**: els elements amb `data-key` van sols del lloc vell al nou quan es repinta (`repaint`). Si el sistema demana menys moviment, no es mou res.
- **Menú**: a l'ordinador només es veuen els logos, i s'obre per sobre del contingut quan s'hi acosta el ratolí o s'hi entra amb el tabulador. En pantalles tàctils grans queda sempre obert.
- **Mides**: a l'ordinador, cada secció fa una sola pantalla i la pàgina no baixa mai. El que no hi cap passa a la pàgina següent, amb fletxes: posa `data-fit="nom"` a la llista i crida `layout(el)` al final del render (`js/util.js`). Si la finestra és molt baixa o la lletra molt gran, torna a ser una pàgina normal. El contingut omple fins a 2.400 px i la lletra creix a partir de 1.500 px. Fins a 860 px, el menú és a baix i la pàgina baixa com sempre. Cos i Dades es divideixen en parts a totes les mides.
- **Mides de lletra** en `rem`, mai per sota de 12 px. Els controls fan 44 px amb el dit.

## Base de dades

El projecte de Supabase és compartit amb altres aplicacions. Les taules d'aquesta web comencen per `agent_`:

| Taula | Pestanya | Camps obligatoris |
| --- | --- | --- |
| `agent_notes` | Idees | `body` |
| `agent_tasks` | Tasques | `title` |
| `agent_events` | Calendari | `title`, `starts_at`, `ends_at` |
| `agent_workouts` | Cos, sessions | `day`, `title` |
| `agent_body` | Cos, pes, cintura i mesures de la bàscula | `day` |
| `agent_profile` | Cos, naixement, sexe i alçada (una sola fila, `id` = `me`) | cap |

`agent_private.owner` diu quin compte hi té accés. En una instal·lació nova cal omplir-la un cop amb l'`id` de l'usuari.

Per canviar-hi coses amb SQL, per exemple des d'un xat de Claude amb el connector de Supabase:

```sql
insert into agent_tasks (title, due_date, due_time) values ('Trucar al dentista', '2027-01-07', '09:30');
insert into agent_events (title, starts_at, ends_at, all_day, calendar, repeat) values ('Aniversari', '2027-03-05', '2027-03-06', true, 'aniversaris', 'YEARLY');
insert into agent_notes (body, tags) values ('Una idea', array['app']);
update agent_tasks set completed_at = now() where id = '…';
update agent_tasks set deleted_at = now() where id = '…'; -- esborrar
```

El mapa de músculs surt dels exercicis de cada sessió. Si un exercici surt com a «Múscul sense assignar», afegeix-ne el nom a `EXERCISES`, a `js/muscles.js`.

`id`, `created_at` i `updated_at` es posen sols. Per llegir, filtra amb `deleted_at is null`.

No posis mai en aquest repositori la clau `service_role`, cap clau `sb_secret_…` ni dades personals.

## Provar-la en local

`python -m http.server 8000` a l'arrel, i obre `http://localhost:8000`. Fa servir la base de dades de veritat.

## Afegir una pestanya

Crea un fitxer a `js/views/` amb un objecte `{ id, label, icon, badge, render(el) }` i afegeix-lo a la llista `TABS` de `js/app.js`. Si desa dades noves, cal una col·lecció a `js/store.js`, una taula a `js/cloud.js` i una migració.
