// Nivell de força: compara un rècord amb valors de referència publicats, segons sexe, edat, pes i alçada.
//
// [A] Piper et al., «Establishing Normative Data for 10RM Strength Scores in College-Aged Males» (2021) i «… Females» (2022),
//     International Journal of Strength and Conditioning, CC BY 4.0. 1.095 homes i 371 dones de 18 a 25 anys. Taules prèvies
//     a l'entrenament: mitjana i desviació de 10RM, en lliures, per classe de pes.
// [B] Stanelle et al., «Predicting muscular strength using demographics, skeletal dimensions, and body composition measures»,
//     Sports Medicine and Health Science 2021;3(1):34-39. 74 homes i 73 dones de 18 a 60 anys sense entrenar. 1RM en kg.
// [C] Lindle et al., «Age and gender comparisons of muscle strength in 654 women and men aged 20–93 yr»,
//     J Appl Physiol 1997;83(5):1581-1587. Força isomètrica del quàdriceps segons l'edat i el sexe (taula 4).
import { keyOf } from "./muscles.js";

export const SOURCES = [
  ["Piper et al., homes (2021)", "https://journal.iusca.org/index.php/Journal/article/view/40"],
  ["Piper et al., dones (2022)", "https://journal.iusca.org/index.php/Journal/article/view/138"],
  ["Stanelle et al. (2021)", "https://pmc.ncbi.nlm.nih.gov/articles/PMC9219326"],
  ["Lindle et al. (1997)", "https://www.researchgate.net/publication/13855279_Age_and_gender_comparisons_of_muscle_strength_in_654_women_and_men_aged_20-93_yr"],
];

/** Cinc nivells, un per cada cinquena part de la gent de referència. */
export const LEVELS = ["Baix", "Just", "Mitjana", "Bé", "Excel·lent"];
// Desviacions respecte de la mitjana que separen els nivells: percentils 20, 40, 60 i 80.
const CUTS = [-0.8416, -0.2533, 0.2533, 0.8416];

const LB = 0.45359237;
/** 1RM estimat a partir d'unes repeticions (Brzycki). */
const oneRm = (kg, reps) => (kg * 36) / (37 - reps);

// Centre de cada classe de pes, en lliures. Les dels extrems són obertes: el valor hi és aproximat.
const CLASSES = { home: [128, 142.5, 157.5, 177.5, 200, 225, 255, 285], dona: [105, 115, 125, 135, 147.5, 165, 187.5, 215] };
const A = {
  pulldown: {
    home: [[107.2, 114.93, 124.89, 131.67, 139.72, 139.63, 139.92, 143.8], [18.22, 20.65, 23.15, 22.79, 27.37, 27.95, 26.24, 25.85]],
    dona: [[67.25, 66.57, 72.04, 71.69, 76.45, 77.1, 77.82, 87.12], [15.68, 10.24, 10.99, 13.51, 12.69, 11.36, 12.61, 12.5]],
  },
  chest: {
    home: [[101.4, 116.98, 129.14, 141.11, 159.66, 158.96, 153.25, 168.07], [27.16, 25.86, 29.35, 33.31, 37.83, 41.6, 37.88, 52.19]],
    dona: [[46, 48.26, 52.24, 53.19, 57.55, 57.42, 59.74, 63.33], [10.95, 11.39, 10.61, 10.46, 11.42, 12.14, 14.82, 18.01]],
  },
  shoulder: {
    home: [[72.69, 79.79, 87.96, 94.27, 104.09, 104.03, 103.33, 111.67], [14.81, 17.36, 18.72, 21.39, 24.56, 27.94, 23.38, 30.82]],
    dona: [[40, 40.6, 42.81, 42.33, 45.49, 46.89, 47.84, 50], [8.27, 7.42, 8.18, 9, 7.05, 7.26, 7.41, 8.89]],
  },
  biceps: {
    home: [[50.9, 56.39, 60.65, 64.86, 70.83, 69.9, 70.89, 73.48], [11.64, 11.18, 13.33, 16.13, 14.48, 16.7, 16.11, 19.32]],
    dona: [[27, 27.09, 28.96, 29.48, 30.83, 33.49, 32.44, 35.47], [6.96, 5.48, 7.29, 7.47, 6.47, 7.37, 7.85, 7.34]],
  },
  legpress: {
    home: [[218, 269.85, 308.79, 335.7, 380.54, 393.66, 442.22, 480], [65.87, 73.84, 89.99, 95.88, 113.45, 107.96, 129.02, 157.71]],
    dona: [[182.5, 210.36, 215.41, 232.98, 249.28, 251.13, 289.74, 315.9], [49.51, 60.97, 73.68, 66.12, 69.47, 86.44, 74.98, 102.75]],
  },
};
const B = { legcurl: { home: [96.3, 19.1], dona: [61.9, 13.4] }, legext: { home: [84.8, 20.1], dona: [50.5, 12.5] } };
const HEIGHT_B = { home: 181, dona: 166 };
const AGE_A = 20, AGE_B = { home: 35, dona: 37 };

// Exercici de referència de cada nom. Guanya el primer que encaixa; null vol dir que no és comparable.
const REFERENCES = [
  [/dumbbell|mancuern|manuell|single|unilateral|one.?(arm|leg)|a una (ma|cama|pierna)|assist/, null],
  [/leg ?ext|extensi\w* (de )?(cam|quad|pierna|cuad)/, "legext"],
  [/(leg|hamstring) ?curl|femoral|curl de (cam|pierna)/, "legcurl"],
  [/leg ?press|premsa|prensa/, "legpress"],
  [/vertical traction|pull ?down|jalon/, "pulldown"],
  [/tricep|push ?down/, null],
  [/(shoulder|overhead|militar\w*) ?press|press (de |d')?(espatll|hombro|militar)/, "shoulder"],
  [/preacher|scott|bicep/, "biceps"],
  [/chest ?press|bench ?press|press (de )?(banca|pit|pecho)/, "chest"],
];
export const referenceOf = (name) => { const k = keyOf(name); return REFERENCES.find(([re]) => re.test(k))?.[1] || null; };

/** Valor d'una llista per classes de pes, interpolat; fora dels extrems es queda amb l'últim. */
function atWeight(xs, ys, x) {
  if (x <= xs[0]) return ys[0];
  const i = xs.findIndex((v) => v >= x);
  return i < 0 ? ys[ys.length - 1] : ys[i - 1] + ((x - xs[i - 1]) / (xs[i] - xs[i - 1])) * (ys[i] - ys[i - 1]);
}
const force = (sex, age) => (sex === "home" ? 734.96 + 0.01 * age : 450.19 + 1.64 * age) - 0.05 * age * age;
/** Quina part de la força de l'edat «from» queda a l'edat «age». Fins als 90 anys, que és on arriba l'estudi. */
const ageFactor = (sex, age, from) => force(sex, Math.min(90, Math.max(from, age))) / force(sex, from);

/** { mean, sd } del 1RM en kg de la gent comparable, o null si no hi ha referència. who = { sex, age, heightCm, weightKg } */
function norm(ref, { sex, age, heightCm, weightKg }) {
  if (A[ref]) {
    const [means, sds] = A[ref][sex], lb = weightKg / LB;
    const k = LB * oneRm(1, 10) * ageFactor(sex, age, AGE_A);
    return { mean: atWeight(CLASSES[sex], means, lb) * k, sd: atWeight(CLASSES[sex], sds, lb) * k };
  }
  if (!B[ref]) return null;
  // Aquí no hi ha taula per pes. La força creix amb la secció del múscul, és a dir, amb el quadrat de l'alçada.
  const k = (heightCm / HEIGHT_B[sex]) ** 2 * ageFactor(sex, age, AGE_B[sex]);
  return { mean: B[ref][sex][0] * k, sd: B[ref][sex][1] * k };
}

/** Millor 1RM d'uns registres. Sense repeticions, el pes ja és un màxim; amb més de 12, l'estimació no és fiable. */
export function bestRm(log) {
  let best = null;
  for (const x of log) {
    if (!(x.kg > 0) || x.reps > 12) continue;
    const rm = x.reps > 1 ? oneRm(x.kg, x.reps) : x.kg;
    if (!best || rm > best.rm) best = { rm, from: x };
  }
  return best;
}

/** Percentatge de gent per sota de z desviacions (aproximació logística de la normal). */
const below = (z) => 100 / (1 + Math.exp(-0.07056 * z ** 3 - 1.5976 * z));

/** Nivell d'un exercici: { level: 0–4, pct, rm, from, cuts: [kg on comença cada nivell a partir de «Just»] }, o null. */
export function rate(name, log, who) {
  const ref = referenceOf(name), best = bestRm(log);
  if (!ref || !best) return null;
  const { mean, sd } = norm(ref, who);
  const cuts = CUTS.map((z) => mean + z * sd);
  return { ...best, cuts, level: cuts.filter((c) => best.rm >= c).length, pct: Math.min(99, Math.max(1, Math.round(below((best.rm - mean) / sd)))) };
}
