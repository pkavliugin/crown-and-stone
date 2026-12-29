import * as THREE from 'three';
import { hash2 } from '../sim/rng';
import { Assets, mergeGeos, paint } from './assets';
import { C3, STONE, box, prism, slab } from './models';
import { hutGeo } from './huts';
import { LAND } from './land';
import { Kit } from './kit';
import { homeTop } from './splendor';
import type { HousePlan } from './streets';

const TIMBER: C3 = [0.44, 0.29, 0.19], DARK: C3 = [0.29, 0.2, 0.14], GLASS: C3 = [0.27, 0.38, 0.5], CAP: C3 = [0.62, 0.63, 0.66], AU: C3 = [0.98, 0.76, 0.24], LEAF: C3 = [0.3, 0.48, 0.2];
/** Штукатурка: светлые спокойные тона, чтобы цвет игрока на крыше оставался главным. */
const PLASTER: C3[] = [[0.95, 0.9, 0.8], [0.94, 0.82, 0.62], [0.93, 0.76, 0.66], [0.84, 0.9, 0.93], [0.86, 0.91, 0.77], [0.95, 0.95, 0.92], [0.9, 0.8, 0.72]];
const SHUTTER: C3[] = [[0.28, 0.46, 0.34], [0.26, 0.38, 0.55], [0.62, 0.24, 0.2], [0.5, 0.32, 0.2], [0.72, 0.56, 0.26]];
/** Черепица: цвет игрока, но у каждого дома свой оттенок. Последнее число задаёт долю цвета игрока. */
const ROOF: [C3, number][] = [[[1, 1, 1], 1], [[0.76, 0.76, 0.76], 1], [[0.74, 0.62, 0.52], 0.555], [[0.66, 0.74, 0.78], 0.52]];
const BLOOM: C3[] = [[0.86, 0.3, 0.32], [0.95, 0.75, 0.3], [0.9, 0.62, 0.8]];

type Frame = 'plain' | 'posts' | 'cross' | 'dense';
/** gable: щипец на улицу, иначе на улицу смотрит скат. */
interface Form { gable: boolean; h1: number; h2: number; jetty: number; rise: number; stone: boolean; frame: Frame; w: number; d: number; dormer: number; porch: boolean; oriel: boolean; roof: number }
const FORMS: Form[] = [
  { gable: true, h1: 0.62, h2: 0.52, jetty: 0.09, rise: 0.85, stone: true, frame: 'cross', w: 0.76, d: 0.78, dormer: 0, porch: false, oriel: false, roof: 0 },
  { gable: false, h1: 0.72, h2: 0, jetty: 0, rise: 0.82, stone: false, frame: 'posts', w: 0.86, d: 0.7, dormer: 1, porch: true, oriel: false, roof: 1 },
  { gable: false, h1: 0.6, h2: 0.55, jetty: 0.08, rise: 0.66, stone: false, frame: 'dense', w: 0.82, d: 0.7, dormer: 0, porch: false, oriel: true, roof: 2 },
  { gable: true, h1: 0.74, h2: 0.2, jetty: 0, rise: 0.98, stone: false, frame: 'plain', w: 0.8, d: 0.8, dormer: 0, porch: true, oriel: false, roof: 3 },
  { gable: true, h1: 0.6, h2: 0.78, jetty: 0.1, rise: 0.8, stone: true, frame: 'dense', w: 0.7, d: 0.74, dormer: 0, porch: false, oriel: true, roof: 1 },
  { gable: false, h1: 0.64, h2: 0.3, jetty: 0, rise: 0.8, stone: true, frame: 'plain', w: 0.84, d: 0.72, dormer: 2, porch: false, oriel: false, roof: 0 },
  { gable: false, h1: 0.66, h2: 0.62, jetty: 0.07, rise: 0.6, stone: true, frame: 'cross', w: 0.8, d: 0.68, dormer: 1, porch: true, oriel: false, roof: 3 },
  { gable: true, h1: 0.8, h2: 0, jetty: 0, rise: 0.78, stone: false, frame: 'cross', w: 0.84, d: 0.76, dormer: 0, porch: true, oriel: false, roof: 2 },
];
/** Дом для значка постройки. */
export const ICON_HOUSE: HousePlan = { form: 0, wall: 0, seed: 4, side: 0, left: false, right: false, back: false, front: false, leftAt: 0, rightAt: 0, row: 0 };
export interface House { geo: THREE.BufferGeometry; /** Верх трубы: отсюда идёт дым. */ smoke: [number, number, number] }
const cache = new Map<string, House>();
export const houseKey = (p: HousePlan, lvl: number) => [LAND.id, p.form, p.wall, p.seed, +p.left, +p.right, +p.back, +p.front, p.side, +!p.row, lvl].join();

/** Дом фасадом к +z. С пристроенной стороны стена и крыша доходят до границы участка, поэтому соседние дома стоят вплотную. */
export function houseGeo(p: HousePlan, lvl = 1): House {
  const key = houseKey(p, lvl), old = cache.get(key); if (old) return old; if (LAND.id !== 'valley') return keep(key, hutGeo(p, lvl)); const f = FORMS[p.form], r = (k: number) => hash2(p.seed, k, 5), L: THREE.BufferGeometry[] = [], wall = PLASTER[p.wall], shut = SHUTTER[(r(1) * SHUTTER.length) | 0], [roofC, roofT] = ROOF[(f.roof + (r(2) > 0.6 ? 1 : 0)) % ROOF.length];
  const flip = r(3) > 0.5 ? 1 : -1, E = 0.995, x0 = p.left ? -E : -f.w, x1 = p.right ? E : f.w, z0 = p.back ? -E : -f.d + 0.04, z1 = p.front ? E : f.d - 0.08 + r(4) * 0.05, cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
  // уровни прибавляют дому высоты
  const grow = (lvl - 1) * 0.13, h1 = f.h1 + r(5) * 0.06, h2 = f.h2 || grow ? f.h2 + grow + r(6) * 0.08 : 0, H = h1 + h2, stone = f.stone || lvl > 2, jet = h2 > 0.4 && !p.front ? f.jetty : 0, zf = z1 + jet, cz = (z0 + zf) / 2, hd = (zf - z0) / 2;
  const sole = p.row ? 0.6 : 0.05; // на склоне цоколь уходит в землю, на значке постройки он не нужен
  L.push(box(x1 - x0 + (p.left || p.right ? 0 : 0.1), sole + 0.1, z1 - z0 + 0.08, cx, 0.05 - sole / 2, (z0 + z1) / 2, STONE), box(x1 - x0, h1, z1 - z0, cx, h1 / 2, (z0 + z1) / 2, stone ? [0.64, 0.65, 0.66] : wall)); if (h2) L.push(box(x1 - x0, h2, zf - z0, cx, h1 + h2 / 2, cz, wall));

  // стены: каркас, окна, ставни. side: 0 фасад, 1 правая, 2 задняя, 3 левая
  const open = [!p.front, !p.right, !p.back, !p.left];
  const on = (side: number, upper: boolean, g: THREE.BufferGeometry) => { const Z = upper ? zf : z1; L.push(side === 0 ? g.translate(cx, 0, Z) : side === 2 ? g.rotateY(Math.PI).translate(cx, 0, z0) : g.rotateY(side === 1 ? Math.PI / 2 : -Math.PI / 2).translate(side === 1 ? x1 : x0, 0, (z0 + Z) / 2)); };
  const window = (side: number, upper: boolean, x: number, y: number, w = 0.2, h = 0.26, flowers = false) => {
    on(side, upper, box(w + 0.07, h + 0.07, 0.05, x, y, 0, TIMBER)); on(side, upper, box(w, h, 0.07, x, y, 0, GLASS)); on(side, upper, box(0.02, h, 0.085, x, y, 0, TIMBER)); on(side, upper, box(w, 0.02, 0.085, x, y, 0, TIMBER));
    for (const s of [-1, 1]) on(side, upper, box(0.085, h + 0.04, 0.05, x + s * (w / 2 + 0.075), y, 0.025, shut));
    if (flowers) { on(side, upper, box(w + 0.12, 0.06, 0.1, x, y - h / 2 - 0.05, 0.05, TIMBER)); for (let i = 0; i < 4; i++) on(side, upper, box(0.07, 0.07, 0.08, x + (i - 1.5) * 0.08, y - h / 2 + 0.01, 0.06, i % 2 ? BLOOM[(r(7) * 3) | 0] : LEAF)); }
  };
  const brace = (side: number, upper: boolean, ax: number, ay: number, bx: number, by: number) => { const l = Math.hypot(bx - ax, by - ay); on(side, upper, paint(new THREE.BoxGeometry(l, 0.05, 0.045).rotateZ(Math.atan2(by - ay, bx - ax)).translate((ax + bx) / 2, (ay + by) / 2, 0), TIMBER)); };
  const frame = (side: number, upper: boolean, y0: number, y1: number) => {
    const w = side % 2 ? (upper ? hd : (z1 - z0) / 2) : hw, t = 0.06; for (const y of [y0 + t / 2, y1 - t / 2]) on(side, upper, box(w * 2 + 0.02, t, 0.05, 0, y, 0, TIMBER)); for (const s of [-1, 1]) on(side, upper, box(t + 0.01, y1 - y0, 0.055, s * (w - t / 2), (y0 + y1) / 2, 0, TIMBER));
    if (f.frame === 'plain' || y1 - y0 < 0.3) return; for (const s of [-1, 1]) on(side, upper, box(0.045, y1 - y0, 0.045, s * w * 0.42 * (side ? 0.9 : 1.05), (y0 + y1) / 2, 0, TIMBER));
    const a = w * 0.46, b = w - t; if (f.frame === 'cross') for (const s of [-1, 1]) { brace(side, upper, s * a, y0 + t, s * b, y1 - t); brace(side, upper, s * b, y0 + t, s * a, y1 - t); } if (f.frame === 'dense') for (const s of [-1, 1]) { on(side, upper, box(0.045, y1 - y0, 0.045, s * w * 0.74, (y0 + y1) / 2, 0, TIMBER)); on(side, upper, box(b - a, 0.045, 0.045, s * (a + b) / 2, (y0 + y1) / 2, 0, TIMBER)); }
  };
  const doorX = -flip * hw * (h2 > 0.4 ? 0.42 : 0.36), up = h2 > 0.4; for (let s = 0; s < 4; s++) if (open[s]) {
    if (!stone) frame(s, false, 0.08, h1); if (up) frame(s, true, h1, H); if (s === 2) { // двор: чёрный ход и окна
      window(2, false, flip * hw * 0.42, h1 * 0.56); if (up) for (const q of [-1, 1]) window(2, true, q * hw * 0.2 * (f.frame === 'plain' ? 2.2 : 1), h1 + h2 / 2, 0.16, 0.24, r(8) > 0.5); on(2, false, box(0.3, 0.5, 0.05, -flip * hw * 0.3, 0.25, 0, DARK)); on(2, false, box(0.23, 0.45, 0.075, -flip * hw * 0.3, 0.23, 0, TIMBER)); continue; }
    if (s) { window(s, false, 0, h1 * 0.56); if (up) window(s, true, 0, h1 + h2 / 2, 0.18, 0.24); continue; }
    window(0, false, flip * hw * 0.42, h1 * 0.56, 0.22, 0.26, !up && r(8) > 0.3); if (up) { if (f.oriel) { L.push(box(0.5, h2 * 0.86, 0.16, cx, h1 + h2 * 0.5, zf + 0.08, wall), box(0.56, 0.06, 0.2, cx, h1 + h2 * 0.08, zf + 0.09, TIMBER)); L.push(box(0.3, h2 * 0.44, 0.05, cx, h1 + h2 * 0.54, zf + 0.15, GLASS)); for (const q of [-1, 0, 1]) L.push(box(0.04, h2 * 0.8, 0.06, cx + q * 0.23 * (q ? 1 : 0), h1 + h2 * 0.5, zf + 0.155, TIMBER)); L.push(prism([[-0.02, -0.02], [0.26, -0.1], [0.26, -0.03], [-0.02, 0.07]], 0.62, 0, roofC, roofT).rotateY(-Math.PI / 2).translate(cx, H, zf)); } else for (const q of [-1, 1]) window(0, true, q * hw * (f.frame === 'plain' ? 0.45 : 0.2), h1 + h2 / 2, 0.17, 0.25, r(8) > 0.4); }
    // дверь, крыльцо, навес
    on(0, false, box(0.34, 0.53, 0.06, doorX, 0.265, 0, DARK)); on(0, false, box(0.26, 0.47, 0.085, doorX, 0.245, 0, r(9) > 0.5 ? shut : TIMBER)); on(0, false, box(0.03, 0.03, 0.03, doorX + 0.08, 0.25, 0.05, AU)); on(0, false, box(0.4, 0.07, 0.2, doorX, 0.03, 0.09, STONE));
    if (f.porch && !jet) { on(0, false, prism([[-0.02, 0.1], [0.24, -0.02], [0.24, 0.04], [-0.02, 0.17]], 0.5, 0, roofC, roofT).rotateY(-Math.PI / 2).translate(doorX, 0.56, 0)); for (const q of [-1, 1]) brace(0, false, doorX + q * 0.21, 0.44, doorX + q * 0.21 + 0.001, 0.6); }
    if (jet) for (const q of [-0.9, -0.3, 0.3, 0.9]) L.push(box(0.07, 0.1, jet + 0.05, cx + q * hw, h1 - 0.05, z1 + jet / 2, TIMBER));
  }

  // крыша: с пристроенной стороны без свеса
  const rise = f.rise * (0.92 + r(10) * 0.16), T = 0.075, over = 0.13; let ridge: number;
  if (f.gable) {
    ridge = H + rise * (hw / 0.8); const R = ridge - H, a = open[2] ? z0 - 0.09 : z0, b = open[0] ? zf + 0.13 : zf, m = (a + b) / 2, d = b - a; L.push(prism([[-hw, H], [hw, H], [0, ridge]], zf - z0, 0, wall).translate(cx, 0, cz));
    for (const s of [-1, 1]) { const o = (s < 0 ? open[3] : open[1]) ? over : 0.01; L.push(slab([s * (hw + o), H - (o * R) / hw], [0, ridge], d, T, roofC, roofT).translate(cx, 0, m)); }
    L.push(box(0.13, 0.07, d + 0.02, cx, ridge + T, m, CAP));
    for (const [s, z] of [[0, b], [2, a]] as const) if (open[s]) { const l = Math.hypot(hw, R), an = Math.atan2(R, hw); for (const q of [-1, 1]) L.push(paint(new THREE.BoxGeometry(l, 0.07, 0.04).rotateZ(-q * an).translate(cx + (q * hw) / 2, H + R / 2 - 0.015, z), TIMBER)); on(s, true, box(0.05, R * 0.86, 0.045, 0, H + R * 0.4, 0, TIMBER)); on(s, true, box(hw * 1.1, 0.05, 0.045, 0, H + R * 0.42, 0, TIMBER)); on(s, true, box(0.15, 0.19, 0.06, 0, H + R * 0.24, 0, GLASS)); on(s, true, box(0.21, 0.04, 0.08, 0, H + R * 0.24 - 0.11, 0, TIMBER)); }
  } else {
    ridge = H + rise; const a = open[3] ? x0 - 0.09 : -1, b = open[1] ? x1 + 0.09 : 1, m = (a + b) / 2, d = b - a, turn = (g: THREE.BufferGeometry) => g.rotateY(-Math.PI / 2).translate(0, 0, cz); // в профиле x смотрит на улицу
    L.push(turn(prism([[-hd, H], [hd, H], [0, ridge]], x1 - x0, 0, wall)).translate(cx, 0, 0)); for (const s of [-1, 1]) { const o = (s > 0 ? open[0] : open[2]) ? over : 0; L.push(turn(slab([s * (hd + o), H - (o * rise) / hd], [0, ridge], d, T, roofC, roofT)).translate(m, 0, 0)); }
    L.push(box(d + 0.02, 0.07, 0.13, m, ridge + T, cz, CAP)); for (const s of [1, 3]) if (open[s]) { on(s, true, box(0.05, rise * 0.86, 0.045, 0, H + rise * 0.4, 0, TIMBER)); on(s, true, box(0.15, 0.19, 0.06, 0, H + rise * 0.28, 0, GLASS)); }
    const n = Math.max(f.dormer, lvl > 2 && !f.dormer ? 1 : 0); const dormer = (x: number, back: boolean) => { const y = H + rise * 0.16, zz = hd * 0.72, L0 = L.length; L.push(box(0.36, 0.34, 0.6, x, y + 0.14, zz - 0.2, wall), prism([[-0.18, 0.3], [0.18, 0.3], [0, 0.48]], 0.6, 0, wall).translate(x, y, zz - 0.2), box(0.19, 0.2, 0.05, x, y + 0.17, zz + 0.1, GLASS), box(0.25, 0.04, 0.07, x, y + 0.06, zz + 0.1, TIMBER), box(0.02, 0.2, 0.07, x, y + 0.17, zz + 0.1, TIMBER)); for (const s of [-1, 1]) L.push(slab([s * 0.25, 0.23], [0, 0.49], 0.74, 0.05, roofC, roofT).translate(x, y, zz - 0.18)); for (const g of L.slice(L0)) { if (back) g.rotateY(Math.PI); g.translate(back ? 2 * cx : 0, 0, cz); } };
    if (open[0]) for (let i = 0; i < n; i++) dormer(cx + (n > 1 ? (i - 0.5) * hw * 0.95 : flip * hw * 0.3), false); if (open[2] && r(15) > 0.4) dormer(cx + flip * hw * 0.1, true);
  }

  // труба: у ската ближе к коньку, чтобы не задевала соседа
  const sx = f.gable ? cx + flip * hw * 0.45 : cx - flip * hw * 0.62, sz = f.gable ? cz - hd * 0.4 : cz - hd * 0.3, top = ridge + 0.16 + r(11) * 0.14, ct: C3 = r(12) > 0.5 ? [0.66, 0.64, 0.62] : [0.58, 0.56, 0.55]; L.push(box(0.2, top - H, 0.2, sx, (top + H) / 2, sz, ct), box(0.27, 0.07, 0.27, sx, top, sz, STONE), box(0.12, 0.05, 0.12, sx, top + 0.05, sz, DARK));

  // мелочи у свободных стен
  const side = open[1] && (flip > 0 || !open[3]) ? 1 : open[3] ? -1 : 0, ex = side > 0 ? x1 : x0; if (side) { const what = (r(13) * 4) | 0, X = ex + side * 0.11, Z = z0 + 0.3;
    if (what === 0) for (let i = 0; i < 9; i++) L.push(paint(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 6).rotateZ(Math.PI / 2).translate(X - side * 0.02, 0.05 + ((i / 3) | 0) * 0.085, Z + (i % 3) * 0.095), i % 2 ? [0.62, 0.42, 0.28] : TIMBER));
    if (what === 1) L.push(paint(new THREE.CylinderGeometry(0.1, 0.09, 0.27, 9).translate(X, 0.13, Z), TIMBER), paint(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 9).translate(X, 0.19, Z), CAP));
    if (what === 2) for (let i = 0; i < 3; i++) L.push(paint(new THREE.IcosahedronGeometry(0.12, 1).translate(X, 0.1, Z + i * 0.24), [0.3 + i * 0.03, 0.46, 0.2]), box(0.05, 0.05, 0.05, X + side * 0.05, 0.2, Z + i * 0.24 + 0.05, BLOOM[i % 3])); }
  if (open[0] && r(14) > 0.45) { on(0, false, box(0.34, 0.03, 0.12, flip * hw * 0.45, 0.17, 0.12, TIMBER)); for (const q of [-1, 1]) on(0, false, box(0.03, 0.16, 0.1, flip * hw * 0.45 + q * 0.14, 0.08, 0.12, TIMBER)); }

  // уровни: вымпел на фасаде, на третьем с золотом, над коньком флюгер
  if (lvl > 1) {
    const s = open[0] ? 0 : open.indexOf(true); if (s >= 0) { const X = s % 2 ? 0 : -flip * hw * 0.82, y = up ? H - 0.03 : h1, w = 0.17, l = up ? 0.42 : 0.34, z = f.oriel && up ? 0.12 : 0.1; on(s, true, box(0.03, 0.03, 0.2, X, y, z, TIMBER)); on(s, true, box(w, 0.03, 0.03, X, y, z + 0.09, TIMBER)); const sh = new THREE.Shape([[0, 0], [w, 0], [w, -l], [w / 2, -l * 0.76], [0, -l]].map(([a, b]) => new THREE.Vector2(a, b))); on(s, true, paint(new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }).translate(X - w / 2, y, z + 0.08), [0.95, 0.95, 0.95], 1)); if (lvl > 2) on(s, true, box(w, 0.04, 0.035, X, y - 0.05, z + 0.09, AU)); }
    if (lvl > 2 && open[0]) { // угловой эркер под шатром
      const ex = cx + flip * (hw - 0.12), y0 = up ? h1 - 0.08 : 0.12, y1 = H + 0.22, m = (y0 + y1) / 2, ez = zf - 0.02; const cyl = (a: number, b: number, h: number, y: number, c: C3, team = 0) => L.push(paint(new THREE.CylinderGeometry(a, b, h, 8).translate(ex, y, ez), c, team)); cyl(0.17, 0.17, y1 - y0, m, wall); cyl(0.19, 0.06, 0.16, y0 - 0.06, STONE); cyl(0.19, 0.19, 0.06, y1, TIMBER); cyl(0.01, 0.25, 0.5, y1 + 0.27, roofC, roofT); L.push(paint(new THREE.IcosahedronGeometry(0.05, 1).translate(ex, y1 + 0.55, ez), AU), box(0.13, 0.24, 0.05, ex, y1 - 0.2, ez + 0.16, GLASS)); }
    if (lvl > 2) { const wx = f.gable ? cx : cx + flip * hw * 0.55, wz = f.gable ? zf - 0.1 : cz, y = ridge + T; L.push(box(0.03, 0.42, 0.03, wx, y + 0.2, wz, DARK), box(0.26, 0.03, 0.02, wx + 0.02, y + 0.3, wz, AU), box(0.1, 0.09, 0.02, wx - 0.09, y + 0.33, wz, AU), paint(new THREE.IcosahedronGeometry(0.05, 1).translate(wx, y + 0.44, wz), AU)); }
  }
  if (lvl > 3) { const k = new Kit(null as unknown as Assets, lvl); homeTop(k, lvl, x0, x1, zf, z0, cx, f.gable ? cz : cz + hd * 0.12, ridge, open[0]); L.push(...k.L); }
  return keep(key, { geo: mergeGeos(L), smoke: [sx, top + 0.1, sz] });
}
function keep(key: string, h: House) { if (cache.size > 400) { for (const o of cache.values()) o.geo.dispose(); cache.clear(); } cache.set(key, h); return h; }
