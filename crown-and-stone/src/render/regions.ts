// Постройки разных краёв: замки, церкви, ратуши, башни, стены и ворота. Долина обходится готовыми моделями.
// Размеры те же, что у моделей: замок 4×4 клетки, церковь и ратуша 3×3, башня и стена 2×2.
import * as THREE from 'three';
import type { BuildingId } from '../sim/defs';
import { Assets, mergeGeos } from './assets';
import { AU, C, DARK, DLOG, GLASS, IRON, Kit, LEAF, LOG, PALE, PLASTER, THATCH, TERRA, TIMBER, WHITE } from './kit';
import { LAND, LandId } from './land';
import { STONE } from './models';

type Draw = (k: Kit) => unknown;
type Own = Exclude<LandId, 'valley'>;
const Q = Math.PI / 2, SIDES = [0, 1, 2, 3].map((i) => i * Q);
/** Точка на стене, обращённой в сторону a: вбок u, от центра на d. */
const wallAt = (a: number, u: number, d: number): [number, number] => [Math.sin(a) * d + Math.cos(a) * u, Math.cos(a) * d - Math.sin(a) * u];
/** Ряд арок на четырёх стенах коробки с полуразмерами hw и hd. */
function arcade(k: Kit, hw: number, hd: number, y: number, n: number, w: number, h: number, sides = SIDES, c: C = GLASS, peak = 0) { for (const a of sides) { const side = Math.abs(Math.sin(a)) > 0.5, half = side ? hd : hw, d = side ? hw : hd; for (let i = 0; i < n; i++) { const [x, z] = wallAt(a, ((i + 0.5) / n - 0.5) * 2 * half * 0.9, d); k.arch(x, y, z, w, h, a, c, peak); } } }

// ---------- замки ----------
const CASTLE: Record<Own, Draw> = {
  // бревенчатый терем: ярусы, шатры и гроздь луковиц
  lakes: (k) => {
    k.box(3.5, 0.75, 3.3, 0, 0.1, -0.05, STONE).box(3.62, 0.1, 3.42, 0, 0.48, -0.05, PALE);
    k.logs(2.5, 1.9, 2.3, 0, 0.5, -0.2).box(2.72, 0.1, 2.52, 0, 2.42, -0.2, WHITE).logs(1.9, 1.35, 1.8, 0, 2.45, -0.2);
    for (const a of SIDES) { const [x, z] = wallAt(a, 0, a % Math.PI ? 1.02 : 0.96); k.gable(a % Math.PI ? 0.5 : 1.5, a % Math.PI ? 1.4 : 0.5, x, 3.72, z - 0.2, 0.85, LOG, !!(a % Math.PI), 0.1); }
    for (const x of [-0.72, 0, 0.72]) { k.carved(x, 1.75, 0.98, 0.26, 0.42).carved(x * 0.8, 3.1, 0.73, 0.22, 0.34); } for (const s of [-1, 1]) for (const z of [-0.8, 0.35]) k.carved(s * 1.28, 1.75, z, 0.24, 0.4, s * Q).carved(s * 0.98, 3.1, z, 0.2, 0.32, s * Q);
    // восьмерик с большим шатром
    k.prismTower(0.92, 0.95, 1.5, 0, 3.75, -0.2, LOG, 8).prismTower(1.12, 0.94, 0.14, 0, 5.2, -0.2, WHITE, 8); for (let i = 0; i < 4; i++) { const a = i * Q, [x, z] = wallAt(a, 0, 0.88); k.carved(x, 4.85, z - 0.2, 0.2, 0.34, a); }
    k.tent(0, 5.32, -0.2, 1.24, 2.3, 8).cyl(0.17, 0.2, 0.3, 0, 7.4, -0.2, WHITE, 8).onion(0, 7.52, -0.2, 0.34);
    for (const [x, z] of [[-0.86, 0.62], [0.86, 0.62], [-0.86, -1.02], [0.86, -1.02]]) k.cyl(0.17, 0.2, 0.75, x, 4.15, z, LOG, 8).onion(x, 4.5, z, 0.32);
    // угловые башни разной высоты
    k.tower(-1.42, 1.18, 0.4, 2.7, 0.4).tower(1.45, -1.3, 0.42, 3.4, 0.4).cyl(0.46, 0.5, 2.1, -1.4, 1.4, -1.3, LOG, 8).onion(-1.4, 2.45, -1.3, 0.56);
    // красное крыльцо
    k.box(0.85, 1.15, 0.95, 1.02, 1.0, 1.25, LOG).tent(1.02, 2.35, 1.3, 0.8, 0.95, 4).onion(1.02, 3.1, 1.3, 0.15); for (const [x, z] of [[0.66, 1.68], [1.38, 1.68], [0.66, 0.95], [1.38, 0.95]]) k.cyl(0.05, 0.07, 0.82, x, 1.96, z, WHITE, 6); for (let i = 0; i < 5; i++) k.box(0.2, 0.2 + i * 0.22, 0.7, -0.22 + i * 0.2, 0.1 + i * 0.11, 1.42, i % 2 ? TIMBER : DLOG);
    k.box(0.55, 0.85, 0.08, -0.55, 0.92, 0.97, DARK).box(0.42, 0.72, 0.1, -0.55, 0.88, 0.98, TIMBER);
  },
  // твердыня северян: уступы тёмного гранита, крутые щипцы
  passes: (k) => {
    k.prismTower(2.35, 2.72, 1.3, 0, -0.25, 0, STONE).prismTower(2.42, 2.36, 0.14, 0, 1.02, 0, PALE);
    k.prismTower(1.62, 2.0, 2.3, 0.1, 1.05, -0.3, STONE).prismTower(1.78, 1.62, 0.16, 0.1, 3.3, -0.3, PALE).merlons(0.1, 3.42, -0.3, 1.14, false, 5, 0.26, STONE, 0.24);
    k.prismTower(1.05, 1.3, 2.7, 0.1, 3.4, -0.4, STONE).prismTower(1.3, 1.06, 0.18, 0.1, 6.0, -0.4, PALE).prismTower(1.26, 1.26, 0.4, 0.1, 6.16, -0.4, STONE).gable(1.8, 1.8, 0.1, 6.55, -0.4, 1.95, STONE, false, 0.14); for (let i = 0; i < 4; i++) { const a = i * Q; for (const u of [-0.32, 0.32]) { const [x, z] = wallAt(a, u, 0.8); k.arch(x + 0.1, 4.7, z - 0.4, 0.17, 0.75, a, GLASS, 0.5); } } k.arch(0.1, 6.75, 0.54, 0.24, 0.6, 0, GLASS, 0.5);
    for (const z of [-1.42, 0.62]) k.beam([-0.05, 8.42, z], [0.42, 8.98, z], 0.08, DARK).beam([0.25, 8.42, z], [-0.22, 8.98, z], 0.08, DARK);
    // пиршественный зал под кровлей почти до земли
    k.box(2.3, 1.0, 1.25, -0.15, 1.55, 1.05, STONE).gable(2.3, 1.25, -0.15, 2.05, 1.05, 1.65, STONE, true, 0.2); for (const x of [-0.95, -0.42, 0.65]) k.arch(x, 1.25, 1.69, 0.2, 0.62, 0, GLASS, 0.5); k.arch(0.12, 0.15, 1.74, 0.62, 1.35, 0, DARK, 0.5, 0, 0.3);
    k.gable(0.8, 0.5, 0.12, 1.5, 1.72, 0.85, STONE, false, 0.1); for (const x of [-0.55, 0.78]) k.beam([x, 0.2, 1.95], [x, 1.5, 1.95], 0.12, DARK);
    // башни разной высоты и подпорные стены
    k.tower(-1.35, -1.2, 0.46, 3.9, 0.6).tower(1.5, 0.95, 0.42, 2.7, 0.6).tower(1.45, -1.4, 0.36, 2.0, 0.6);
    for (const s of [-1, 1]) for (const z of [-0.9, -0.1]) k.beam([s * 1.95, 0.6, z], [s * 1.02 + 0.1, 3.2, z], 0.26, STONE);
    k.chimney(-0.95, 0.55, 2.6, 1.6, 0.34);
  },
  // дворец песков: большой купол, четыре минарета, портал с узором
  dunes: (k) => {
    k.prismTower(2.62, 2.78, 0.95, 0, -0.3, 0, STONE).prismTower(2.68, 2.64, 0.1, 0, 0.63, 0, PALE);
    k.box(2.7, 1.75, 2.5, 0, 1.5, -0.25, PLASTER).box(2.82, 0.14, 2.62, 0, 2.4, -0.25, PALE).merlons(0, 2.45, -0.25, 1.28, false, 9, 0.17, PLASTER, 0.24); 
    for (const a of SIDES.slice(1)) for (const u of [-0.8, 0, 0.8]) { const [x, z] = wallAt(a, u, a % Math.PI ? 1.36 : 1.26); k.arch(x, 1.05, z - 0.25, 0.42, 1.0, a, GLASS, 0.6).arch(x, 0.98, z - 0.25, 0.56, 1.15, a, PALE, 0.6, 0, 0.03); }
    k.prismTower(1.32, 1.36, 0.55, 0, 2.4, -0.25, PLASTER, 8).cyl(1.02, 1.04, 0.75, 0, 3.3, -0.25, PLASTER, 20); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; k.arch(Math.sin(a) * 1.03, 3.08, Math.cos(a) * 1.03 - 0.25, 0.24, 0.48, a, GLASS, 0.6); } k.dome(0, 3.7, -0.25, 1.12);
    for (const [x, z] of [[-1.05, 0.72], [1.05, 0.72], [-1.05, -1.2], [1.05, -1.2]]) k.cyl(0.3, 0.32, 0.3, x, 2.58, z, PLASTER, 12).dome(x, 2.72, z, 0.32);
    for (const [x, z, h] of [[-1.62, 1.5, 5.0], [1.62, 1.5, 5.0], [-1.62, -1.65, 5.9], [1.62, -1.65, 5.9]]) { k.cyl(0.17, 0.27, h, x, h / 2, z, PLASTER, 12).cyl(0.34, 0.18, 0.2, x, h * 0.62, z, PALE, 12).cyl(0.33, 0.33, 0.1, x, h * 0.62 + 0.14, z, WHITE, 12, 1).cyl(0.32, 0.17, 0.18, x, h - 0.02, z, PALE, 12).cyl(0.14, 0.14, 0.42, x, h + 0.26, z, PLASTER, 8).dome(x, h + 0.46, z, 0.2); for (let i = 0; i < 4; i++) k.arch(x + Math.sin(i * Q) * 0.14, h + 0.12, z + Math.cos(i * Q) * 0.14, 0.1, 0.28, i * Q, GLASS, 0.5); }
    // портал
    k.box(1.55, 2.75, 0.55, 0, 1.95, 1.12, PLASTER).box(1.68, 0.14, 0.66, 0, 3.32, 1.12, PALE).arch(0, 0.62, 1.4, 1.28, 2.5, 0, WHITE, 0.5, 1, 0.05).arch(0, 0.62, 1.43, 1.0, 2.15, 0, PALE, 0.5, 0, 0.05).arch(0, 0.62, 1.46, 0.78, 1.75, 0, DARK, 0.5, 0, 0.05); for (const s of [-1, 1]) k.cyl(0.09, 0.11, 3.2, s * 0.82, 2.1, 1.36, PLASTER, 8).dome(s * 0.82, 3.7, 1.36, 0.12); for (let i = 0; i < 4; i++) k.box(1.5 - i * 0.1, 0.16, 0.24, 0, 0.55 - i * 0.16, 1.55 + i * 0.2, PALE);
  },
  // приморский дворец: белые террасы, аркады, высокая колокольня
  sea: (k) => {
    k.box(3.75, 1.45, 3.6, 0, 0.42, 0, PLASTER).box(3.85, 0.3, 3.7, 0, 0.0, 0, STONE).box(3.87, 0.09, 3.72, 0, 1.16, 0, TERRA); arcade(k, 1.88, 1.81, 0.2, 6, 0.4, 0.78); k.arch(0, 0.1, 1.84, 0.66, 0.98, 0, DARK, 0, 0, 0.08);
    for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) k.box(0.05, 0.2, 0.05, -1.78 + i * 0.324, 1.3, s * 1.76, WHITE); k.box(3.7, 0.05, 0.09, 0, 1.42, s * 1.76, WHITE); }
    k.box(2.5, 1.35, 1.9, 0.35, 1.85, -0.55, PLASTER).gable(2.5, 1.9, 0.35, 2.52, -0.55, 0.62, PLASTER, true, 0.18); arcade(k, 1.25, 0.95, 1.62, 5, 0.27, 0.62, [0]); k.L.slice(-5).forEach((g) => g.translate(0.35, 0, -0.55)); for (const x of [-0.6, -0.1, 0.4, 0.9, 1.4]) k.box(0.2, 0.26, 0.05, x - 0.05, 2.34, 0.41, GLASS);
    k.box(1.1, 0.95, 1.5, 1.15, 1.6, 0.75, PLASTER).gable(1.1, 1.5, 1.15, 2.07, 0.75, 0.42, PLASTER, false, 0.14); for (const x of [0.9, 1.4]) k.arch(x, 1.35, 1.51, 0.26, 0.55); 
    // купол часовни
    k.cyl(0.62, 0.62, 0.75, -0.75, 3.05, -0.55, PLASTER, 16).cyl(0.7, 0.7, 0.07, -0.75, 3.45, -0.55, TERRA, 16).lathe([[0.64, 0], [0.62, 0.2], [0.5, 0.42], [0.28, 0.58], [0, 0.64]], -0.75, 3.47, -0.55, WHITE, 1, 18).cyl(0.13, 0.14, 0.26, -0.75, 4.2, -0.55, PLASTER, 8).tent(-0.75, 4.32, -0.55, 0.2, 0.2, 8).tip(-0.75, 4.5, -0.55, 0.8); for (let i = 0; i < 8; i++) { const a = i * 0.785; k.arch(-0.75 + Math.sin(a) * 0.62, 2.85, -0.55 + Math.cos(a) * 0.62, 0.18, 0.42, a); }
    // колокольня
    k.box(0.92, 6.2, 0.92, -1.3, 3.1, 1.05, PLASTER).box(1.0, 0.09, 1.0, -1.3, 3.0, 1.05, TERRA).box(1.0, 0.09, 1.0, -1.3, 4.7, 1.05, TERRA).box(1.06, 0.12, 1.06, -1.3, 6.2, 1.05, TERRA); for (const a of SIDES) { for (const y of [2.1, 3.6]) { const [x, z] = wallAt(a, 0, 0.46); k.arch(x - 1.3, y, z + 1.05, 0.2, 0.5, a); } for (const u of [-0.2, 0.2]) { const [x, z] = wallAt(a, u, 0.46); k.arch(x - 1.3, 5.05, z + 1.05, 0.28, 0.86, a, DARK); } } k.prismTower(0.52, 0.56, 0.5, -1.3, 6.24, 1.05, PLASTER, 8).tent(-1.3, 6.72, 1.05, 0.68, 1.1, 8).tip(-1.3, 7.78, 1.05, 1.4);
    // сад на террасе
    for (const [x, h] of [[0.0, 0.95], [0.38, 0.75]]) k.cyl(0.13, 0.11, 0.18, x, 1.28, 1.45, TERRA, 8).lathe([[0.05, 0], [0.14, 0.2], [0.1, 0.6], [0, 1]].map(([a, b]) => [a, b * h] as [number, number]), x, 1.36, 1.45, LEAF);
  },
  // береговой форт: низкие круглые бастионы и маяк
  isles: (k) => {
    k.cyl(1.72, 2.02, 1.5, 0, 0.5, 0, STONE, 24).cyl(1.84, 1.76, 0.14, 0, 1.28, 0, PALE, 24).merlons(0, 1.34, 0, 1.72, true, 18, 0.32, STONE, 0.28); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + 0.26; k.arch(Math.sin(a) * 1.84, 0.62, Math.cos(a) * 1.84, 0.26, 0.3, a, DARK); if (i % 2) k.beam([Math.sin(a) * 1.7, 0.74, Math.cos(a) * 1.7], [Math.sin(a) * 2.08, 0.77, Math.cos(a) * 2.08], 0.1, IRON); }
    k.arch(0, 0.0, 1.9, 0.72, 1.05, 0, DARK, 0, 0, 0.16).box(1.1, 0.1, 0.24, 0, 1.12, 1.94, WHITE, 1);
    k.cyl(1.18, 1.32, 1.35, 0.25, 1.95, -0.15, STONE, 20).cyl(1.28, 1.2, 0.12, 0.25, 2.62, -0.15, PALE, 20).merlons(0.25, 2.68, -0.15, 1.18, true, 13, 0.28, STONE, 0.24); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; k.arch(0.25 + Math.sin(a) * 1.25, 1.75, -0.15 + Math.cos(a) * 1.25, 0.2, 0.42, a); }
    k.cyl(0.62, 0.62, 0.6, 0.55, 2.95, -0.4, PLASTER, 14).thatch(0.55, 3.22, -0.4, 0.98, 1.15);
    // маяк в полосах цвета игрока
    const x = -0.72, z = -0.5; for (let i = 0; i < 6; i++) k.cyl(0.5 - (i + 1) * 0.036, 0.5 - i * 0.036, 0.8, x, 1.7 + i * 0.8, z, WHITE, 16, i % 2); k.cyl(0.46, 0.3, 0.16, x, 6.15, z, PALE, 16).merlons(x, 6.22, z, 0.42, true, 12, 0.04, IRON, 0.18).cyl(0.22, 0.22, 0.5, x, 6.5, z, [1, 0.82, 0.45], 10).lathe([[0.34, 0], [0.3, 0.14], [0.14, 0.32], [0, 0.38]], x, 6.76, z, WHITE, 1, 14).tip(x, 7.1, z, 1.2); for (let i = 0; i < 6; i++) k.box(0.03, 0.5, 0.03, x + Math.sin(i * 1.047) * 0.24, 6.5, z + Math.cos(i * 1.047) * 0.24, IRON); for (const y of [2.6, 4.2]) k.arch(x, y, z + 0.42, 0.14, 0.32);
    // навесы стражи на бастионе
    for (const a of [0.95, 2.4, 5.3]) { const X = Math.sin(a) * 1.5, Z = Math.cos(a) * 1.5; for (let i = 0; i < 4; i++) k.box(0.05, 0.65, 0.05, X + Math.sin(i * Q + 0.785) * 0.26, 1.62, Z + Math.cos(i * Q + 0.785) * 0.26, TIMBER); k.thatch(X, 1.92, Z, 0.48, 0.5); }
  },
};

// ---------- церкви ----------
const CHURCH: Record<Own, Draw> = {
  lakes: (k) => { k.box(2.1, 0.3, 2.1, 0, 0.05, 0, STONE).logs(1.35, 1.15, 1.35, 0, 0.18, 0); for (const a of SIDES) { const [x, z] = wallAt(a, 0, 0.8); k.logs(a % Math.PI ? 0.5 : 0.8, 0.85, a % Math.PI ? 0.8 : 0.5, x, 0.18, z).gable(a % Math.PI ? 0.5 : 0.8, a % Math.PI ? 0.8 : 0.5, x, 1.02, z, 0.42, LOG, !!(a % Math.PI), 0.07).cyl(0.1, 0.12, 0.25, x, 1.46, z, LOG, 8).onion(x, 1.55, z, 0.2); } k.prismTower(0.62, 0.66, 0.75, 0, 1.3, 0, LOG, 8).tent(0, 2.02, 0, 0.8, 0.5, 8); for (let i = 0; i < 4; i++) { const a = i * Q + 0.785; k.cyl(0.1, 0.12, 0.5, Math.sin(a) * 0.5, 2.1, Math.cos(a) * 0.5, LOG, 8).onion(Math.sin(a) * 0.5, 2.32, Math.cos(a) * 0.5, 0.21); } k.cyl(0.2, 0.24, 0.75, 0, 2.7, 0, LOG, 8).onion(0, 3.05, 0, 0.36).carved(0, 0.75, 1.07, 0.2, 0.32).box(0.3, 0.5, 0.06, 0, 0.45, 1.07, DARK); },
  passes: (k) => { k.box(2.0, 0.4, 2.1, 0, 0.1, 0, STONE); const tier = (w: number, d: number, y: number, h: number, r: number) => k.box(w, h, d, 0, y + h / 2, 0, TIMBER).gable(w, d, 0, y + h, 0, r, TIMBER, false, 0.2); tier(1.7, 1.8, 0.28, 0.5, 0.95); tier(1.1, 1.25, 1.15, 0.65, 0.85); k.box(0.55, 0.9, 0.55, 0, 2.4, 0, TIMBER).tent(0, 2.8, 0, 0.62, 1.5, 4).tip(0, 4.22, 0, 1.1); for (const z of [-1, 1]) for (const [y, d] of [[1.78, 1.05], [2.7, 0.8]]) k.beam([0, y, z * d], [0, y + 0.42, z * (d + 0.24)], 0.08, DARK); k.arch(0, 0.25, 0.92, 0.42, 0.72, 0, DARK, 0.5).gable(0.6, 0.35, 0, 0.85, 1.0, 0.45, TIMBER, false, 0.08); for (const s of [-1, 1]) k.arch(s * 0.55, 0.42, 0.91, 0.14, 0.36, 0, GLASS, 0.5); },
  dunes: (k) => { k.box(2.2, 0.3, 2.2, 0, 0.05, 0, STONE).box(1.8, 1.15, 1.7, 0, 0.75, -0.1, PLASTER).box(1.9, 0.1, 1.8, 0, 1.34, -0.1, PALE).merlons(0, 1.38, -0.1, 0.84, false, 7, 0.13, PLASTER, 0.16).cyl(0.62, 0.64, 0.4, 0, 1.55, -0.1, PLASTER, 16).dome(0, 1.74, -0.1, 0.7); k.box(0.85, 1.55, 0.3, 0, 0.95, 0.82, PLASTER).arch(0, 0.2, 0.98, 0.66, 1.35, 0, WHITE, 0.5, 1).arch(0, 0.2, 1.0, 0.46, 1.05, 0, DARK, 0.5); for (const s of [-1, 1]) k.arch(s * 0.65, 0.4, 0.76, 0.24, 0.6, 0, GLASS, 0.6).arch(s * 0.91, 0.4, -0.1, 0.24, 0.6, s * Q, GLASS, 0.6); k.cyl(0.13, 0.2, 3.3, 0.88, 1.65, -0.9, PLASTER, 10).cyl(0.27, 0.14, 0.15, 0.88, 2.7, -0.9, PALE, 10).cyl(0.11, 0.11, 0.35, 0.88, 3.45, -0.9, PLASTER, 8).dome(0.88, 3.6, -0.9, 0.17); },
  sea: (k) => { k.box(2.2, 0.3, 2.3, 0, 0.05, 0, STONE).box(1.05, 1.45, 2.0, 0.1, 0.9, -0.05, PLASTER).gable(1.05, 2.0, 0.1, 1.62, -0.05, 0.45, PLASTER, false, 0.1); for (const s of [-1, 1]) k.box(0.45, 0.8, 1.8, 0.1 + s * 0.72, 0.58, -0.05, PLASTER).box(0.5, 0.07, 1.86, 0.1 + s * 0.72, 1.0, -0.05, WHITE, 1); k.arch(0.1, 0.18, 0.96, 0.4, 0.8, 0, DARK).cyl(0.17, 0.17, 0.05, 0, 0, 0, GLASS, 14); k.L[k.L.length - 1].rotateX(Q).translate(0.1, 1.45, 0.96); k.cyl(0.5, 0.5, 0.35, 0.1, 1.95, -0.6, PLASTER, 14).lathe([[0.52, 0], [0.48, 0.22], [0.3, 0.42], [0, 0.52]], 0.1, 2.12, -0.6, WHITE, 1, 16).tip(0.1, 2.6, -0.6); k.box(0.52, 3.0, 0.52, -0.85, 1.6, 0.72, PLASTER).box(0.6, 0.07, 0.6, -0.85, 3.1, 0.72, TERRA); for (const a of SIDES) { const [x, z] = wallAt(a, 0, 0.26); k.arch(x - 0.85, 2.45, z + 0.72, 0.26, 0.5, a, DARK); } k.tent(-0.85, 3.13, 0.72, 0.46, 0.5, 4).tip(-0.85, 3.6, 0.72); },
  isles: (k) => { k.cyl(1.05, 1.15, 0.3, 0, 0.1, 0, STONE, 16); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; k.cyl(0.05, 0.06, 1.0, Math.sin(a) * 0.92, 0.7, Math.cos(a) * 0.92, TIMBER, 6); } k.cyl(0.72, 0.72, 0.95, 0, 0.7, 0, PLASTER, 14).arch(0, 0.24, 0.72, 0.4, 0.75, 0, DARK).thatch(0, 1.18, 0, 1.28, 1.0).cyl(0.34, 0.36, 0.45, 0, 2.2, 0, WHITE, 12, 1).thatch(0, 2.4, 0, 0.62, 1.15); for (const s of [-1, 1]) k.box(0.09, 1.3, 0.09, s * 0.6, 0.65, 1.12, TIMBER).box(0.26, 0.4, 0.14, s * 0.6, 1.2, 1.12, TIMBER).box(0.18, 0.06, 0.16, s * 0.6, 1.26, 1.13, AU); },
};

// ---------- ратуши: у балкона уровней стена на z = 1.15, у башни верх на 4.2 ----------
const HALL: Record<Own, Draw> = {
  lakes: (k) => { k.box(3.0, 0.4, 2.8, 0, 0.1, -0.1, STONE).logs(2.5, 1.15, 1.9, 0, 0.3, -0.35).gable(2.5, 1.9, 0, 1.44, -0.35, 1.0, LOG, true, 0.18).logs(0.95, 2.6, 0.95, 0.68, 0.3, 0.62); for (const x of [-0.95, -0.45, 0.02]) k.carved(x, 0.95, 0.61, 0.22, 0.32); k.carved(0.68, 2.3, 1.1, 0.24, 0.34).box(0.4, 0.7, 0.06, 0.68, 0.65, 1.12, DARK).tent(0.68, 2.88, 0.62, 0.85, 1.1, 4).onion(0.68, 3.75, 0.62, 0.17).box(0.12, 0.35, 0.12, -0.6, 2.4, -0.35, WHITE).onion(-0.6, 2.5, -0.35, 0.24); },
  passes: (k) => { k.prismTower(2.0, 2.15, 0.55, 0, -0.2, -0.1, STONE).box(2.6, 0.7, 1.7, 0, 0.7, -0.35, STONE).gable(2.6, 1.7, 0, 1.05, -0.35, 1.7, TIMBER, true, 0.26); k.box(0.95, 2.4, 0.95, 0.68, 1.5, 0.62, STONE).gable(0.95, 0.95, 0.68, 2.7, 0.62, 1.4, STONE, false, 0.14); for (const x of [-0.95, -0.5, -0.02]) k.arch(x, 0.5, 0.52, 0.17, 0.42, 0, GLASS, 0.5); k.arch(0.68, 0.3, 1.12, 0.42, 0.85, 0, DARK, 0.5).arch(0.68, 2.2, 1.12, 0.2, 0.5, 0, GLASS, 0.5); for (const s of [-1, 1]) k.beam([s * 1.55 - 0.02, 2.55, -0.25], [s * 1.62, 3.05, -0.55], 0.07, DARK).beam([s * 1.55 - 0.02, 2.55, -0.45], [s * 1.62, 3.05, -0.15], 0.07, DARK); k.chimney(-0.7, -0.7, 1.9, 1.0); },
  dunes: (k) => { k.box(3.0, 0.35, 2.8, 0, 0.08, -0.1, STONE).box(2.6, 1.25, 1.9, 0, 0.85, -0.3, PLASTER).box(2.7, 0.1, 2.0, 0, 1.48, -0.3, PALE).merlons(0, 1.52, -0.3, 0.92, false, 7, 0.14, PLASTER, 0.18).box(1.5, 0.8, 1.3, -0.45, 1.9, -0.45, PLASTER).box(1.58, 0.08, 1.38, -0.45, 2.32, -0.45, PALE).dome(-0.45, 2.36, -0.45, 0.55); for (const x of [-1.0, -0.55, -0.1]) k.arch(x, 0.4, 0.66, 0.3, 0.78, 0, GLASS, 0.6); k.box(0.95, 2.7, 0.95, 0.68, 1.5, 0.62, PLASTER).box(1.05, 0.12, 1.05, 0.68, 2.86, 0.62, PALE).arch(0.68, 0.25, 1.1, 0.6, 1.15, 0, WHITE, 0.5, 1).arch(0.68, 0.25, 1.12, 0.42, 0.92, 0, DARK, 0.5).arch(0.68, 2.2, 1.1, 0.26, 0.5, 0, GLASS, 0.6).dome(0.68, 2.9, 0.62, 0.46); },
  sea: (k) => { k.box(3.0, 0.35, 2.8, 0, 0.08, -0.1, STONE).box(2.6, 1.9, 1.8, 0, 1.15, -0.35, PLASTER).box(2.68, 0.07, 1.88, 0, 1.2, -0.35, TERRA).gable(2.6, 1.8, 0, 2.1, -0.35, 0.55, PLASTER, true, 0.16); for (const x of [-1.02, -0.6, -0.18]) k.arch(x, 0.3, 0.56, 0.32, 0.76, 0, DARK).arch(x, 1.38, 0.56, 0.2, 0.46); k.box(0.9, 3.2, 0.9, 0.68, 1.8, 0.65, PLASTER).box(1.0, 0.08, 1.0, 0.68, 2.55, 0.65, TERRA).box(1.0, 0.08, 1.0, 0.68, 3.4, 0.65, TERRA).tent(0.68, 3.44, 0.65, 0.76, 0.72, 4).arch(0.68, 0.28, 1.1, 0.42, 0.9, 0, DARK); for (const u of [-0.2, 0.2]) k.arch(0.68 + u, 2.75, 1.1, 0.24, 0.5, 0, DARK); },
  isles: (k) => { for (const x of [-1.25, -0.4, 0.45, 1.25]) for (const z of [-1.2, -0.2, 0.75]) k.cyl(0.07, 0.08, 0.6, x, 0.2, z, TIMBER, 6); k.box(2.9, 0.1, 2.5, 0, 0.5, -0.2, TIMBER).box(2.2, 0.85, 1.6, 0, 0.98, -0.35, PLASTER); k.gable(2.3, 1.6, 0, 1.38, -0.35, 1.35, PLASTER, true, 0.34, THATCH, 0, 0.13).box(2.9, 0.1, 0.24, 0, 2.86, -0.35, WHITE, 1); for (const x of [-0.8, -0.35, 0.05]) k.arch(x, 0.72, 0.46, 0.24, 0.52, 0, GLASS); for (const [x, z] of [[0.28, 0.22], [1.08, 0.22], [0.28, 1.08], [1.08, 1.08]]) k.cyl(0.06, 0.07, 2.7, x, 1.35, z, TIMBER, 6); k.box(0.95, 0.09, 1.0, 0.68, 2.0, 0.65, TIMBER).thatch(0.68, 2.72, 0.65, 0.85, 1.3).box(0.5, 0.5, 0.03, 0.68, 1.6, 1.12, WHITE, 1); for (let i = 0; i < 4; i++) k.box(0.5, 0.05, 0.14, -0.5, 0.12 + i * 0.12, 1.4 - i * 0.14, TIMBER); },
};

/** Казарма: крепостца с четырьмя башнями, над серединой место для надстройки уровней (низ на 1.9). */
const BARRACKS = (k: Kit) => {
  const id = LAND.id, wood = id === 'lakes', wall = wood ? LOG : id === 'sea' || id === 'dunes' ? PLASTER : STONE, peak = id === 'dunes' || id === 'passes' ? 0.5 : 0; k.box(3.3, 0.35, 3.1, 0, 0.05, -0.1, STONE).box(2.7, 1.75, 2.3, 0, 1.0, -0.1, wall); if (wood) k.logs(1.5, 1.8, 0.5, 0, 0.2, 1.1); else k.box(1.5, 2.0, 0.5, 0, 1.1, 1.1, wall);
  if (id === 'passes' || wood) k.gable(2.6, 2.3, 0, 1.85, -0.15, id === 'passes' ? 1.5 : 1.0, wall, true, 0.05); else if (id === 'isles') k.gable(2.6, 2.2, 0, 1.85, -0.15, 1.1, PLASTER, true, 0.05, THATCH, 0, 0.12); else if (id === 'sea') k.gable(2.6, 2.3, 0, 1.85, -0.15, 0.55, PLASTER, true, 0.08); else k.box(2.8, 0.1, 2.4, 0, 1.9, -0.1, PALE).merlons(0, 1.94, -0.1, 1.15, false, 8, 0.17, PLASTER, 0.2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.tower(x * 1.35, z * 1.2 - 0.1, 0.32, 2.1); k.arch(0, 0.18, 1.37, 0.72, 1.15, 0, DARK, peak, 0, 0.06); for (const s of [-1, 1]) k.pennant(s * 0.56, 1.75, 1.39, 0.9).arch(s * 0.98, 0.65, 1.06, 0.2, 0.5, 0, GLASS, peak).arch(s * 1.36, 0.65, -0.1, 0.24, 0.55, s * Q, GLASS, peak); k.beam([-0.22, 1.42, 1.42], [0.22, 1.82, 1.42], 0.05, IRON).beam([0.22, 1.42, 1.42], [-0.22, 1.82, 1.42], 0.05, IRON);
};
const TOWER = (k: Kit) => { const id = LAND.id; k.tower(0, 0, id === 'passes' ? 0.52 : id === 'sea' ? 0.54 : 0.56, id === 'isles' ? 1.75 : id === 'lakes' ? 2.0 : 2.3); if (id !== 'lakes') k.arch(0, 0, id === 'isles' ? 0.78 : 0.68, 0.3, 0.6, 0, DARK, id === 'dunes' || id === 'passes' ? 0.5 : 0); else k.box(0.32, 0.6, 0.1, 0, 0.3, 0.6, DARK); k.pennant(0, id === 'isles' ? 1.6 : 1.85, id === 'isles' ? 0.72 : 0.68, 0.8); };

const made = new Map<string, THREE.BufferGeometry>(), none = null as unknown as Assets;
function once(key: string, draw: Draw): THREE.BufferGeometry { const id = `${LAND.id}:${key}`; let g = made.get(id); if (!g) { const k = new Kit(none, 1); draw(k); made.set(id, (g = mergeGeos(k.L))); } return g; }
/** Своя модель здания в обычае нынешнего края. null: годится готовая. */
export function regionGeo(type: BuildingId): THREE.BufferGeometry | null {
  const id = LAND.id; if (id === 'valley') return null; const d = type === 'castle' ? CASTLE[id] : type === 'church' ? CHURCH[id] : type === 'townhall' ? HALL[id] : type === 'tower' ? TOWER : type === 'barracks' ? BARRACKS : null; return d && once(type, d);
}

/** Кусок стены вдоль оси x, длина 2, как у готовой модели. */
export const regionWall = (): THREE.BufferGeometry | null => LAND.id === 'valley' ? null : once('wall', (k) => { k.sharp = true;
  const id = LAND.id;
  if (id === 'lakes') { k.box(2, 0.35, 0.8, 0, 0.1, 0, STONE); for (let i = 0; i < 10; i++) { const x = -0.9 + i * 0.2; k.cyl(0.105, 0.11, 1.15, x, 0.72, 0.24, i % 2 ? LOG : DLOG, 7).cyl(0.01, 0.105, 0.16, x, 1.37, 0.24, DLOG, 7); } k.box(2, 0.95, 0.14, 0, 0.6, -0.22, LOG).box(2, 0.07, 0.6, 0, 0.98, -0.08, TIMBER); }
  else if (id === 'passes') { k.box(2, 0.75, 1.0, 0, 0.22, 0, STONE).box(2, 0.75, 0.74, 0, 0.92, 0, STONE).box(2, 0.09, 0.84, 0, 1.28, 0, PALE); for (const x of [-0.5, 0.5]) k.box(0.52, 0.36, 0.2, x, 1.48, 0.32, STONE).box(0.24, 0.9, 1.16, x * 1.0, 0.35, 0, STONE); }
  else if (id === 'dunes') { k.box(2, 1.5, 0.66, 0, 0.55, 0, STONE).box(2, 0.45, 0.86, 0, 0.12, 0, STONE).box(2, 0.08, 0.76, 0, 1.28, 0, PALE); for (let i = 0; i < 5; i++) for (const z of [-0.29, 0.29]) k.arch(-0.8 + i * 0.4, 1.3, z, 0.27, 0.34, 0, STONE, 0.4, 0, 0.12); }
  else if (id === 'sea') { k.box(2, 1.5, 0.62, 0, 0.5, 0, PLASTER).box(2, 0.4, 0.74, 0, 0.1, 0, STONE).box(2, 0.09, 0.86, 0, 1.27, 0, TERRA); for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) k.arch(x, 0.3, s * 0.3, 0.5, 0.75, s > 0 ? 0 : Math.PI, STONE, 0, 0, 0.08); for (let i = 0; i < 4; i++) k.box(0.3, 0.22, 0.62, -0.75 + i * 0.5, 1.4, 0, PLASTER); }
  else { k.box(2, 1.15, 0.8, 0, 0.35, 0, STONE).box(2, 0.1, 0.92, 0, 0.94, 0, PALE); for (let i = 0; i < 4; i++) k.box(0.34, 0.3, 0.26, -0.75 + i * 0.5, 1.12, 0.3, STONE); k.beam([0, 1.06, 0.1], [0, 1.1, 0.62], 0.13, IRON).box(0.24, 0.12, 0.3, 0, 1.03, 0.05, TIMBER); }
});
/** Столб на углах и стыках стен. */
export const regionPost = (): THREE.BufferGeometry | null => LAND.id === 'valley' ? null : once('post', (k) => {
  const id = LAND.id; if (id === 'lakes') k.logs(0.95, 1.5, 0.95, 0, 0, 0).box(1.05, 0.3, 1.05, 0, 0.02, 0, STONE).tent(0, 1.5, 0, 0.85, 0.7, 4).tip(0, 2.15, 0, 0.8); else if (id === 'dunes') k.cyl(0.55, 0.66, 1.9, 0, 0.6, 0, STONE, 12).cyl(0.62, 0.56, 0.1, 0, 1.52, 0, PALE, 12).lathe([[0.52, 0], [0.42, 0.24], [0.2, 0.4], [0, 0.46]], 0, 1.55, 0, STONE).ball(0.06, 0, 2.03, 0, AU);
  else if (id === 'isles') k.cyl(0.62, 0.78, 1.5, 0, 0.45, 0, STONE, 12).cyl(0.68, 0.64, 0.1, 0, 1.2, 0, PALE, 12).merlons(0, 1.24, 0, 0.6, true, 7, 0.28, STONE, 0.24); else if (id === 'sea') k.box(1.0, 1.9, 1.0, 0, 0.62, 0, PLASTER).box(1.12, 0.1, 1.12, 0, 1.55, 0, TERRA).tent(0, 1.6, 0, 0.8, 0.35, 4); else k.prismTower(0.78, 0.98, 2.0, 0, -0.25, 0, STONE).prismTower(0.9, 0.8, 0.12, 0, 1.7, 0, PALE).merlons(0, 1.82, 0, 0.56, false, 3, 0.26, STONE, 0.22);
});
/** Верх надвратной постройки: ставится над готовыми воротами, проезд остаётся прежним. */
export const regionGate = (): THREE.BufferGeometry | null => LAND.id === 'valley' ? null : once('gate', (k) => {
  const id = LAND.id, side = (f: (x: number) => unknown) => { f(-0.86); f(0.86); };
  if (id === 'lakes') { side((x) => k.logs(0.3, 1.5, 0.9, x, 0, 0)); k.logs(1.9, 0.62, 1.0, 0, 1.32, 0).carved(0, 1.62, 0.52, 0.2, 0.26).gable(1.9, 1.0, 0, 1.94, 0, 0.6, LOG, true, 0.14).onion(0, 2.5, 0, 0.18); }
  else if (id === 'passes') { side((x) => k.prismTower(0.32, 0.42, 1.9, x, -0.1, 0, STONE)); k.box(2.0, 0.55, 0.95, 0, 1.6, 0, STONE).gable(2.0, 0.95, 0, 1.86, 0, 1.1, STONE, false, 0.1); for (const x of [-0.45, 0, 0.45]) k.arch(x, 1.45, 0.49, 0.13, 0.34, 0, GLASS, 0.5); }
  else if (id === 'dunes') { side((x) => k.cyl(0.17, 0.24, 2.3, x, 1.1, 0.1, STONE, 10).dome(x, 2.25, 0.1, 0.2)); k.box(1.7, 0.7, 0.8, 0, 1.6, 0, STONE).box(1.5, 0.2, 0.84, 0, 1.6, 0, WHITE, 1).merlons(0, 1.95, 0, 0.36, false, 3, 0.2, STONE, 0.22); }
  else if (id === 'sea') { side((x) => k.box(0.32, 2.0, 0.92, x, 0.95, 0, PLASTER)); k.box(2.0, 0.55, 0.92, 0, 1.68, 0, PLASTER).box(2.1, 0.08, 1.0, 0, 1.96, 0, TERRA).gable(2.0, 0.92, 0, 2.0, 0, 0.45, PLASTER, false, 0.1); for (const x of [-0.5, 0, 0.5]) k.arch(x, 1.5, 0.47, 0.2, 0.34); }
  else { side((x) => k.cyl(0.24, 0.32, 1.7, x, 0.8, 0, STONE, 10)); k.box(1.9, 0.12, 0.8, 0, 1.5, 0, TIMBER); for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) k.box(0.06, 0.6, 0.06, x, 1.8, z, TIMBER); k.gable(1.9, 0.8, 0, 2.05, 0, 0.6, TIMBER, true, 0.2, THATCH, 0, 0.1).box(2.2, 0.08, 0.18, 0, 2.74, 0, WHITE, 1); }
});
