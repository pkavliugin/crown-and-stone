// Звери целиком строятся в коде: тело лепится из сглаженных форм (как из глины), скелет и движения записываются в ту же
// текстуру поз, что и у бойцов, поэтому их рисует обычный UnitBatch. Здесь же укротитель и звериный двор.
import * as THREE from 'three';
import type { BeastId } from '../sim/beasts';
import { GameId, isGame } from '../sim/herds';
/** Всё, что лепится по одним и тем же правилам: дикие звери и мирные стада. */
type Kind = BeastId | GameId;
import { hash2, vnoise } from '../sim/rng';
import { Anim, Assets, UnitModel, mergeGeos, paint } from './assets';

type C3 = [number, number, number]; type V3 = [number, number, number];
/** Кости: корпус, голова, челюсть, четыре ноги по две части (ЛП, ПП, ЛЗ, ПЗ), хвост. */
const B = { body: 0, neck: 1, head: 2, leg: 3, shin: 7, tail: 11, tip: 12 }, BONES = 13, FPS = 20;
/** Форма: капсула от a до b с радиусами ra и rb, сплющенная по ширине в w раз. */
interface Prim { a: V3; b: V3; ra: number; rb: number; w: number; bone: number; c: C3; soft: number }
interface Shape {
  /** Длина от крестца до груди, высота холки и крупа. */ len: number; front: number; back: number;
  /** Радиусы груди, живота и крупа; ширина корпуса. */ chest: number; belly: number; rump: number; w: number;
  /** Голова: насколько выше холки и вперёд от груди, радиус, длина и толщина морды. */ up: number; fwd: number; head: number; snout: number; nose: number; neck: number;
  /** Толщина ног и размер лап. */ leg: number; paw: number;
  tail: number; tailR: number; tailUp: number;
  fur: C3; dark: C3; pale: C3; cell: number;
  gait: 'gallop' | 'trot'; blow: 'bite' | 'rear' | 'toss'; stride: number; /** Наклон ушей: больше 1.5, и уши висят. */ ear?: number; /** Сколько прядей торчит из шкуры. */ shag?: number; /** Без попоны. */ bare?: boolean; /** Без полос и пятен. */ plain?: boolean; iris?: C3;
}
const S: Record<Kind, Shape> = {
  cat: { len: 0.46, front: 0.4, back: 0.42, chest: 0.125, belly: 0.115, rump: 0.13, w: 0.86, up: 0.13, fwd: 0.16, head: 0.122, snout: 0.075, nose: 0.052, neck: 0.085, leg: 0.05, paw: 0.056, tail: 0.42, tailR: 0.043, tailUp: 0.5, fur: [0.66, 0.5, 0.32], dark: [0.3, 0.2, 0.13], pale: [0.92, 0.82, 0.66], cell: 0.024, gait: 'gallop', blow: 'bite', stride: 0.75 },
  fox: { len: 0.54, front: 0.47, back: 0.46, chest: 0.135, belly: 0.11, rump: 0.125, w: 0.82, up: 0.13, fwd: 0.19, head: 0.12, snout: 0.15, nose: 0.045, neck: 0.1, leg: 0.045, paw: 0.05, tail: 0.52, tailR: 0.088, tailUp: -0.3, fur: [0.88, 0.45, 0.17], dark: [0.24, 0.14, 0.1], pale: [0.97, 0.9, 0.78], cell: 0.026, gait: 'gallop', blow: 'bite', stride: 0.75 },
  wolf: { len: 0.72, front: 0.66, back: 0.64, chest: 0.2, belly: 0.15, rump: 0.165, w: 0.8, up: 0.16, fwd: 0.27, head: 0.145, snout: 0.2, nose: 0.062, neck: 0.15, leg: 0.062, paw: 0.066, tail: 0.46, tailR: 0.078, tailUp: -0.55, fur: [0.62, 0.57, 0.49], dark: [0.35, 0.31, 0.265], pale: [0.92, 0.85, 0.72], cell: 0.034, gait: 'gallop', blow: 'bite', stride: 0.72 },
  boar: { len: 0.66, front: 0.62, back: 0.55, chest: 0.27, belly: 0.235, rump: 0.21, w: 0.8, up: -0.1, fwd: 0.27, head: 0.19, snout: 0.25, nose: 0.085, neck: 0.22, leg: 0.06, paw: 0.056, tail: 0.18, tailR: 0.026, tailUp: -0.6, fur: [0.53, 0.38, 0.27], dark: [0.27, 0.18, 0.135], pale: [0.68, 0.51, 0.38], cell: 0.036, gait: 'trot', blow: 'toss', stride: 0.62 },
  wolverine: { len: 0.6, front: 0.44, back: 0.48, chest: 0.18, belly: 0.185, rump: 0.195, w: 0.92, up: 0.0, fwd: 0.23, head: 0.135, snout: 0.1, nose: 0.062, neck: 0.13, leg: 0.075, paw: 0.085, tail: 0.3, tailR: 0.085, tailUp: -0.25, fur: [0.37, 0.235, 0.16], dark: [0.21, 0.135, 0.1], pale: [0.9, 0.71, 0.46], cell: 0.032, gait: 'trot', blow: 'bite', stride: 0.6 },
  bear: { len: 1.0, front: 0.94, back: 0.88, chest: 0.36, belly: 0.36, rump: 0.36, w: 0.88, up: 0.04, fwd: 0.38, head: 0.235, snout: 0.2, nose: 0.105, neck: 0.25, leg: 0.135, paw: 0.145, tail: 0.1, tailR: 0.07, tailUp: -0.4, fur: [0.62, 0.41, 0.25], dark: [0.4, 0.25, 0.15], pale: [0.88, 0.69, 0.47], cell: 0.056, gait: 'trot', blow: 'rear', stride: 0.5 },
  buffalo: { len: 1.06, front: 1.04, back: 0.9, chest: 0.4, belly: 0.34, rump: 0.3, w: 0.8, up: -0.08, fwd: 0.4, head: 0.215, snout: 0.27, nose: 0.13, neck: 0.27, leg: 0.1, paw: 0.092, tail: 0.5, tailR: 0.034, tailUp: -1.3, fur: [0.4, 0.3, 0.245], dark: [0.23, 0.165, 0.135], pale: [0.7, 0.57, 0.46], cell: 0.056, gait: 'trot', blow: 'toss', stride: 0.55 },
  deer: { len: 0.74, front: 0.86, back: 0.85, chest: 0.19, belly: 0.17, rump: 0.185, w: 0.76, up: 0.33, fwd: 0.25, head: 0.112, snout: 0.16, nose: 0.05, neck: 0.1, leg: 0.044, paw: 0.05, tail: 0.13, tailR: 0.045, tailUp: -0.8, fur: [0.7, 0.45, 0.25], dark: [0.42, 0.26, 0.16], pale: [0.95, 0.87, 0.74], cell: 0.034, gait: 'gallop', blow: 'bite', stride: 0.8, ear: 1.05 },
  goat: { len: 0.62, front: 0.7, back: 0.67, chest: 0.2, belly: 0.19, rump: 0.185, w: 0.8, up: 0.17, fwd: 0.22, head: 0.115, snout: 0.13, nose: 0.052, neck: 0.125, leg: 0.052, paw: 0.056, tail: 0.12, tailR: 0.04, tailUp: 0.4, fur: [0.66, 0.57, 0.47], dark: [0.34, 0.27, 0.22], pale: [0.93, 0.88, 0.79], cell: 0.033, gait: 'gallop', blow: 'bite', stride: 0.75, ear: 1.3 },
  hare: { len: 0.29, front: 0.28, back: 0.33, chest: 0.1, belly: 0.1, rump: 0.13, w: 0.86, up: 0.12, fwd: 0.07, head: 0.092, snout: 0.045, nose: 0.036, neck: 0.07, leg: 0.034, paw: 0.042, tail: 0.07, tailR: 0.05, tailUp: 0.7, fur: [0.66, 0.53, 0.4], dark: [0.4, 0.3, 0.22], pale: [0.96, 0.92, 0.84], cell: 0.02, gait: 'gallop', blow: 'bite', stride: 0.9 },
};
interface Rig { prims: Prim[]; pivot: V3[]; head: V3; muzzle: V3 }
const CLAW: Partial<Record<Kind, number>> = { bear: 0.075, wolverine: 0.05 };

function rig(id: Kind): Rig {
  const s = S[id], P: Prim[] = [], pv: V3[] = Array.from({ length: BONES }, () => [0, 0, 0]), z1 = s.len / 2, z0 = -s.len / 2;
  const add = (bone: number, a: V3, b: V3, ra: number, rb: number, c: C3 = s.fur, w = 1, soft = 1) => P.push({ a, b, ra, rb, w, bone, c, soft }); const yc = s.front - s.chest * 0.98, yr = s.back - s.rump * 0.95, yb = (yc + yr) / 2 - s.belly * (id === 'buffalo' || id === 'boar' ? 0.02 : -0.03);
  add(B.body, [0, yc, z1 - s.chest * 0.55], [0, yb, 0], s.chest, s.belly, s.fur, s.w); add(B.body, [0, yb, 0], [0, yr, z0 + s.rump * 0.5], s.belly, s.rump, s.fur, s.w); pv[B.body] = [0, yr, z0 + s.rump];
  if (id === 'buffalo' || id === 'boar' || id === 'bear') add(B.body, [0, s.front - s.chest * 0.42, z1 - s.chest * 0.9], [0, s.back - s.rump * 0.5, z0 * 0.1], s.chest * (id === 'boar' ? 0.62 : 0.6), s.belly * 0.55, id === 'bear' ? s.fur : s.dark, 0.72);
  const root: V3 = [0, s.front - s.chest * 0.75, z1 - s.chest * 0.3], head: V3 = [0, s.front + s.up, z1 + s.fwd]; pv[B.neck] = root; pv[B.head] = [0, head[1] - s.head * 0.1, head[2] - s.head * 0.7];
  add(B.neck, root, [0, head[1] - s.head * 0.12, head[2] - s.head * 0.45], s.neck * 1.12, s.neck * 0.88, s.fur, 0.88); if (id === 'wolf') add(B.neck, [0, root[1] - 0.04, root[2] + 0.02], [0, head[1] - 0.11, head[2] - 0.1], 0.165, 0.125, s.fur, 0.95);
  const drop = { cat: 0.03, fox: 0.04, wolf: 0.045, boar: 0.15, wolverine: 0.05, bear: 0.06, buffalo: 0.2, deer: 0.08, goat: 0.08, hare: 0.025 }[id], muzzle: V3 = [0, head[1] - drop, head[2] + s.head * 0.45 + s.snout];
  add(B.head, [0, head[1], head[2] - s.head * 0.12], [0, head[1] + s.head * 0.02, head[2] + s.head * 0.12], s.head, s.head * 0.92, s.fur, id === 'buffalo' || id === 'boar' ? 0.84 : 1); add(B.head, [0, head[1] - drop * 0.35 - s.head * 0.12, head[2] + s.head * 0.35], [0, muzzle[1], muzzle[2] - s.nose * 0.6], s.nose * (id === 'boar' ? 1.6 : 1.4), s.nose, id === 'boar' ? s.fur : s.pale, id === 'buffalo' ? 1.05 : 0.95, 0.7);
  if (id === 'cat' || id === 'wolverine' || id === 'bear') for (const x of [-1, 1]) add(B.head, [x * s.head * 0.5, head[1] - s.head * 0.32, head[2] + s.head * 0.1], [x * s.head * 0.34, head[1] - s.head * 0.36, head[2] + s.head * 0.5], s.head * 0.5, s.head * 0.3, id === 'cat' ? s.pale : s.fur);
  // ноги: передние прямее, у задних бедро толще и скакательный сустав отведён назад
  const hoof = id === 'boar' || id === 'buffalo' || id === 'deer' || id === 'goat'; for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 1 : -1, hind = i > 1, X = x * (hind ? s.rump : s.chest) * s.w * 0.62, zt = hind ? z0 + s.rump * 0.62 : z1 - s.chest * 0.62, yt = hind ? yr - s.rump * 0.12 : yc - s.chest * 0.25, h = yt, knee: V3 = hind ? [X * 1.04, h * 0.52, zt - s.leg * 0.35] : [X * 1.04, h * 0.5, zt - s.leg * 0.1], hock: V3 = hind ? [X * 1.02, h * 0.3, zt - s.leg * 1.35] : [X, h * 0.28, zt - s.leg * 0.05], foot: V3 = [X, s.paw * 0.62, hind ? zt - s.leg * 0.9 : zt];
    pv[B.leg + i] = [X, yt, zt]; pv[B.shin + i] = hind ? hock : knee; add(B.leg + i, [X, yt, zt], knee, s.leg * (hind ? 2.1 : 1.75), s.leg * 1.12, s.fur, 0.86); const low = id === 'wolf' || id === 'cat' || id === 'hare' ? s.pale : id === 'deer' ? mix(s.fur, s.dark, 0.5) : s.dark; if (hind) add(B.leg + i, knee, hock, s.leg * 1.12, s.leg * 0.86, s.fur);
    add(B.shin + i, hind ? hock : knee, foot, s.leg * (hind ? 0.86 : 1.05), s.leg * 0.8, low); add(B.shin + i, [X, s.paw * (hoof ? 0.75 : 0.62), foot[2] + (hoof ? 0 : s.paw * 0.1)], [X, s.paw * (hoof ? 0.55 : 0.55), foot[2] + s.paw * (hoof ? 0.35 : 0.85)], s.paw * (hoof ? 0.95 : 0.85), s.paw * (hoof ? 0.8 : 0.72), hoof ? [0.13, 0.1, 0.09] : low, 1.1);
  }
  const tr: V3 = [0, s.back - s.rump * 0.45, z0 - s.rump * 0.3], mid: V3 = [0, tr[1] + Math.sin(s.tailUp) * s.tail * 0.5, tr[2] - Math.cos(s.tailUp) * s.tail * 0.5], cat = id === 'cat', end: V3 = [0, mid[1] + Math.sin(s.tailUp + (cat ? 0.6 : -0.15)) * s.tail * 0.5, mid[2] - Math.cos(s.tailUp + (cat ? 0.6 : -0.15)) * s.tail * 0.5]; pv[B.tail] = tr; pv[B.tip] = mid; const bush = id === 'wolf' || id === 'fox' || id === 'wolverine';
  add(B.tail, tr, mid, s.tailR * (bush ? 0.7 : 1), s.tailR * (bush ? 1.15 : 0.95)); add(B.tip, mid, end, s.tailR * (bush ? 1.15 : 0.95), s.tailR * (id === 'buffalo' ? 1.7 : bush ? 0.45 : 0.8), id === 'boar' ? s.fur : id === 'fox' || isGame(id) ? s.pale : s.dark); return { prims: P, pivot: pv, head, muzzle };
}
function dist(p: Prim, x: number, y: number, z: number): number {
  const ax = x / p.w - p.a[0] / p.w, ay = y - p.a[1], az = z - p.a[2], bx = (p.b[0] - p.a[0]) / p.w, by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2], L = bx * bx + by * by + bz * bz, t = L ? Math.max(0, Math.min(1, (ax * bx + ay * by + az * bz) / L)) : 0;
  return (Math.hypot(ax - bx * t, ay - by * t, az - bz * t) - (p.ra + (p.rb - p.ra) * t)) * Math.min(1, p.w);
}
/** Гладкое объединение форм: в местах стыка появляется плавный переход. */
function field(P: Prim[], k: number, grow = 0) { return (x: number, y: number, z: number) => { let s = 0; for (const p of P) s += Math.exp(-dist(p, x, y, z) / (k * p.soft)); return (s > 1e-30 ? -Math.log(s) * k : 1) - grow; }; }
/** Поверхность поля f = 0 методом surface nets: одна вершина на клетку, грани между соседями. */
function skin(f: (x: number, y: number, z: number) => number, lo: V3, hi: V3, c: number): { pos: number[]; nor: number[]; idx: number[] } {
  const nx = Math.ceil((hi[0] - lo[0]) / c) + 1, ny = Math.ceil((hi[1] - lo[1]) / c) + 1, nz = Math.ceil((hi[2] - lo[2]) / c) + 1, v = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => (k * ny + j) * nx + i; 
  // куб 4×4×4 вдали от поверхности целиком снаружи или внутри: хватает одного замера, и лепка идёт в разы быстрее
  for (let K = 0; K < nz; K += 4) for (let J = 0; J < ny; J += 4) for (let I = 0; I < nx; I += 4) {
    const m = f(lo[0] + (I + 1.5) * c, lo[1] + (J + 1.5) * c, lo[2] + (K + 1.5) * c), far = Math.abs(m) > c * 4.5;
    for (let k = K; k < Math.min(nz, K + 4); k++) for (let j = J; j < Math.min(ny, J + 4); j++) for (let i = I; i < Math.min(nx, I + 4); i++) v[at(i, j, k)] = far ? m : f(lo[0] + i * c, lo[1] + j * c, lo[2] + k * c);
  }
  const id = new Int32Array(v.length).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = [0, 1, 2, 3, 4, 5, 6, 7].map((o) => v[at(i + (o & 1), j + ((o >> 1) & 1), k + (o >> 2))]); let X = 0, Y = 0, Z = 0, n = 0; for (const [a, b] of E) { if (q[a] < 0 === q[b] < 0) continue; const t = q[a] / (q[a] - q[b]); X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; } if (!n) continue;
    const x = lo[0] + (i + X / n) * c, y = lo[1] + (j + Y / n) * c, z = lo[2] + (k + Z / n) * c, e = c * 0.5, g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], L = Math.hypot(g[0], g[1], g[2]) || 1; id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(g[0] / L, g[1] / L, g[2] / L);
  }
  const quad = (a: number, b: number, d: number, e: number, flip: boolean) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) idx.push(a, d, b, a, e, d); else idx.push(a, b, d, a, d, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = v[at(i, j, k)] < 0; if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s); if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s); if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s); }
  return { pos, nor, idx };
}
const mix = (a: C3, b: C3, k: number): C3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; const st = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Окрас: спина темнее, брюхо светлее, у каждого вида своя примета. */
function coat(id: Kind, base: C3, p: V3, n: V3, R: Rig): C3 {
  const s = S[id], back = st(0.35, 0.95, n[1]), under = st(0.25, 0.85, -n[1]), torso = p[1] > s.back * 0.42 && p[2] < R.head[2] - s.head * 0.7, onHead = p[2] > R.head[2] - s.head * 0.75 && p[1] > R.muzzle[1] - s.head; let c = base;
  if (s.plain) { const k = 0.9 + 0.2 * vnoise(p[0] * 13 + 40, p[2] * 7 + p[1] * 15 + 40, 5); return mix(c, s.pale, under * 0.5).map((v) => v * k) as C3; }
  if (torso) { c = mix(c, s.dark, back * (id === 'wolf' ? 0.8 : id === 'cat' ? 0.35 : id === 'fox' ? 0.12 : id === 'goat' ? 0.55 : isGame(id) ? 0.25 : 0.45)); c = mix(c, s.pale, under * (id === 'cat' || id === 'wolf' || id === 'fox' || isGame(id) ? 0.9 : 0.18)); }
  if (id === 'cat') { const w = Math.sin(p[2] * 46 + Math.abs(p[0]) * 12 + p[1] * 6); if (p[2] < R.head[2] - 0.08) c = mix(c, s.dark, st(0.35, 0.8, w) * (1 - under) * 0.85); else if (n[1] > 0.3) c = mix(c, s.dark, st(0.3, 0.8, Math.sin(p[0] * 90)) * 0.6); }
  if (id === 'wolf' || id === 'fox') { if (onHead && n[1] < 0.35) c = mix(c, s.pale, 0.55 * st(0.03, 0.1, Math.abs(p[0]))); if (torso && p[2] > s.len * 0.3 && n[1] < 0) c = mix(c, s.pale, 0.6); }
  if (id === 'deer' && torso) { const a = p[2] * 13, q = p[1] * 15, dot = Math.hypot(a - Math.round(a), q + (Math.round(a) % 2) * 0.5 - Math.round(q + (Math.round(a) % 2) * 0.5)); if (p[1] > s.back * 0.72 && p[2] < s.len * 0.3) c = mix(c, s.pale, 1 - st(0.16, 0.3, dot)); if (p[2] < -s.len * 0.5) c = mix(c, s.pale, 0.75 * st(0.2, 0.7, -n[2])); }
  if (id === 'wolverine' && torso) { const y = p[1] / s.back; c = mix(c, s.pale, st(0.5, 0.62, y) * (1 - st(0.72, 0.84, y)) * st(0.3, 0.7, Math.abs(n[0])) * 0.95); } if (id === 'wolverine' && onHead && n[1] > 0.4 && p[2] < R.head[2] + s.head * 0.5) c = mix(c, s.pale, 0.55);
  if (id === 'buffalo' && onHead && n[1] > 0.35) c = mix(c, s.dark, 0.7); if (id === 'boar' && Math.abs(p[0]) < 0.07 && n[1] > 0.4 && p[2] > -s.len * 0.3) c = mix(c, s.dark, 0.85);
  const k = 0.84 + 0.32 * vnoise(p[0] * 13 + 40, p[2] * 7 + p[1] * 15 + 40, 5); return [c[0] * k, c[1] * k, c[2] * k];
}
interface Buf { pos: number[]; nor: number[]; col: number[]; j: number[]; w: number[]; tool: number[]; idx: number[] }
function push(b: Buf, g: THREE.BufferGeometry, bone: number, tool = 0) { const o = b.pos.length / 3, n = g.attributes.position.count; b.pos.push(...g.attributes.position.array); b.nor.push(...g.attributes.normal.array); b.col.push(...(g.attributes.acol.array as Uint8Array)); for (let i = 0; i < n; i++) { b.j.push(bone, 0, 0, 0); b.w.push(255, 0, 0, 0); b.tool.push(tool); } for (const i of g.index!.array) b.idx.push(i + o); }
function weigh(b: Buf, P: Prim[], k: number, x: number, y: number, z: number) {
  const w = new Float32Array(BONES); let m = 1e9; const d = P.map((p) => dist(p, x, y, z)); for (const v of d) m = Math.min(m, v); P.forEach((p, i) => (w[p.bone] = Math.max(w[p.bone], Math.exp(-(d[i] - m) / k)))); const top = [...w.keys()].sort((a, c) => w[c] - w[a]).slice(0, 4), sum = top.reduce((s, i) => s + w[i], 0); const q = top.map((i) => Math.round((w[i] / sum) * 255)); q[0] += 255 - q[0] - q[1] - q[2] - q[3]; b.j.push(...top); b.w.push(...q);
}
/** Уши, глаза, нос, клыки, рога, когти. */
function details(b: Buf, id: Kind, R: Rig) {
  const s = S[id], [, hy, hz] = R.head, r = s.head, IVORY: C3 = [0.93, 0.85, 0.68], INK: C3 = [0.07, 0.05, 0.05]; const ball = (q: number, x: number, y: number, z: number, c: C3, sx = 1, sy = 1, sz = 1) => paint(new THREE.IcosahedronGeometry(q, 2).scale(sx, sy, sz).translate(x, y, z), c);
  const wide = id === 'buffalo' || id === 'boar' ? 0.84 : 1, [, my, mz] = R.muzzle;
  for (const x of [-1, 1]) {
    const eye = { cat: 0.21, fox: 0.16, wolf: 0.14, boar: 0.12, wolverine: 0.15, bear: 0.12, buffalo: 0.15, deer: 0.19, goat: 0.17, hare: 0.21 }[id] * r, ex = x * r * (id === 'cat' ? 0.45 : 0.52) * wide, ey = hy + r * (id === 'buffalo' ? 0.2 : 0.24), ez = hz + r * Math.sqrt(Math.max(0.1, 0.95 - (ex / r / wide) ** 2 - 0.06)); const iris: C3 = s.iris ?? (id === 'cat' ? [0.62, 0.78, 0.22] : id === 'wolf' || id === 'fox' ? [0.92, 0.66, 0.2] : INK);
    push(b, ball(eye, ex, ey, ez, iris, 0.8, 1, 0.7), B.head); if (iris !== INK) push(b, ball(eye * 0.62, ex * 1.02, ey, ez + eye * 0.42, INK, id === 'cat' ? 0.45 : 0.8, 1, 0.7), B.head); push(b, ball(eye * 0.26, ex + eye * 0.25, ey + eye * 0.4, ez + eye * 0.72, [1, 0.95, 0.8]), B.head);
    // ухо: сплющенный конус у острых, шарик у круглых
    const round = id === 'bear' || id === 'wolverine', long = { cat: 1.05, fox: 1.3, wolf: 1.15, boar: 0.95, wolverine: 0.5, bear: 0.42, buffalo: 1, deer: 1.35, goat: 1.1, hare: 2.5 }[id] * r;
    if (round) { push(b, ball(long * 0.95, x * r * 0.68, hy + r * 0.74, hz - r * 0.1, s.fur, 1, 1, 0.55), B.head); push(b, ball(long * 0.6, x * r * 0.68, hy + r * 0.74, hz + r * 0.04, s.pale, 1, 1, 0.55), B.head); }
    else { const tilt = s.ear ?? (id === 'buffalo' ? 1.55 : id === 'boar' ? 0.75 : id === 'wolf' ? 0.2 : 0.3), y = hy + r * (id === 'buffalo' ? 0.3 : s.ear ? 0.5 : 0.55), X = x * r * (id === 'buffalo' || s.ear ? 0.75 : 0.52) * wide; for (const [k, c, dz] of [[1, id === 'buffalo' ? s.fur : mix(s.fur, s.dark, 0.5), 0], [0.68, s.pale, r * 0.09]] as [number, C3, number][]) push(b, paint(new THREE.ConeGeometry(long * 0.4 * k, long * k, 7).scale(1, 1, 0.42).translate(0, long * 0.42, dz).rotateZ(-x * tilt).translate(X, y, hz - r * 0.18), c), B.head); }
    if (id === 'boar') { const t = new THREE.CatmullRomCurve3([[0.06, -0.03, -0.1], [0.115, -0.01, -0.06], [0.125, 0.06, -0.04], [0.1, 0.13, -0.06]].map(([a, c, d]) => new THREE.Vector3(a * x, my + c, mz + d))); push(b, taper(t, 0.026, IVORY), B.head); }
    if (id === 'buffalo') { const t = new THREE.CatmullRomCurve3([[0.05, 0.17, -0.05], [0.24, 0.17, -0.07], [0.41, 0.17, -0.06], [0.47, 0.32, -0.02], [0.4, 0.45, 0.02]].map(([a, c, d]) => new THREE.Vector3(a * x, hy + c, hz + d))); push(b, taper(t, 0.078, [0.62, 0.52, 0.4]), B.head); }
    // рога оленя видны только у самцов, рога козла у всех
    if (id === 'deer') { const at = (l: V3[]) => new THREE.CatmullRomCurve3(l.map(([a, c, d]) => new THREE.Vector3(a * x, hy + c, hz + d))), HORN: C3 = [0.78, 0.66, 0.48]; push(b, taper(at([[0.045, 0.08, -0.03], [0.12, 0.22, -0.13], [0.24, 0.36, -0.14], [0.27, 0.52, -0.04], [0.2, 0.64, 0.03]]), 0.026, HORN), B.head, TAMED); for (const l of [[[0.07, 0.14, -0.07], [0.1, 0.2, 0.04], [0.09, 0.28, 0.1]], [[0.18, 0.3, -0.14], [0.18, 0.42, -0.06], [0.14, 0.5, -0.02]], [[0.255, 0.42, -0.11], [0.35, 0.5, -0.12], [0.38, 0.6, -0.08]]] as V3[][]) push(b, taper(at(l), 0.018, HORN), B.head, TAMED); }
    if (id === 'goat') { const t = new THREE.CatmullRomCurve3([[0.04, 0.08, 0], [0.07, 0.24, -0.05], [0.11, 0.34, -0.18], [0.15, 0.33, -0.33], [0.18, 0.24, -0.41]].map(([a, c, d]) => new THREE.Vector3(a * x, hy + c, hz + d))); push(b, taper(t, 0.04, [0.45, 0.37, 0.29]), B.head); }
    if (id === 'cat' || id === 'wolf') push(b, paint(new THREE.ConeGeometry(s.nose * 0.16, s.nose * 0.5, 5).rotateX(Math.PI).translate(x * s.nose * 0.5, my - s.nose * 0.8, mz - s.nose * 0.5), IVORY), B.head);
  }
  if (id === 'boar') push(b, paint(new THREE.CylinderGeometry(s.nose * 1.02, s.nose * 1.08, 0.05, 12).rotateX(Math.PI / 2).translate(0, my, mz + s.nose * 0.32), [0.62, 0.36, 0.32]), B.head); else push(b, ball(s.nose * (id === 'buffalo' ? 0.75 : 0.46), 0, my + s.nose * 0.38, mz + s.nose * (id === 'buffalo' ? 0.02 : 0.2), INK, 1.25, 0.8, 0.8), B.head);
  if (id === 'boar' || id === 'wolf' || id === 'buffalo') { const n = id === 'boar' ? 13 : 9, h = id === 'boar' ? 0.17 : id === 'wolf' ? 0.1 : 0.12, top = field(R.prims, s.chest * 0.13); for (let i = 0; i < n; i++) { const z = s.len * 0.5 + (id === 'boar' ? 0.12 : 0.1) - (i / (n - 1)) * s.len * (id === 'boar' ? 1.0 : 0.5); let y = s.front + 0.5; while (y > 0.1 && top(0, y, z) > 0) y -= 0.012; const k = 0.75 + 0.5 * hash2(i, 3); push(b, paint(new THREE.ConeGeometry(0.045 + s.chest * 0.07, h * k, 5).scale(0.55, 1, 1.25).translate(0, h * k * 0.32, 0).rotateX(-0.75).translate((hash2(i, 9) - 0.5) * 0.03, y, z), s.dark), z > s.len * 0.4 ? B.neck : B.body); } }
  const claw = CLAW[id]; if (claw) for (let i = 0; i < 4; i++) { const [X] = R.pivot[B.leg + i], hind = i > 1, z = hind ? R.pivot[B.leg + i][2] - s.leg * 0.9 : R.pivot[B.leg + i][2]; for (const k of [-1, 0, 1]) push(b, paint(new THREE.ConeGeometry(claw * 0.24, claw, 5).rotateX(1.9).translate(X + k * s.paw * 0.42, s.paw * 0.3, z + s.paw * 1.62), IVORY), B.shin + i); }
}
function taper(c: THREE.Curve<THREE.Vector3>, r: number, col: C3) { const g = new THREE.TubeGeometry(c, 14, r, 7, false), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 8) / 14, q = c.getPointAt(k), f = 1 - k * 0.92; p.setXYZ(i, q.x + (p.getX(i) - q.x) * f, q.y + (p.getY(i) - q.y) * f, q.z + (p.getZ(i) - q.z) * f); } return paint(g, col); }

/** Поворот и сдвиг кости в кадре. */
interface Pose { r: V3; t: V3 }
const PARENT = [-1, B.body, B.neck, B.body, B.body, B.body, B.body, 3, 4, 5, 6, B.body, B.tail];
function pose(id: Kind, anim: string, k: number): Pose[] {
  const s = S[id], P: Pose[] = Array.from({ length: BONES }, () => ({ r: [0, 0, 0], t: [0, 0, 0] })), T = k * Math.PI * 2, H = s.front, leg = (i: number, a: number, b: number) => { P[B.leg + i].r[0] = a; P[B.shin + i].r[0] = b; };
  if (isGame(id) && anim === 'idle') { /* щиплет траву, потом поднимает голову и осматривается */ const eat = st(0.06, 0.17, k) * (1 - st(0.66, 0.76, k)), look = st(0.78, 0.84, k) * (1 - st(0.94, 1, k)), nip = eat * Math.sin(k * 75) * 0.06, h = id === 'hare' ? 0.45 : id === 'goat' ? 0.8 : 1; P[0].t[1] = Math.sin(T * 2) * 0.004 * H; P[0].r[0] = eat * 0.05; P[B.neck].r[0] = eat * 1.95 * h; P[B.head].r[0] = -eat * 0.75 * h + nip; P[B.head].r[1] = look * Math.sin((k - 0.78) * 39) * 0.55; P[B.tail].r[1] = 0.35 * Math.sin(T * 9) * (1 - eat); return P; }
  if (anim === 'stroll') { for (let i = 0; i < 4; i++) { const a = T + [0, 0.5, 0.75, 0.25][i] * Math.PI * 2; leg(i, -Math.sin(a) * 0.32, Math.max(0, Math.cos(a)) * (i > 1 ? -0.35 : 0.45)); } P[B.neck].r[0] = 0.12 + Math.sin(T * 2) * 0.05; P[0].t[1] = Math.abs(Math.sin(T)) * 0.012 * H; return P; }
  if (anim === 'idle') { P[0].t[1] = Math.sin(T) * 0.006 * H; P[B.neck].r[0] = 0.05 * Math.sin(T) + (id === 'buffalo' || id === 'boar' ? 0.12 : 0); P[B.head].r[1] = 0.28 * Math.sin(T) * Math.abs(Math.sin(T / 2)); P[B.head].r[0] = 0.05 * Math.sin(T * 2); P[B.tail].r[1] = 0.3 * Math.sin(T * 2); P[B.tip].r[1] = 0.35 * Math.sin(T * 2 - 0.8); }
  if (anim === 'walk') {
    const g = s.gait === 'gallop'; for (let i = 0; i < 4; i++) { const ph = g ? [0, 0.12, 0.5, 0.62][i] : [0, 0.5, 0.5, 0][i], a = T + ph * Math.PI * 2; leg(i, -Math.sin(a) * s.stride, Math.max(0, Math.cos(a)) * s.stride * (i > 1 ? -1.0 : 1.35)); }
    P[0].t[1] = (g ? Math.abs(Math.sin(T)) * 0.1 : Math.abs(Math.sin(T)) * 0.045) * H; P[0].r[0] = g ? Math.sin(T + 0.6) * 0.13 : 0; P[0].r[2] = g ? 0 : Math.sin(T) * 0.03; P[B.neck].r[0] = g ? -Math.sin(T + 0.6) * 0.16 : Math.sin(T * 2) * 0.06; P[B.tail].r[0] = 0.25 + Math.sin(T) * 0.2; P[B.tail].r[1] = Math.sin(T) * 0.2;
  }
  if (anim === 'attack') {
    const back = st(0, 0.24, k) * (1 - st(0.26, 0.42, k)), hit = st(0.26, 0.42, k) * (1 - st(0.55, 1, k));
    if (s.blow === 'rear') { const up = st(0, 0.28, k) * (1 - st(0.34, 0.52, k)); P[0].r[0] = -up * 0.85 + hit * 0.08; P[0].t = [0, up * 0.04, hit * 0.24]; leg(0, -up * 1.1 - hit * 0.35, up * 0.5); leg(1, -up * 1.6 - hit * 0.6, up * 0.7); leg(2, up * 0.85, 0); leg(3, up * 0.85, 0); P[B.neck].r[0] = up * 0.45 + hit * 0.2; P[B.head].r[0] = -up * 0.2 - hit * 0.15; }
    else if (s.blow === 'toss') { P[0].t = [0, -back * 0.03, (-back * 0.16 + hit * 0.34) * H]; P[B.neck].r[0] = back * 0.6 - hit * 0.55; P[B.head].r[0] = back * 0.35 - hit * 0.4; P[0].r[0] = back * 0.06 - hit * 0.07; leg(0, back * 0.4 - hit * 0.5, 0); leg(1, back * 0.2 - hit * 0.35, hit * 0.3); leg(2, back * 0.25 + hit * 0.45, 0); leg(3, back * 0.35 + hit * 0.35, 0); P[B.tail].r[0] = hit * 0.6; }
    else { P[0].t = [0, (-back * 0.1 + hit * 0.13) * H, (-back * 0.2 + hit * 0.5) * H]; P[0].r[0] = back * 0.1 - hit * 0.3; P[B.neck].r[0] = -back * 0.25 + hit * 0.4; P[B.head].r[0] = -back * 0.15 + hit * 0.05; leg(0, back * 0.5 - hit * 0.95, hit * 0.4); leg(1, back * 0.5 - hit * 0.75, hit * 0.4); leg(2, back * 0.3 + hit * 0.6, 0); leg(3, back * 0.3 + hit * 0.5, 0); P[B.tail].r[0] = -back * 0.3 + hit * 0.4; }
  }
  if (anim === 'death') { const f = st(0, 0.75, k), w = s.chest * s.w; P[0].r[2] = f * 1.5; P[0].t = [f * s.front * 0.45, -f * (S[id].back - s.rump) + f * w * 0.8 + Math.sin(f * Math.PI) * 0.05, 0]; for (let i = 0; i < 4; i++) leg(i, (i > 1 ? 0.35 : -0.35) * f, 0.3 * f); P[B.neck].r[0] = -0.2 * f; P[B.head].r[2] = 0.15 * f; }
  return P;
}
const M = new THREE.Matrix4(), Q = new THREE.Matrix4(), E = new THREE.Euler();
function bake(id: Kind, pv: V3[]): { tex: THREE.DataTexture; anims: Record<string, Anim> } {
  const list: [string, number, boolean, number][] = [['idle', isGame(id) ? 130 : 56, true, 0.5], ...(isGame(id) ? [['stroll', 24, true, 0.5] as [string, number, boolean, number]] : []), ['walk', S[id].gait === 'gallop' ? 10 : id === 'bear' || id === 'buffalo' ? 14 : 11, true, 0.5], ['attack', 19, true, 0.42], ['death', 15, false, 0.5]], frames = list.reduce((s, a) => s + a[1], 0), d = new Uint16Array(frames * BONES * 12), anims: Record<string, Anim> = {}; let f = 0;
  for (const [name, count, loop, hit] of list) { anims[name] = { start: f, count, dur: loop && name !== 'attack' ? count / FPS : (count - 1) / FPS, loop, hit }; for (let i = 0; i < count; i++, f++) {
    const P = pose(id, name, i / (loop && name !== 'attack' ? count : count - 1)), W: THREE.Matrix4[] = [];
    for (let b = 0; b < BONES; b++) { const p = P[b], [x, y, z] = pv[b]; M.makeRotationFromEuler(E.set(p.r[0], p.r[1], p.r[2])); M.setPosition(x + p.t[0], y + p.t[1], z + p.t[2]); M.multiply(Q.makeTranslation(-x, -y, -z)); W[b] = PARENT[b] < 0 ? M.clone() : W[PARENT[b]].clone().multiply(M); const e = W[b].elements, o = (f * BONES + b) * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[o + r * 4 + c] = THREE.DataUtils.toHalfFloat(e[c * 4 + r]); }
  } }
  const tex = new THREE.DataTexture(d, BONES * 3, frames, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true; return { tex, anims };
}
function finish(b: Buf): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('acol', new THREE.BufferAttribute(Uint8Array.from(b.col), 4, true)); g.setAttribute('aJoint', new THREE.BufferAttribute(Uint8Array.from(b.j), 4)); g.setAttribute('aWeight', new THREE.BufferAttribute(Uint8Array.from(b.w), 4, true)); g.setAttribute('aTool', new THREE.BufferAttribute(Uint8Array.from(b.tool), 1)); g.setIndex(b.idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
/** Лохматая шерсть: пряди торчат из шкуры и свисают вниз и назад. */
function shaggy(b: Buf, s: Shape, n: number) {
  for (let i = 0; i < s.shag!; i++) {
    const v = Math.floor(hash2(i, 17) * n), P = new THREE.Vector3(b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2]), N = new THREE.Vector3(b.nor[v * 3], b.nor[v * 3 + 1], b.nor[v * 3 + 2]); if (P.y < s.front * 0.16) continue;
    const face = P.z > s.len / 2 + s.fwd * 0.75, k = (face ? 0.5 : 1) * (0.7 + 0.6 * hash2(i, 5)), d = N.clone().multiplyScalar(face ? 0.4 : 0.5).add(new THREE.Vector3((hash2(i, 8) - 0.5) * 0.5, -0.75, -0.55)).normalize(), l = s.chest * 0.62 * k; if (face && (N.z > 0.55 || (P.z > s.len / 2 + s.fwd + s.head * 0.5 && N.y > -0.2))) continue;
    const g = paint(new THREE.SphereGeometry(l * 0.5, 6, 5).scale(0.5, 1, 0.34).translate(0, l * 0.22, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)).translate(P.x, P.y, P.z), mix(s.fur, hash2(i, 3) > 0.35 ? s.pale : s.dark, 0.6 * hash2(i, 4)));
    // свет ложится на прядь как на саму шкуру, поэтому шерсть мягкая, а не колючая
    const q = g.attributes.normal, w = new THREE.Vector3(); for (let j = 0; j < q.count; j++) { w.fromBufferAttribute(q, j).multiplyScalar(0.45).add(N).normalize(); q.setXYZ(j, w.x, w.y, w.z); } push(b, g, b.j[v * 4]);
  }
}
/** Предмет с этим номером виден только у приручённых: ошейник и попона цвета хозяина. */
export const TAMED = 1;
function beast(id: Kind): UnitModel {
  const s = S[id], R = rig(id), k = s.chest * 0.13, f = field(R.prims, k), b: Buf = { pos: [], nor: [], col: [], j: [], w: [], tool: [], idx: [] }; const W = Math.max(s.chest, s.rump) * s.w + s.leg * 2.4 + 0.1, lo: V3 = [-W, -0.03, -s.len / 2 - s.rump - s.tail - 0.1], hi: V3 = [W, s.front + Math.max(0, s.up) + s.head + 0.35, R.muzzle[2] + s.nose + 0.08];
  const m = skin(f, lo, hi, s.cell), n = m.pos.length / 3; b.pos = m.pos; b.nor = m.nor; b.idx = m.idx;
  for (let i = 0; i < n; i++) { const p: V3 = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], q: V3 = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]]; let sum = 0; const c: C3 = [0, 0, 0]; for (const r of R.prims) { const w = Math.exp(-dist(r, ...p) / (k * 0.6)); sum += w; for (let e = 0; e < 3; e++) c[e] += r.c[e] * w; } const o = coat(id, [c[0] / sum, c[1] / sum, c[2] / sum], p, q, R); b.col.push(...o.map((v) => Math.max(0, Math.min(255, v * 255))), 0); weigh(b, R.prims, k * 1.1, ...p); b.tool.push(0); }
  details(b, id, R);
  // попона повторяет спину: та же поверхность чуть дальше от тела, вырезанная прямоугольником
  if (s.shag) shaggy(b, s, m.pos.length / 3);
  if (id !== 'cat' && id !== 'fox' && !s.bare && !isGame(id)) { const T = R.prims.filter((p) => p.bone === B.body), g = skin(field(T, k, s.chest * 0.09), lo, hi, s.cell * 1.15), z0 = -s.len * 0.3, z1 = s.len * 0.2, y0 = s.back * (id === 'bear' || id === 'wolverine' ? 0.55 : 0.58), o = b.pos.length / 3; const inside = (a: number, d: number, e: number) => { const Z = [a, d, e].map((i) => g.pos[i * 3 + 2]), Y = [a, d, e].map((i) => g.pos[i * 3 + 1]); return Math.max(...Z) > z0 && Math.min(...Z) < z1 && Math.max(...Y) > y0; }; const map = new Map<number, number>();
    const take = (i: number) => { let v = map.get(i); if (v === undefined) { map.set(i, (v = o + map.size)); const y = Math.max(y0, g.pos[i * 3 + 1]), z = Math.max(z0, Math.min(z1, g.pos[i * 3 + 2])), rim = Math.min(z - z0, z1 - z, (y - y0) * 1.1) < s.cell * 1.5; b.pos.push(g.pos[i * 3], y, z); b.nor.push(g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]); b.col.push(...(rim ? [242, 190, 70, 0] : [245, 245, 245, 255])); b.j.push(B.body, 0, 0, 0); b.w.push(255, 0, 0, 0); b.tool.push(TAMED); } return v; }; for (let i = 0; i < g.idx.length; i += 3) if (inside(g.idx[i], g.idx[i + 1], g.idx[i + 2])) b.idx.push(take(g.idx[i]), take(g.idx[i + 1]), take(g.idx[i + 2])); }
  if (isGame(id)) return { geo: finish(b), bones: BONES, ...bake(id, R.pivot) };
  const a = R.pivot[B.neck], h = R.pivot[B.head], c = new THREE.Vector3(0, a[1] + (h[1] - a[1]) * 0.62, a[2] + (h[2] - a[2]) * 0.62), dir = new THREE.Vector3(0, h[1] - a[1], h[2] - a[2]).normalize(); let r = s.neck; while (f(0, c.y + dir.z * r, c.z - dir.y * r) < 0 && r < 1) r += 0.008; let rx = s.neck * 0.8; while (f(rx, c.y, c.z) < 0 && rx < 1) rx += 0.008;
  const ring = new THREE.TorusGeometry(1, 0.075, 6, 22).scale(rx + 0.008, r + 0.008, s.neck * 2.4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir)).translate(c.x, c.y, c.z); push(b, paint(ring, [0.96, 0.96, 0.96], 1), B.neck, TAMED); push(b, paint(new THREE.IcosahedronGeometry(s.neck * 0.24, 1).translate(0, c.y - dir.z * (r + 0.03), c.z + dir.y * (r + 0.03)), [0.98, 0.76, 0.24]), B.neck, TAMED);
  return { geo: finish(b), bones: BONES, ...bake(id, R.pivot) };
}

/** Укротитель: крестьянин в волчьей шкуре с ушами и меховым воротником. */
function tamer(a: Assets): UnitModel {
  const src = a.units.get('worker')!, g = src.geo, p = g.attributes.position, J = g.attributes.aJoint, tl = g.attributes.aTool; let top = 0; for (let i = 0; i < p.count; i++) if (!tl.getX(i) && p.getY(i) > p.getY(top)) top = i; const head = J.getX(top); const bb = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) if (!tl.getX(i) && J.getX(i) === head) bb.expandByPoint(v.fromBufferAttribute(p, i));
  const c = bb.getCenter(new THREE.Vector3()), z = bb.getSize(new THREE.Vector3()), b: Buf = { pos: Array.from(p.array), nor: Array.from(g.attributes.normal.array), col: Array.from(g.attributes.acol.array), j: Array.from(J.array), w: Array.from(g.attributes.aWeight.array), tool: Array.from(tl.array), idx: Array.from(g.index!.array) }; const w = S.wolf, R = Math.max(z.x, z.z) / 2;
  const cap = new THREE.SphereGeometry(R * 1.13, 16, 9, 0, 6.2832, 0, 1.75).rotateX(-0.42).translate(c.x, c.y + z.y * 0.06, c.z - R * 0.05); push(b, paint(cap, w.fur), head); push(b, paint(new THREE.CapsuleGeometry(R * 0.36, R * 0.42, 4, 10).rotateX(1.35).translate(c.x, c.y + z.y * 0.56, c.z + R * 0.72), w.pale), head); push(b, paint(new THREE.IcosahedronGeometry(R * 0.13, 1).translate(c.x, c.y + z.y * 0.57, c.z + R * 1.25), [0.08, 0.06, 0.06]), head);
  for (const x of [-1, 1]) { for (const [k, col, dz] of [[1, w.dark, 0], [0.62, w.pale, R * 0.08]] as [number, C3, number][]) push(b, paint(new THREE.ConeGeometry(R * 0.32 * k, R * 0.75 * k, 6).scale(1, 1, 0.45).translate(0, R * 0.3, dz).rotateZ(-x * 0.3).translate(c.x + x * R * 0.6, c.y + z.y * 0.6, c.z + R * 0.05), col), head); push(b, paint(new THREE.IcosahedronGeometry(R * 0.1, 1).translate(c.x + x * R * 0.3, c.y + z.y * 0.67, c.z + R * 0.62), [0.92, 0.66, 0.2]), head); }
  const body = joint(b, c.y - z.y * 0.78); for (let i = 0; i < 14; i++) { const t = (i / 14) * 6.2832; push(b, paint(new THREE.IcosahedronGeometry(R * (0.3 + 0.08 * hash2(i, 2)), 1).scale(1, 0.75, 1).translate(c.x + Math.sin(t) * R * 0.78, c.y - z.y * 0.5, c.z + Math.cos(t) * R * 0.62), i % 2 ? w.fur : mix(w.fur, w.dark, 0.4)), body); }
  push(b, paint(new THREE.CapsuleGeometry(R * 0.66, R * 0.9, 4, 10).scale(1, 1, 0.34).translate(c.x, c.y - z.y * 1.02, c.z - R * 0.66), w.fur), body); push(b, paint(new THREE.CapsuleGeometry(R * 0.2, R * 0.5, 4, 8).translate(c.x, c.y - z.y * 1.62, c.z - R * 0.74), w.dark), body);
  return { geo: finish(b), bones: src.bones, tex: src.tex, anims: { ...src.anims, tame: src.anims.farm } };
}
/** Кость корпуса на этой высоте: та, что ведёт больше всего вершин у оси. */
function joint(b: Buf, y: number) { const n = new Map<number, number>(); for (let i = 0; i < b.tool.length; i++) if (!b.tool[i] && Math.abs(b.pos[i * 3 + 1] - y) < 0.08 && Math.abs(b.pos[i * 3]) < 0.12) n.set(b.j[i * 4], (n.get(b.j[i * 4]) ?? 0) + 1); return [...n].sort((p, q) => q[1] - p[1])[0]?.[0] ?? 0; }

/** Спутники героев: два чёрных кота Антона и белый лохматый Торт Андрея. Лепятся по меркам кота и волка. */
export type PetId = 'blackcat' | 'tort';
export const isPet = (t: string): t is PetId => t === 'blackcat' || t === 'tort';
const PETS: Record<PetId, [BeastId, Partial<Shape>]> = {
  blackcat: ['cat', { fur: [0.1, 0.095, 0.115], dark: [0.055, 0.05, 0.065], pale: [0.17, 0.16, 0.19], plain: true, iris: [0.95, 0.8, 0.2], tail: 0.5, tailUp: 0.75 }],
  tort: ['wolf', { len: 0.62, front: 0.6, back: 0.58, chest: 0.21, belly: 0.19, rump: 0.19, head: 0.17, snout: 0.11, nose: 0.07, up: 0.15, fwd: 0.2, tail: 0.44, tailR: 0.1, tailUp: 0.85, fur: [0.95, 0.93, 0.88], dark: [0.8, 0.76, 0.69], pale: [1, 0.99, 0.96], plain: true, bare: true, ear: 2.35, shag: 620, iris: [0.12, 0.08, 0.06] }],
};
function pet(id: PetId): UnitModel { const [base, look] = PETS[id], was = S[base]; S[base] = { ...was, ...look }; try { return beast(base); } finally { S[base] = was; } }

/** Дротик охотника в руке крестьянина: встаёт туда же, где он держит топор. */
export const SPEAR = 9;
/** Окорок вместо корзины ягод: охотник несёт мясо. */
export const MEAT = 10;
function spear(a: Assets) {
  const m = a.units.get('worker')!, g = m.geo, p = g.attributes.position, J = g.attributes.aJoint, tl = g.attributes.aTool, v: THREE.Vector3[] = []; let bone = 0; for (let i = 0; i < p.count; i++) if (tl.getX(i) === 1) { v.push(new THREE.Vector3().fromBufferAttribute(p, i)); bone = J.getX(i); } if (!v.length) return;
  let A = v[0], Z = v[0], far = 0; for (const q of v) for (const e of [A, Z]) { const d = q.distanceTo(e); if (d > far) { far = d; if (e === A) Z = q; else A = q; } } const dir = Z.clone().sub(A).normalize(), mid = A.clone().add(Z).multiplyScalar(0.5), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const b: Buf = { pos: Array.from(p.array), nor: Array.from(g.attributes.normal.array), col: Array.from(g.attributes.acol.array), j: Array.from(J.array), w: Array.from(g.attributes.aWeight.array), tool: Array.from(tl.array), idx: Array.from(g.index!.array) }, put = (q: THREE.BufferGeometry, c: C3) => push(b, paint(q.applyQuaternion(turn).translate(mid.x, mid.y, mid.z), c), bone, SPEAR);
  put(new THREE.CylinderGeometry(0.02, 0.022, 1.15, 6).translate(0, 0.05, 0), [0.6, 0.4, 0.25]); put(new THREE.ConeGeometry(0.05, 0.2, 5).translate(0, 0.71, 0), [0.75, 0.78, 0.82]);
  const box = new THREE.Box3(); let hold = bone; for (let i = 0; i < p.count; i++) if (tl.getX(i) === 7) { box.expandByPoint(new THREE.Vector3().fromBufferAttribute(p, i)); hold = J.getX(i); } if (!box.isEmpty()) {
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() * 0.2, lay = (q: THREE.BufferGeometry, col: C3) => push(b, paint(q.scale(r, r, r).rotateZ(-1.15).translate(c.x, c.y, c.z), col), hold, MEAT);
    lay(new THREE.SphereGeometry(1, 14, 10).scale(0.86, 1.2, 0.8).translate(0, 0.25, 0), [0.62, 0.25, 0.17]); lay(new THREE.SphereGeometry(0.86, 14, 8, 0, 6.3, 0, 0.95).scale(0.92, 0.8, 0.86).translate(0, 0.82, 0), [0.93, 0.76, 0.62]); lay(new THREE.CylinderGeometry(0.17, 0.2, 1.1, 8).translate(0, -1.25, 0), [0.94, 0.9, 0.8]); for (const x of [-0.14, 0.14]) lay(new THREE.SphereGeometry(0.22, 8, 6).translate(x, -1.85, 0), [0.94, 0.9, 0.8]);
  } m.geo = finish(b);
}

const made = new WeakMap<Assets, Map<string, UnitModel>>();
/** Модели зверей и укротителя. Лепятся один раз за загрузку страницы. */
export function beastModels(a: Assets): Map<string, UnitModel> { let m = made.get(a); if (!m) { m = new Map<string, UnitModel>((Object.keys(S) as Kind[]).map((id) => [id, beast(id)])); m.set('tamer', tamer(a)); spear(a); for (const id of Object.keys(PETS) as PetId[]) m.set(id, pet(id)); made.set(a, m); } return m; }
/** Рост зверя: где рисовать полоску здоровья и куда целиться мышью. */
export const beastTop = (id: Kind) => S[id].front + Math.max(0, S[id].up) + S[id].head;

const WOOD: C3 = [0.45, 0.28, 0.18], PALEWOOD: C3 = [0.6, 0.4, 0.25], DARK: C3 = [0.2, 0.14, 0.11], STONE: C3 = [0.6, 0.63, 0.66], STRAW: C3 = [0.8, 0.64, 0.33], WHITE: C3 = [0.95, 0.95, 0.95];
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: C3, team = 0) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, team);
/** Звериный двор: длинный сруб с тремя логовами под крышей хозяина и загон с соломой. */
export function kennelGeo(): THREE.BufferGeometry {
  const L = [box(3.7, 0.16, 1.5, 0, 0.06, -1.05, STONE)]; for (let i = 0; i < 6; i++) { const y = 0.24 + i * 0.17; L.push(paint(new THREE.CylinderGeometry(0.095, 0.095, 3.6, 7).rotateZ(Math.PI / 2).translate(0, y, -1.68), i % 2 ? WOOD : PALEWOOD)); for (const x of [-1.72, 1.72]) L.push(paint(new THREE.CylinderGeometry(0.095, 0.095, 1.4, 7).rotateX(Math.PI / 2).translate(x, y, -1.05), i % 2 ? PALEWOOD : WOOD)); }
  L.push(box(3.4, 1.02, 0.06, 0, 0.65, -0.62, DARK)); for (let i = 0; i < 4; i++) L.push(box(0.17, 1.15, 0.2, -1.72 + i * 1.147, 0.66, -0.4, WOOD)); L.push(box(3.72, 0.2, 0.18, 0, 1.26, -0.4, WOOD)); for (let i = 0; i < 3; i++) { const x = -1.147 + i * 1.147; for (const s of [-1, 1]) L.push(paint(new THREE.BoxGeometry(0.36, 0.13, 0.12).rotateZ(s * 0.75).translate(x + s * 0.36, 1.06, -0.4), PALEWOOD)); L.push(box(0.9, 0.09, 0.4, x, 0.18, -0.42, STRAW)); }
  const roof = (z0: number, y0: number, z1: number, y1: number) => { const d = Math.hypot(z1 - z0, y1 - y0); return paint(new THREE.BoxGeometry(3.95, 0.11, d).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate(0, (y0 + y1) / 2, (z0 + z1) / 2), WHITE, 1); }; L.push(roof(-0.02, 1.24, -1.0, 1.95), roof(-1.98, 1.24, -1.0, 1.95), box(4.0, 0.12, 0.14, 0, 1.98, -1.0, WOOD)); for (const x of [-1.72, 1.72]) L.push(paint(prismEnd(), PALEWOOD).translate(x, 0, 0));
  // загон
  L.push(paint(new THREE.CylinderGeometry(1.55, 1.7, 0.05, 18).scale(1, 1, 0.62).translate(0, 0.03, 0.75), [0.66, 0.51, 0.3])); for (let i = 0; i < 26; i++) { const a = hash2(i, 1) * 6.28, r = Math.sqrt(hash2(i, 2)) * 1.35; L.push(paint(new THREE.BoxGeometry(0.26, 0.02, 0.035).rotateY(a * 3).translate(Math.cos(a) * r, 0.07, 0.75 + Math.sin(a) * r * 0.6), STRAW)); }
  const post = (x: number, z: number) => L.push(paint(new THREE.CylinderGeometry(0.06, 0.075, 0.72, 6).translate(x, 0.34, z), WOOD), paint(new THREE.ConeGeometry(0.075, 0.12, 6).translate(x, 0.76, z), PALEWOOD)); const rail = (x0: number, z0: number, x1: number, z1: number) => { const d = Math.hypot(x1 - x0, z1 - z0); for (const y of [0.28, 0.54]) L.push(paint(new THREE.BoxGeometry(d, 0.07, 0.05).rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, y, (z0 + z1) / 2), PALEWOOD)); };
  for (const x of [-1.8, 1.8]) { for (const z of [0.1, 0.97, 1.84]) post(x, z); rail(x, 0.1, x, 1.84); } for (const x of [-0.95, 0.95]) post(x, 1.84); rail(-1.8, 1.84, -0.95, 1.84); rail(0.95, 1.84, 1.8, 1.84);
  // ворота с рогами
  for (const x of [-0.52, 0.52]) L.push(paint(new THREE.CylinderGeometry(0.075, 0.09, 1.5, 7).translate(x, 0.72, 1.84), WOOD)); L.push(box(1.3, 0.13, 0.13, 0, 1.46, 1.84, WOOD), paint(new THREE.IcosahedronGeometry(0.13, 1).scale(0.85, 1.1, 0.8).translate(0, 1.56, 1.94), [0.93, 0.85, 0.68])); for (const s of [-1, 1]) L.push(taper(new THREE.CatmullRomCurve3([[0.06, 1.64, 1.9], [0.24, 1.68, 1.9], [0.36, 1.82, 1.9], [0.32, 1.98, 1.92]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z))), 0.045, [0.93, 0.85, 0.68]));
  return mergeGeos(L);
}
function prismEnd() { const s = new THREE.Shape([new THREE.Vector2(-0.9, 1.2), new THREE.Vector2(0.9, 1.2), new THREE.Vector2(0, 1.88)]); return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05).rotateY(Math.PI / 2).translate(0, 0, -1.0); }
