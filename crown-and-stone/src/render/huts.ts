// Дома разных краёв: избы, северные длинные дома, глинобитные кубики, белые приморские домики, хижины на сваях.
// Правила те же, что в houses.ts: фасад к +z, с пристроенной стороны стена и крыша доходят до границы участка.
// Дом складывается из корпусов: восемь планов общие для всех краёв, а стены, крыши и двери у каждого края свои.
import { hash2 } from '../sim/rng';
import { Assets, mergeGeos } from './assets';
import type { House } from './houses';
import { AU, BLOOM, C, DARK, GLASS, Kit, LEAF, LOG, PALE, PLASTER, THATCH, TERRA, TIMBER, WHITE } from './kit';
import { LAND, LandId } from './land';
import { STONE } from './models';
import { homeTop } from './splendor';
import type { HousePlan } from './streets';

const Q = Math.PI / 2;
/** Корпус: доли ширины дома от a до b, во сколько раз выше обычного, куда смотрит конёк, отступ фасада, слуховые окна. */
interface Mass { a: number; b: number; h: number; along: boolean; back?: number; rise?: number; dormers?: number[] }
/** Номер в списке это `form`. Соседние планы различаются очертаниями, чтобы кнопка «фасад» каждый раз заметно меняла дом. */
const PLANS: { mass: Mass[]; door: number; turret?: number }[] = [
  { mass: [{ a: 0, b: 1, h: 1, along: false }], door: 0.5 },
  { mass: [{ a: 0, b: 1, h: 0.8, along: true, dormers: [0.72] }], door: 0.32 },
  { mass: [{ a: 0, b: 0.54, h: 1.55, along: false }, { a: 0.54, b: 1, h: 0.7, along: true, back: 0.2 }], door: 0.77 },
  { mass: [{ a: 0, b: 1, h: 0.95, along: true, back: 0.24 }, { a: 0.29, b: 0.71, h: 1.05, along: false }], door: 0.5 },
  { mass: [{ a: 0, b: 1, h: 1.6, along: true, rise: 0.75 }], door: 0.7 },
  { mass: [{ a: 0, b: 0.5, h: 0.85, along: false }, { a: 0.5, b: 1, h: 1.15, along: false }], door: 0.75 },
  { mass: [{ a: 0, b: 1, h: 0.85, along: true }], door: 0.36, turret: 0.8 },
  { mass: [{ a: 0, b: 1, h: 1.15, along: true, dormers: [0.2, 0.5, 0.8] }], door: 0.5 },
];
/** Цвет дома: стены, оттенок крыши и доля цвета игрока в ней. Сверху видна прежде всего крыша, поэтому она меняется вместе со стенами. */
interface Paint { wall: C; roof: C; team: number; shut: C }
/** Оттенки крыши по номеру `wall`, общие с домами долины. */
export const ROOFS: readonly [C, number][] = [[[1, 1, 1], 1], [[0.62, 0.62, 0.62], 1], [[0.6, 0.68, 0.74], 0.515], [[0.82, 0.82, 0.82], 1], [[0.52, 0.52, 0.52], 1], [[0.78, 0.8, 0.8], 0.52], [[0.72, 0.72, 0.72], 1]];
const SHUT: C[] = [[0.28, 0.46, 0.34], [0.62, 0.24, 0.2], [0.26, 0.38, 0.55], [0.72, 0.56, 0.26], [0.2, 0.5, 0.55], [0.5, 0.32, 0.2], [0.55, 0.3, 0.5]];
const WALL: Record<Exclude<LandId, 'valley'>, C[]> = {
  lakes: [LOG, [0.9, 0.86, 0.76], [0.62, 0.27, 0.2], [0.84, 0.64, 0.32], [0.38, 0.52, 0.38], [0.42, 0.28, 0.18], [0.45, 0.55, 0.64]],
  passes: [[0.58, 0.6, 0.63], [0.9, 0.87, 0.8], [0.55, 0.3, 0.2], [0.42, 0.44, 0.49], [0.88, 0.76, 0.56], [0.44, 0.29, 0.19], [0.7, 0.78, 0.86]],
  dunes: [PLASTER, [0.86, 0.58, 0.42], [0.96, 0.95, 0.91], [0.9, 0.74, 0.46], [0.92, 0.72, 0.66], [0.72, 0.52, 0.38], [0.74, 0.84, 0.88]],
  sea: [[0.95, 0.94, 0.9], [0.95, 0.8, 0.52], [0.93, 0.7, 0.62], [0.72, 0.84, 0.92], [0.95, 0.9, 0.78], [0.86, 0.5, 0.38], [0.78, 0.88, 0.74]],
  isles: [PLASTER, [0.86, 0.56, 0.4], [0.94, 0.93, 0.88], [0.56, 0.72, 0.76], [0.93, 0.78, 0.44], [0.55, 0.36, 0.22], [0.72, 0.84, 0.62]],
};
/** Солома на островах: от свежей до выгоревшей. */
const REED: C[] = [THATCH, [0.55, 0.41, 0.26], [0.88, 0.76, 0.48], [0.68, 0.6, 0.4], [0.8, 0.56, 0.3], [0.42, 0.34, 0.25], [0.7, 0.66, 0.42]];
/** Плоские крыши в песках: чем выложена терраса. */
const TILE: C[] = [TERRA, [0.95, 0.84, 0.62], [0.36, 0.55, 0.62], [0.62, 0.3, 0.24], [0.9, 0.88, 0.82], [0.42, 0.52, 0.36], [0.85, 0.62, 0.3]];

interface Block { x0: number; x1: number; z0: number; z1: number; h: number; rise: number; along: boolean }
interface Ctx { k: Kit; lvl: number; r: (n: number) => number; p: HousePlan; c: Paint; reed: C; tile: C; row: boolean; sole: number }
/** Чем край отличается: корпус целиком, дверь, окно на стене и слуховое окно на скате. Точка y это уровень пола. */
interface Style { floor: number; h: number; rise: number; body(q: Ctx, b: Block): void; door(q: Ctx, x: number, z: number): void; pane(q: Ctx, x: number, y: number, z: number, a?: number): void; dormer(q: Ctx, x: number, y: number, z: number): void }

const mid = (b: Block) => ({ w: b.x1 - b.x0, d: b.z1 - b.z0, cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2 });
const lip = (q: Ctx, b: Block) => (q.row || b.x1 - b.x0 < 1.1 ? 0.015 : 0.1);
/** Маленький щипец с окном на скате. */
const peak = (q: Ctx, x: number, y: number, z: number, wall: C, roof: C, team: number) => { q.k.box(0.36, 0.34, 0.5, x, y + 0.1, z - 0.2, wall).gable(0.36, 0.52, x, y + 0.27, z - 0.2, 0.26, wall, false, 0.06, roof, team).box(0.18, 0.19, 0.05, x, y + 0.13, z + 0.05, GLASS); };

const STYLES: Record<Exclude<LandId, 'valley'>, Style> = {
  // изба: сруб, белые наличники, крутая тесовая крыша
  lakes: {
    floor: 0.12, h: 0.74, rise: 0.84,
    body(q, b) { const { k, c } = q, { w, d, cx, cz } = mid(b); k.box(w, q.sole + 0.16, d, cx, 0.1 - q.sole / 2, cz, STONE); if (q.row || w < 1.1) k.box(w, b.h, d, cx, 0.12 + b.h / 2, cz, c.wall); else k.logs(w - 0.1, b.h, d - 0.1, cx, 0.12, cz, c.wall); k.gable(w, d, cx, 0.1 + b.h, cz, b.rise, c.wall, b.along, lip(q, b), c.roof, c.team); if (!b.along) { const f = b.z1 + lip(q, b) + 0.03, y = 0.12 + b.h; for (const s of [-1, 1]) k.beam([cx + s * (w / 2), y, f], [cx, y + b.rise + 0.06, f], 0.06, WHITE); k.beam([cx, y + b.rise * 0.6, f + 0.01], [cx, y + b.rise + 0.16, f + 0.01], 0.06, WHITE); } },
    door({ k, lvl }, x, z) { k.box(0.28, 0.48, 0.06, x, 0.36, z + 0.01, DARK).box(0.5, 0.12, 0.22, x, 0.06, z + 0.1, TIMBER); if (lvl > 1) { for (const s of [-1, 1]) k.box(0.05, 0.62, 0.05, x + s * 0.22, 0.4, z + 0.2, WHITE); k.gable(0.5, 0.26, x, 0.7, z + 0.1, 0.22, LOG, false, 0.05); } },
    pane({ k }, x, y, z, a = 0) { k.carved(x, y, z, 0.18, 0.25, a); }, dormer(q, x, y, z) { peak(q, x, y, z, q.c.wall, q.c.roof, q.c.team); q.k.beam([x - 0.24, y + 0.26, z + 0.13], [x, y + 0.58, z + 0.13], 0.04, WHITE).beam([x + 0.24, y + 0.26, z + 0.13], [x, y + 0.58, z + 0.13], 0.04, WHITE); },
  },
  // северный дом: низкие стены, кровля почти до земли, скрещённые коньки
  passes: {
    floor: 0, h: 0.42, rise: 1.18,
    body(q, b) {
      const { k, c } = q, { w, d, cx, cz } = mid(b), o = lip(q, b), top = b.h + b.rise + 0.05; k.box(w, 0.2 + q.sole, d, cx, (0.2 - q.sole) / 2, cz, STONE).box(w, b.h - 0.2, d, cx, 0.2 + (b.h - 0.2) / 2, cz, c.wall).gable(w, d, cx, b.h, cz, b.rise, c.wall === WALL.passes[0] ? TIMBER : c.wall, b.along, o, c.roof, c.team, 0.1);
      const horns = (x: number, z: number) => { for (const s of [-1, 1]) if (b.along) k.beam([x, top - 0.12, z - s * 0.08], [x, top + 0.26, z + s * 0.16], 0.055, DARK); else k.beam([x - s * 0.08, top - 0.12, z], [x + s * 0.16, top + 0.26, z], 0.055, DARK); }; if (b.along) { if (!q.p.left || b.x0 > -0.9) horns(b.x0 - o, cz); if (!q.p.right || b.x1 < 0.9) horns(b.x1 + o, cz); } else { horns(cx, b.z1 + o); horns(cx, b.z0 - o); }
      if (!b.along && b.rise > 0.6) { k.arch(cx, b.h + b.rise * 0.34, b.z1 + 0.02, 0.16, 0.3, 0, GLASS, 0.4); k.box(w * 0.7, 0.05, 0.05, cx, b.h + b.rise * 0.27, b.z1 + 0.01, DARK); }
    },
    door({ k, lvl, c }, x, z) { k.box(0.5, 0.58, 0.4, x, 0.29, z - 0.06, TIMBER).gable(0.5, 0.44, x, 0.56, z - 0.04, 0.46, TIMBER, false, 0.05, c.roof, c.team).arch(x, 0.02, z + 0.15, 0.27, 0.5, 0, DARK, 0.4); if (lvl > 2) k.lantern(x + 0.42, z + 0.12, 0.62).ball(0.06, x, 1.1, z + 0.18, AU); },
    pane({ k }, x, y, z, a = 0) { k.arch(x, y - 0.12, z, 0.14, 0.25, a, GLASS, 0.4); }, dormer(q, x, y, z) { peak(q, x, y, z, TIMBER, q.c.roof, q.c.team); },
  },
  // глинобитный дом: плоские крыши уступами, купола, навесы цвета игрока
  dunes: {
    floor: 0, h: 0.86, rise: 0,
    body(q, b) {
      const { k, c } = q, { w, d, cx, cz } = mid(b), roof = (x: number, y: number, z: number, a: number, e: number) => { for (const s of [-1, 1]) k.box(a, 0.14, 0.07, x, y + 0.05, z + s * (e / 2 - 0.035), c.wall).box(0.07, 0.14, e, x + s * (a / 2 - 0.035), y + 0.05, z, c.wall); k.box(a - 0.1, 0.03, e - 0.1, x, y + 0.01, z, q.tile); }; k.box(w, b.h + q.sole, d, cx, (b.h - q.sole) / 2, cz, c.wall); roof(cx, b.h, cz, w, d);
      if (!b.along) { const m = Math.min(w, d) * 0.62; k.box(m, 0.26, m, cx, b.h + 0.13, cz - 0.08, c.wall).dome(cx, b.h + 0.26, cz - 0.08, m * 0.45, c.roof, c.team); } for (let i = 0, n = Math.round(w / 0.3); i < n; i++) k.cyl(0.028, 0.028, 0.16, 0, 0, 0, TIMBER, 5).L[k.L.length - 1].rotateX(Q).translate(b.x0 + (w * (i + 0.5)) / n, b.h - 0.14, b.z1 + 0.05);
    },
    door({ k, c }, x, z) { k.arch(x, 0, z + 0.01, 0.3, 0.56, 0, DARK, 0.5).beam([x - 0.26, 0.64, z + 0.26], [x + 0.26, 0.64, z + 0.26], 0.03, TIMBER); k.L.push(new Kit(null as unknown as Assets, 1).box(0.56, 0.03, 0.34, 0, 0, 0, c.roof, c.team).L[0].rotateX(0.35).translate(x, 0.68, z + 0.14)); },
    pane({ k }, x, y, z, a = 0) { k.arch(x, y - 0.15, z, 0.17, 0.3, a, GLASS, 0.5); },
    // вместо слухового окна навес на столбах
    dormer({ k, c }, x, y, z) { for (const s of [-1, 1]) for (const e of [0, -0.4]) k.box(0.035, 0.42, 0.035, x + s * 0.19, y + 0.2, z + e, TIMBER); k.box(0.46, 0.035, 0.5, x, y + 0.42, z - 0.2, c.roof, c.team).box(0.3, 0.06, 0.2, x, y + 0.05, z - 0.2, BLOOM[0]); },
  },
  // приморский дом: крашеные стены, черепица с широким свесом, арки и ставни
  sea: {
    floor: 0, h: 0.82, rise: 0.42,
    body(q, b) { const { k, c } = q, { w, d, cx, cz } = mid(b); k.box(w, b.h + q.sole, d, cx, (b.h - q.sole) / 2, cz, c.wall).box(w, 0.14, d + 0.04, cx, 0.05, cz, STONE).box(w, 0.05, d + 0.08, cx, b.h, cz, TERRA).gable(w, d, cx, b.h, cz, b.rise, c.wall, b.along, lip(q, b), c.roof, c.team); if (!b.along) k.cyl(0.08, 0.08, 0.05, 0, 0, 0, GLASS, 10).L[k.L.length - 1].rotateX(Q).translate(cx, b.h + b.rise * 0.42, b.z1 + 0.01); },
    door({ k, c, lvl }, x, z) { k.arch(x, 0, z + 0.01, 0.44, 0.64, 0, PALE).arch(x, 0, z + 0.03, 0.32, 0.56, 0, DARK); if (lvl > 1) for (const s of [-1, 1]) k.ball(0.09, x + s * 0.3, 0.12, z + 0.1, LEAF).ball(0.05, x + s * 0.3, 0.22, z + 0.1, c.shut); },
    pane({ k, c }, x, y, z, a = 0) { if (a) { k.box(0.05, 0.26, 0.17, x, y, z, GLASS); return; } k.box(0.17, 0.27, 0.05, x, y, z, GLASS); for (const s of [-1, 1]) k.box(0.08, 0.29, 0.05, x + s * 0.135, y, z + 0.02, c.shut); if (y > 0.8) { k.box(0.42, 0.04, 0.14, x, y - 0.18, z + 0.07, STONE); for (let i = 0; i < 3; i++) k.ball(0.05, x - 0.12 + i * 0.12, y - 0.13, z + 0.1, i % 2 ? BLOOM[1] : LEAF); } },
    dormer(q, x, y, z) { peak(q, x, y - 0.06, z, q.c.wall, q.c.roof, q.c.team); },
  },
  // хижина на сваях: помост, крашеные стены, высокая соломенная крыша
  isles: {
    floor: 0.33, h: 0.6, rise: 0.8,
    body(q, b) {
      const { k, c, reed } = q, { w, d, cx, cz } = mid(b), y = 0.33, o = q.row ? 0.03 : 0.14, top = y + b.h + b.rise; for (const x of [b.x0 + 0.1, b.x1 - 0.1]) for (const z of [b.z0 + 0.1, b.z1 - 0.06]) k.cyl(0.05, 0.055, y + q.sole, x, (y - q.sole) / 2, z, TIMBER, 6); k.box(w, 0.07, d + 0.16, cx, 0.3, cz + 0.08, TIMBER);
      const hw = w - 0.1, hd = d - 0.2, hz = cz - 0.06; if (!q.row && !b.along && w > 1.1) { k.cyl(hd * 0.54, hd * 0.54, b.h, cx, y + b.h / 2, hz, c.wall, 12).lathe([[1, -0.06], [1.04, 0.02], [0.72, 0.34], [0.38, 0.72], [0.1, 1], [0, 1.02]].map(([a, e]) => [a * hd * 0.86, e * b.rise * 1.3] as [number, number]), cx, y + b.h, hz, reed, 0, 12).cyl(hd * 0.23, hd * 0.37, b.rise * 0.21, cx, y + b.h + b.rise * 0.99, hz, c.roof, 12, c.team); return; }
      k.box(hw, b.h, hd, cx, y + b.h / 2, hz, c.wall).gable(hw, hd, cx, y + b.h, hz, b.rise, c.wall, b.along, o, reed, 0, 0.12); if (b.along) k.box(hw + o * 2, 0.08, 0.2, cx, top + 0.12, hz, c.roof, c.team); else k.box(0.2, 0.08, hd + o * 2, cx, top + 0.12, hz, c.roof, c.team);
    },
    door({ k, c }, x, z) { const f = z - 0.16; k.arch(x, 0.36, f + 0.01, 0.28, 0.48, 0, DARK).box(0.5, 0.035, 0.26, x, 0.9, f + 0.1, c.roof, c.team); for (let i = 0; i < 3; i++) k.box(0.34, 0.035, 0.09, x, 0.06 + i * 0.09, z + 0.28 - i * 0.08, TIMBER); },
    pane({ k }, x, y, z, a = 0) { k.box(a ? 0.05 : 0.18, 0.2, a ? 0.18 : 0.05, x - Math.sign(a) * 0.05, y, a ? z : z - 0.16, GLASS); }, dormer(q, x, y, z) { peak(q, x, y, z, q.c.wall, q.reed, 0); },
  },
};

/** Дом в обычае нынешнего края. */
export function hutGeo(p: HousePlan, lvl: number): House {
  const r = (n: number) => hash2(p.seed, n, 6), E = 0.995, id = LAND.id as Exclude<LandId, 'valley'>, st = STYLES[id], hw = 0.78 + r(20) * 0.1, x0 = p.left ? -E : -hw, x1 = p.right ? E : hw, z0 = p.back ? -E : -0.74, z1 = p.front ? E : 0.66 + r(21) * 0.06, w = x1 - x0, k = new Kit(null as unknown as Assets, lvl), [roof, team] = ROOFS[p.wall];
  const q: Ctx = { k, lvl, r, p, c: { wall: WALL[id][p.wall], roof, team, shut: SHUT[p.wall] }, reed: REED[p.wall], tile: TILE[p.wall], row: p.left || p.right, sole: p.row ? 0.6 : 0.05 }, plan = PLANS[p.form], flip = r(3) > 0.5, at = (t: number) => x0 + w * (flip ? 1 - t : t), H = st.h * (0.96 + r(1) * 0.1) + (lvl - 1) * 0.1;
  const blocks = plan.mass.map((m): Block => { const a = at(m.a), b = at(m.b); return { x0: Math.min(a, b), x1: Math.max(a, b), z0, z1: z1 - (m.back ?? 0), h: H * m.h, rise: st.rise * (m.rise ?? 1) * (m.along || m.b - m.a > 0.6 ? 1 : 0.82), along: m.along }; }), peakOf = (b: Block) => st.floor + b.h + (id === 'dunes' && !b.along ? 0.3 + (Math.min(b.x1 - b.x0, b.z1 - b.z0) * 0.62 * 0.45) * 1.9 : b.rise), ground = (x: number) => blocks.reduce((best, b) => (x > b.x0 - 0.01 && x < b.x1 + 0.01 && b.z1 > best.z1 ? b : best), { z1: -9 } as Block);
  plan.mass.forEach((m, i) => {
    const b = blocks[i], y0 = st.floor, d = b.z1 - b.z0, cz = (b.z0 + b.z1) / 2; st.body(q, b); for (const t of m.dormers ?? []) st.dormer(q, at(t), id === 'dunes' ? b.h : y0 + b.h + b.rise * 0.2, id === 'dunes' ? b.z1 - 0.14 : cz + d * 0.34);
    // такие же окна на заднем скате: ряд часто стоит к зрителю спиной
    if (id !== 'dunes') for (const t of m.dormers ?? []) { const o = new Kit(null as unknown as Assets, lvl); st.dormer({ ...q, k: o }, 0, y0 + b.h + b.rise * 0.2, d * 0.34); k.add(o, at(t), cz, Math.PI); }
    // окна по этажам; у двери окна нет
    const n = Math.max(1, Math.round((b.x1 - b.x0) / 0.62)), floors = Math.max(1, Math.floor((b.h + 0.12) / 0.5)); if (b.h > 0.34) for (let f = 0; f < floors; f++) for (let j = 0; j < n; j++) { const x = b.x0 + ((b.x1 - b.x0) * (j + 0.5)) / n; if (ground(x) !== b || (!f && Math.abs(x - at(plan.door)) < 0.34)) continue; st.pane(q, x, y0 + (b.h * (f + 0.55)) / floors, b.z1 + 0.01); }
    if (!p.right && b.x1 > x1 - 0.01 && b.h > 0.34) st.pane(q, b.x1, y0 + b.h * 0.55, cz, Q); if (!p.left && b.x0 < x0 + 0.01 && b.h > 0.34) st.pane(q, b.x0, y0 + b.h * 0.55, cz, -Q);
  });
  if (!p.front) st.door(q, at(plan.door), ground(at(plan.door)).z1);
  const high = blocks.reduce((a, b) => (peakOf(b) > peakOf(a) ? b : a)); if (plan.turret !== undefined) { const x = at(plan.turret), s = 0.5; k.storey(x, z1 - s / 2 - 0.04, s, st.floor + H * 0.4, H * 0.85 + st.rise * 0.7, false, 0.5); }
  const hx = (high.x0 + high.x1) / 2, hz = (high.z0 + high.z1) / 2, top = peakOf(high), X = high.along ? high.x0 + (high.x1 - high.x0) * 0.24 : hx + (high.x1 - high.x0) * 0.2, Z = hz - (high.z1 - high.z0) * 0.16, cap = id === 'isles' || id === 'dunes' ? st.floor + high.h : top; if (id !== 'isles') k.box(0.2, 0.62, 0.2, X, cap - 0.1, Z, id === 'lakes' ? WHITE : id === 'passes' ? STONE : q.c.wall).box(0.26, 0.06, 0.26, X, cap + 0.22, Z, id === 'passes' ? PALE : TERRA);
  if (lvl > 1 && !p.front) k.pennant(x0 + 0.14, id === 'passes' ? 0.72 : 1.0, ground(x0 + 0.14).z1 + 0.06, 0.55); if (lvl > 2 && !plan.turret) { const y = id === 'dunes' && !high.along ? 0 : top; if (id === 'lakes' && lvl < 4) k.onion(hx, top, hz, 0.13); else if (id === 'isles') k.flag(hx + 0.24, st.floor + high.h + 0.45, hz, 0.7); else if (y && lvl < 4) k.tip(hx, y, hz, 1); }
  if (lvl > 3) homeTop(k, lvl, x0, x1, z1, z0, hx, id === 'dunes' && !high.along ? high.z1 - 0.2 : hz, id === 'dunes' && !high.along ? high.h : top, !p.front);
  return { geo: mergeGeos(k.L), smoke: [X, (id === 'isles' ? top : cap) + 0.3, Z] };
}
