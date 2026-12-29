// Набор строительных деталей: из него собраны пристройки уровней и постройки разных краёв.
import * as THREE from 'three';
import { Assets, paint } from './assets';
import { LAND } from './land';
import { C3, STONE, box, prism, slab } from './models';
export type C = C3;

export const TIMBER: C3 = [0.44, 0.29, 0.19], DARK: C3 = [0.29, 0.2, 0.14], PLASTER: C3 = [0.94, 0.88, 0.76], PALE: C3 = [0.71, 0.72, 0.74], WHITE: C3 = [0.95, 0.95, 0.95], AU: C3 = [0.98, 0.76, 0.24], GLASS: C3 = [0.27, 0.38, 0.5], IRON: C3 = [0.3, 0.31, 0.34], LEAF: C3 = [0.3, 0.48, 0.2], EMBER: C3 = [1, 0.5, 0.16], WATER: C3 = [0.35, 0.62, 0.8], STRAW: C3 = [0.86, 0.68, 0.32], THATCH: C3 = [0.76, 0.61, 0.36], PAPER: C3 = [0.95, 0.92, 0.82];
export const BLOOM: C3[] = [[0.86, 0.3, 0.32], [0.95, 0.75, 0.3], [0.9, 0.62, 0.8]];
/** Брёвна и их торцы, обожжённая глина. */
export const LOG: C3 = [0.62, 0.42, 0.25], DLOG: C3 = [0.5, 0.32, 0.18], TERRA: C3 = [0.78, 0.46, 0.32];

/** Набор строительных деталей. Фасад смотрит на +z, начало координат в центре участка. */
export class Kit {
  readonly L: THREE.BufferGeometry[] = [];
  /** Без фасок: для кусков, которые стыкуются торцами, иначе на стыке видна щель. */ sharp = false;
  constructor(private a: Assets, readonly lvl: number) {}
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: C3, team = 0) { const g = this.sharp ? paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c) : box(w, h, d, x, y, z, c); this.L.push(team ? paint(g, c, team) : g); return this; }
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, c: C3, n = 10, team = 0) { this.L.push(paint(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), c, team)); return this; }
  ball(r: number, x: number, y: number, z: number, c: C3) { this.L.push(paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), c)); return this; }
  put(name: string, s: number, x: number, y: number, z: number, r = 0) { this.L.push(this.a.merged(name).clone().rotateY(r).scale(s, s, s).translate(x, y, z)); return this; }
  /** Наклонный брус между двумя точками. */
  beam(a: C3, b: C3, t: number, c: C3) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.BoxGeometry(t, d.length(), t).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())), m = A.addScaledVector(d, 0.5); this.L.push(paint(g.translate(m.x, m.y, m.z), c)); return this; }
  /** Навершие: шар, на третьем уровне золотой. */
  tip(x: number, y: number, z: number, k = 1) { return this.cyl(0.02 * k, 0.03 * k, 0.2 * k, x, y + 0.08 * k, z, DARK, 5).ball(0.07 * k, x, y + 0.2 * k, z, this.lvl > 2 ? AU : PALE); }
  /** Флаг цвета игрока на древке. */
  flag(x: number, y: number, z: number, k = 1) { const sh = new THREE.Shape([[0, 0], [0.5 * k, -0.06 * k], [0.36 * k, -0.17 * k], [0.5 * k, -0.28 * k], [0, -0.3 * k]].map(([a, b]) => new THREE.Vector2(a, b))); this.L.push(paint(new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false }).translate(x + 0.02, y + 0.78 * k, z - 0.012), WHITE, 1)); return this.cyl(0.02, 0.028, 0.85 * k, x, y + 0.42 * k, z, DARK, 6).ball(0.05 * k, x, y + 0.87 * k, z, this.lvl > 2 ? AU : PALE); }
  /** Вымпел на стене, обращённой к улице. */
  pennant(x: number, y: number, z: number, k = 1) { const w = 0.22 * k, l = 0.55 * k, sh = new THREE.Shape([[0, 0], [w, 0], [w, -l], [w / 2, -l * 0.76], [0, -l]].map(([a, b]) => new THREE.Vector2(a, b))); this.L.push(paint(new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false }).translate(x - w / 2, y, z), WHITE, 1)); this.box(w + 0.08, 0.035, 0.05, x, y, z + 0.015, TIMBER); if (this.lvl > 2) this.box(w, 0.045, 0.035, x, y - 0.07, z + 0.015, AU); return this; }
  /** Каменное основание во весь участок. */
  terrace(h: number) { this.box(h * 2 - 0.04, 0.5, h * 2 - 0.04, 0, -0.19, 0, this.lvl > 2 ? PALE : STONE); if (this.lvl > 2) for (const x of [-1, 1]) for (const z of [-1, 1]) this.box(0.2, 0.26, 0.2, x * (h - 0.13), 0.15, z * (h - 0.13), STONE).ball(0.085, x * (h - 0.13), 0.35, z * (h - 0.13), AU); return this; }
  /** Круглая каменная башня под конической крышей. */
  tower(x: number, z: number, r: number, h: number, y = 0): this {
    if (LAND.id !== 'valley') return this.landTower(x, z, r, h, y);
    this.cyl(r, r * 1.08, h + 0.3, x, y + h / 2 - 0.15, z, STONE, 12).cyl(r * 1.2, r * 1.02, 0.16, x, y + h, z, PALE, 12).cyl(r * 1.1, r * 1.1, 0.26, x, y + h + 0.2, z, PLASTER, 12).cyl(0.01, r * 1.42, r * 2.3, x, y + h + 0.32 + r * 1.15, z, WHITE, 12, 1);
    for (let i = 0; i < 4; i++) { const a = i * 1.571; this.box(i % 2 ? 0.05 : r * 0.42, 0.3, i % 2 ? r * 0.42 : 0.05, x + Math.sin(a) * r * 1.02, y + h * 0.62, z + Math.cos(a) * r * 1.02, GLASS); } return this.tip(x, y + h + 0.3 + r * 2.3, z);
  }
  /** Квадратная надстройка под шатровой крышей. */
  storey(x: number, z: number, w: number, y: number, h: number, stone = true, rise = 0.75): this {
    if (LAND.id !== 'valley') return this.landStorey(x, z, w, y, h, stone, rise);
    this.box(w, h, w, x, y + h / 2, z, stone ? STONE : PLASTER); if (stone) this.box(w + 0.1, 0.1, w + 0.1, x, y + h, z, PALE); else for (const s of [-1, 1]) for (const q of [-1, 1]) this.box(0.08, h, 0.08, x + (s * w) / 2, y + h / 2, z + (q * w) / 2, TIMBER);
    for (const s of [-1, 1]) this.box(w * 0.26, h * 0.42, 0.05, x, y + h * 0.52, z + (s * w) / 2, GLASS).box(0.05, h * 0.42, w * 0.26, x + (s * w) / 2, y + h * 0.52, z, GLASS);
    this.L.push(paint(new THREE.CylinderGeometry(0.01, w * 0.86, rise, 4).rotateY(Math.PI / 4).translate(x, y + h + rise / 2 + 0.03, z), WHITE, 1)); return this.tip(x, y + h + rise, z);
  }
  /** Крыло дома: стены, окна, крыша скатом на улицу. */
  wing(x0: number, x1: number, z0: number, z1: number, h: number, rise: number, stone = false, y = 0) {
    const thatch = LAND.id === 'isles', flat = LAND.id === 'dunes'; rise *= LAND.id === 'passes' ? 1.45 : LAND.id === 'lakes' ? 1.25 : LAND.id === 'sea' ? 0.6 : 1;
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; if (w < 0.05) return this; const wall = LAND.id === 'lakes' ? LOG : stone ? STONE : PLASTER; this.box(w, h + 0.3, d, cx, y + h / 2 - 0.15, cz, wall); if (!stone) this.box(w + 0.02, 0.22, d + 0.05, cx, y + 0.1, cz, STONE);
    const turn = (g: THREE.BufferGeometry) => g.rotateY(-Math.PI / 2).translate(cx, y, cz); if (flat) this.box(w, 0.2, d + 0.06, cx, y + h + 0.08, cz, PLASTER).box(w - 0.08, 0.05, d - 0.12, cx, y + h + 0.17, cz, WHITE, 1); else this.L.push(turn(prism([[-d / 2, h], [d / 2, h], [0, h + rise]], w, 0, wall))); if (!flat) { for (const s of [-1, 1]) this.L.push(turn(slab([s * (d / 2 + 0.12), h - (0.12 * rise * 2) / d], [0, h + rise], w, 0.07, thatch ? THATCH : WHITE, thatch ? 0 : 1))); this.box(w, 0.06, 0.12, cx, y + h + rise + 0.07, cz, thatch ? WHITE : PALE, thatch ? 1 : 0); }
    const n = Math.max(1, Math.round(w / 0.62)); for (const s of [-1, 1]) { const Z = s > 0 ? z1 : z0; if (!stone) { this.box(w, 0.06, 0.05, cx, y + h - 0.03, Z, TIMBER); for (let i = 0; i <= n; i++) this.box(0.055, h, 0.055, x0 + 0.03 + ((w - 0.06) * i) / n, y + h / 2, Z, TIMBER); } if (w > 0.34) for (let i = 0; i < n; i++) { const X = x0 + (w * (i + 0.5)) / n; this.box(0.24, 0.32, 0.05, X, y + h * 0.56, Z, TIMBER).box(0.17, 0.25, 0.07, X, y + h * 0.56, Z, GLASS); } } return this;
  }
  /** Прилавок под полосатым навесом. */
  stall(x: number, z: number, r = 0, goods = 0) { const k = new Kit(this.a, this.lvl); k.box(0.78, 0.3, 0.34, 0, 0.15, 0, TIMBER).box(0.84, 0.04, 0.4, 0, 0.31, 0, [0.62, 0.45, 0.3]); for (const s of [-1, 1]) k.box(0.05, 0.86, 0.05, s * 0.38, 0.43, -0.18, TIMBER).box(0.04, 0.7, 0.04, s * 0.38, 0.35, 0.22, TIMBER); for (let i = 0; i < 5; i++) k.L.push(prism([[-0.24, 0.9], [0.32, 0.68], [0.32, 0.73], [-0.24, 0.95]], 0.172, 0, i % 2 ? PAPER : WHITE, i % 2 ? 0 : 1).rotateY(-Math.PI / 2).translate((i - 2) * 0.172, 0, 0)); for (let i = 0; i < 6; i++) k.ball(0.055, -0.3 + i * 0.12, 0.37, i % 2 ? 0.06 : -0.05, goods === 1 ? AU : goods === 2 ? STRAW : BLOOM[i % 3]); return this.add(k, x, z, r); }
  add(k: Kit, x: number, z: number, r = 0, y = 0) { for (const g of k.L) this.L.push(g.rotateY(r).translate(x, y, z)); return this; }
  bed(x: number, z: number, w: number, d: number) { this.box(w, 0.16, d, x, 0.1, z, PALE).box(w - 0.08, 0.06, d - 0.08, x, 0.18, z, LEAF); const n = Math.max(2, Math.round(Math.max(w, d) / 0.13)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; this.ball(0.05, x + (w > d ? t * (w - 0.1) : (i % 2 ? 0.2 : -0.2) * w), 0.24, z + (w > d ? (i % 2 ? 0.2 : -0.2) * d : t * (d - 0.1)), BLOOM[i % 3]); } return this; }
  lantern(x: number, z: number, h = 0.75) { return this.cyl(0.025, 0.04, h, x, h / 2, z, IRON, 6).box(0.11, 0.14, 0.11, x, h + 0.05, z, [1, 0.86, 0.5]).cyl(0.01, 0.1, 0.08, x, h + 0.16, z, IRON, 4); }
  chimney(x: number, z: number, y: number, h: number, w = 0.24) { return this.box(w, h, w, x, y + h / 2, z, STONE).box(w + 0.09, 0.08, w + 0.09, x, y + h, z, PALE).box(w * 0.5, 0.05, w * 0.5, x, y + h + 0.05, z, EMBER); }
  hoard(x: number, z: number, r = 0) { return this.put('chest', 0.34, x, 0.05, z, r).put('coins', 0.9, x + 0.3, 0.05, z + 0.08, r); }
  sign(x: number, y: number, z: number, c: C3 = AU) { this.L.push(paint(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 12).rotateX(Math.PI / 2).translate(x, y - 0.24, z + 0.14), c)); return this.box(0.05, 0.05, 0.36, x, y, z, TIMBER).box(0.03, 0.12, 0.03, x, y - 0.08, z + 0.14, DARK); }
  // ---------- приметы краёв ----------
  /** Тело вращения по точкам [радиус, высота]. */
  lathe(pts: [number, number][], x: number, y: number, z: number, c: C3, team = 0, n = 14) { this.L.push(paint(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(Math.max(0.001, a), b)), n).translate(x, y, z), c, team)); return this; }
  /** Луковица радиусом r с маковкой. */
  onion(x: number, y: number, z: number, r: number, c: C3 = WHITE, team = 1) { return this.lathe([[0.62, 0], [0.88, 0.22], [1, 0.55], [0.93, 0.92], [0.66, 1.3], [0.32, 1.62], [0.12, 1.95], [0, 2.3]].map(([a, b]) => [a * r, b * r] as [number, number]), x, y, z, c, team).cyl(0.012 + r * 0.03, 0.02 + r * 0.04, r * 0.7, x, y + r * 2.5, z, AU, 5).ball(0.03 + r * 0.1, x, y + r * 2.86, z, AU); }
  /** Восточный купол: стрельчатый, с поясом у основания. */
  dome(x: number, y: number, z: number, r: number, c: C3 = WHITE, team = 1) { return this.cyl(r * 1.04, r * 1.04, r * 0.16, x, y + r * 0.06, z, AU, 18).lathe([[0.96, 0.1], [1.06, 0.36], [1.02, 0.66], [0.84, 0.98], [0.54, 1.26], [0.22, 1.46], [0, 1.62]].map(([a, b]) => [a * r, b * r] as [number, number]), x, y, z, c, team, 20).cyl(0.012 + r * 0.02, 0.02 + r * 0.03, r * 0.5, x, y + r * 1.8, z, AU, 5).ball(0.03 + r * 0.06, x, y + r * 2.05, z, AU); }
  /** Шатёр или пирамида: n граней, радиус по углам. */
  tent(x: number, y: number, z: number, r: number, h: number, n = 8, c: C3 = WHITE, team = 1) { this.L.push(paint(new THREE.CylinderGeometry(0.01, r, h, n).rotateY(Math.PI / n).translate(x, y + h / 2, z), c, team)); return this; }
  /** Гранёный столб: n сторон, грань смотрит на +z. */
  prismTower(r0: number, r1: number, h: number, x: number, y: number, z: number, c: C3, n = 4, team = 0) { this.L.push(paint(new THREE.CylinderGeometry(r0, r1, h, n).rotateY(Math.PI / n).toNonIndexed().translate(x, y + h / 2, z), c, team)); const g = this.L[this.L.length - 1]; g.computeVertexNormals(); return this; }
  /** Проём с аркой в стене, обращённой в сторону a (0 это +z). Точка (x, y, z) внизу посередине. peak: стрельчатая. */
  arch(x: number, y: number, z: number, w: number, h: number, a = 0, c: C3 = GLASS, peak = 0, team = 0, t = 0.05) {
    const s = new THREE.Shape(), q = w / 2, b = h - q * (1 + peak); s.moveTo(-q, 0); s.lineTo(q, 0); s.lineTo(q, b); if (peak) { s.quadraticCurveTo(q, b + q * 0.8, 0, h); s.quadraticCurveTo(-q, b + q * 0.8, -q, b); } else s.absarc(0, b, q, 0, Math.PI, false); s.closePath();
    this.L.push(paint(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -t / 2).rotateY(a).translate(x, y, z), c, team)); return this;
  }
  /** Двускатная крыша над прямоугольником. along: конёк вдоль x, иначе вдоль z. Щипцы закрыты стеной. */
  gable(w: number, d: number, x: number, y: number, z: number, rise: number, wall: C3, along = false, over = 0.12, c: C3 = WHITE, team = 1, t = 0.08) {
    const [q, l] = along ? [d / 2, w] : [w / 2, d], turn = (g: THREE.BufferGeometry) => (along ? g.rotateY(-Math.PI / 2) : g).translate(x, y, z); this.L.push(turn(prism([[-q, 0], [q, 0], [0, rise]], l, 0, wall))); for (const s of [-1, 1]) this.L.push(turn(slab([s * (q + over), (-over * rise) / q], [0, rise], l + over * 2, t, c, team))); return this;
  }
  /** Сруб: стены из брёвен, концы торчат по углам. */
  logs(w: number, h: number, d: number, x: number, y: number, z: number, c: C3 = LOG) { this.box(w, h, d, x, y + h / 2, z, c); for (const s of [-1, 1]) for (const q of [-1, 1]) this.box(0.1, h, 0.1, x + s * (w / 2 + 0.05), y + h / 2, z + q * (d / 2 - 0.09), DLOG).box(0.1, h, 0.1, x + s * (w / 2 - 0.09), y + h / 2, z + q * (d / 2 + 0.05), DLOG); return this; }
  /** Окно в белом резном наличнике. */
  carved(x: number, y: number, z: number, w = 0.2, h = 0.28, a = 0) { const k: THREE.BufferGeometry[] = [box(w + 0.1, h + 0.08, 0.04, 0, 0, 0, WHITE), box(w, h, 0.06, 0, 0, 0, GLASS), box(0.02, h, 0.07, 0, 0, 0, WHITE), prism([[-w / 2 - 0.09, h / 2 + 0.03], [w / 2 + 0.09, h / 2 + 0.03], [0, h / 2 + 0.16]], 0.05, 0, WHITE)]; for (const g of k) this.L.push(g.rotateY(a).translate(x, y, z)); return this; }
  /** Зубцы по кругу или по квадрату со стороной 2r. */
  merlons(x: number, y: number, z: number, r: number, round: boolean, n: number, s = 0.16, c: C3 = PALE, h = 0.2) {
    if (round) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; this.L.push(paint(new THREE.BoxGeometry(s, h, 0.1).translate(0, y + h / 2, r).rotateY(a).translate(x, 0, z), c)); }
    else for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 * r - r; for (const q of [-1, 1]) this.box(s, h, 0.1, x + u, y + h / 2, z + q * r, c).box(0.1, h, s, x + q * r, y + h / 2, z + u, c); } return this;
  }
  /** Башня в обычае края. r это половина ширины, h высота стен, крыша выше. */
  private landTower(x: number, z: number, r: number, h: number, y: number): this {
    const id = LAND.id, top = y + h;
    if (id === 'lakes') { this.prismTower(r * 1.08, r * 1.14, h + 0.3, x, y - 0.3, z, LOG, 8).prismTower(r * 1.34, r * 1.12, 0.14, x, top - 0.05, z, DLOG, 8).prismTower(r * 1.3, r * 1.3, r * 0.7, x, top + 0.08, z, LOG, 8); for (let i = 0; i < 4; i++) { const a = i * 1.571; this.carved(x + Math.sin(a) * r * 1.02, y + h * 0.62, z + Math.cos(a) * r * 1.02, r * 0.36, 0.24, a); } const e = top + 0.08 + r * 0.7; return this.tent(x, e, z, r * 1.75, r * 3, 8).cyl(r * 0.2, r * 0.24, r * 0.5, x, e + r * 2.75, z, WHITE, 8).onion(x, e + r * 2.95, z, r * 0.42); }
    if (id === 'passes') { const q = r * 1.414; this.prismTower(q * 0.96, q * 1.3, h + 0.3, x, y - 0.3, z, STONE).prismTower(q * 1.24, q * 0.98, 0.18, x, top - 0.02, z, PALE).prismTower(q * 1.2, q * 1.2, 0.36, x, top + 0.14, z, STONE); for (let i = 0; i < 4; i++) { const a = i * 1.571; this.arch(x + Math.sin(a) * r * 1.06, y + h * 0.55, z + Math.cos(a) * r * 1.06, r * 0.26, 0.4, a, GLASS, 0.4); } const w = r * 2.36; this.gable(w, w, x, top + 0.5, z, r * 3.1, STONE, false, 0.1); for (const s of [-1, 1]) this.beam([x - 0.12, top + 0.42 + r * 3.1, z + s * (w / 2 + 0.1)], [x + 0.14, top + 0.85 + r * 3.1, z + s * (w / 2 + 0.12)], 0.05, DARK).beam([x + 0.12, top + 0.42 + r * 3.1, z + s * (w / 2 + 0.1)], [x - 0.14, top + 0.85 + r * 3.1, z + s * (w / 2 + 0.12)], 0.05, DARK); return this; }
    if (id === 'dunes') { this.cyl(r * 0.92, r * 1.25, h + 0.3, x, y + h / 2 - 0.15, z, STONE, 14).cyl(r * 1.28, r * 0.94, 0.16, x, top, z, PALE, 14).merlons(x, top + 0.06, z, r * 1.16, true, 9, r * 0.34, STONE, 0.18).cyl(r * 0.72, r * 0.72, r * 1.1, x, top + r * 0.55, z, PLASTER, 12); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; this.arch(x + Math.sin(a) * r * 0.72, top + r * 0.35, z + Math.cos(a) * r * 0.72, r * 0.34, r * 0.6, a, GLASS, 0.5).arch(x + Math.sin(a - 0.785) * r * 1.02, y + h * 0.5, z + Math.cos(a - 0.785) * r * 1.02, r * 0.28, 0.34, a - 0.785, GLASS, 0.5); } return this.dome(x, top + r * 1.1, z, r * 0.82); }
    if (id === 'sea') { const w = r * 2; this.box(w, h + 0.3, w, x, y + h / 2 - 0.15, z, PLASTER).box(w + 0.1, 0.3, w + 0.1, x, y + 0.1, z, STONE).box(w + 0.16, 0.08, w + 0.16, x, top, z, TERRA).box(w * 0.92, r * 1.3, w * 0.92, x, top + r * 0.65, z, PLASTER); for (let i = 0; i < 4; i++) { const a = i * 1.571; for (const s of [-1, 1]) this.arch(x + Math.sin(a) * w * 0.46 + Math.cos(a) * s * r * 0.4, top + 0.1, z + Math.cos(a) * w * 0.46 - Math.sin(a) * s * r * 0.4, r * 0.46, r * 0.95, a, GLASS); this.arch(x + Math.sin(a) * r, y + h * 0.5, z + Math.cos(a) * r, r * 0.4, 0.4, a); } return this.tent(x, top + r * 1.3, z, r * 1.75, r * 0.95, 4).tip(x, top + r * 2.22, z, 0.8); }
    this.cyl(r * 1.02, r * 1.42, h + 0.3, x, y + h / 2 - 0.15, z, STONE, 14).cyl(r * 1.22, r * 1.06, 0.14, x, top, z, WHITE, 14, 1).merlons(x, top + 0.06, z, r * 1.12, true, 8, r * 0.42, PALE, 0.2); for (let i = 0; i < 4; i++) { const a = i * 1.571; this.box(0.07, 0.07, 0.07, x + Math.sin(a) * r * 1.2, y + h * 0.6, z + Math.cos(a) * r * 1.2, DARK).box(0.05, r * 1.3, 0.05, x + Math.sin(a + 0.785) * r * 0.8, top + r * 0.65, z + Math.cos(a + 0.785) * r * 0.8, TIMBER); }
    return this.thatch(x, top + r * 1.2, z, r * 1.7, r * 1.15);
  }
  /** Соломенная крыша-колпак с лентой цвета игрока у макушки. */
  thatch(x: number, y: number, z: number, r: number, h: number, n = 12) { return this.lathe([[1, -0.06], [1.04, 0.02], [0.72, 0.34], [0.38, 0.72], [0.1, 1], [0, 1.02]].map(([a, b]) => [a * r, b * h] as [number, number]), x, y, z, THATCH, 0, n).cyl(r * 0.27, r * 0.43, h * 0.16, x, y + h * 0.76, z, WHITE, n, 1).ball(r * 0.1, x, y + h * 1.06, z, TIMBER); }
  /** Надстройка в обычае края. */
  private landStorey(x: number, z: number, w: number, y: number, h: number, stone: boolean, rise: number): this {
    const id = LAND.id, q = w / 2, e = y + h; if (id === 'lakes') this.logs(w, h, w, x, y, z); else this.box(w, h, w, x, y + h / 2, z, id === 'passes' || (stone && id !== 'sea') ? STONE : PLASTER);
    for (let i = 0; i < 4; i++) { const a = i * 1.571, X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q; if (id === 'lakes') this.carved(X, y + h * 0.5, Z, w * 0.2, h * 0.34, a); else this.arch(X, y + h * 0.28, Z, w * 0.24, h * 0.46, a, GLASS, id === 'dunes' ? 0.6 : 0); }
    if (id === 'lakes') return this.tent(x, e, z, w * 0.88, rise * 1.5, 4).onion(x, e + rise * 1.36, z, w * 0.14);
    if (id === 'passes') return this.gable(w, w, x, e, z, rise * 1.6, STONE);
    if (id === 'dunes') return this.box(w + 0.1, 0.1, w + 0.1, x, e, z, PALE).dome(x, e + 0.05, z, w * 0.4);
    if (id === 'sea') return this.box(w + 0.1, 0.06, w + 0.1, x, e, z, TERRA).tent(x, e, z, w * 0.86, rise * 0.6, 4).tip(x, e + rise * 0.58, z, 0.8);
    return this.thatch(x, e, z, w * 0.84, rise, 4 * 3);
  }
}
