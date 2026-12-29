// Хозяйства на земле: огород, сад, свиноферма и овчарня. Всё лепится в коде из простых форм, скотина бродит по загону.
import * as THREE from 'three';
import type { BuildingId } from '../sim/defs';
import { hash2 } from '../sim/rng';
import { Assets, mergeGeos, paint } from './assets';
import { AU, DARK, Kit, STRAW, TIMBER, WHITE } from './kit';
import { C3, leafy } from './models';

/** Стадо: сколько голов и где им гулять. */
export interface Herd { geo: THREE.BufferGeometry; n: number; x: [number, number]; z: [number, number]; size: number }
export interface Plot { base: THREE.BufferGeometry; /** Растёт вместе со стройкой и урожаем. */ grow?: THREE.BufferGeometry; /** Деревья с настоящей листвой, их рисует материал леса. */ trees?: THREE.BufferGeometry; herd?: Herd }

const SOIL: C3 = [0.42, 0.34, 0.28], MUD: C3 = [0.31, 0.25, 0.205], CABBAGE: C3 = [0.56, 0.74, 0.4], GREEN: C3 = [0.32, 0.55, 0.22], CARROT: C3 = [0.95, 0.5, 0.14], PUMPKIN: C3 = [0.93, 0.52, 0.12], BEET: C3 = [0.55, 0.16, 0.3], APPLE: C3 = [0.86, 0.14, 0.14], PINK: C3 = [0.93, 0.66, 0.6], ROSE: C3 = [0.84, 0.5, 0.47], WOOL: C3 = [0.95, 0.93, 0.87], FACE: C3 = [0.25, 0.21, 0.2];
// Земля неярко-бурая нарочно: насыщенный коричневый шейдер принял бы за доски.
const blob = (r: number, x: number, y: number, z: number, c: C3, sx = 1, sy = 1, sz = 1, d = 1) => paint(new THREE.IcosahedronGeometry(r, d).scale(sx, sy, sz).translate(x, y, z), c);
/** Лист: тонкий ромб, наклонённый наружу. */
const blade = (x: number, y: number, z: number, a: number, len: number, w: number, lean: number, c: C3) => paint(new THREE.ConeGeometry(w, len, 4).scale(1, 1, 0.3).translate(0, len / 2, 0).rotateX(lean).rotateY(a).translate(x, y, z), c);
const flat = (w: number, d: number, x: number, z: number, c: C3, h = 0.05) => paint(new THREE.CylinderGeometry(0.5, 0.56, h, 14).scale(w, 1, d).translate(x, h / 2, z), c);

/** Плетень по краю участка. gap: просвет для калитки посередине передней стороны. */
function wattle(k: Kit, h: number, gap: number, tall = 0.34) {
  const run = (x0: number, z0: number, x1: number, z1: number) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 0.42)), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) { const t = i / n; k.box(0.06, tall + 0.1 + hash2(i, 7) * 0.05, 0.06, x0 + (x1 - x0) * t, tall / 2, z0 + (z1 - z0) * t, TIMBER); } for (let r = 0; r < 3; r++) k.L.push(paint(new THREE.BoxGeometry(0.04, 0.055, L).rotateY(a).translate((x0 + x1) / 2, 0.08 + (r * (tall - 0.04)) / 2.6, (z0 + z1) / 2), r % 2 ? [0.55, 0.4, 0.25] : [0.48, 0.34, 0.2])); };
  run(-h, -h, h, -h); run(-h, -h, -h, h); run(h, -h, h, h); run(-h, h, -gap, h); run(gap, h, h, h);
}

function patch(a: Assets, lvl: number): Plot {
  const k = new Kit(a, lvl), g: THREE.BufferGeometry[] = []; wattle(k, 0.94, 0.26, 0.24); const X = [-0.63, -0.21, 0.21, 0.63];
  for (const [i, x] of X.entries()) { k.L.push(paint(new THREE.CylinderGeometry(0.17, 0.2, 1.62, 6, 1).rotateX(Math.PI / 2).scale(1, 0.5, 1).translate(x, 0.02, -0.04), [SOIL[0] + (i % 2) * 0.03, SOIL[1], SOIL[2]])); }
  for (let i = 0; i < 6; i++) {
    const z = -0.74 + i * 0.28, q = hash2(i, 3) * 0.05; g.push(blob(0.1, X[0], 0.17, z, [0.72, 0.86, 0.54]), blob(0.13, X[0], 0.13, z, CABBAGE, 1.15, 0.6, 1.15)); for (let j = 0; j < 5; j++) g.push(blade(X[0], 0.1, z, j * 1.257 + i, 0.17, 0.09, 0.95, [0.42, 0.63, 0.32]));
    for (const s of [-0.05, 0.05]) { g.push(paint(new THREE.CylinderGeometry(0.035, 0.02, 0.09, 6).translate(X[1] + s, 0.13, z + s), CARROT)); for (let j = 0; j < 4; j++) g.push(blade(X[1] + s, 0.15, z + s, j * 1.571 + i, 0.2 + q, 0.03, 0.4, GREEN)); }
    for (let j = 0; j < 4; j++) g.push(blade(X[3], 0.12, z, j * 1.571 + i * 0.7, 0.2 + q, 0.055, 0.6, j % 2 ? GREEN : [0.45, 0.2, 0.26])); g.push(blob(0.06, X[3], 0.13, z, BEET));
    if (i % 2 === 0) { g.push(blob(0.13, X[2] + (i % 4 ? 0.05 : -0.04), 0.17, z + 0.1, PUMPKIN, 1.1, 0.78, 1.1), paint(new THREE.CylinderGeometry(0.015, 0.022, 0.08, 5).translate(X[2] + (i % 4 ? 0.05 : -0.04), 0.3, z + 0.1), GREEN)); } for (let j = 0; j < 3; j++) g.push(blade(X[2], 0.1, z, j * 2.1 + i, 0.2, 0.1, 1.1, GREEN));
  }
  if (lvl > 1) { for (const z of [-0.7, 0, 0.6]) { k.beam([-0.1, 0, z], [0, 0.72, z], 0.03, TIMBER).beam([0.1, 0, z], [0, 0.72, z], 0.03, TIMBER); } k.box(0.03, 0.03, 1.34, 0, 0.7, -0.05, TIMBER); for (let i = 0; i < 16; i++) g.push(blob(0.07, (hash2(i, 1) - 0.5) * 0.14, 0.2 + hash2(i, 2) * 0.5, -0.7 + i * 0.085, GREEN, 1, 1, 1, 0)); }
  if (lvl > 2) k.put('barrel', 1.2, 0.76, 0, -0.78); if (lvl > 3) for (const s of [-1, 1]) k.bed(s * 0.62, 1.0, 0.5, 0.1);
  if (lvl > 4) k.box(0.26, 0.1, 0.26, 0.42, 0.06, 0.82, TIMBER).cyl(0.06, 0.13, 0.22, 0.42, 0.22, 0.82, AU, 9).tip(0.42, 0.33, 0.82, 0.8);
  return { base: mergeGeos(k.L), grow: mergeGeos(g) };
}

/** Яблоня: кривой ствол, круглая крона, в ней яблоки. */
function apple(x: number, z: number, s: number, seed: number, fruit: number): THREE.BufferGeometry {
  const r = (i: number) => hash2(i, seed, 77), lean = (r(1) - 0.5) * 0.16, L: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(0.05, 0.09, 0.62, 7).translate(0, 0.29, 0).rotateZ(-lean), [0.42, 0.32, 0.24])];
  for (const a of [0.5, 2.6, 4.7]) L.push(paint(new THREE.CylinderGeometry(0.025, 0.045, 0.42, 5).translate(0, 0.21, 0).rotateX(0.75).rotateY(a + r(2)).translate(lean * 0.5, 0.5, 0), [0.42, 0.32, 0.24]));
  const puff: [number, number, number, number][] = [[0, 1.05, 0, 0.36], [0.24, 0.88, 0.1, 0.27], [-0.22, 0.9, 0.12, 0.27], [0.02, 0.88, -0.24, 0.27]]; for (const [i, [px, py, pz, pr]] of puff.entries()) { const t = 0.92 + r(10 + i) * 0.14; L.push(blob(pr, px + lean, py, pz, [0.4 * t, 0.62 * t, 0.26 * t], 1.05, 0.86, 1.05)); }
  const crown = leafy(mergeGeos(L), 0, 0.13, 0, 90), red: THREE.BufferGeometry[] = []; for (let i = 0; i < fruit; i++) { const a = i * 2.4 + r(3) * 6, y = 0.72 + 0.55 * r(20 + i), q = 0.5 * Math.sqrt(Math.max(0.1, 1 - ((y - 0.95) / 0.42) ** 2)); red.push(blob(0.052, lean + Math.cos(a) * q, y, Math.sin(a) * q, i % 4 ? APPLE : [0.95, 0.72, 0.2], 1, 1, 1, 0)); }
  const all = red.length ? join(crown, mergeGeos(red)) : crown; return all.scale(s, s, s).translate(x, 0, z);
}
/** Слить крону с плодами: у плодов нет рисунка листа. */
function join(...l: THREE.BufferGeometry[]): THREE.BufferGeometry { const uv: number[] = []; for (const g of l) { const q = g.attributes.aUv; for (let i = 0; i < g.attributes.position.count; i++) if (q) uv.push(q.getX(i), q.getY(i)); else uv.push(-1, -1); } const r = mergeGeos(l); r.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2)); return r; }

function orchard(a: Assets, lvl: number, age: number): Plot {
  const k = new Kit(a, lvl), T: THREE.BufferGeometry[] = []; wattle(k, 1.42, 0.36, 0.26); const at: [number, number][] = [[-0.86, -0.86], [0, -0.92], [0.86, -0.86], [-0.86, 0.02], [0.86, 0.02], [-0.8, 0.9], [0.8, 0.9]];
  for (const [i, [x, z]] of at.entries()) { k.L.push(flat(0.5, 0.5, x, z, SOIL)); T.push(apple(x, z, (0.92 + lvl * 0.035 + hash2(i, 5) * 0.12) * [0.42, 0.7, 1][age], i + 1, age > 1 ? 7 + lvl * 2 : 0)); }
  k.cyl(0.19, 0.14, 0.24, 0.18, 0.12, 0.35, STRAW, 10).cyl(0.2, 0.2, 0.04, 0.18, 0.24, 0.35, TIMBER, 10).beam([-0.3, 0, -0.02], [-0.1, 1.0, -0.42], 0.045, TIMBER).beam([-0.08, 0, 0.06], [0.1, 1.0, -0.36], 0.045, TIMBER); for (let i = 1; i < 6; i++) { const t = i / 6; k.beam([-0.3 + 0.2 * t, t, -0.02 - 0.4 * t], [-0.08 + 0.18 * t, t, 0.06 - 0.42 * t], 0.03, TIMBER); } for (let i = 0; i < 9; i++) k.L.push(blob(0.062, 0.18 + Math.cos(i * 2.4) * 0.036 * i ** 0.6 * 1.3, 0.27 + (i < 3 ? 0.045 : 0), 0.35 + Math.sin(i * 2.4) * 0.036 * i ** 0.6 * 1.3, i % 4 ? APPLE : [0.95, 0.72, 0.2]));
  for (let i = 0; i < 6; i++) k.L.push(blob(0.05, 0.1 + hash2(i, 1) * 0.5, 0.05, 0.55 + hash2(i, 2) * 0.35, APPLE, 1, 1, 1, 0));
  if (lvl > 1) for (const [x, z] of [[0.35, -0.42], [-0.42, 0.5]]) k.box(0.26, 0.1, 0.26, x, 0.06, z, TIMBER).cyl(0.06, 0.13, 0.24, x, 0.23, z, STRAW, 9).box(0.06, 0.04, 0.02, x, 0.18, z + 0.12, DARK);
  if (lvl > 2) k.put('wheelbarrow', 1.1, 0.3, 0, 1.05, 1.2).put('barrel', 1.2, -0.15, 0, 0.95); if (lvl > 3) for (const s of [-1, 1]) k.bed(s * 0.95, 1.34, 0.72, 0.16);
  if (lvl > 4) { for (const s of [-1, 1]) k.box(0.08, 1.05, 0.08, s * 0.4, 0.52, 1.42, WHITE); k.box(1.0, 0.09, 0.1, 0, 1.06, 1.42, WHITE).pennant(0, 1.03, 1.46, 0.55).tip(0, 1.12, 1.42, 0.9); }
  return { base: mergeGeos(k.L), trees: join(...T) };
}

/** Свинья: бочонок с пятачком, висячими ушами и хвостиком. Морда смотрит на +z. */
function pig(): THREE.BufferGeometry {
  const L = [blob(0.2, 0, 0.27, -0.02, PINK, 0.86, 0.84, 1.42, 2), blob(0.13, 0, 0.32, 0.29, PINK, 0.95, 0.95, 1, 2), paint(new THREE.CylinderGeometry(0.058, 0.066, 0.1, 9).rotateX(Math.PI / 2).translate(0, 0.29, 0.43), ROSE), blob(0.03, 0, 0.36, -0.31, ROSE)]; for (const s of [-1, 1]) { L.push(paint(new THREE.ConeGeometry(0.055, 0.12, 4).scale(1, 1, 0.4).rotateX(2.2).translate(s * 0.08, 0.41, 0.34), ROSE), blob(0.016, s * 0.075, 0.36, 0.385, FACE, 1, 1, 1, 0)); for (const z of [-0.18, 0.15]) L.push(paint(new THREE.CylinderGeometry(0.042, 0.032, 0.17, 6).translate(s * 0.1, 0.08, z), ROSE)); } return mergeGeos(L);
}
/** Овца: облако шерсти, тёмная морда и ноги. */
function sheep(): THREE.BufferGeometry {
  const L = [blob(0.2, 0, 0.36, 0, WOOL, 0.9, 0.85, 1.2, 2), blob(0.085, 0, 0.45, 0.31, FACE, 0.8, 1, 1.25)]; for (let i = 0; i < 16; i++) { const t = i * 2.4, y = 1 - (i + 0.5) / 8, q = Math.sqrt(1 - y * y); L.push(blob(0.088, Math.cos(t) * q * 0.15, 0.38 + y * 0.12, Math.sin(t) * q * 0.22, WOOL)); } L.push(blob(0.075, 0, 0.54, 0.25, WOOL));
  for (const s of [-1, 1]) { L.push(blob(0.04, s * 0.095, 0.48, 0.27, FACE, 1.4, 0.5, 0.7, 0)); for (const z of [-0.14, 0.14]) L.push(paint(new THREE.CylinderGeometry(0.03, 0.026, 0.24, 5).translate(s * 0.09, 0.12, z), FACE)); } return mergeGeos(L);
}
const beast: Partial<Record<BuildingId, THREE.BufferGeometry>> = {};

/** Загон с хлевом у задней стороны; работник ходит перед ним. */
function pen(a: Assets, lvl: number, type: 'pigsty' | 'sheepfold'): Plot {
  const k = new Kit(a, lvl), pigs = type === 'pigsty'; if (pigs) k.L.push(flat(2.9, 2.0, 0, 0.42, SOIL, 0.04)); wattle(k, 1.42, 0.38, pigs ? 0.36 : 0.44); const w = lvl > 2 ? 1.28 : 0.72, h = 0.62 + lvl * 0.04;
  k.wing(-1.3, w, -1.36, -0.62, h, 0.46, !pigs); for (const x of lvl > 2 ? [-0.85, 0.05, 0.85] : [-0.85, 0.2]) k.box(0.34, 0.42, 0.06, x, 0.22, -0.61, DARK).box(0.42, 0.05, 0.08, x, 0.45, -0.6, TIMBER);
  if (pigs) { k.L.push(flat(1.15, 0.72, 0.62, 0.72, MUD, 0.06), flat(0.5, 0.36, 0.72, 0.7, [0.34, 0.4, 0.5], 0.068)); k.put('trough', 1.25, -0.72, 0.02, -0.18).put('sack', 2.4, -1.2, 0, 1.15); for (let i = 0; i < 5; i++) k.L.push(blob(0.055, -0.95 + i * 0.12, 0.2, -0.18, [PUMPKIN, CABBAGE, APPLE][i % 3], 1, 1, 1, 0)); }
  else { k.put('haybale', 0.95, -1.05, 0, 0.0, 0.3).box(0.6, 0.05, 0.36, 0.98, 0.3, -0.3, [0.62, 0.45, 0.3]); for (const x of [0.74, 1.22]) k.box(0.05, 0.3, 0.3, x, 0.15, -0.3, TIMBER); for (let i = 0; i < 6; i++) k.L.push(blob(0.1, 0.8 + (i % 3) * 0.18, 0.38 + (i > 2 ? 0.09 : 0), -0.36 + (i % 2) * 0.12, WOOL)); }
  if (lvl > 1) k.put('haybale', 0.8, 1.12, 0, 1.14, 0.8); if (lvl < 3) k.put('barrel', 1.4, 1.08, 0, -1.05); if (lvl > 3) k.pennant(-0.4, h - 0.02, -0.57, 0.6).pennant(0.45, h - 0.02, -0.57, 0.6); if (lvl > 4) k.tip(-1.3, h + 0.42, -0.99, 1.1).tip(w, h + 0.42, -0.99, 1.1).lantern(-0.46, 1.36, 0.6).lantern(0.46, 1.36, 0.6);
  return { base: mergeGeos(k.L), herd: { geo: (beast[type] ??= pigs ? pig() : sheep()), n: Math.min(6, 2 + lvl), x: [-1.05, 1.05], z: [0.02, 1.1], size: pigs ? 0.92 : 0.95 } };
}

const made = new Map<string, Plot>();
/** Облик хозяйства. Пшеничное поле рисует farmGeo. */
export function plotGeo(a: Assets, land: string, type: BuildingId, lvl: number, age = 2): Plot { const key = `${land}:${type}:${lvl}:${age}`; let p = made.get(key); if (!p) { p = type === 'patch' ? patch(a, lvl) : type === 'orchard' ? orchard(a, lvl, age) : pen(a, lvl, type as 'pigsty' | 'sheepfold'); made.set(key, p); } return p; }

/** Где сейчас голова номер i: пасётся на месте, потом переходит на другое. */
export function graze(h: Herd, i: number, seed: number, t: number): { x: number; z: number; r: number; bob: number; nod: number } {
  const span = 7 + hash2(i, seed, 1) * 5, q = t / span + hash2(i, seed, 2) * 9, n = Math.floor(q), f = Math.min(1, (q - n) * 3.2), e = f * f * (3 - 2 * f), at = (k: number) => ({ x: h.x[0] + (h.x[1] - h.x[0]) * ((i + hash2(k, i, seed + 3)) / h.n), z: h.z[0] + (h.z[1] - h.z[0]) * hash2(k, i, seed + 4) }), a = at(n), b = at(n + 1), go = f < 1;
  return { x: a.x + (b.x - a.x) * e, z: a.z + (b.z - a.z) * e, r: Math.atan2(b.x - a.x, b.z - a.z), bob: go ? Math.abs(Math.sin(t * 9 + i)) * 0.025 : 0, nod: go ? 0 : 0.1 + 0.05 * Math.sin(t * 2.2 + i * 2) };
}
