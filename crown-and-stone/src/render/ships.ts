// Военный флот целиком строится в коде: обшивка из досок, паруса с цветом хозяина, щиты, вёсла и мачты.
// Нос смотрит на +z, вода на высоте 0. Здесь же верфь со стапелем.
import * as THREE from 'three';
import type { UnitId } from '../sim/defs';
import { hash2 } from '../sim/rng';
import { Anim, Assets, UnitModel, mergeGeos, paint } from './assets';
import { C3, box, prism, slab } from './models';

type V2 = [number, number]; type V3 = [number, number, number];
const OAK: C3[] = [[0.44, 0.28, 0.17], [0.5, 0.33, 0.2], [0.4, 0.25, 0.15], [0.54, 0.36, 0.22]], TAR: C3[] = [[0.23, 0.17, 0.14], [0.28, 0.2, 0.16], [0.2, 0.15, 0.13], [0.3, 0.22, 0.17]], DECK: C3 = [0.66, 0.5, 0.33], RIM: C3 = [0.34, 0.21, 0.13], ROPE: C3 = [0.62, 0.52, 0.36], CLOTH: C3 = [0.95, 0.92, 0.84], WHITE: C3 = [0.96, 0.96, 0.96], AU: C3 = [0.98, 0.76, 0.24], IRON: C3 = [0.33, 0.34, 0.37], STONE: C3 = [0.58, 0.6, 0.63], STRAW: C3 = [0.84, 0.67, 0.34], EMBER: C3 = [1, 0.55, 0.18], SKIN: C3 = [0.93, 0.74, 0.58];

const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: C3, n = 8, team = 0) => paint(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), c, team);
const ball = (r: number, x: number, y: number, z: number, c: C3, sx = 1, sy = 1, sz = 1) => paint(new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, sz).translate(x, y, z), c);
const beam = (a: V3, b: V3, t: number, c: C3, w = t) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.BoxGeometry(w, d.length(), t).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())), m = A.addScaledVector(d, 0.5); return paint(g.translate(m.x, m.y, m.z), c); };
const tube = (pts: V3[], r: number, c: C3, n = 14, k = 7) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, k, false), c);
/** Сетка из четырёхугольников с одним цветом на полосу. */
function mesh(rows: V3[][], color: (row: number, col: number) => [C3, number], flip = false): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = []; for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < rows[j].length - 1; i++) { const o = pos.length / 3, [c, t] = color(j, i); for (const p of [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]]) { pos.push(...p); col.push(c[0] * 255, c[1] * 255, c[2] * 255, t * 255); } idx.push(...(flip ? [o, o + 2, o + 1, o, o + 3, o + 2] : [o, o + 1, o + 2, o, o + 2, o + 3])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('acol', new THREE.BufferAttribute(Uint8Array.from(col), 4, true)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Корпус: длина, ширина, высота борта, осадка, подъём у носа и кормы, насколько корма тупая. */
interface Hull { len: number; beam: number; side: number; draft: number; bow: number; stern: number; blunt: number; wood: C3[]; deck: number }
const N = 18;
/** Полуширина и высота борта в доле длины t от −1 (корма) до 1 (нос). */
const half = (h: Hull, t: number) => { const a = Math.abs(t), w = Math.pow(1 - Math.pow(a, 2.4), 0.72); return (h.beam / 2) * Math.max(t < 0 ? h.blunt * (1 - (1 - a) * 0) * (a > 0.6 ? 1 : 0) : 0, w, 0.012); };
const rail = (h: Hull, t: number) => h.side + (t > 0 ? h.bow : h.stern) * Math.pow(Math.abs(t), 2.6);
function hull(h: Hull): THREE.BufferGeometry[] {
  const K = 6, L: THREE.BufferGeometry[] = [], ts = Array.from({ length: N + 1 }, (_, i) => -1 + (2 * i) / N), low = (t: number) => -h.draft * (1 - Math.pow(Math.abs(t), t < 0 ? 5 : 3)) + rail(h, t) * 0.55 * Math.pow(Math.abs(t), t < 0 ? 9 : 5);
  for (const s of [-1, 1]) {
    const at = (t: number, k: number, inn = 0): V3 => { const y0 = low(t), y1 = rail(h, t); return [s * Math.max(0, half(h, t) * Math.pow(Math.sin((k * Math.PI) / 2), 0.62) - inn), y0 + (y1 - y0) * Math.pow(k, 1.25), (t * h.len) / 2]; };
    const out = Array.from({ length: K + 1 }, (_, k) => ts.map((t) => at(t, k / K))); L.push(mesh(out, (j) => [j === K - 1 ? RIM : h.wood[(j + (s > 0 ? 0 : 1)) % h.wood.length], 0], s > 0));
    // внутренняя сторона борта и планширь
    const top = ts.map((t) => at(t, 1)), inn = ts.map((t): V3 => { const p = at(t, 1); return [s * Math.max(0, Math.abs(p[0]) - 0.05), p[1], p[2]]; }), bot = ts.map((t): V3 => [s * Math.max(0, half(h, t) * 0.95 - 0.05), Math.min(h.deck, rail(h, t) - 0.02), (t * h.len) / 2]); L.push(mesh([inn, top.map((p): V3 => [p[0] + s * 0.025, p[1] + 0.03, p[2]])], () => [RIM, 0], s > 0), mesh([bot, inn], (_, i) => [h.wood[i % h.wood.length], 0], s < 0));
  }
  // палуба из досок вдоль борта
  const w = 6, rows = Array.from({ length: w + 1 }, (_, k) => ts.map((t): V3 => [(-1 + (2 * k) / w) * half(h, t) * 0.96, Math.min(h.deck, rail(h, t) - 0.03), (t * h.len) / 2])); L.push(mesh(rows, (j) => [j % 2 ? DECK : [0.6, 0.45, 0.29], 0]));
  // транец у тупой кормы
  if (h.blunt > 0.05) { const z = -h.len / 2, b = half(h, -1); L.push(prism([[-b, rail(h, -1)], [-b * 0.8, h.side * 0.35], [b * 0.8, h.side * 0.35], [b, rail(h, -1)]], 0.06, z, h.wood[0]), box(0.07, h.side + h.draft * 0.9, 0.16, 0, h.side * 0.35 - h.draft * 0.3, z - 0.1, RIM)); }
  L.push(tube([[0, -h.draft * 0.9, h.len * 0.3], [0, h.side * 0.35, h.len * 0.475], [0, rail(h, 1) + 0.06, h.len * 0.505]], 0.045, RIM, 10, 6)); return L;
}
/** Надутый парус поперёк корабля: полосы цвета хозяина через одну, понизу кайма. */
function sail(w: number, h: number, y: number, z: number, belly: number, stripes = 5, plain: C3 = CLOTH): THREE.BufferGeometry[] {
  const U = stripes * 2, V = 6, L: THREE.BufferGeometry[] = [], P = (u: number, v: number, b: number): V3 => [(u - 0.5) * w * (1 - 0.1 * (1 - v)), y - h * (1 - v), z + belly * Math.sin(Math.PI * (0.12 + 0.88 * u) * 0.94) * Math.sin(Math.PI * Math.min(1, 0.16 + (1 - v) * 0.8)) + b];
  for (const [b, f] of [[0.012, true], [-0.012, false]] as const) { const rows = Array.from({ length: V + 1 }, (_, j) => Array.from({ length: U + 1 }, (_, i) => P(i / U, 1 - j / V, b))); L.push(mesh(rows, (_, i) => ((i >> 1) % 2 ? [plain, 0] : [WHITE, 1]), f)); }
  L.push(cyl(0.035, 0.035, w * 1.08, 0, 0, 0, RIM, 7).rotateZ(Math.PI / 2).translate(0, y + 0.02, z)); for (const s of [-1, 1]) L.push(beam([s * w * 0.45, y - h, z + belly * 0.15], [s * w * 0.3, y - h - 0.42, z - 0.35], 0.012, ROPE)); return L;
}
const mast = (h: number, z: number, side: number, len: number, r = 0.045) => [cyl(r * 0.65, r, h, 0, h / 2, z, RIM, 8), ...[[-side, z - 0.06], [side, z - 0.06]].map(([x, q]) => beam([0, h * 0.93, z], [x, 0.36, q], 0.013, ROPE)), beam([0, h * 0.95, z], [0, 0.55, len / 2 - 0.05], 0.013, ROPE), beam([0, h * 0.95, z], [0, 0.55, -len / 2 + 0.08], 0.013, ROPE)];
const flag = (y: number, z: number, k: number) => { const s = new THREE.Shape([[0, 0], [0.55 * k, -0.07 * k], [0.4 * k, -0.15 * k], [0.55 * k, -0.25 * k], [0, -0.28 * k]].map(([a, b]) => new THREE.Vector2(a, b))); return paint(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }).rotateY(Math.PI / 2).translate(0, y, z - 0.02), WHITE, 1); };
/** Боец на палубе: шлем, плечи и плащ цвета хозяина. */
const man = (x: number, y: number, z: number, arms: 'spear' | 'bow' | 'none' = 'none') => { const L = [cyl(0.055, 0.095, 0.24, x, y + 0.12, z, WHITE, 7, 1), ball(0.068, x, y + 0.3, z, SKIN), paint(new THREE.SphereGeometry(0.077, 8, 5, 0, 6.2832, 0, 1.6).translate(x, y + 0.31, z), IRON)]; if (arms === 'spear') L.push(cyl(0.012, 0.012, 0.66, x + 0.1, y + 0.33, z, RIM, 5), paint(new THREE.ConeGeometry(0.028, 0.09, 5).translate(x + 0.1, y + 0.7, z), IRON)); if (arms === 'bow') L.push(paint(new THREE.TorusGeometry(0.12, 0.011, 4, 9, 2.6).rotateZ(-1.3).rotateY(Math.PI / 2).translate(x + (x < 0 ? -0.09 : 0.09), y + 0.2, z), RIM)); return L; };
/** Башня на носу или корме: помост с зубцами и бойницами. */
const castle = (z: number, y: number, w: number, d: number, h: number) => { const L = [box(w, 0.07, d, 0, y + h, z, DECK)]; for (const s of [-1, 1]) { for (const q of [-1, 1]) L.push(box(0.07, h, 0.07, (s * (w - 0.1)) / 2, y + h / 2, z + (q * (d - 0.1)) / 2, RIM)); L.push(box(0.05, 0.13, d, (s * w) / 2, y + h + 0.1, z, WHITE), box(w, 0.13, 0.05, 0, y + h + 0.1, z + (s * d) / 2, WHITE)); L[L.length - 1] = paint(new THREE.BoxGeometry(w, 0.13, 0.05).translate(0, y + h + 0.1, z + (s * d) / 2), WHITE, 1); L[L.length - 2] = paint(new THREE.BoxGeometry(0.05, 0.13, d).translate((s * w) / 2, y + h + 0.1, z), WHITE, 1); const n = Math.round(w / 0.24); for (let i = 0; i < n; i++) L.push(box(0.11, 0.1, 0.055, (-0.5 + (i + 0.5) / n) * w, y + h + 0.21, z + (s * d) / 2, OAK[1])); const m = Math.round(d / 0.24); for (let i = 0; i < m; i++) L.push(box(0.055, 0.1, 0.11, (s * w) / 2, y + h + 0.21, z + (-0.5 + (i + 0.5) / m) * d, OAK[1])); } return L; };
const barrel = (x: number, y: number, z: number, c: C3 = OAK[1]) => [cyl(0.09, 0.09, 0.2, x, y + 0.1, z, c, 9), cyl(0.103, 0.103, 0.03, x, y + 0.06, z, IRON, 9), cyl(0.103, 0.103, 0.03, x, y + 0.15, z, IRON, 9)];

/** Кости: корпус и метательный рычаг. tool: предмет, который виден только с этим номером. */
interface Part { g: THREE.BufferGeometry; bone?: number; tool?: number }
const parts = (l: THREE.BufferGeometry[], bone = 0, tool = 0): Part[] => l.map((g) => ({ g, bone, tool }));
/** Номер, с которым на транспорте видны пассажиры. */
export const ABOARD = 3;
const SHOT = 2, PIVOT: V3 = [0, 0.62, 0.25];
const HULLS: Record<'longship' | 'fireship' | 'cog' | 'bombard' | 'transport', Hull> = {
  longship: { len: 3.0, beam: 0.82, side: 0.3, draft: 0.2, bow: 0.5, stern: 0.46, blunt: 0, wood: OAK, deck: 0.16 },
  fireship: { len: 2.05, beam: 0.72, side: 0.3, draft: 0.18, bow: 0.22, stern: 0.16, blunt: 0.2, wood: TAR, deck: 0.18 },
  cog: { len: 3.05, beam: 1.24, side: 0.62, draft: 0.3, bow: 0.34, stern: 0.36, blunt: 0.62, wood: OAK, deck: 0.42 },
  bombard: { len: 3.0, beam: 1.34, side: 0.46, draft: 0.28, bow: 0.26, stern: 0.22, blunt: 0.7, wood: TAR, deck: 0.38 },
  transport: { len: 3.1, beam: 1.2, side: 0.44, draft: 0.25, bow: 0.3, stern: 0.26, blunt: 0.45, wood: [[0.56, 0.39, 0.24], [0.62, 0.44, 0.28], [0.52, 0.36, 0.22]], deck: 0.24 },
};
function build(id: keyof typeof HULLS, a: Assets): Part[] {
  const h = HULLS[id], P = parts(hull(h)), add = (...l: THREE.BufferGeometry[]) => P.push(...parts(l)); const edge = (z: number) => half(h, (z * 2) / h.len);
  if (id === 'longship') {
    // резные штевни, голова дракона, щиты и вёсла
    const y = rail(h, 1); add(tube([[0, y - 0.25, 1.38], [0, y + 0.1, 1.55], [0, y + 0.42, 1.52], [0, y + 0.58, 1.6]], 0.065, RIM, 16), paint(new THREE.ConeGeometry(0.1, 0.34, 7).rotateX(1.75).translate(0, y + 0.6, 1.72), RIM), ball(0.1, 0, y + 0.63, 1.6, RIM, 0.85), tube([[0, y - 0.25, -1.36], [0, y + 0.1, -1.55], [0, y + 0.4, -1.5], [0, y + 0.5, -1.34], [0, y + 0.36, -1.28]], 0.05, RIM, 16));
    for (const s of [-1, 1]) { add(ball(0.025, s * 0.075, y + 0.67, 1.65, AU), paint(new THREE.ConeGeometry(0.03, 0.14, 5).rotateX(-0.9).translate(s * 0.05, y + 0.73, 1.52), AU)); for (let i = 0; i < 6; i++) { const z = -0.9 + i * 0.36, x = s * (edge(z) + 0.035), Y = rail(h, (z * 2) / h.len) - 0.02; const d = paint(new THREE.CylinderGeometry(0.135, 0.135, 0.035, 14).rotateZ(Math.PI / 2).translate(x, Y, z), i % 2 ? CLOTH : WHITE, i % 2 ? 0 : 1); add(d, ball(0.04, x + s * 0.02, Y, z, AU)); if (i < 5) add(beam([s * (edge(z) - 0.05), 0.3, z + 0.18], [s * (edge(z) + 0.72), -0.03, z - 0.02], 0.028, OAK[3]), beam([s * (edge(z) + 0.55), 0.045, z + 0.03], [s * (edge(z) + 0.8), -0.06, z - 0.05], 0.02, OAK[3], 0.075)); } }
    add(...mast(1.95, 0.05, 0.38, h.len), ...sail(1.25, 0.95, 1.8, 0.1, 0.24), flag(2.1, 0.05, 0.75), ...man(-0.14, h.deck, 0.72, 'bow'), ...man(0.14, h.deck, 0.5, 'bow'), ...man(0, h.deck, -0.95));
  }
  if (id === 'transport') {
    add(...mast(2.0, 0.35, 0.55, h.len), ...sail(1.5, 0.95, 1.9, 0.4, 0.26, 3), flag(2.14, 0.35, 0.8), ...man(0, h.deck, -1.2));
    // сходни на носу, скамьи, навес на корме
    add(paint(new THREE.BoxGeometry(0.46, 0.05, 0.75).rotateX(-0.5).translate(0, rail(h, 0.8) + 0.02, 1.32), DECK)); for (const z of [-0.6, -0.25, 0.75]) add(box(edge(z) * 1.8, 0.04, 0.13, 0, h.deck + 0.12, z, OAK[3])); for (const s of [-1, 1]) { for (const z of [-1.3, -0.72]) add(box(0.045, 0.62, 0.045, s * 0.4, h.deck + 0.5, z, RIM)); add(slab([s * 0.52, 1.03], [0, 1.24], 0.78, 0.045).translate(0, 0, -1.0)); }
    add(...barrel(0.3, h.deck, 1.0)); for (let i = 0; i < 9; i++) P.push(...parts(man(-0.3 + (i % 3) * 0.3, h.deck, 0.88 - ((i / 3) | 0) * 0.42 - (i % 2) * 0.05, i % 2 ? 'spear' : 'none'), 0, ABOARD));
  }
  if (id === 'cog') {
    add(...castle(1.02, h.side, 0.78, 0.62, 0.36), ...castle(-1.08, h.side, 1.0, 0.78, 0.48), ...mast(2.75, -0.02, 0.56, h.len, 0.065), ...sail(1.7, 1.3, 2.42, 0.06, 0.34), cyl(0.17, 0.12, 0.17, 0, 2.6, -0.02, OAK[1], 9), flag(3.0, -0.02, 1), beam([0, 2.7, -0.02], [0, 3.05, -0.02], 0.03, RIM));
    for (const [x, z, y] of [[-0.24, 1.02, 0.4], [0.24, 1.02, 0.4], [-0.3, -1.05, 0.52], [0.3, -1.05, 0.52]] as V3[]) add(...man(x, h.side + y, z, 'bow')); add(...man(0, h.deck, 0.45, 'spear')); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -0.5 + i * 0.32, s0 = new THREE.Shape([[-0.11, 0.12], [0.11, 0.12], [0.1, -0.05], [0, -0.16], [-0.1, -0.05]].map(([p, q]) => new THREE.Vector2(p, q))); add(paint(new THREE.ExtrudeGeometry(s0, { depth: 0.03, bevelEnabled: false }).rotateY((s * Math.PI) / 2).translate(s * (edge(z) + 0.03), h.side - 0.1, z), i % 2 ? AU : WHITE, i % 2 ? 0 : 1)); }
  }
  if (id === 'fireship') {
    // бочки со смолой, солома, факел и рваный тёмный парус
    add(...mast(1.35, -0.1, 0.3, h.len, 0.035), ...sail(0.85, 0.62, 1.22, -0.06, 0.16, 3, [0.32, 0.28, 0.26])); for (const [x, z, y] of [[-0.14, 0.42, 0], [0.14, 0.42, 0], [0, 0.42, 0.2], [-0.13, -0.5, 0], [0.13, -0.5, 0], [0, 0.68, 0]] as V3[]) add(...barrel(x, h.deck + y, z, [0.3, 0.2, 0.15])); for (let i = 0; i < 16; i++) add(paint(new THREE.BoxGeometry(0.3, 0.035, 0.05).rotateY(hash2(i, 1) * 3).rotateZ((hash2(i, 5) - 0.5) * 0.8).translate((hash2(i, 2) - 0.5) * 0.4, h.deck + 0.05 + 0.12 * hash2(i, 3), -0.15 + (hash2(i, 4) - 0.5) * 0.75), STRAW));
    add(cyl(0.02, 0.026, 0.6, 0, h.side + 0.3, 0.98, RIM, 6), cyl(0.075, 0.04, 0.1, 0, h.side + 0.62, 0.98, IRON, 7), ball(0.08, 0, h.side + 0.72, 0.98, EMBER, 0.8, 1.3, 0.8), paint(new THREE.ConeGeometry(0.05, 0.34, 6).rotateX(1.5).translate(0, h.side + 0.12, 1.2), IRON));
  }
  if (id === 'bombard') {
    // помост с камнемётом, запас камней, парус на корме
    const D = h.deck; add(box(0.95, 0.1, 1.3, 0, D + 0.05, 0.3, RIM)); for (const s of [-1, 1]) add(box(0.09, 0.13, 1.45, s * 0.3, D + 0.15, 0.3, OAK[1]), beam([s * 0.3, D + 0.15, -0.05], [s * 0.26, PIVOT[1] + 0.12, PIVOT[2]], 0.075, OAK[3]), beam([s * 0.3, D + 0.15, 0.62], [s * 0.26, PIVOT[1] + 0.12, PIVOT[2]], 0.075, OAK[3])); add(cyl(0.04, 0.04, 0.7, 0, 0, 0, IRON, 8).rotateZ(Math.PI / 2).translate(...PIVOT), box(0.66, 0.1, 0.1, 0, D + 0.62, 0.5, RIM));
    P.push(...parts([box(0.085, 0.09, 1.05, 0, PIVOT[1], PIVOT[2] - 0.42, OAK[3]), cyl(0.15, 0.08, 0.1, 0, PIVOT[1] + 0.05, PIVOT[2] - 0.95, IRON, 9)], 1), ...parts([ball(0.13, 0, PIVOT[1] + 0.16, PIVOT[2] - 0.95, STONE)], 1, SHOT)); for (let i = 0; i < 7; i++) add(ball(0.105, -0.38 + (i % 4) * 0.12 + (i > 3 ? 0.06 : 0), D + (i > 3 ? 0.25 : 0.1), 1.02 + (i % 2) * 0.07, STONE));
    add(...mast(1.95, -0.95, 0.5, h.len, 0.05), ...sail(1.25, 0.8, 1.85, -0.9, 0.2, 3), flag(2.1, -0.95, 0.85), ...man(-0.45, D, -0.35, 'none'), ...man(0.45, D, -0.35, 'none')); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -0.3 + i * 0.5; add(box(0.05, 0.34, 0.42, s * (edge(z) + 0.02), h.side + 0.12, z, OAK[1]), paint(new THREE.BoxGeometry(0.06, 0.12, 0.44).translate(s * (edge(z) + 0.022), h.side + 0.2, z), WHITE, 1)); }
  } void a; return P;
}
const M = new THREE.Matrix4(), T = new THREE.Matrix4(), E = new THREE.Euler();
/** Движения: качка, ход с дифферентом, залп, гибель с креном и погружением. */
function bake(id: keyof typeof HULLS): { tex: THREE.DataTexture; anims: Record<string, Anim> } {
  const arm = id === 'bombard', big = id === 'cog' || arm, FPS = 20, list: [string, number, boolean, number][] = [['idle', 60, true, 0.5], ['walk', 40, true, 0.5], ['attack', arm ? 60 : 24, true, 0.5], ['death', 56, false, 0.5]], frames = list.reduce((s, q) => s + q[1], 0), d = new Uint16Array(frames * 2 * 12), anims: Record<string, Anim> = {}; let f = 0; const ease = (a: number, b: number, k: number) => { const t = Math.max(0, Math.min(1, (k - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (const [name, count, loop, hit] of list) { anims[name] = { start: f, count, dur: loop && name !== 'attack' ? count / FPS : (count - 1) / FPS, loop, hit }; for (let i = 0; i < count; i++, f++) {
    const k = i / (loop ? count : count - 1), a = k * Math.PI * 2, s = big ? 0.6 : 1; let rx = 0.02 * s * Math.sin(a + 1), rz = 0.035 * s * Math.sin(a), y = 0.02 * Math.sin(a), t = 0.3;
    if (name === 'walk') { rx = -0.035 * s + 0.03 * s * Math.sin(a); rz = 0.03 * s * Math.sin(a + 0.8); y = 0.025 * Math.sin(a + 2); } if (name === 'attack') { const r = ease(0.5, 0.54, k) * (1 - ease(0.56, 0.9, k)); rx -= r * (arm ? 0.07 : 0.015); t = arm ? 0.3 - 0.25 * ease(0, 0.4, k) + 1.35 * ease(0.44, 0.5, k) - 1.1 * ease(0.56, 1, k) : t; } if (name === 'death') { const e = ease(0, 1, k); rx = -0.65 * e; rz = 0.75 * e; y = -(big ? 2.6 : 1.7) * k * k; }
    M.makeRotationFromEuler(E.set(rx, 0, rz)); M.setPosition(0, y, 0); const B = M.clone().multiply(T.makeTranslation(...PIVOT)).multiply(new THREE.Matrix4().makeRotationX(t)).multiply(new THREE.Matrix4().makeTranslation(-PIVOT[0], -PIVOT[1], -PIVOT[2])); [M, B].forEach((m, b) => { const e = m.elements, o = (f * 2 + b) * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[o + r * 4 + c] = THREE.DataUtils.toHalfFloat(e[c * 4 + r]); });
  } }
  const tex = new THREE.DataTexture(d, 6, frames, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true; return { tex, anims };
}
function model(id: keyof typeof HULLS, a: Assets): UnitModel {
  const P = build(id, a), geo = mergeGeos(P.map((p) => p.g)), n = geo.attributes.position.count, J = new Uint8Array(n * 4), W = new Uint8Array(n * 4), t = new Uint8Array(n); let o = 0; for (const p of P) { const c = p.g.attributes.position.count; for (let i = 0; i < c; i++, o++) { J[o * 4] = p.bone ?? 0; W[o * 4] = 255; t[o] = p.tool ?? 0; } }
  geo.setAttribute('aJoint', new THREE.BufferAttribute(J, 4)); geo.setAttribute('aWeight', new THREE.BufferAttribute(W, 4, true)); geo.setAttribute('aTool', new THREE.BufferAttribute(t, 1)); return { geo, bones: 2, ...bake(id) };
}
const made = new WeakMap<Assets, Map<string, UnitModel>>();
/** Модели военного флота. Строятся один раз за загрузку страницы. */
export function shipModels(a: Assets): Map<string, UnitModel> { let m = made.get(a); if (!m) made.set(a, (m = new Map((Object.keys(HULLS) as (keyof typeof HULLS)[]).map((id) => [id, model(id, a)])))); return m; }
/** Где рисовать полоску здоровья и куда целиться мышью. */
export const SHIP_TOP: Partial<Record<UnitId, number>> = { fishboat: 1.5, tradeship: 2.4, transport: 2.35, longship: 2.3, fireship: 1.65, cog: 3.2, bombard: 2.3 };
/** Какой предмет показать на палубе: пассажиров или камень в ложке камнемёта. */
export const shipTool = (type: UnitId, aboard: number, loaded: boolean) => (type === 'transport' && aboard ? ABOARD : type === 'bombard' && loaded ? SHOT : 0);

/** Верфь: крытый эллинг на берегу и стапель с недостроенным корпусом, который смотрит в воду (+x). */
export function shipyardGeo(a: Assets): THREE.BufferGeometry {
  const put = (n: string, s: number, x: number, y: number, z: number, r = 0) => a.merged(n).clone().rotateY(r).scale(s, s, s).translate(x, y, z), L = [box(1.9, 0.14, 3.7, -0.98, 0.1, 0, [0.56, 0.4, 0.27])];
  for (let i = 0; i < 9; i++) L.push(box(1.92, 0.03, 0.03, -0.98, 0.18, -1.6 + i * 0.4, RIM)); for (const x of [-1.8, -0.2]) for (const z of [-1.75, 0, 1.75]) L.push(box(0.18, 1.9, 0.18, x, -0.8, z, RIM));
  // стапель уходит под воду
  L.push(paint(new THREE.BoxGeometry(3.3, 0.12, 1.75).rotateZ(-0.16).translate(0.62, 0.02, 0.55), DECK)); for (const z of [-0.15, 1.25]) L.push(paint(new THREE.BoxGeometry(3.4, 0.14, 0.13).rotateZ(-0.16).translate(0.62, 0.12, z), RIM));
  // остов корабля: киль, шпангоуты, начатая обшивка
  const S: THREE.BufferGeometry[] = [box(2.7, 0.12, 0.12, 0, 0.1, 0, OAK[1]), tube([[1.3, 0.1, 0], [1.6, 0.35, 0], [1.72, 0.95, 0]], 0.06, OAK[1], 10, 6), tube([[-1.3, 0.1, 0], [-1.48, 0.4, 0], [-1.5, 0.9, 0]], 0.06, OAK[1], 10, 6)]; for (let i = 0; i < 9; i++) { const x = -1.15 + i * 0.29, w = 0.56 * Math.sqrt(1 - Math.pow(Math.abs(x) / 1.62, 2.4)); S.push(tube([[x, 0.78, -w], [x, 0.35, -w * 0.86], [x, 0.1, 0], [x, 0.35, w * 0.86], [x, 0.78, w]], 0.034, OAK[3], 14, 5)); }
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const y = 0.2 + j * 0.13, pts = Array.from({ length: 9 }, (_, i): V3 => { const x = -1.35 + i * 0.35 * (j === 2 ? 0.72 : 1), w = 0.56 * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.min(1, Math.abs(x) / 1.62), 2.4))); return [x, y, s * w * (0.62 + j * 0.16)]; }); S.push(mesh([pts, pts.map(([x, q, z]): V3 => [x, q + 0.12, z * (1 + 0.1 / (0.62 + j * 0.16))])], () => [OAK[j % 4], 0], s < 0), mesh([pts, pts.map(([x, q, z]): V3 => [x, q + 0.12, z * (1 + 0.1 / (0.62 + j * 0.16))])], () => [OAK[(j + 1) % 4], 0], s > 0)); }
  L.push(mergeGeos(S).rotateZ(-0.16).translate(0.62, 0.16, 0.55)); for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) L.push(beam([0.62 + x, 0.05 - x * 0.16, 0.55 + s * 0.78], [0.62 + x, 0.62 - x * 0.16, 0.55 + s * 0.5], 0.055, RIM));
  // эллинг: столбы и двускатная крыша цвета хозяина, открыт к воде
  for (const x of [-1.85, -0.95, -0.1]) for (const z of [-0.42, 1.52]) L.push(box(0.12, 1.75, 0.12, x, 1.0, z, RIM)); for (const x of [-1.85, -0.1]) L.push(beam([x, 1.8, -0.42], [x, 2.42, 0.55], 0.08, RIM), beam([x, 1.8, 1.52], [x, 2.42, 0.55], 0.08, RIM), box(0.08, 0.08, 1.94, x, 1.82, 0.55, RIM));
  L.push(mergeGeos([slab([1.18, 1.74], [0, 2.5], 2.05, 0.08), slab([-1.18, 1.74], [0, 2.5], 2.05, 0.08), prism([[-0.09, 2.5], [0.09, 2.5], [0, 2.62]], 2.1, 0, RIM)]).rotateY(Math.PI / 2).translate(-0.98, 0, 0.55));
  // мастерская, штабель досок, кран, бочки
  L.push(box(1.0, 0.95, 0.9, -1.3, 0.62, -1.25, [0.93, 0.88, 0.78]), box(0.3, 0.55, 0.05, -1.1, 0.45, -0.79, RIM), box(0.05, 0.28, 0.3, -0.79, 0.72, -1.25, [0.3, 0.42, 0.55]), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.08, 0.98, 0.08, -1.3 + x * 0.5, 0.63, -1.25 + z * 0.45, RIM))), mergeGeos([slab([0.66, 1.02], [0, 1.55], 1.2, 0.07), slab([-0.66, 1.02], [0, 1.55], 1.2, 0.07), prism([[-0.5, 1.08], [0.5, 1.08], [0, 1.5]], 0.98, 0, [0.93, 0.88, 0.78])]).translate(-1.3, 0, -1.25));
  L.push(put('lumber', 1.5, -0.3, 0.16, -1.35, 0.1), put('barrel', 1.5, -0.55, 0.16, -0.72), put('logs', 0.45, -1.45, 0.16, 1.72, 1.57), box(0.13, 2.3, 0.13, 0.05, 1.05, -0.85, RIM), beam([0.05, 2.15, -0.95], [1.15, 2.35, 0.1], 0.1, RIM), beam([0.05, 1.45, -0.85], [0.6, 2.2, -0.42], 0.07, RIM), box(0.02, 0.85, 0.02, 1.12, 1.92, 0.08, [0.2, 0.15, 0.12]), box(0.32, 0.07, 0.6, 1.12, 1.48, 0.08, OAK[3])); return mergeGeos(L);
}
