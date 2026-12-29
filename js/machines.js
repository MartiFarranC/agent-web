// Dibuixos de les màquines, en volum. Cada peça és un perfil de costat (x cap endavant, z cap amunt, en cm)
// estirat a l'ample (de y0 a y1), i d'aquí surten les cares que es veuen.

const TURN = Math.PI / 6, TILT = (24 * Math.PI) / 180;
const [sinA, cosA, sinE, cosE] = [Math.sin(TURN), Math.cos(TURN), Math.sin(TILT), Math.cos(TILT)];
const project = (x, y, z) => [x * cosA - y * sinA, (x * sinA + y * cosA) * sinE - z * cosE];

// Salmó = el que es mou: les plaques i on fas força.
const FRAME = "#59625e", DARK = "#39403d", PAD = "#e8e2d6", STEEL = "#8b938f", MOVE = "#ff5a36";
const shade = (hex, k) => "#" + [1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, "0")).join("");
const r1 = (n) => Math.round(n * 10) / 10;

/* ---------- Peces ---------- */

/** Peça amb el perfil donat, en sentit antihorari. Retorna les cares: { color, points }. */
function solid(profile, y0, y1, color) {
  const faces = [];
  profile.forEach(([x, z], i) => {
    const [x2, z2] = profile[(i + 1) % profile.length];
    const len = Math.hypot(x2 - x, z2 - z) || 1;
    const nx = (z2 - z) / len, nz = (x - x2) / len;
    if (nx * sinA * cosE + nz * sinE <= 0.001) return;
    faces.push({ color: shade(color, 0.62 + 0.5 * Math.max(0, nz) + 0.06 * nx), points: [project(x, y0, z), project(x2, y0, z2), project(x2, y1, z2), project(x, y1, z)] });
  });
  faces.push({ color: shade(color, 0.82), points: profile.map(([x, z]) => project(x, y1, z)) });
  return faces;
}

const box = (x0, x1, y0, y1, z0, z1, color) => solid([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, color);

const arc = (x, z, r, from, turn, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = from + (turn * i) / steps;
  return [x + r * Math.cos(a), z + r * Math.sin(a)];
});
const disc = (x, z, r, y0, y1, color) => solid(arc(x, z, r, 0, 2 * Math.PI, 36).slice(0, -1), y0, y1, color);
/** Barra de punts rodons entre dos punts del perfil. */
function bar(x0, z0, x1, z1, thick, y0, y1, color) {
  const a = Math.atan2(z1 - z0, x1 - x0);
  return solid([...arc(x1, z1, thick / 2, a - Math.PI / 2, Math.PI, 6), ...arc(x0, z0, thick / 2, a + Math.PI / 2, Math.PI, 6)], y0, y1, color);
}

/** Torre de plaques. loaded = quantes en són salmó. */
const tower = (x, height, loaded) => [
  box(x - 3, x + 31, 18, 24, 0, height, FRAME),
  ...Array.from({ length: 11 }, (_, i) => box(x + 2, x + 26, 26, 74, 8 + i * 8, 14.5 + i * 8, i < loaded ? MOVE : DARK)),
  box(x + 11, x + 16, 47, 52, 95, height - 6, STEEL),
  box(x - 3, x + 31, 76, 82, 0, height, FRAME),
  box(x - 3, x + 31, 18, 82, height, height + 8, FRAME),
];
const spine = (x0, x1) => box(x0, x1, 46, 54, 0, 6, DARK);
const foot = (x) => box(x, x + 12, 20, 80, 0, 6, DARK);
const post = (x, z) => box(x, x + 12, 44, 56, 4, z, FRAME);
const seat = (x0, z0, x1, z1) => bar(x0, z0, x1, z1, 13, 24, 76, PAD);
const back = (x0, z0, x1, z1) => bar(x0, z0, x1, z1, 14, 26, 74, PAD);

/* ---------- Màquines ---------- */

// Les peces van de darrere cap endavant: cada una tapa les anteriors.
const pressArm = (y) => [bar(-20, 152, 52, 150, 8, y, y + 7, FRAME), bar(52, 150, 84, 98, 8, y, y + 7, FRAME), bar(84, 98, 84, 122, 8, y - 4, y + 11, MOVE)];
const shoulderArm = (y) => [bar(-20, 118, 34, 122, 8, y, y + 7, FRAME), bar(34, 122, 58, 148, 8, y, y + 7, FRAME), bar(44, 148, 72, 148, 8, y - 3, y + 10, MOVE)];

const MACHINES = {
  chest: () => [spine(-40, 120), ...tower(-62, 150, 5), ...pressArm(8), post(48, 44), back(22, 62, 8, 132), seat(30, 50, 76, 54), foot(100), ...pressArm(85)],
  shoulder: () => [spine(-40, 110), ...tower(-62, 165, 3), ...shoulderArm(6), post(44, 44), back(18, 62, 8, 128), seat(26, 50, 72, 53), foot(94), ...shoulderArm(87)],
  pulldown: () => [
    spine(-20, 110), ...tower(-50, 205, 6), bar(-20, 205, 60, 214, 9, 46, 54, FRAME), post(48, 46), seat(28, 52, 72, 52),
    box(94, 101, 46, 54, 4, 72, FRAME), disc(90, 78, 9, 20, 80, PAD), foot(100), bar(58, 210, 58, 186, 2.5, 49, 51, STEEL),
    bar(58, 184, 58, 186, 7, 14, 86, MOVE), bar(58, 184, 64, 168, 7, 8, 16, MOVE), bar(58, 184, 64, 168, 7, 84, 92, MOVE),
  ],
  row: () => [
    spine(-40, 150), ...tower(-62, 150, 5), post(28, 42), seat(8, 48, 54, 50), box(76, 84, 46, 54, 4, 92, FRAME), bar(74, 78, 74, 112, 12, 30, 70, PAD),
    box(128, 136, 14, 86, 4, 14, FRAME), foot(138), bar(84, 90, 108, 90, 7, 46, 54, FRAME),
    bar(108, 90, 92, 84, 7, 14, 86, FRAME), bar(92, 72, 92, 96, 8, 10, 18, MOVE), bar(92, 72, 92, 96, 8, 82, 90, MOVE),
  ],
  legpress: () => [
    box(-40, 170, 28, 34, 0, 6, DARK), ...tower(-72, 140, 8), bar(-6, 46, -26, 112, 15, 24, 76, PAD), bar(4, 40, 44, 34, 14, 24, 76, PAD),
    box(12, 24, 40, 60, 4, 32, FRAME), box(-40, 170, 66, 72, 0, 6, DARK), bar(60, 10, 150, 22, 7, 46, 54, FRAME),
    bar(150, 24, 128, 60, 8, 44, 56, FRAME), bar(142, 38, 118, 118, 8, 14, 86, MOVE), bar(40, 48, 54, 62, 6, 80, 86, FRAME),
  ],
  legext: () => [
    spine(-40, 100), ...tower(-62, 140, 4), post(34, 46), back(8, 64, -8, 134), seat(16, 54, 66, 58), foot(88),
    bar(66, 50, 112, 78, 8, 80, 87, FRAME), disc(66, 50, 11, 79, 90, DARK), disc(114, 84, 10, 22, 84, MOVE), bar(30, 64, 30, 84, 6, 80, 86, FRAME),
  ],
  legcurl: () => [
    spine(-40, 100), ...tower(-62, 140, 4), post(34, 46), back(8, 64, -8, 134), seat(16, 54, 60, 56), foot(100),
    disc(88, 24, 10, 22, 84, MOVE), bar(66, 50, 88, 24, 8, 80, 87, FRAME), disc(66, 50, 11, 79, 90, DARK),
    disc(82, 80, 9, 22, 78, PAD), bar(66, 50, 82, 80, 6, 78, 84, FRAME),
  ],
  crunch: () => [
    spine(-40, 110), ...tower(-62, 150, 4), post(34, 46), back(8, 62, 2, 104), seat(16, 52, 62, 54), foot(96),
    box(88, 95, 46, 54, 4, 34, FRAME), disc(90, 38, 9, 22, 78, PAD),
    bar(-20, 146, 34, 140, 8, 46, 54, FRAME), bar(34, 140, 40, 112, 14, 24, 76, MOVE),
  ],
};
// Pes lliure, per als exercicis sense màquina pròpia.
const weights = () => [
  ...[[4, 13], [14, 22], [23, 27]].map(([y0, y1], i) => disc(0, 20, [15, 20, 5][i], y0, y1, i < 2 ? MOVE : STEEL)),
  disc(0, 20, 4, 27, 73, STEEL),
  ...[[73, 77], [78, 86], [87, 96]].map(([y0, y1], i) => disc(0, 20, [5, 20, 15][i], y0, y1, i ? MOVE : STEEL)),
];

function draw(parts, margin = 2) {
  const faces = parts.flat();
  const xs = faces.flatMap((f) => f.points.map((p) => p[0])), ys = faces.flatMap((f) => f.points.map((p) => p[1]));
  const x = Math.min(...xs) - margin, y = Math.min(...ys) - margin;
  const paths = faces.map((f) => `<path fill="${f.color}" stroke="${f.color}" d="M${f.points.map((p) => p.map(r1).join(" ")).join("L")}Z"/>`).join("");
  return `<svg class="mach" viewBox="${r1(x)} ${r1(y)} ${r1(Math.max(...xs) + margin - x)} ${r1(Math.max(...ys) + margin - y)}" aria-hidden="true">${paths}</svg>`;
}

const drawn = new Map();
/** Dibuix d'una màquina pel nom que li dona EXERCISES, a muscles.js. Es calcula només el primer cop. */
export function machineArt(art) {
  const key = MACHINES[art] ? art : "";
  if (!drawn.has(key)) drawn.set(key, key ? draw(MACHINES[key]()) : draw(weights(), 16));
  return drawn.get(key);
}
