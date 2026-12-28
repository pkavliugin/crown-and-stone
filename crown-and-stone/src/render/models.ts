import * as THREE from 'three';
import { BuildingId } from '../sim/defs';
import { hash2 } from '../sim/rng';
import { Assets, mergeGeos, paint } from './assets';

/** Как показывать каждое здание: модель, масштаб, поворот и мелкие детали вокруг. */
export interface Look { model: string; s: number; y?: number; r?: number; extra?: [string, number, number, number, number][] }
export const BLOOK: Partial<Record<BuildingId, Look>> = {
  castle: { model: 'castle', s: 2.05 }, house: { model: 'homeA', s: 2.0 }, lumbermill: { model: 'lumbermill', s: 1.95, extra: [['lumber', 1.35, 1.0, 0.4, 1.5], ['logs', -1.2, 1.1, 1.2, 0.45]] }, mine: { model: 'mine', s: 1.55, extra: [['stonePile', 1.15, 1.2, 0.5, 1.4], ['wheelbarrow', -1.0, 1.35, 2.2, 1.7]] },
  windmill: { model: 'windmill', s: 2.25, extra: [['haybale', 1.15, 1.1, 0.7, 1.5], ['sack', -1.1, 1.1, 0.2, 3.2], ['sack', -0.85, 1.25, 1.2, 3.2]] }, market: { model: 'market', s: 2.15, extra: [['cart', 1.5, 1.5, 0.6, 1.9]] }, tavern: { model: 'tavern', s: 2.1, extra: [['barrel', 1.25, 1.05, 0, 1.7], ['barrel', 1.0, 1.3, 0, 1.5]] }, church: { model: 'church', s: 2.35 },
  barracks: { model: 'barracks', s: 2.35, extra: [['weaponrack', 1.75, 1.4, 1.57, 1.9], ['target', -1.65, 1.6, 0.3, 1.9]] }, archery: { model: 'archery', s: 2.2, extra: [['target', 1.5, 1.4, -0.4, 1.9]] }, stables: { model: 'stables', s: 1.8 }, blacksmith: { model: 'blacksmith', s: 2.1, extra: [['weaponrack', 1.2, 1.1, 0.6, 1.6]] },
  workshop: { model: 'workshop', s: 2.2 }, tower: { model: 'towerA', s: 1.7 }, camp: { model: 'tent', s: 1.75, extra: [['crate', 1.3, 1.1, 0.4, 1.6], ['barrel', 1.45, 0.4, 0, 1.6], ['banner', -1.2, 1.1, 0, 3.4]] },
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: [number, number, number]) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
export const STONE: [number, number, number] = [0.6, 0.63, 0.66];

/** Каменный столб стены 2×2 с зубцами. */
export function wallPost(): THREE.BufferGeometry {
  const L: THREE.BufferGeometry[] = [box(1.12, 1.55, 1.12, 0, 0.6, 0, STONE), box(1.3, 0.22, 1.3, 0, 1.42, 0, [0.68, 0.7, 0.73]), box(1.36, 0.24, 1.36, 0, 0.02, 0, [0.5, 0.52, 0.56]), box(1.0, 0.06, 1.0, 0, 1.55, 0, [0.62, 0.4, 0.28])];
  for (const [x, z] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) L.push(box(0.27, 0.3, 0.27, x * 0.51, 1.66, z * 0.51, [0.66, 0.68, 0.71])); for (let i = 0; i < 10; i++) { const a = (i * 1.571) % 6.283, u = hash2(i, 3) - 0.5, y = 0.25 + hash2(i, 5); const q = new THREE.BoxGeometry(0.3, 0.16, 0.05).translate(u * 0.7, y, 0.575).rotateY(a); L.push(paint(q, [0.52 + 0.1 * hash2(i, 7), 0.55, 0.58])); } return mergeGeos(L);
}
/** Пшеничное поле 3×3 с бороздами и изгородью. */
export function farmGeo(a: Assets): { soil: THREE.BufferGeometry; wheat: THREE.BufferGeometry } {
  const L: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) L.push(paint(new THREE.CylinderGeometry(0.2, 0.24, 2.7, 5, 1).rotateX(Math.PI / 2).scale(1, 0.38, 1).translate(-1.2 + i * 0.48, 0.03, 0), [0.4 + (i % 2) * 0.03, 0.27, 0.17]));
  const f = a.merged('fence'); const post = (x: number, z: number, r: number) => { const g = f.clone(); g.translate(1, 0, 0).rotateY(Math.PI / 2).scale(1.46 / 1.16, 0.6, 0.7).rotateY(r).translate(x, 0, z); L.push(strip(g)); }; post(-0.73, -1.47, 0); post(0.73, -1.47, 0); post(-1.47, -0.73, Math.PI / 2); post(-1.47, 0.73, Math.PI / 2);
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = []; for (let r = 0; r < 6; r++) for (let i = 0; i < 64; i++) { const x = -1.2 + r * 0.48 + (hash2(r, i, 1) - 0.5) * 0.34, z = -1.3 + i * 0.041 + (hash2(r, i, 2) - 0.5) * 0.08, h = 0.46 + hash2(r, i, 3) * 0.2, an = hash2(r, i, 4) * 3.14, o = pos.length / 3, dx = Math.cos(an), dz = Math.sin(an);
    for (const [y, w, c] of [[0.03, 0.022, 0], [h * 0.6, 0.02, 1], [h * 0.66, 0.06, 2], [h, 0.02, 3]] as const) for (const s of [-1, 1]) { pos.push(x + dx * w * s, y, z + dz * w * s); nor.push(dz * 0.3, 0.9, -dx * 0.3); const q = c < 2 ? [168, 142, 62] : [238, 190 + hash2(i, r) * 24, 84]; col.push(q[0], q[1], q[2], 0); } for (let k = 0; k < 3; k++) { const b = o + k * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 1, b, b + 2, b + 3, b + 1); } }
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

/** Пышная крона: поверх гладкой листвы рассыпаются веточки с листьями. */
export function leafy(g: THREE.BufferGeometry, density: number, size: number): THREE.BufferGeometry {
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.acol.array as Uint8Array, I = g.index!.array, tri: number[] = [], cum: number[] = []; let area = 0; const v = (i: number) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); const isLeaf = (i: number) => C[i * 4 + 1] > C[i * 4] * 1.08 && C[i * 4 + 1] > C[i * 4 + 2] * 1.12;
  for (let t = 0; t < I.length; t += 3) if (isLeaf(I[t]) && isLeaf(I[t + 1])) { const a = v(I[t]), s = v(I[t + 1]).sub(a).cross(v(I[t + 2]).sub(a)).length(); area += s; tri.push(t); cum.push(area); }
  const cards = Math.min(800, Math.round((area / 2) * density));
  const pos = Array.from(P), nor = Array.from(N), col = Array.from(C), uv: number[] = [], idx = Array.from(I); for (let i = 0; i < pos.length / 3; i++) { uv.push(-1, -1); if (isLeaf(i)) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] -= nor[i * 3 + k] * size * 0.12; col[i * 4 + k] *= 0.8; } } }
  for (let k = 0; k < cards && tri.length; k++) {
    const r = ((k + hash2(k, 1)) / cards) * area; let j = 0; while (j < cum.length - 1 && cum[j] < r) j++; const t = tri[j]; let a = hash2(k, 2), b = hash2(k, 3); if (a + b > 1) { a = 1 - a; b = 1 - b; } const [i0, i1, i2] = [I[t], I[t + 1], I[t + 2]]; const mixv = (A: ArrayLike<number>, q: number, st: number) => A[i0 * st + q] * (1 - a - b) + A[i1 * st + q] * a + A[i2 * st + q] * b;
    const n = new THREE.Vector3(mixv(N, 0, 3), mixv(N, 1, 3), mixv(N, 2, 3)).normalize(), p = new THREE.Vector3(mixv(P, 0, 3), mixv(P, 1, 3), mixv(P, 2, 3)); const face = n.clone().add(new THREE.Vector3(hash2(k, 4) - 0.5, hash2(k, 5) - 0.3, hash2(k, 6) - 0.5).multiplyScalar(1.1)).normalize(); const u = new THREE.Vector3(hash2(k, 7) - 0.5, hash2(k, 8) - 0.5, hash2(k, 9) - 0.5).cross(face).normalize(), w = face.clone().cross(u), s = size * (0.7 + hash2(k, 10) * 0.6), o = pos.length / 3, sn = n.clone().add(new THREE.Vector3(0, 0.25, 0)).normalize(), cc = 0.9 + hash2(k, 11) * 0.25;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(p.x + (u.x * x + w.x * y) * s + n.x * s * 0.12, p.y + (u.y * x + w.y * y) * s + n.y * s * 0.12, p.z + (u.z * x + w.z * y) * s + n.z * s * 0.12); nor.push(sn.x, sn.y, sn.z); uv.push((x + 1) / 2, (y + 1) / 2); for (let q = 0; q < 3; q++) col.push(Math.min(255, mixv(C, q, 4) * cc)); col.push(0); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); r.setAttribute('acol', new THREE.BufferAttribute(new Uint8Array(col), 4, true)); r.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2)); r.setIndex(idx); r.computeBoundingSphere(); r.computeBoundingBox(); return r;
}
