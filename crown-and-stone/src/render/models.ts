import * as THREE from 'three';
import { BuildingId } from '../sim/defs';
import { hash2 } from '../sim/rng';
import { Assets, mergeGeos, paint } from './assets';
import { kennelGeo } from './beasts';
import { parkGeo, wellGeo } from './villas';
import { columnGeo, fountainGeo, mastersGeo } from './monuments';

/** Как показывать каждое здание, кроме дома (он в houses.ts): модель, масштаб, поворот и мелкие детали вокруг. */
export interface Look { model: string; s: number; y?: number; r?: number; /** Своя геометрия вместо готовой модели. */ geo?: () => THREE.BufferGeometry; extra?: [string, number, number, number, number][] }
export const BLOOK: Partial<Record<BuildingId, Look>> = {
  castle: { model: 'castle', s: 2.05 }, lumbermill: { model: 'lumbermill', s: 1.95, extra: [['lumber', 1.35, 1.0, 0.4, 1.5], ['logs', -1.2, 1.1, 1.2, 0.45]] }, mine: { model: 'mine', s: 1.55, extra: [['stonePile', 1.15, 1.2, 0.5, 1.4], ['wheelbarrow', -1.0, 1.35, 2.2, 1.7]] },
  windmill: { model: 'windmill', s: 2.25, extra: [['haybale', 1.15, 1.1, 0.7, 1.5], ['sack', -1.1, 1.1, 0.2, 3.2], ['sack', -0.85, 1.25, 1.2, 3.2]] }, market: { model: 'market', s: 2.15, extra: [['cart', 1.5, 1.5, 0.6, 1.9]] }, tavern: { model: 'tavern', s: 2.1, extra: [['barrel', 1.25, 1.05, 0, 1.7], ['barrel', 1.0, 1.3, 0, 1.5]] }, church: { model: 'church', s: 2.35 },
  barracks: { model: 'barracks', s: 2.35, extra: [['weaponrack', 1.75, 1.4, 1.57, 1.9], ['target', -1.65, 1.6, 0.3, 1.9]] }, archery: { model: 'archery', s: 2.2, extra: [['target', 1.5, 1.4, -0.4, 1.9]] }, stables: { model: 'stables', s: 1.8 }, blacksmith: { model: 'blacksmith', s: 2.1, extra: [['weaponrack', 1.2, 1.1, 0.6, 1.6]] },
  granary: { model: '', s: 1, geo: barnGeo, extra: [['haybale', 1.3, 0.95, 0.5, 1.5], ['haybale', 1.25, 0.4, 1.4, 1.3], ['sack', -1.2, 1.2, 0.3, 3], ['sack', -0.95, 1.35, 1.3, 3]] },
  academy: { model: '', s: 1, geo: academyGeo, extra: [['banner', -1.55, 1.75, 0, 3.4], ['banner', 1.55, 1.75, 0, 3.4]] },
  townhall: { model: 'townhall', s: 2.25, extra: [['cart', 1.65, 1.5, 0.7, 1.7]] }, outpost: { model: 'watchtower', s: 1.75 },
  nomads: { model: 'tent', s: 1.6, extra: [['tent', 1.25, -1.15, 0.8, 1.05], ['horse', -1.35, 1.35, 2.1, 1.9], ['horse', 1.35, 1.25, -0.5, 1.8], ['trough', 0.1, 1.65, 0, 1.7], ['haybale', -1.6, 0.35, 0.4, 1.3]] },
  kennel: { model: '', s: 1, geo: kennelGeo, extra: [['trough', -1.25, 0.95, 1.57, 1.5], ['barrel', 1.45, 0.45, 0, 1.5]] },
  school: { model: '', s: 1, geo: schoolGeo, extra: [['target', 1.12, 1.12, -0.35, 1.7], ['weaponrack', -1.12, 1.15, 0.5, 1.5]] },
  fountain: { model: '', s: 1, geo: fountainGeo }, masters: { model: '', s: 1, geo: mastersGeo }, column: { model: '', s: 1, geo: columnGeo },
  bonfire: { model: '', s: 1, geo: bonfireGeo }, park: { model: '', s: 1, geo: parkGeo }, well: { model: '', s: 1, geo: wellGeo },
  workshop: { model: 'workshop', s: 2.2 }, tower: { model: 'towerA', s: 1.7 }, camp: { model: 'tent', s: 1.75, extra: [['crate', 1.3, 1.1, 0.4, 1.6], ['barrel', 1.45, 0.4, 0, 1.6], ['banner', -1.2, 1.1, 0, 3.4]] },
};
/** Брусок со снятой фаской. Вершин столько же, сколько у обычного: скосы берут нормали соседних граней, поэтому ребро ловит свет и выглядит скруглённым. */
export function softBox(w: number, h: number, d: number): THREE.BufferGeometry {
  const m = Math.min(w, h, d), r = Math.min(0.03, m * 0.16), H = [w / 2, h / 2, d / 2]; if (m < 0.05) return new THREE.BoxGeometry(w, h, d);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], at = (axis: number, s: number[]) => axis * 8 + (s[0] > 0 ? 1 : 0) + (s[1] > 0 ? 2 : 0) + (s[2] > 0 ? 4 : 0);
  // вершина (ось, угол): угол грани, перпендикулярной оси, сдвинутый внутрь на фаску
  for (let a = 0; a < 3; a++) for (let c = 0; c < 8; c++) for (let k = 0; k < 3; k++) { const s = (c >> k) & 1 ? 1 : -1; pos.push(s * (H[k] - (k === a ? 0 : r))); nor.push(k === a ? s : 0); }
  const tri = (a: number, b: number, c: number) => { const v = (i: number) => new THREE.Vector3().fromArray(pos, i * 3), A = v(a), n = v(b).sub(A).cross(v(c).sub(A)); if (n.dot(A.add(v(b)).add(v(c))) < 0) idx.push(a, c, b); else idx.push(a, b, c); };
  const quad = (a: number, b: number, c: number, e: number) => { tri(a, b, c); tri(b, e, c); };
  for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3, S = (x: number, y: number, z: number) => { const s = [0, 0, 0]; s[a] = x; s[u] = y; s[v] = z; return s; };
    for (const s of [-1, 1]) quad(at(a, S(s, -1, -1)), at(a, S(s, 1, -1)), at(a, S(s, -1, 1)), at(a, S(s, 1, 1)));
    for (const s of [-1, 1]) for (const q of [-1, 1]) quad(at(u, S(-1, s, q)), at(v, S(-1, s, q)), at(u, S(1, s, q)), at(v, S(1, s, q))); }
  for (let c = 0; c < 8; c++) tri(c, 8 + c, 16 + c);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: [number, number, number]) => paint(softBox(w, h, d).translate(x, y, z), c);
export const STONE: [number, number, number] = [0.6, 0.63, 0.66];
export type C3 = [number, number, number];
const TIMBER: C3 = [0.56, 0.31, 0.22], PLASTER: C3 = [0.93, 0.88, 0.78], DARK: C3 = [0.3, 0.2, 0.16], WHITE: C3 = [0.95, 0.95, 0.95], GOLD: C3 = [0.95, 0.72, 0.25], GLASS: C3 = [0.3, 0.42, 0.55];
/** Призма вдоль оси z по точкам профиля (против часовой стрелки). */
export function prism(pts: [number, number][], d: number, z: number, c: C3, team = 0) { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return paint(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, z - d / 2), c, team); }
/** Скат крыши: доска от точки a к точке b вдоль всей длины d, по умолчанию цвета игрока. */
export function slab(a: [number, number], b: [number, number], d: number, t = 0.1, c: C3 = WHITE, team = 1) { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = (-dy / L) * t, ny = (dx / L) * t; const f = ny < 0 ? -1 : 1; const q: [number, number][] = [a, b, [b[0] + nx * f, b[1] + ny * f], [a[0] + nx * f, a[1] + ny * f]]; return prism(f > 0 ? q : q.reverse(), d, 0, c, team); }
/** Костёр: камни по кругу, поленья шалашом и угли. */
function bonfireGeo(): THREE.BufferGeometry {
  const L: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(0.3, 0.34, 0.06, 10).translate(0, 0.03, 0), [0.17, 0.14, 0.13]), paint(new THREE.IcosahedronGeometry(0.15, 0).scale(1, 0.5, 1).translate(0, 0.08, 0), [1, 0.42, 0.12])];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, k = 0.085 + 0.03 * hash2(i, 3); L.push(paint(new THREE.IcosahedronGeometry(k, 0).scale(1.2, 0.85, 1).rotateY(i * 1.7).translate(Math.cos(a) * 0.4, 0.06, Math.sin(a) * 0.4), [0.5 + 0.12 * hash2(i, 5), 0.52, 0.54])); }
  for (let i = 0; i < 5; i++) L.push(paint(new THREE.CylinderGeometry(0.035, 0.05, 0.56, 6).translate(0, 0.2, 0).rotateZ(0.62).rotateY(i * 1.257 + 0.3).translate(Math.cos(i * 1.257 + 0.3) * 0.13, 0.04, -Math.sin(i * 1.257 + 0.3) * 0.13), i % 2 ? TIMBER : DARK));
  return mergeGeos(L);
}
/** Амбар: каменный низ, дощатые стены, ломаная крыша. */
function barnGeo(): THREE.BufferGeometry {
  const L = [box(2.3, 0.3, 2.1, 0, 0.13, -0.2, STONE), prism([[-0.98, 0.25], [0.98, 0.25], [0.98, 1.15], [0.66, 1.72], [0, 2.02], [-0.66, 1.72], [-0.98, 1.15]], 1.8, -0.2, PLASTER)];
  for (const s of [-1, 1]) { const m = (x: number, y: number): [number, number] => [x * s, y]; for (const g of [slab(m(1.14, 0.98), m(0.68, 1.74), 2.1), slab(m(0.72, 1.7), m(0, 2.05), 2.1)]) L.push(g.translate(0, 0, -0.2)); for (const z of [-1.12, 0.72]) L.push(box(0.12, 0.95, 0.1, 0.94 * s, 0.7, z, TIMBER)); L.push(box(0.09, 0.95, 0.09, 0.42 * s, 0.7, 0.74, TIMBER)); }
  L.push(box(1.96, 0.1, 0.1, 0, 1.16, 0.73, TIMBER), box(0.76, 0.86, 0.06, 0, 0.7, 0.72, DARK)); for (const s of [-1, 1]) L.push(paint(new THREE.BoxGeometry(0.42, 0.84, 0.05).translate(0.21 * s, 0, 0).rotateY(-1.1 * s).translate(0.4 * s, 0.7, 0.76), TIMBER));
  L.push(box(0.36, 0.34, 0.06, 0, 1.52, 0.72, DARK), box(0.07, 0.07, 0.5, 0, 1.86, 0.9, TIMBER), box(0.02, 0.3, 0.02, 0, 1.7, 1.1, DARK)); return mergeGeos(L);
}
/** Академия: зал с колоннадой, крылья и купол обсерватории. */
function academyGeo(): THREE.BufferGeometry {
  const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: C3, n = 8, team = 0) => paint(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), c, team), PALE: C3 = [0.78, 0.78, 0.78];
  const L = [box(3.5, 0.2, 3.0, 0, 0.08, -0.15, STONE), box(3.2, 0.16, 2.75, 0, 0.25, -0.15, [0.68, 0.7, 0.73]), box(2.9, 1.0, 1.5, 0, 0.8, -0.6, PLASTER), box(1.7, 1.35, 2.0, 0, 0.98, -0.3, PLASTER), box(3.0, 0.12, 1.6, 0, 1.33, -0.6, PALE), box(1.84, 0.14, 2.9, 0, 1.7, 0.1, PALE)];
  // боковые крылья под двускатной крышей, передний фронтон
  for (const s of [-1, 1]) { const w = mergeGeos([prism([[-0.8, 0], [0.8, 0], [0, 0.5]], 0.62, 0, PLASTER), slab([0.9, -0.06], [0, 0.52], 0.7), slab([-0.9, -0.06], [0, 0.52], 0.7)]).rotateY(Math.PI / 2).translate(1.17 * s, 1.38, -0.6); L.push(w); for (const z of [-0.95, -0.25]) L.push(box(0.04, 0.5, 0.26, 1.46 * s, 0.85, z, GLASS)); L.push(box(0.3, 0.5, 0.04, 1.15 * s, 0.85, 0.16, GLASS)); }
  L.push(prism([[-0.92, 1.76], [0.92, 1.76], [0, 2.3]], 2.7, 0.1, PLASTER), slab([1.04, 1.7], [0, 2.32], 2.9).translate(0, 0, 0.1), slab([-1.04, 1.7], [0, 2.32], 2.9).translate(0, 0, 0.1));
  for (const x of [-0.75, -0.27, 0.27, 0.75]) L.push(cyl(0.085, 0.1, 1.26, x, 0.98, 1.38, WHITE), box(0.26, 0.08, 0.26, x, 0.37, 1.38, PALE), box(0.24, 0.07, 0.24, x, 1.6, 1.38, PALE));
  L.push(box(0.5, 0.85, 0.05, 0, 0.75, 0.71, TIMBER), box(1.5, 0.1, 0.35, 0, 0.2, 1.62, STONE), cyl(0.17, 0.17, 0.05, 0, 0, 0, GOLD, 12).rotateX(Math.PI / 2).translate(0, 1.95, 1.46));
  L.push(cyl(0.62, 0.68, 0.75, 0, 2.3, -0.55, PLASTER, 12), cyl(0.7, 0.7, 0.1, 0, 2.7, -0.55, PALE, 12), paint(new THREE.SphereGeometry(0.62, 12, 5, 0, 6.2832, 0, Math.PI / 2).translate(0, 2.74, -0.55), WHITE, 1), cyl(0.05, 0.08, 0.3, 0, 3.45, -0.55, GOLD, 6), paint(new THREE.IcosahedronGeometry(0.09, 0).translate(0, 3.65, -0.55), GOLD));
  for (let i = 0; i < 6; i++) { const a = i * 1.0472; L.push(paint(new THREE.BoxGeometry(0.18, 0.34, 0.05).translate(0, 2.42, 0.63).rotateY(a).translate(0, 0, -0.55), GLASS)); } return mergeGeos(L);
}
/** Школа героя: светлый класс под черепицей, башенка с колоколом, над дверью раскрытая книга, во дворе мишень. */
function schoolGeo(): THREE.BufferGeometry {
  const BRICK: C3 = [0.72, 0.42, 0.32], PALE: C3 = [0.78, 0.78, 0.78], L = [box(2.75, 0.24, 1.75, 0, 0.08, -0.5, STONE), box(2.5, 1.0, 1.45, 0, 0.66, -0.55, PLASTER), box(2.56, 0.3, 1.51, 0, 0.33, -0.55, BRICK)];
  L.push(mergeGeos([prism([[-0.73, 0], [0.73, 0], [0, 0.72]], 2.5, 0, PLASTER), slab([0.9, -0.14], [0, 0.76], 2.76), slab([-0.9, -0.14], [0, 0.76], 2.76)]).rotateY(Math.PI / 2).translate(0, 1.16, -0.55), box(2.8, 0.07, 0.12, 0, 1.96, -0.55, PALE));
  for (const x of [-1.22, -0.42, 0.42, 1.22]) for (const z of [-1.29, 0.19]) L.push(box(0.08, 1.0, 0.08, x, 0.66, z, TIMBER)); for (const z of [-1.29, 0.19]) L.push(box(2.5, 0.08, 0.07, 0, 1.13, z, TIMBER));
  for (const x of [-0.82, 0.82]) { L.push(box(0.46, 0.5, 0.05, x, 0.76, 0.19, TIMBER), box(0.38, 0.42, 0.07, x, 0.76, 0.19, GLASS), box(0.03, 0.42, 0.09, x, 0.76, 0.19, TIMBER), box(0.52, 0.1, 0.14, x, 0.47, 0.25, BRICK)); } for (const s of [-1, 1]) L.push(box(0.05, 0.42, 0.42, s * 1.26, 0.76, -0.55, GLASS));
  // крыльцо с фронтоном и книгой
  L.push(box(0.9, 0.14, 0.62, 0, 0.09, 0.5, PALE), box(0.6, 0.1, 0.3, 0, 0.04, 0.88, STONE), box(0.46, 0.76, 0.06, 0, 0.56, 0.2, DARK)); for (const s of [-1, 1]) L.push(paint(new THREE.CylinderGeometry(0.055, 0.065, 0.98, 8).translate(s * 0.36, 0.62, 0.7), WHITE)); L.push(prism([[-0.46, 1.12], [0.46, 1.12], [0, 1.52]], 0.62, 0.46, PLASTER), slab([0.56, 1.06], [0, 1.54], 0.72).translate(0, 0, 0.46), slab([-0.56, 1.06], [0, 1.54], 0.72).translate(0, 0, 0.46));
  for (const s of [-1, 1]) L.push(paint(new THREE.BoxGeometry(0.2, 0.17, 0.03).translate(s * 0.1, 0, 0).rotateY(-s * 0.35).translate(0, 1.27, 0.8), WHITE)); L.push(box(0.035, 0.19, 0.04, 0, 1.27, 0.8, GOLD));
  // колокольня
  L.push(box(0.6, 0.62, 0.6, -0.72, 1.95, -0.55, PLASTER), box(0.7, 0.08, 0.7, -0.72, 2.28, -0.55, PALE)); for (const x of [-1, 1]) for (const z of [-1, 1]) L.push(box(0.08, 0.5, 0.08, -0.72 + x * 0.25, 2.55, -0.55 + z * 0.25, TIMBER)); L.push(paint(new THREE.CylinderGeometry(0.07, 0.17, 0.27, 10).translate(-0.72, 2.56, -0.55), GOLD), paint(new THREE.IcosahedronGeometry(0.05, 0).translate(-0.72, 2.41, -0.55), DARK), paint(new THREE.CylinderGeometry(0.01, 0.56, 0.62, 4).rotateY(Math.PI / 4).translate(-0.72, 3.1, -0.55), WHITE, 1), paint(new THREE.IcosahedronGeometry(0.07, 1).translate(-0.72, 3.44, -0.55), GOLD));
  return mergeGeos(L);
}
/** Порт: верфь на помосте у берега и причал в сторону воды (+x). */
export function portGeo(a: Assets): THREE.BufferGeometry {
  const put = (n: string, s: number, x: number, y: number, z: number, r = 0) => a.merged(n).clone().rotateY(r).scale(s, s, s).translate(x, y, z); const L = [box(2.5, 0.12, 3.7, -0.75, 0.1, 0, [0.62, 0.38, 0.27])];
  for (const x of [-1.9, -0.7, 0.4]) for (const z of [-1.75, 0, 1.75]) L.push(box(0.18, 1.9, 0.18, x, -0.8, z, TIMBER)); for (let i = 0; i < 9; i++) L.push(box(2.52, 0.03, 0.03, -0.75, 0.165, -1.6 + i * 0.4, [0.45, 0.26, 0.19]));
  L.push(put('shipyard', 1.45, -0.8, 0.16, 0.15, 0), put('docks', 1.35, 1.75, 0.02, -1.15), put('crate', 1.5, 0.2, 0.16, 1.5, 0.4), put('barrel', 1.6, -0.3, 0.16, 1.6), put('boat', 2.1, 1.15, 0.0, 1.0, 0.25)); return mergeGeos(L);
}
/** Косяк рыбы: спины и хвосты у самой поверхности. */
export function fishGeo(): THREE.BufferGeometry {
  const L: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) { const x = 0.55 + ((i % 3) - 1) * 0.3 + (hash2(i, 1) - 0.5) * 0.16, z = (i < 3 ? -0.3 : 0.28) + (i % 3 === 1 ? 0.26 : 0) + (hash2(i, 5) - 0.5) * 0.2, k = 0.8 + 0.5 * hash2(i, 2), c: C3 = i % 3 ? [0.72, 0.8, 0.88] : [0.95, 0.62, 0.35]; const f = mergeGeos([paint(new THREE.OctahedronGeometry(0.1, 1).scale(0.6, 0.9, 2), c), paint(new THREE.ConeGeometry(0.09, 0.14, 4).scale(0.35, 1, 1).rotateX(Math.PI / 2).translate(0, 0, -0.24), c), paint(new THREE.ConeGeometry(0.05, 0.12, 4).scale(0.3, 1, 1).translate(0, 0.11, 0), c)]); f.scale(k, k, k).rotateX(hash2(i, 4) * -0.5).rotateY((hash2(i, 6) - 0.5) * 0.5).translate(x, 0.01 + 0.05 * hash2(i, 3), z); L.push(f); } return mergeGeos(L);
}

/** Каменный столб стены 2×2 с зубцами. */
export function wallPost(): THREE.BufferGeometry {
  const L: THREE.BufferGeometry[] = [box(1.12, 1.55, 1.12, 0, 0.6, 0, STONE), box(1.3, 0.22, 1.3, 0, 1.42, 0, [0.68, 0.7, 0.73]), box(1.36, 0.24, 1.36, 0, 0.02, 0, [0.5, 0.52, 0.56]), box(1.0, 0.06, 1.0, 0, 1.55, 0, [0.62, 0.4, 0.28])];
  for (const [x, z] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) L.push(box(0.27, 0.3, 0.27, x * 0.51, 1.66, z * 0.51, [0.66, 0.68, 0.71])); for (let i = 0; i < 10; i++) { const a = (i * 1.571) % 6.283, u = hash2(i, 3) - 0.5, y = 0.25 + hash2(i, 5); const q = new THREE.BoxGeometry(0.3, 0.16, 0.05).translate(u * 0.7, y, 0.575).rotateY(a); L.push(paint(q, [0.52 + 0.1 * hash2(i, 7), 0.55, 0.58])); } return mergeGeos(L);
}
const props = new Map<string, THREE.BufferGeometry>();
/** Знамёна по углам двора: два на втором уровне, на третьем они выше и с золотом. У поля вместо них пугало и улей. */
export function levelProps(type: BuildingId, size: number, lvl: number): THREE.BufferGeometry {
  const key = `${type}:${lvl}`, old = props.get(key); if (old) return old; const top = lvl > 2, L: THREE.BufferGeometry[] = [], h = size / 2 - 0.12, W: C3 = [0.95, 0.95, 0.95], WOOD: C3 = [0.45, 0.28, 0.18], AU: C3 = [0.98, 0.76, 0.24];
  const flag = (x: number, z: number, k: number, s: number) => { const H = 1.75 * k; L.push(paint(new THREE.CylinderGeometry(0.035, 0.045, H, 6).translate(x, H / 2, z), WOOD), box(0.2, 0.12, 0.2, x, 0.05, z, STONE), box(0.42 * k, 0.045, 0.045, x + 0.19 * k * s, H - 0.1, z, WOOD), paint(new THREE.IcosahedronGeometry(top ? 0.085 : 0.06, 1).translate(x, H + 0.04, z), top ? AU : STONE));
    const w = 0.34 * k, l = 0.72 * k, sh = new THREE.Shape([[0, 0], [w, 0], [w, -l], [w / 2, -l * 0.78], [0, -l]].map(([a, b]) => new THREE.Vector2(a, b))); const x0 = s > 0 ? x + 0.05 : x - 0.05 - w; L.push(paint(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }).translate(x0, H - 0.12, z - 0.015), W, 1)); if (top) L.push(box(w, 0.05, 0.05, x0 + w / 2, H - 0.16, z, AU), paint(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10).rotateX(Math.PI / 2).translate(x0 + w / 2, H - 0.38 * k, z), AU)); };
  if (type === 'farm') {
    L.push(box(0.05, 1.05, 0.05, 0.25, 0.5, 0.1, WOOD), box(0.72, 0.05, 0.05, 0.25, 0.78, 0.1, WOOD), box(0.26, 0.4, 0.14, 0.25, 0.68, 0.1, W), box(0.5, 0.13, 0.12, 0.25, 0.78, 0.1, W), paint(new THREE.IcosahedronGeometry(0.11, 1).translate(0.25, 1.02, 0.1), [0.86, 0.72, 0.42]), paint(new THREE.ConeGeometry(0.19, 0.2, 8).translate(0.25, 1.16, 0.1), [0.62, 0.42, 0.2])); L[2] = box(0.26, 0.4, 0.14, 0.25, 0.68, 0.1, [0.62, 0.3, 0.22]);
    if (top) for (const [x, z] of [[-1.15, 1.15], [1.15, -1.15]]) L.push(box(0.3, 0.12, 0.3, x, 0.08, z, WOOD), paint(new THREE.SphereGeometry(0.19, 8, 5, 0, 6.2832, 0, Math.PI / 2).scale(1, 1.5, 1).translate(x, 0.14, z), AU), box(0.08, 0.06, 0.03, x, 0.2, z + 0.18, [0.2, 0.12, 0.08]));
    if (lvl > 3) for (const [x, z] of [[1.15, 1.15], [-1.15, -1.15]]) for (let i = 0; i < 3; i++) { const a = i * 2.1; L.push(paint(new THREE.CylinderGeometry(0.13, 0.08, 0.26, 7).translate(x + Math.sin(a) * 0.13, 0.42, z + Math.cos(a) * 0.13), [0.93, 0.74, 0.32]), paint(new THREE.CylinderGeometry(0.06, 0.13, 0.3, 7).translate(x + Math.sin(a) * 0.13, 0.17, z + Math.cos(a) * 0.13), [0.82, 0.62, 0.26])); }
    if (lvl > 4) { for (const x of [-1, 1]) for (const z of [-1, 1]) L.push(box(0.1, 0.62, 0.1, x * 1.42, 0.3, z * 1.42, WOOD), paint(new THREE.IcosahedronGeometry(0.1, 1).translate(x * 1.42, 0.68, z * 1.42), AU)); for (const s of [-1, 1]) L.push(box(2.8, 0.045, 0.045, 0, 0.44, s * 1.42, AU), box(0.045, 0.045, 2.8, s * 1.42, 0.44, 0, AU)); }
  } else { const k = type === 'castle' ? 1.7 : size < 3 ? (top ? 0.85 : 0.7) : top ? 1.25 : 1; for (const s of [-1, 1]) flag(s * h, h, k, s > 0 ? -1 : 1); if (top) for (const s of [-1, 1]) flag(s * h, -h, k, s > 0 ? -1 : 1);
    if (lvl > 3) for (const s of [-1, 1]) for (const z of [-1, 1]) { L.push(box(0.3, 0.34, 0.3, s * h, 0.15, z * h, STONE), box(0.36, 0.06, 0.36, s * h, 0.34, z * h, lvl > 4 ? AU : STONE)); if (lvl > 4) L.push(paint(new THREE.SphereGeometry(0.15, 10, 7).translate(s * h, 1.75 * k + 0.1, z * h), AU)); } }
  const g = mergeGeos(L); props.set(key, g); return g;
}
/** Пшеничное поле 3×3 с бороздами и изгородью. */
export function farmGeo(a: Assets): { soil: THREE.BufferGeometry; wheat: THREE.BufferGeometry } {
  const L: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) L.push(paint(new THREE.CylinderGeometry(0.2, 0.24, 2.7, 5, 1).rotateX(Math.PI / 2).scale(1, 0.38, 1).translate(-1.2 + i * 0.48, 0.03, 0), [0.47 + (i % 2) * 0.03, 0.34, 0.23]));
  const f = a.merged('fence'); const post = (x: number, z: number, r: number) => { const g = f.clone(); g.translate(1, 0, 0).rotateY(Math.PI / 2).scale(1.46 / 1.16, 0.6, 0.7).rotateY(r).translate(x, 0, z); L.push(strip(g)); }; post(-0.73, -1.47, 0); post(0.73, -1.47, 0); post(-1.47, -0.73, Math.PI / 2); post(-1.47, 0.73, Math.PI / 2);
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = []; for (let r = 0; r < 6; r++) for (let i = 0; i < 92; i++) { const x = -1.2 + r * 0.48 + (hash2(r, i, 1) - 0.5) * 0.34, z = -1.3 + i * 0.0285 + (hash2(r, i, 2) - 0.5) * 0.08, h = 0.46 + hash2(r, i, 3) * 0.2, an = hash2(r, i, 4) * 3.14, o = pos.length / 3, dx = Math.cos(an), dz = Math.sin(an);
    for (const [y, w, c] of [[0.03, 0.014, 0], [h * 0.62, 0.012, 1], [h * 0.74, 0.036, 2], [h, 0.008, 3]] as const) for (const s of [-1, 1]) { pos.push(x + dx * w * s, y, z + dz * w * s); nor.push(dz * 0.3, 0.9, -dx * 0.3); const q = c < 1 ? [122, 104, 52] : c < 2 ? [196, 164, 82] : c < 3 ? [222, 178 + hash2(i, r) * 20, 92] : [244, 210, 128]; col.push(q[0], q[1], q[2], 0); } for (let k = 0; k < 3; k++) { const b = o + k * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 1, b, b + 2, b + 3, b + 1); } }
  const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); w.setAttribute('acol', new THREE.BufferAttribute(new Uint8Array(col), 4, true)); w.setIndex(idx); w.computeBoundingSphere(); return { soil: mergeGeos(L), wheat: w };
}
function strip(g: THREE.BufferGeometry) { const r = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'acol']) r.setAttribute(k, g.attributes[k]); r.setIndex(g.index); return r; }
/** Камень, приведённый к размеру 1 с центром в нуле. */
export function rockGeo(a: Assets, n: string): THREE.BufferGeometry { const g = a.merged(n).clone(); g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3()), s = g.boundingBox!.getSize(new THREE.Vector3()); const k = 1 / Math.max(s.x, s.y, s.z); g.translate(-c.x, -c.y, -c.z).scale(k, k, k); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
/** Месторождения: скала с жилами или с каменными глыбами, ягодный куст. */
export function nodeGeos(a: Assets) {
  const put = (n: string, s: number, x: number, y: number, z: number, r = 0) => a.merged(n).clone().rotateY(r).scale(s, s, s).translate(x, y, z); const rk = (n: string, d: number, x: number, y: number, z: number, r = 0) => rockGeo(a, n).clone().rotateY(r).scale(d, d * 0.85, d).translate(x, y, z); const nug = (x: number, y: number, z: number, s: number, r: number) => put('goldLarge', s, x, y, z, r);
  const gold = mergeGeos([rk('rock3m', 1.25, 0.05, 0.3, -0.1, 0.4), rk('rock3g', 0.85, -0.52, 0.16, 0.38, 1.9), rk('rock3a', 0.75, 0.55, 0.12, 0.42, 2.6), nug(0.32, 0.72, 0.32, 1.35, 0.3), nug(-0.28, 0.62, 0.36, 1.15, 1.4), nug(0.62, 0.36, 0.05, 1.1, 2.2), nug(-0.62, 0.44, 0.1, 1.05, 0.8), nug(0.05, 0.95, 0.05, 1.05, 2.9), nug(-0.1, 0.2, 0.78, 1.15, 0.2), nug(0.75, 0.2, 0.66, 0.9, 1.1), put('goldNuggets', 0.75, 0.25, 0.05, 0.75, 1)]);
  const stone = mergeGeos([put('crag2', 0.34, 0.15, -0.02, -0.15, 0.6), put('stoneChunks', 0.85, -0.3, 0, 0.45, 0.5), rk('rock3r', 0.7, 0.55, 0.12, 0.45, 1.2)]);
  const L = [put('bush1', 0.95, 0, 0, 0)]; for (let i = 0; i < 17; i++) { const t = i * 2.4, r = 0.2 + 0.42 * hash2(i, 1), y = 0.3 + 0.42 * hash2(i, 2); L.push(paint(new THREE.IcosahedronGeometry(0.066, 1).translate(Math.cos(t) * r * 1.05, y * (1.15 - r * 0.7), Math.sin(t) * r), [0.82, 0.1, 0.16])); } return { gold, stone, berries: mergeGeos(L) };
}

/** Пышная крона: поверх гладкой листвы рассыпаются веточки с листьями. leaf: рисунок листа (см. leafTexture), count: точное число веточек вместо плотности. */
export function leafy(g: THREE.BufferGeometry, density: number, size: number, leaf = 0, count = 0): THREE.BufferGeometry {
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.acol.array as Uint8Array, I = g.index!.array, tri: number[] = [], cum: number[] = []; let area = 0; const v = (i: number) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); const isLeaf = (i: number) => C[i * 4 + 1] > C[i * 4] * 1.08 && C[i * 4 + 1] > C[i * 4 + 2] * 1.12;
    // крона не идеальный шар: мягкие бугры, снизу темнее, сверху светлее
  let y0 = 1e9, y1 = -1e9; for (let i = 0; i < P.length / 3; i++) if (isLeaf(i)) { y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); } const lump = (x: number, y: number, z: number) => (Math.sin(x * 4.1 + y * 2.3) * Math.sin(z * 3.7 - y * 1.9) + 0.6 * Math.sin(x * 7.3 - z * 5.9 + y * 6.1)) * size * 0.34, shade = (y: number) => 0.6 + 0.46 * Math.pow(Math.max(0, Math.min(1, (y - y0) / Math.max(0.01, y1 - y0))), 0.8);
  // у деревьев веточек больше сверху: камера смотрит оттуда
  const inset = count ? 0.3 : 0.12; for (let t = 0; t < I.length; t += 3) if (isLeaf(I[t]) && isLeaf(I[t + 1])) { const a = v(I[t]), s = v(I[t + 1]).sub(a).cross(v(I[t + 2]).sub(a)).length(); area += count ? s * (0.6 + 1.3 * Math.max(0, (P[I[t] * 3 + 1] - y0) / (y1 - y0)) ** 2) * (N[I[t] * 3 + 1] < -0.3 ? 0.4 : 1) : s; tri.push(t); cum.push(area); }
  const cards = count || Math.min(800, Math.round((area / 2) * density));
  const pos = Array.from(P), nor = Array.from(N), col = Array.from(C), uv: number[] = [], idx = Array.from(I); for (let i = 0; i < pos.length / 3; i++) { uv.push(-1, -1); if (isLeaf(i)) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] += nor[i * 3 + k] * (lump(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) - size * inset); col[i * 4 + k] *= 0.72 * shade(P[i * 3 + 1]); } } }
  for (let k = 0; k < cards && tri.length; k++) {
    const r = ((k + hash2(k, 1)) / cards) * area; let j = 0; while (j < cum.length - 1 && cum[j] < r) j++; const t = tri[j]; let a = hash2(k, 2), b = hash2(k, 3); if (a + b > 1) { a = 1 - a; b = 1 - b; } const [i0, i1, i2] = [I[t], I[t + 1], I[t + 2]]; const mixv = (A: ArrayLike<number>, q: number, st: number) => A[i0 * st + q] * (1 - a - b) + A[i1 * st + q] * a + A[i2 * st + q] * b;
    const n = new THREE.Vector3(mixv(N, 0, 3), mixv(N, 1, 3), mixv(N, 2, 3)).normalize(), p = new THREE.Vector3(mixv(P, 0, 3), mixv(P, 1, 3), mixv(P, 2, 3)); const face = n.clone().add(new THREE.Vector3(hash2(k, 4) - 0.5, hash2(k, 5) - 0.3, hash2(k, 6) - 0.5).multiplyScalar(1.1)).normalize(); const u = new THREE.Vector3(hash2(k, 7) - 0.5, hash2(k, 8) - 0.5, hash2(k, 9) - 0.5).cross(face).normalize(), w = face.clone().cross(u), s = size * (0.7 + hash2(k, 10) * 0.6), o = pos.length / 3, sn = n.clone().add(new THREE.Vector3(0, 0.25, 0)).normalize(), cc = (0.88 + hash2(k, 11) * 0.3) * shade(p.y); p.addScaledVector(n, lump(p.x, p.y, p.z));
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + (u.x * x + w.x * y) * s + n.x * s * 0.12, p.y + (u.y * x + w.y * y) * s + n.y * s * 0.12, p.z + (u.z * x + w.z * y) * s + n.z * s * 0.12); nor.push(sn.x, sn.y, sn.z); uv.push(((leaf % 4) + (x + 1) / 2) / 4, ((leaf >> 2) + (y + 1) / 2) / 2); for (let q = 0; q < 3; q++) col.push(Math.min(255, mixv(C, q, 4) * cc)); col.push(0); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); r.setAttribute('acol', new THREE.BufferAttribute(new Uint8Array(col), 4, true)); r.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2)); r.setIndex(idx); r.computeBoundingSphere(); r.computeBoundingBox(); return r;
}
