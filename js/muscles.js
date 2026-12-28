// Músculs: quins treballa cada exercici, el dibuix del cos i els dibuixos de les màquines.

export const MUSCLES = {
  pit: "Pit", espatlles: "Espatlles", trapezi: "Trapezi", dorsals: "Dorsals", lumbars: "Lumbars",
  biceps: "Bíceps", triceps: "Tríceps", avantbracos: "Avantbraços", abdominals: "Abdominals", oblics: "Oblics",
  glutis: "Glutis", quadriceps: "Quàdriceps", isquios: "Isquiotibials", adductors: "Adductors", bessons: "Bessons",
};

/** Nom comparable: sense accents, majúscules ni espais de més. */
export const keyOf = (name) => String(name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

// [patró sobre keyOf(nom), músculs principals, secundaris, dibuix]. Guanya el primer que encaixa: els casos
// concrets («leg press») van abans que els generals («press»).
const EXERCISES = [
  [/(leg|knee) raise|elevaci\w* de (cames|piernas)/, ["abdominals"], ["oblics"], "crunch"],
  [/leg ?press|premsa|prensa|squat|sentadill|esquat|hack|lunge|gambad|zancad|estocad/, ["quadriceps", "glutis"], ["isquios", "adductors"], "legpress"],
  [/leg ?ext|extensi\w* (de )?(cam|quad|pierna|cuad)|quadricep|cuadricep/, ["quadriceps"], [], "legext"],
  [/(leg|hamstring) ?curl|femoral|isquio|curl de (cam|pierna)/, ["isquios"], ["bessons"], "legcurl"],
  [/calf|besso|gemel/, ["bessons"], [], ""],
  [/adduct|aduct/, ["adductors"], [], ""],
  [/abduct|hip thrust|glut/, ["glutis"], ["isquios"], ""],
  [/deadlift|pes mort|peso muerto/, ["isquios", "glutis", "lumbars"], ["trapezi", "dorsals", "avantbracos"], ""],
  [/back ext|lower back|lumbar|hiperext/, ["lumbars"], ["glutis"], ""],
  [/\bfons\b|fondos|\bdips?\b/, ["triceps"], ["pit"], ""],
  [/tricep|arm ext|push ?down|frances/, ["triceps"], [], ""],
  [/face pull/, ["espatlles", "trapezi"], [], ""],
  [/shoulder|espatll|hombro|militar|overhead/, ["espatlles"], ["triceps", "trapezi"], "shoulder"],
  [/lateral|elevaci/, ["espatlles"], [], "shoulder"],
  [/shrug|encongi|encogi/, ["trapezi"], [], ""],
  [/traction|pull ?down|jalon|\bdomina|pull ?up|chin ?up/, ["dorsals"], ["biceps"], "pulldown"],
  [/\brow|\brem\b|\bremo\b/, ["dorsals"], ["trapezi", "biceps"], "row"],
  [/wrist|avantbra|antebra/, ["avantbracos"], [], ""],
  [/curl|bicep/, ["biceps"], ["avantbracos"], ""],
  [/obli|rotary|rotaci|twist/, ["oblics"], ["abdominals"], "crunch"],
  [/crunch|abdom|\babs\b|planxa|plancha|plank|\bcore\b/, ["abdominals"], ["oblics"], "crunch"],
  [/chest|bench|banca|\bpit\b|pecho|pector|push ?up|flexio|\bfly|obertur|apertur|press/, ["pit"], ["triceps", "espatlles"], "chest"],
];

/** { main, sec, art } d'un exercici. Llistes buides si no es reconeix el nom. */
export function musclesOf(name) {
  const k = keyOf(name);
  const hit = EXERCISES.find(([re]) => re.test(k));
  return hit ? { main: hit[1], sec: hit[2], art: hit[3] } : { main: [], sec: [], art: "" };
}

/* ---------- Dibuix del cos ---------- */

// Mitja figura (x ≥ 100) dins d'un llenç de 200 × 440. L'altra meitat és el reflex.
const DELT = "M127 77Q146 73 152 90Q155 104 150 113Q142 107 138 96Q133 85 127 77Z";
const ARM = "M140 107Q147 114 152 117Q158 134 154 151Q148 155 143 149Q137 128 140 107Z";
const FOREARM = "M144 155Q151 158 156 154Q165 174 167 204L159 206Q148 184 144 155Z";
const FRONT = {
  trapezi: ["M108 58Q112 70 126 74Q114 78 102 77L104 66Z"],
  espatlles: [DELT],
  pit: ["M102 82Q116 77 127 81Q134 91 137 102Q133 117 118 120Q107 121 102 115Z"],
  biceps: [ARM],
  avantbracos: [FOREARM],
  abdominals: ["M102 123L115 124Q117 131 116 138L102 138Z", "M102 141L116 141Q117 148 116 155L102 155Z", "M102 158L116 158L116 172L102 172Z", "M102 175L116 175Q115 196 102 213Z"],
  oblics: ["M119 124Q129 121 135 112Q134 138 128 162Q129 178 134 190Q126 202 114 208Q120 190 119 175Z"],
  adductors: ["M103 219Q112 214 119 209Q110 232 110 262Q104 246 103 219Z"],
  quadriceps: ["M135 195Q146 230 139 272Q135 298 130 310Q124 300 124 280Q121 240 135 195Z", "M131 199Q117 226 114 262Q113 288 117 308Q123 306 122 284Q118 240 131 199Z"],
  bessons: ["M116 326Q109 346 118 384L122 402L124 372Q124 340 116 326Z", "M121 326Q135 322 135 346Q134 372 127 402Q127 352 121 326Z"],
};
const BACK = {
  trapezi: ["M101 56L108 60Q112 72 127 77Q117 90 112 106Q107 122 101 134Z"],
  espatlles: [DELT],
  dorsals: ["M130 82Q135 91 138 100Q129 106 116 103Q120 90 130 82Z", "M114 107Q127 111 138 104Q137 130 129 148Q118 160 103 167L102 138Q110 124 114 107Z"],
  triceps: [ARM],
  avantbracos: [FOREARM],
  lumbars: ["M102 171Q117 164 128 153Q127 170 131 182Q115 184 102 194Z"],
  glutis: ["M102 198Q117 187 133 187Q143 208 137 226Q119 237 102 226Z"],
  isquios: ["M104 231Q112 236 120 235Q117 268 119 302L113 306Q104 268 104 231Z", "M123 235Q132 234 138 230Q142 264 132 306Q122 292 122 268Z"],
  bessons: ["M119 318Q109 320 110 344Q112 366 120 374Z", "M122 318Q134 316 135 340Q134 364 123 374Z"],
};
// Parts que no són cap múscul de la llista: només fan silueta.
const REST = '<path d="M160 208Q168 206 171 214Q174 228 167 236Q160 236 158 224Z"/><path d="M116 306L131 306L133 326L114 326Z"/><path d="M117 372L129 372L126 414Q136 424 134 429L114 429Z"/><path d="M100 50L108 56L110 74L128 78L138 106L132 150L134 190L136 226L104 224L100 210Z"/>';

function figure(parts, label, x, state, selected) {
  const both = (html) => `${html}<g transform="matrix(-1 0 0 1 200 0)">${html}</g>`;
  const paths = (list) => list.map((d) => `<path d="${d}"/>`).join("");
  return `<g transform="translate(${x} 0)">
    <g class="sil"><ellipse cx="100" cy="33" rx="16" ry="21"/>${both(REST + Object.values(parts).map(paths).join(""))}</g>
    ${Object.entries(parts).map(([id, list]) => `<g class="mu s${state(id)}${id === selected ? " on" : ""}" data-m="${id}"><title>${MUSCLES[id]}</title>${both(paths(list))}</g>`).join("")}
    <text x="100" y="456" text-anchor="middle">${label}</text></g>`;
}

/** Cos de davant i d'esquena. state(id) dona el nivell de color, de 0 (sense dades) a 3. */
export const bodyMap = (state, selected) => `<svg class="bodymap" viewBox="20 4 350 460" aria-hidden="true">
  ${figure(FRONT, "Davant", 0, state, selected)}${figure(BACK, "Esquena", 190, state, selected)}</svg>`;

/* ---------- Dibuixos de les màquines ---------- */

// Classes: a = estructura, b = persona, c = part que es mou.
const seat = '<path class="a" d="M40 82V60M30 82H92M30 60H56M34 58L28 26"/>';
const ART = {
  chest: `${seat}<circle class="h" cx="41" cy="17" r="6"/><path class="b" d="M41 28L44 55L64 57L66 78M42 32L58 38L74 32"/><path class="c" d="M74 22V44M74 33H92V82"/>`,
  shoulder: `${seat}<circle class="h" cx="41" cy="21" r="6"/><path class="b" d="M41 31L44 55L64 57L66 78M42 34L56 32L58 12"/><path class="c" d="M48 11H70M70 11L92 30V82"/>`,
  pulldown: `<path class="a" d="M96 82V6H56M40 82V62M30 82H102M32 62H54"/><circle class="h" cx="44" cy="27" r="6"/><path class="b" d="M43 37L44 57L64 59L66 78M43 40L54 34L57 18"/><path class="c" d="M57 6V16M44 18H70"/>`,
  row: `<path class="a" d="M34 82V62M24 82H102M26 62H46M58 62V34M96 82V40"/><circle class="h" cx="38" cy="20" r="6"/><path class="b" d="M37 30L38 57L60 60L74 76M38 34L46 50L66 44"/><path class="c" d="M66 36V52M66 44H96"/>`,
  legpress: `<path class="a" d="M22 82H104M34 82V66M22 40L36 66H52"/><circle class="h" cx="26" cy="28" r="6"/><path class="b" d="M29 38L42 61L62 38L84 46M32 43L46 54"/><path class="c" d="M80 26L92 62M86 44H104"/>`,
  legext: `<path class="a" d="M36 82V58M26 82H96M28 58H58M32 56L26 24M58 58V82"/><circle class="h" cx="39" cy="15" r="6"/><path class="b" d="M39 25L42 53L62 54L86 40M40 31L46 44L50 54"/><path class="c" d="M60 60L84 48M82 34L92 50"/>`,
  legcurl: `<path class="a" d="M36 82V58M26 82H96M28 58H58M32 56L26 24"/><circle class="h" cx="39" cy="15" r="6"/><path class="b" d="M39 25L42 53L66 54L62 76M40 31L46 44L52 54"/><path class="c" d="M56 74A6 6 0 1 0 56 73.9M88 46A30 30 0 0 1 74 74M74 74L82 73M74 74L76 66"/>`,
  crunch: `<path class="a" d="M18 80H104"/><circle class="h" cx="36" cy="44" r="6"/><path class="b" d="M42 52L62 72L80 50L92 74M46 56L62 50"/><path class="c" d="M30 28A34 34 0 0 1 58 26M58 26L51 21M58 26L52 32"/>`,
};
const GENERIC = '<path class="a" d="M38 44H82"/><path class="c" d="M38 26V62M30 32V56M82 26V62M90 32V56"/>';
export const machineArt = (art) => `<svg class="mach" viewBox="10 0 100 88" aria-hidden="true">${ART[art] || GENERIC}</svg>`;
