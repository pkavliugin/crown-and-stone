import * as THREE from 'three';
import { hash2, vnoise } from '../sim/rng';
import { mergeGeos, paint } from './assets';
import { leafy } from './models';

type C3 = [number, number, number];
export type Wood = 'pine' | 'eucalyptus' | 'ash' | 'oak' | 'birch' | 'spruce' | 'palm' | 'date' | 'acacia' | 'cypress' | 'umbrella' | 'olive' | 'banyan';
export type WoodMix = Partial<Record<Wood, { /** Доля породы на карте. */ k: number; tint: C3[] }>>;
/** Сколько разных деревьев у каждой породы. */
export const SHAPES = 3;

/** Порода дерева в точке карты: соседи чаще одинаковые, но рощи смешаны. v: случайное число дерева. */
export function woodAt(mix: WoodMix, x: number, z: number, v: number, seed: number): Wood {
  let best: Wood = 'oak', top = -1; for (const [i, w] of (Object.keys(mix) as Wood[]).entries()) { const q = mix[w]!.k * (0.15 + vnoise(x * 0.13, z * 0.13, seed + 40 + i * 17)) * (0.6 + 0.8 * hash2(v * 1e6, i, 91)); if (q > top) { top = q; best = w; } } return best;
}

/** Цвета листвы до оттенка карты: шейдер красит всё зелёное в цвет породы. */
const LEAF: C3 = [0.38, 0.6, 0.28];
class Builder {
  private parts: THREE.BufferGeometry[] = []; private n = 0; private puffs: { g: THREE.BufferGeometry; e: number[] }[] = [];
  constructor(readonly seed: number, private detail: number) {}
  rnd(a = 0, b = 1) { return a + (b - a) * hash2(this.n++, this.seed, 313); }
  /** Ствол или ветка: сужающаяся трубка по точкам. bark красит кольцо по высоте и углу. */
  limb(pts: C3[], r0: number, r1: number, bark: (y: number, a: number) => C3, sides = 6, rings = 1) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), N = Math.max(2, (pts.length - 1) * 2 * rings), pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) { const t = i / N, p = c.getPoint(t), d = c.getTangent(t), u = new THREE.Vector3(0, 0, 1).cross(d).normalize(), w = d.clone().cross(u), r = (r0 + (r1 - r0) * t) * (pts[0][1] < 0.01 && i === 0 ? 1.45 : 1); for (let k = 0; k <= sides; k++) { const a = (k / sides) * 6.2832, x = Math.cos(a), z = Math.sin(a), n = u.clone().multiplyScalar(x).addScaledVector(w, z), b = bark(p.y, k % sides); pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); nor.push(n.x, n.y, n.z); col.push(b[0] * 255, b[1] * 255, b[2] * 255, 0); if (i < N && k < sides) { const o = i * (sides + 1) + k; idx.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('acol', new THREE.BufferAttribute(new Uint8Array(col), 4, true)); g.setIndex(idx); this.parts.push(g); return this;
  }
  /** Облако листвы. */
  puff(x: number, y: number, z: number, rx: number, ry: number, rz = rx) {
    const k = this.rnd(0.86, 1.1), g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.setXYZ(i, ...v.clone().divide(new THREE.Vector3(rx, ry, rz)).normalize().toArray()); }
    this.puffs.push({ g, e: [x, y, z, rx, ry, rz] }); this.parts.push(paint(g, [LEAF[0] * k, LEAF[1] * k, LEAF[2] * k])); p.array.forEach((_, i) => { const a = p.array as Float32Array; if (i % 3 === 0) a[i] = a[i] * rx + x; else if (i % 3 === 1) a[i] = a[i] * ry + y; else a[i] = a[i] * rz + z; }); return this;
  }
  /** Еловая лапа по кругу: зубчатая юбка. */
  skirt(x: number, y: number, z: number, r: number, h: number) { const N = 11, pos: number[] = [], nor: number[] = [], idx: number[] = [], a0 = this.rnd(0, 6.28); pos.push(x, y + h, z); nor.push(0, 1, 0); for (let i = 0; i < N * 2; i++) { const a = a0 + (i / (N * 2)) * 6.2832, q = i % 2 ? r * 0.7 : r * this.rnd(0.9, 1.1); pos.push(x + Math.cos(a) * q, y - (i % 2 ? 0 : r * 0.16), z + Math.sin(a) * q); nor.push(Math.cos(a) * 0.88, i % 2 ? 0.36 : 0.56, Math.sin(a) * 0.88); idx.push(0, 1 + ((i + 1) % (N * 2)), 1 + i); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const k = this.rnd(0.84, 1.08); this.parts.push(paint(g, [LEAF[0] * k, LEAF[1] * k, LEAF[2] * k])); return this; }
  /** Перистый лист пальмы: дуга от макушки и листочки по обе стороны. */
  frond(x: number, y: number, z: number, a: number, len: number, rise: number, drop: number) {
    const pos: number[] = [], nor: number[] = [], idx: number[] = [], M = 9, ca = Math.cos(a), sa = Math.sin(a), at = (t: number): C3 => [x + ca * len * t, y + rise * Math.sin(t * 2.2) - drop * t * t, z + sa * len * t]; const v = (p: C3, n: C3) => { pos.push(...p); nor.push(...n); return pos.length / 3 - 1; };
    for (let i = 0; i < M; i++) { const t = (i + 0.4) / M, p = at(t), q = at(Math.min(1, t + 0.13)), w = len * 0.34 * Math.sin(Math.PI * (0.16 + 0.8 * t)); for (const s of [-1, 1]) { const tip: C3 = [q[0] + ca * w * 0.35 - sa * s * w, q[1] - w * 0.42, q[2] + sa * w * 0.35 + ca * s * w], n: C3 = [-sa * s * 0.35, 0.9, ca * s * 0.35]; idx.push(v(p, n), v(q, n), v(tip, n)); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const k = this.rnd(0.95, 1.35); this.parts.push(paint(g, [LEAF[0] * k, Math.min(1, LEAF[1] * k), LEAF[2] * k])); return this;
  }
  /** Плоды, шишки, камни: мелкий шар любого цвета. */
  bead(x: number, y: number, z: number, r: number, c: C3) { this.parts.push(paint(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), c)); return this; }
  done(cards: number, size: number, leaf: number) {
    // листва внутри соседних облаков не видна: убираем её, чтобы все веточки достались поверхности кроны
    for (const { g, e } of this.puffs) { const P = g.attributes.position.array, I = g.index!.array, keep: number[] = [], hid = (i: number) => this.puffs.some((q) => q.e !== e && ((P[i * 3] - q.e[0]) / q.e[3]) ** 2 + ((P[i * 3 + 1] - q.e[1]) / q.e[4]) ** 2 + ((P[i * 3 + 2] - q.e[2]) / q.e[5]) ** 2 < 0.9); for (let t = 0; t < I.length; t += 3) if (!hid(I[t]) || !hid(I[t + 1]) || !hid(I[t + 2])) keep.push(I[t], I[t + 1], I[t + 2]); g.setIndex(keep); }
    return leafy(mergeGeos(this.parts), 0, size, leaf, Math.round(cards * this.detail));
  }
}
const plain = (c: C3) => (_: number, a: number): C3 => [c[0] * (0.88 + 0.06 * (a % 3)), c[1] * (0.88 + 0.06 * (a % 3)), c[2] * (0.88 + 0.06 * (a % 3))];

/** Сосна: высокий рыжий ствол, тёмные плоские лапы ярусами, макушка острее. */
function pine(b: Builder, k: number) {
  const H = b.rnd(4.1, 4.7), lean = b.rnd(-0.18, 0.18), bark = (y: number, a: number): C3 => { const t = Math.min(1, y / (H * 0.45)), q = 0.9 + 0.07 * (a % 3); return [(0.42 + 0.26 * t) * q, (0.32 + 0.15 * t) * q, (0.25 + 0.07 * t) * q]; };
  b.limb([[0, 0, 0], [lean * 0.4, H * 0.5, 0], [lean, H * 0.93, 0]], 0.14, 0.05, bark); const tiers = k === 1 ? 3 : 4;
  for (let i = 0; i < tiers; i++) { const t = i / tiers, y = H * (0.45 + 0.44 * t), R = (0.78 - 0.5 * t) * b.rnd(0.9, 1.1), m = i < 2 ? 4 : 3, a0 = b.rnd(0, 6.28); for (let j = 0; j < m; j++) { const a = a0 + (j / m) * 6.283 + b.rnd(-0.3, 0.3), d = R * b.rnd(0.75, 1.1), x = lean * (0.5 + t * 0.5) + Math.cos(a) * d, z = Math.sin(a) * d, r = (0.5 - 0.14 * t) * b.rnd(0.85, 1.15), yy = y + b.rnd(-0.12, 0.12); b.puff(x, yy, z, r, r * 0.6, r); if (i === 0 && j < 3) b.limb([[lean * 0.45, y - 0.25, 0], [x * 0.8, yy - 0.08, z * 0.8]], 0.035, 0.02, bark, 4); } }
  return b.puff(lean * 0.9, H * 0.84, 0, 0.42, 0.34).puff(lean, H * 0.95, 0, 0.22, 0.36).done(310, 0.25, 1);
}
/** Дуб: толстый тёмный ствол, развилка, широкая бугристая крона. */
function oak(b: Builder, k: number) {
  const bark = plain([0.34, 0.27, 0.21]), H = b.rnd(1.0, 1.2); b.limb([[0, 0, 0], [b.rnd(-0.06, 0.06), H * 0.6, 0], [0, H, 0]], 0.25, 0.19, bark, 7); const m = k === 2 ? 5 : 6, a0 = b.rnd(0, 6.28);
  for (let j = 0; j < m; j++) { const a = a0 + (j / m) * 6.283 + b.rnd(-0.25, 0.25), d = b.rnd(0.72, 1.0), x = Math.cos(a) * d, z = Math.sin(a) * d, y = b.rnd(1.55, 1.95), r = b.rnd(0.6, 0.76); b.puff(x, y, z, r, r * 0.78); if (j % 2 === 0) b.limb([[0, H * 0.85, 0], [x * 0.45, H * 1.15, z * 0.45], [x * 0.8, y, z * 0.8]], 0.12, 0.05, bark, 5); }
  b.puff(b.rnd(-0.2, 0.2), b.rnd(2.35, 2.55), b.rnd(-0.2, 0.2), 0.85, 0.64); return b.puff(b.rnd(-0.6, 0.6), 2.3, b.rnd(-0.6, 0.6), 0.55, 0.5).done(300, 0.27, 0);
}
/** Берёза: тонкий белый ствол с чёрными чёрточками, узкая светлая крона, пряди свисают. */
function birch(b: Builder, k: number) {
  const H = b.rnd(3.5, 4.0), twin = k === 2, white = (y: number, a: number): C3 => { const d = hash2(Math.round(y * 9), a, b.seed); return d > 0.8 || y < 0.12 ? [0.2, 0.19, 0.19] : [0.93, 0.91, 0.87]; };
  for (const s of twin ? [-1, 1] : [0]) {
    const lx = s * 0.42 + b.rnd(-0.12, 0.12), h = H * (s > 0 ? 0.86 : 1); b.limb([[s * 0.08, 0, 0], [s * 0.2 + lx * 0.2, h * 0.45, 0.05], [lx, h * 0.92, 0]], 0.095, 0.03, white, 5, 4); const m = twin ? 5 : 7;
    for (let i = 0; i < m; i++) { const t = i / (m - 1), a = i * 2.4 + b.seed, d = (0.46 - 0.34 * t) * (twin ? 0.75 : 1), r = (0.42 - 0.16 * t) * b.rnd(0.85, 1.12) * (twin ? 0.88 : 1); b.puff(lx * (0.4 + 0.6 * t) + Math.cos(a) * d, h * (0.45 + 0.5 * t), Math.sin(a) * d, r, r * 1.35, r); }
  } return b.done(290, 0.2, 2);
}
/** Ясень: ровный серый ствол, высокая сквозная крона из отдельных ветвей, тянущихся вверх. */
function ash(b: Builder, k: number) {
  const H = b.rnd(3.4, 3.9), bark = plain([0.5, 0.47, 0.42]); b.limb([[0, 0, 0], [0.04, H * 0.4, 0.03], [0, H * 0.8, 0]], 0.15, 0.05, bark); const m = 5 + (k % 2), a0 = b.rnd(0, 6.28);
  for (let j = 0; j < m; j++) { const a = a0 + j * 2.4, t = j / (m - 1), d = 0.82 - 0.34 * t, y = H * (0.5 + 0.28 * t), x = Math.cos(a) * d, z = Math.sin(a) * d, r = b.rnd(0.44, 0.54); b.puff(x, y, z, r, r * 0.95); if (j < 4) b.limb([[0, H * (0.3 + 0.12 * t), 0], [x * 0.5, y - 0.45, z * 0.5], [x * 0.9, y, z * 0.9]], 0.06, 0.03, bark, 4); }
  return b.puff(0, H * 0.72, 0, 0.5, 0.6).puff(b.rnd(-0.15, 0.15), H * 0.94, b.rnd(-0.15, 0.15), 0.5, 0.52).done(255, 0.29, 3);
}
/** Эвкалипт: гладкий светлый ствол с пятнами, развилка, сизые облака листвы высоко и порознь. */
function eucalyptus(b: Builder, k: number) {
  const H = b.rnd(4.0, 4.6), bark = (y: number, a: number): C3 => { const d = hash2(Math.round(y * 3), a >> 1, b.seed + 5); return d > 0.72 ? [0.66, 0.54, 0.43] : d > 0.5 ? [0.74, 0.7, 0.63] : [0.87, 0.83, 0.76]; }, m = 3 + (k % 2), a0 = b.rnd(0, 6.28), fork = H * 0.36;
  b.limb([[0, 0, 0], [0.1, fork * 0.6, 0.03], [0.04, fork, 0]], 0.15, 0.12, bark, 6, 2);
  for (let j = 0; j < m; j++) { const a = a0 + (j / m) * 6.283 + b.rnd(-0.3, 0.3), d = b.rnd(0.7, 0.95), y = H * b.rnd(0.68, 0.86), x = Math.cos(a) * d, z = Math.sin(a) * d, r = b.rnd(0.56, 0.68); b.limb([[0.04, fork * 0.95, 0], [x * 0.4, (fork + y) * 0.5, z * 0.4], [x * 0.9, y, z * 0.9]], 0.085, 0.03, bark, 5, 2); b.puff(x, y, z, r, r * 0.52).puff(x * 0.55 + b.rnd(-0.2, 0.2), y - 0.42, z * 0.55 + b.rnd(-0.2, 0.2), r * 0.5, r * 0.32); }
  return b.limb([[0.04, fork, 0], [0, H * 0.7, 0.08], [0, H * 0.94, 0]], 0.09, 0.03, bark, 5, 2).puff(0, H * 0.96, 0, 0.62, 0.38).done(275, 0.26, 4);
}
/** Ель: ровный тёмный конус до самой земли, лапы опущены. */
function spruce(b: Builder, k: number) { const H = b.rnd(4.5, 5.3) * (k === 2 ? 0.84 : 1), R = b.rnd(0.86, 1.02), n = 7; b.limb([[0, 0, 0], [0.02, H * 0.5, 0], [0, H * 0.95, 0]], 0.13, 0.03, plain([0.32, 0.24, 0.19])); for (let i = 0; i < n; i++) { const t = i / (n - 1); b.skirt(0, 0.42 + (H - 1.1) * t ** 0.92, 0, R * (1 - 0.82 * t), 0.95 - 0.2 * t); } return b.done(250, 0.21, 1); }
const ringed = (y: number, a: number): C3 => { const q = (Math.floor(y * 7) % 2 ? 0.86 : 1) * (0.92 + 0.05 * (a % 3)); return [0.56 * q, 0.46 * q, 0.34 * q]; };
/** Кокосовая пальма: тонкий изогнутый ствол, лёгкая крона. */
function palm(b: Builder, k: number) { const H = b.rnd(3.5, 4.7), L = b.rnd(0.5, 1.15) * (k % 2 ? 1 : -1); b.limb([[0, 0, 0], [L * 0.18, H * 0.35, 0.04], [L * 0.55, H * 0.72, 0.02], [L, H, 0]], 0.12, 0.065, ringed, 6, 2); const n = 11; for (let i = 0; i < n; i++) b.frond(L, H, 0, i * 2.4 + b.rnd(-0.2, 0.2), b.rnd(1.35, 1.75), i < 4 ? 0.75 : 0.42, i < 4 ? 0.7 : b.rnd(1.0, 1.5)); for (let i = 0; i < 4; i++) b.bead(L + Math.cos(i * 1.6) * 0.12, H - 0.14, Math.sin(i * 1.6) * 0.12, 0.085, [0.42, 0.29, 0.17]); return b.done(0, 0.01, 0); }
/** Финиковая пальма: прямой толстый ствол, густая шапка, гроздья плодов. */
function date(b: Builder, k: number) { const H = b.rnd(2.5, 3.5) * (k === 1 ? 0.8 : 1); b.limb([[0, 0, 0], [0.03, H * 0.5, 0.02], [0, H, 0]], 0.17, 0.14, ringed, 7, 3); const n = 17; for (let i = 0; i < n; i++) b.frond(0, H, 0, i * 2.4, b.rnd(1.15, 1.45), i < 6 ? 0.95 : 0.5, i < 6 ? 0.55 : i < 12 ? 0.95 : 1.5); for (let i = 0; i < 5; i++) b.bead(Math.cos(i * 1.26) * 0.24, H - 0.24, Math.sin(i * 1.26) * 0.24, 0.1, [0.78, 0.42, 0.14]); return b.done(0, 0.01, 0); }
/** Акация саванны: ствол расходится лучами, крона плоская, как стол. */
function acacia(b: Builder, k: number) { const H = b.rnd(2.5, 3.0), bark = plain([0.42, 0.32, 0.24]), m = 4 + (k % 2), a0 = b.rnd(0, 6.28); b.limb([[0, 0, 0], [0.06, H * 0.22, 0.03], [0.02, H * 0.4, 0]], 0.13, 0.1, bark); for (let j = 0; j < m; j++) { const a = a0 + (j / m) * 6.283, d = b.rnd(0.72, 1.05), x = Math.cos(a) * d, z = Math.sin(a) * d, y = H * b.rnd(0.9, 1.02), r = b.rnd(0.56, 0.72); b.limb([[0.02, H * 0.36, 0], [x * 0.5, H * 0.66, z * 0.5], [x, y, z]], 0.06, 0.02, bark, 4); b.puff(x, y, z, r, 0.17); } return b.puff(0, H * 1.04, 0, 0.8, 0.2).done(210, 0.2, 3); }
/** Кипарис: узкая тёмная свеча. */
function cypress(b: Builder, k: number) { const H = b.rnd(4.0, 5.0) * (k === 1 ? 0.8 : 1), R = b.rnd(0.3, 0.37); b.limb([[0, 0, 0], [0, 0.35, 0], [0, 0.7, 0]], 0.1, 0.08, plain([0.4, 0.31, 0.24])); for (let i = 0; i < 6; i++) { const t = i / 5; b.puff(b.rnd(-0.03, 0.03), 0.62 + (H - 1.0) * t, b.rnd(-0.03, 0.03), R * (1.02 - 0.72 * t ** 1.6), H * 0.15); } return b.done(230, 0.15, 1); }
/** Пиния: голый ствол и широкий зонт наверху. */
function umbrella(b: Builder, k: number) { const H = b.rnd(3.4, 4.1), bark = plain([0.5, 0.34, 0.25]), L = b.rnd(-0.25, 0.25), m = 6, a0 = b.rnd(0, 6.28); b.limb([[0, 0, 0], [L * 0.6, H * 0.4, 0], [L, H * 0.72, 0]], 0.14, 0.1, bark); for (let j = 0; j < m; j++) { const a = a0 + (j / m) * 6.283, d = b.rnd(0.68, 0.92), x = L + Math.cos(a) * d, z = Math.sin(a) * d, y = H * 0.93, r = b.rnd(0.5, 0.62); if (j % 2 === k % 2) b.limb([[L, H * 0.68, 0], [L + (x - L) * 0.5, H * 0.83, z * 0.5], [x, y, z]], 0.06, 0.03, bark, 4); b.puff(x, y, z, r, 0.3); } return b.puff(L, H * 1.0, 0, 0.88, 0.4).done(280, 0.21, 1); }
/** Олива: корявый короткий ствол, серебристая рыхлая крона. */
function olive(b: Builder, k: number) { const H = b.rnd(2.0, 2.5), bark = plain([0.47, 0.42, 0.36]), m = 4 + (k % 2), a0 = b.rnd(0, 6.28); b.limb([[0, 0, 0], [0.12, H * 0.2, 0.05], [-0.04, H * 0.42, 0]], 0.2, 0.13, bark, 6, 2); for (let j = 0; j < m; j++) { const a = a0 + (j / m) * 6.283, d = b.rnd(0.45, 0.66), x = Math.cos(a) * d, z = Math.sin(a) * d, y = H * b.rnd(0.68, 0.84), r = b.rnd(0.4, 0.5); b.limb([[-0.04, H * 0.4, 0], [x * 0.6, H * 0.56, z * 0.6], [x, y, z]], 0.08, 0.03, bark, 4); b.puff(x, y, z, r, r * 0.78); } return b.puff(0, H * 0.96, 0, 0.46, 0.36).done(240, 0.19, 4); }
/** Дерево джунглей: корни-подпорки и ярусы тёмной листвы. */
function banyan(b: Builder, k: number) { const H = b.rnd(3.2, 4.0), bark = plain([0.42, 0.36, 0.3]), a0 = b.rnd(0, 6.28); b.limb([[0, 0, 0], [0.05, H * 0.4, 0], [0, H * 0.8, 0]], 0.2, 0.1, bark, 7); for (let j = 0; j < 4; j++) { const a = a0 + j * 1.57; b.limb([[Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [Math.cos(a) * 0.24, 0.4, Math.sin(a) * 0.24], [0, 1.2, 0]], 0.06, 0.05, bark, 4); } for (let j = 0; j < 7; j++) { const a = a0 + j * 2.4, t = j / 6, d = 0.95 - 0.45 * t, r = b.rnd(0.58, 0.78) * (1 - 0.12 * t); b.puff(Math.cos(a) * d, H * (0.52 + 0.36 * t), Math.sin(a) * d, r, r * 0.55); if (j < 4) b.limb([[Math.cos(a) * d, H * 0.5, Math.sin(a) * d], [Math.cos(a) * d * 1.02, H * 0.3, Math.sin(a) * d], [Math.cos(a) * d * 0.98, H * 0.16, Math.sin(a) * d]], 0.018, 0.012, bark, 3); } return b.puff(0, H * 0.96, 0, 0.75, 0.45).done(k === 2 ? 250 : 290, 0.31, 3); }
const MAKE: Record<Wood, (b: Builder, k: number) => THREE.BufferGeometry> = { pine, oak, birch, ash, eucalyptus, spruce, palm, date, acacia, cypress, umbrella, olive, banyan };
const made = new Map<string, THREE.BufferGeometry>();
/** Модель дерева. detail 0..1 убавляет листву на простой графике. Размеры в клетках карты, корень в нуле. */
export function treeGeo(w: Wood, shape: number, detail: number): THREE.BufferGeometry {
  const key = `${w}${shape}:${detail}`; let g = made.get(key); if (!g) { g = MAKE[w](new Builder(shape * 7 + w.length * 31 + 3, 0.35 + 0.65 * detail), shape); made.set(key, g); } return g;
}
