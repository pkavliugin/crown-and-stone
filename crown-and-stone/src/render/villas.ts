// Особняк, лавка, сквер и колодец. Стены и крыши берутся у домов этого же края, поэтому они подходят к соседям на любой карте.
import * as THREE from 'three';
import { hash2 } from '../sim/rng';
import { Assets, mergeGeos, paint } from './assets';
import { ICON_HOUSE, House, houseGeo, houseKey } from './houses';
import { AU, BLOOM, C, DARK, IRON, Kit, LEAF, LOG, PALE, STRAW, TERRA, TIMBER, WATER, WHITE } from './kit';
import { LAND } from './land';
import { STONE } from './models';
import type { HousePlan } from './streets';

const none = null as unknown as Assets, cache = new Map<string, House>();
const HEDGE: C = [0.24, 0.42, 0.18], PATH: C = [0.66, 0.62, 0.55];
/** Дерево сада: своё у каждого края. */
function tree(k: Kit, x: number, z: number, s = 1) {
  const id = LAND.id;
  if (id === 'dunes' || id === 'isles') { k.cyl(0.035 * s, 0.06 * s, 0.95 * s, x, 0.47 * s, z, LOG, 6); for (let i = 0; i < 6; i++) { const a = i * 1.047 + x, X = Math.sin(a), Z = Math.cos(a); k.beam([x, 0.94 * s, z], [x + X * 0.24 * s, 1.04 * s, z + Z * 0.24 * s], 0.05 * s, LEAF).beam([x + X * 0.24 * s, 1.04 * s, z + Z * 0.24 * s], [x + X * 0.42 * s, 0.86 * s, z + Z * 0.42 * s], 0.045 * s, LEAF); } return; }
  k.cyl(0.04 * s, 0.06 * s, 0.4 * s, x, 0.2 * s, z, TIMBER, 6);
  if (id === 'passes' || id === 'lakes') { for (let i = 0; i < 3; i++) k.cyl(0.01, (0.34 - i * 0.08) * s, 0.42 * s, x, (0.5 + i * 0.24) * s, z, [0.2, 0.36 + i * 0.03, 0.22], 9); return; }
  if (id === 'sea') { k.lathe([[0.05, 0], [0.16, 0.2], [0.13, 0.7], [0, 1.15]].map(([a, b]) => [a * s, b * s] as [number, number]), x, 0.2 * s, z, HEDGE); return; }
  k.ball(0.3 * s, x, 0.68 * s, z, LEAF).ball(0.22 * s, x + 0.16 * s, 0.86 * s, z + 0.05 * s, [0.34, 0.52, 0.22]).ball(0.2 * s, x - 0.15 * s, 0.82 * s, z - 0.06 * s, [0.27, 0.45, 0.19]);
}
function bench(k: Kit, x: number, z: number, a = 0) { const q = new Kit(none, k.lvl); q.box(0.4, 0.035, 0.13, 0, 0.17, 0, TIMBER).box(0.4, 0.1, 0.03, 0, 0.27, -0.07, TIMBER); for (const s of [-1, 1]) q.box(0.03, 0.17, 0.12, s * 0.15, 0.08, 0, IRON); k.add(q, x, z, a); }
/** Дом, уменьшенный и сдвинутый на свою часть участка. */
function part(k: Kit, p: HousePlan, lvl: number, x: number, z: number, s: number, h = s): [number, number, number] { const g = houseGeo(p, lvl); k.L.push(g.geo.clone().scale(s, h, s).translate(x, 0, z)); return [g.smoke[0] * s + x, g.smoke[1] * h, g.smoke[2] * s + z]; }

/** Особняк 3 на 3: два сросшихся корпуса, башенка, сад с оградой перед фасадом. */
function manor(p: HousePlan, lvl: number): House {
  const k = new Kit(none, lvl), r = (i: number) => hash2(p.seed, i, 41), flip = r(1) > 0.5 ? 1 : -1, l = flip > 0 ? p.left : p.right, rr = flip > 0 ? p.right : p.left;
  // большой корпус с одной стороны, поменьше с другой; у общей стены оба доведены до края
  const near = { ...p, back: false, front: false }, main: HousePlan = { ...near, form: p.form, left: flip > 0 ? l : true, right: flip > 0 ? true : l }, side: HousePlan = { ...near, form: (p.form + 3) % 8, seed: p.seed + 7, left: flip > 0 ? true : rr, right: flip > 0 ? rr : true };
  const smoke = part(k, main, Math.min(5, lvl + 1), -flip * 0.62, -0.5, 0.88, 1.12); part(k, side, lvl, flip * 0.88, -0.66, 0.62, 0.92);
  if (lvl > 1) k.tower(flip * 0.26, 0.22, 0.24, 1.35 + lvl * 0.22);
  // сад
  k.box(2.86, 0.3, 2.86, 0, -0.12, 0, PATH); const G: C = LAND.id === 'dunes' ? [0.72, 0.62, 0.42] : [0.4, 0.56, 0.26]; for (const s of [-1, 1]) k.box(1.1, 0.06, 0.95, s * 0.82, 0.05, 0.9, G).bed(s * 0.75, 0.98, 0.7, 0.24); tree(k, flip * 1.12, 0.66, 0.85); if (lvl > 1) tree(k, -flip * 1.16, 0.72, 0.8);
  for (const s of [-1, 1]) { k.box(1.08, 0.24, 0.13, s * 0.86, 0.14, 1.38, HEDGE).box(0.13, 0.62, 0.13, s * 0.28, 0.28, 1.38, STONE).ball(0.08, s * 0.28, 0.66, 1.38, lvl > 2 ? AU : PALE); if (!(s < 0 ? p.left : p.right)) k.box(0.13, 0.24, 1.0, s * 1.36, 0.14, 0.9, HEDGE); }
  if (lvl > 2) k.cyl(0.24, 0.26, 0.14, 0, 0.1, 0.92, PALE, 14).cyl(0.2, 0.2, 0.03, 0, 0.17, 0.92, WATER, 14).cyl(0.04, 0.06, 0.34, 0, 0.3, 0.92, PALE, 8).ball(0.06, 0, 0.5, 0.92, AU); if (lvl > 1) for (const s of [-1, 1]) k.lantern(s * 0.42, 1.2, 0.7);
  return { geo: mergeGeos(k.L), smoke };
}

/** Чем торгует лавка: видно по вывеске и товару. */
const GOODS: ((k: Kit) => unknown)[] = [
  (k) => { k.L.push(paint(new THREE.TorusGeometry(0.1, 0.035, 6, 12).translate(0, 0, 0.02), STRAW)); }, // калач
  (k) => { k.box(0.07, 0.17, 0.04, -0.03, 0.03, 0.02, [0.55, 0.3, 0.18]).box(0.16, 0.06, 0.04, 0.02, -0.07, 0.02, [0.55, 0.3, 0.18]); }, // сапог
  (k) => { k.lathe([[0.05, -0.1], [0.11, -0.02], [0.08, 0.06], [0.05, 0.1]], 0, 0, 0.03, TERRA); }, // кувшин
  (k) => { k.box(0.2, 0.05, 0.04, 0, 0.08, 0.02, BLOOM[0]).box(0.16, 0.14, 0.04, 0, -0.02, 0.02, BLOOM[2]); }, // ткани
];
/** Лавка 2 на 2: дом с прилавком, полосатым навесом и вывеской. */
function shop(p: HousePlan, lvl: number): House {
  const k = new Kit(none, lvl), r = (i: number) => hash2(p.seed, i, 43), kind = (r(1) * GOODS.length) | 0, s = r(2) > 0.5 ? 1 : -1, smoke = part(k, p, lvl, 0, -0.14, 1, 1.02);
  if (!p.front) {
    k.stall(s * 0.4, 0.74, 0, kind === 0 ? 2 : 0); const X = -s * 0.68, Z = 0.62, y = LAND.id === 'passes' ? 0.7 : 0.98; k.beam([X, y + 0.2, Z - 0.1], [X, y + 0.2, Z + 0.34], 0.045, IRON).box(0.34, 0.34, 0.035, X, y - 0.02, Z + 0.3, TIMBER).box(0.28, 0.28, 0.045, X, y - 0.02, Z + 0.3, WHITE, 1); const q = new Kit(none, lvl); GOODS[kind](q); for (const g of q.L) k.L.push(g.translate(X, y - 0.02, Z + 0.32));
    k.cyl(0.1, 0.085, 0.24, -s * 0.24, 0.12, 0.84, TIMBER, 9).cyl(0.09, 0.09, 0.02, -s * 0.24, 0.245, 0.84, [STRAW, DARK, TERRA, BLOOM[2]][kind], 9); if (lvl > 1) k.box(0.2, 0.18, 0.2, -s * 0.5, 0.09, 0.84, LOG).lantern(-s * 0.86, 0.8, 0.72);
  }
  return { geo: mergeGeos(k.L), smoke };
}
/** Готовая модель; ключ тот же, что у дома, плюс вид постройки. */
export function villaGeo(type: 'manor' | 'shop', p: HousePlan | undefined, lvl: number): House {
  const plan = p ?? ICON_HOUSE, key = type + houseKey(plan, lvl), old = cache.get(key); if (old) return old; const h = type === 'manor' ? manor(plan, lvl) : shop(plan, lvl); if (cache.size > 160) { for (const o of cache.values()) o.geo.dispose(); cache.clear(); } cache.set(key, h); return h;
}

/** Сквер: газоны, дорожки крестом, деревья, скамейки. С уровнями беседка и статуя. */
export function parkGeo(lvl = 1): THREE.BufferGeometry {
  const k = new Kit(none, lvl), G: C = LAND.id === 'dunes' ? [0.5, 0.58, 0.3] : LAND.id === 'passes' ? [0.44, 0.56, 0.4] : [0.38, 0.57, 0.25]; k.box(1.94, 0.3, 1.94, 0, -0.11, 0, PATH); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.74, 0.07, 0.74, x * 0.56, 0.05, z * 0.56, G).box(0.76, 0.05, 0.06, x * 0.56, 0.08, z * 0.92, PALE).box(0.06, 0.05, 0.76, x * 0.92, 0.08, z * 0.56, PALE);
  tree(k, -0.6, -0.6, 1.1); tree(k, 0.62, -0.56, 0.95); tree(k, 0.6, 0.62, 0.8); k.bed(-0.56, 0.58, 0.5, 0.42); bench(k, -0.3, -0.24, Math.PI / 2); bench(k, 0.34, 0.24, -Math.PI / 2); k.lantern(0.24, -0.26, 0.8);
  if (lvl < 2) k.cyl(0.2, 0.22, 0.1, 0, 0.08, 0, PALE, 10).ball(0.13, 0, 0.2, 0, BLOOM[1]).ball(0.09, 0.08, 0.2, 0.08, BLOOM[0]);
  else if (lvl < 3) { k.cyl(0.34, 0.36, 0.1, 0, 0.09, 0, PALE, 8); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.cyl(0.022, 0.026, 0.62, Math.sin(a) * 0.29, 0.43, Math.cos(a) * 0.29, WHITE, 6); } k.tent(0, 0.74, 0, 0.42, 0.32, 6).tip(0, 1.04, 0, 0.8); }
  else { k.cyl(0.32, 0.36, 0.12, 0, 0.1, 0, PALE, 12).box(0.26, 0.4, 0.26, 0, 0.34, 0, STONE).lathe([[0.11, 0], [0.1, 0.16], [0.06, 0.24], [0.1, 0.34], [0.05, 0.42], [0.075, 0.5], [0, 0.57]], 0, 0.54, 0, AU); for (const s of [-1, 1]) k.beam([0, 0.86, 0], [s * 0.17, 1.02, 0.04], 0.04, AU); for (const [x, z] of [[-0.56, 0.2], [0.56, -0.2]]) k.bed(x, z, 0.4, 0.16); }
  // уровень IV: пруды в клумбах и фонари на углах, уровень V: золотая сень над статуей
  if (lvl > 3) { for (const [x, z] of [[-0.56, 0.62], [0.56, -0.62]]) k.cyl(0.25, 0.27, 0.12, x, 0.1, z, PALE, 14).cyl(0.2, 0.2, 0.03, x, 0.155, z, WATER, 14).ball(0.05, x + 0.06, 0.18, z, BLOOM[1]); for (const s of [-1, 1]) k.lantern(s * 0.88, 0.88, 0.8).lantern(s * 0.88, -0.88, 0.8); }
  if (lvl > 4) { for (let i = 0; i < 6; i++) { const a = i * 1.047; k.cyl(0.025, 0.03, 1.15, Math.sin(a) * 0.36, 0.68, Math.cos(a) * 0.36, WHITE, 6); } k.cyl(0.44, 0.44, 0.07, 0, 1.27, 0, PALE, 12).dome(0, 1.3, 0, 0.4, AU, 0); }
  return mergeGeos(k.L);
}
/** Колодец под крышей цвета игрока. */
export function wellGeo(lvl = 1): THREE.BufferGeometry {
  const k = new Kit(none, lvl), rim = lvl > 2 ? PALE : STONE; k.cyl(0.46, 0.48, 0.2, 0, -0.04, 0, PALE, 10).cyl(0.29, 0.31, 0.3, 0, 0.19, 0, rim, 10).cyl(0.23, 0.23, 0.02, 0, 0.35, 0, WATER, 10); for (let i = 0; i < 10; i++) { const a = i * 0.628; k.box(0.1, 0.07, 0.1, Math.sin(a) * 0.27, 0.36, Math.cos(a) * 0.27, rim); }
  for (const s of [-1, 1]) k.box(0.05, 0.72, 0.05, s * 0.3, 0.56, 0, TIMBER); k.cyl(0.035, 0.035, 0.56, 0, 0, 0, LOG, 7); k.L[k.L.length - 1].rotateZ(Math.PI / 2).translate(0, 0.72, 0); k.box(0.012, 0.22, 0.012, 0.04, 0.6, 0, DARK).cyl(0.06, 0.05, 0.1, 0.04, 0.46, 0, TIMBER, 8);
  if (LAND.id === 'dunes') k.dome(0, 0.92, 0, 0.3); else if (LAND.id === 'isles') k.thatch(0, 0.92, 0, 0.46, 0.4); else k.gable(0.74, 0.5, 0, 0.92, 0, LAND.id === 'sea' ? 0.18 : 0.28, TIMBER, true, 0.07, WHITE, 1, 0.05); if (lvl > 1) k.ball(0.07, -0.38, 0.12, 0.2, BLOOM[0]).ball(0.07, -0.3, 0.12, 0.3, BLOOM[1]); if (lvl > 2) for (const s of [-1, 1]) k.ball(0.05, s * 0.3, LAND.id === 'dunes' ? 0.96 : 0.9, 0.05, AU);
  if (lvl > 3) { for (const s of [-1, 1]) k.lantern(s * 0.42, 0.36, 0.6); k.cyl(0.33, 0.33, 0.05, 0, 0.3, 0, lvl > 4 ? AU : PALE, 12); } if (lvl > 4) k.cyl(0.08, 0.1, 0.2, 0, LAND.id === 'dunes' ? 1.2 : 1.24, 0, PALE, 8).ball(0.12, 0, LAND.id === 'dunes' ? 1.38 : 1.42, 0, AU);
  return mergeGeos(k.L);
}
