import { BUILDINGS, BuildingId, PEACE_IDS } from '../sim/defs';
import { hash2 } from '../sim/rng';
import { HOMES, cosy, roadSides } from '../sim/roads';
import type { Building, World } from '../sim/world';

/** Стороны света: 0 на +z, 1 на +x, 2 на −z, 3 на −x. Поворот модели равен номеру стороны, умноженному на четверть оборота. */
export const SIDES: readonly [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export const FORMS = 8, WALLS = 7;
/** Здания, которые срастаются с соседом стена к стене. */
const SOLID = new Set<BuildingId>(['house', 'manor', 'shop', 'market', 'tavern', 'church', 'granary', 'blacksmith', 'barracks', 'archery', 'workshop', 'academy', 'school', 'townhall', 'lumbermill', 'windmill']);
/** Дворы, памятники и вышки: стоят в ряду и смотрят на улицу, но общей стены у них нет. */
const YARD = new Set<BuildingId>(['mine', 'stables', 'kennel', 'nomads', 'outpost', 'fountain', 'masters', 'column', 'park', 'well', ...PEACE_IDS]);
const MONUMENT = new Set<BuildingId>(['fountain', 'masters', 'column', 'ploughman', 'wayfarer', 'obelisk', 'clocktower', 'glasshouse', 'fairground']);
/** Постройки с жилым фасадом: у каждой своя форма и свой цвет стен. */
export const FACED = (t: BuildingId) => HOMES.has(t) || t === 'shop';
/** Может ли здание стоять в улице. Замок, порт, поля и укрепления остаются сами по себе. */
export const joins = (t: BuildingId) => SOLID.has(t) || YARD.has(t);

/** Внешность дома. Выбирается один раз и не меняется, когда рядом строят или сносят. */
export interface Face { form: number; wall: number; seed: number }
export interface LotPlan {
  /** Куда смотрит фасад. */ side: number;
  /** Пристроенные соседи относительно фасада: слева, справа, сзади, спереди. */ left: boolean; right: boolean; back: boolean; front: boolean;
  /** Где вдоль боковой стены стоит сосед: середина общей части, считая от центра здания к фасаду. */ leftAt: number; rightAt: number;
  /** Сколько зданий в ряду. */ row: number;
}
export type HousePlan = LotPlan & Face;
/** Самая широкая мостовая между двумя рядами, в клетках. */
export const STREET_MAX = 4;
/** Участок: центр, размер, владелец. */
interface Lot { type: BuildingId; x: number; z: number; size: number; owner: number }
/** Фонарь или деревце в кадке у края мостовой. */
export interface Prop { x: number; z: number; r: number; tree: boolean }

/** Как здания складываются в улицы и кварталы. Только вид: на правила игры не влияет. */
export class Streets {
  version = 0; private seen = -1; private key = ''; private looks = new Map<number, Face>(); private plans = new Map<number, LotPlan>(); private lots: Building[] = [];
  /** Мостовая: клетка и сила от 0 до 255. */ readonly paving = new Map<number, number>(); readonly props: Prop[] = [];
  constructor(private w: World) {}

  sync(): boolean {
    if (this.seen === this.w.groundVersion) return false; this.seen = this.w.groundVersion; const w = this.w;
    // срубленное дерево тоже меняет землю, но улицы от этого не меняются
    let key = ''; for (const b of w.buildings) key += b.id + (b.done ? '+' : '-') + (b.face ? `${b.face.form},${b.face.wall}` : '') + (b.cozy && cosy(b.cozy) ? 'c' : ''); key += 'r' + w.roadVersion; if (key === this.key) return false; this.key = key;
    const homes = w.buildings.filter((b) => FACED(b.type)); for (const b of homes) if (!this.looks.has(b.id)) this.looks.set(b.id, this.choose(b, homes.filter((o) => this.looks.has(o.id))));
    if (this.looks.size > homes.length) { const live = new Set(homes.map((b) => b.id)); for (const id of this.looks.keys()) if (!live.has(id)) this.looks.delete(id); }
    this.lots = w.buildings.filter((b) => b.done && joins(b.type)); this.plans.clear(); for (const b of this.lots) this.plans.set(b.id, this.layout(b, this.lots)); this.pave(); this.version++; return true;
  }
  of(b: Building): LotPlan | undefined { return this.plans.get(b.id); }
  house(b: Building): HousePlan | undefined { const p = this.plans.get(b.id), f = this.looks.get(b.id); return p && f && { ...p, ...f, form: b.face?.form ?? f.form, wall: b.face?.wall ?? f.wall }; }
  /** Каким здание получится на этом месте: для призрака при стройке. */
  preview(type: BuildingId, cx: number, cz: number, owner: number): HousePlan { this.sync(); const size = BUILDINGS[type].size, me = { type, x: cx + size / 2, z: cz + size / 2, size, owner }; return { ...this.choose(me, this.w.buildings.filter((b) => this.looks.has(b.id))), ...this.layout(me, [...this.lots, me]) }; }

  /** Форма и цвет зависят от места, но не повторяют соседей. */
  private choose(b: Lot, near: Building[]): Face {
    const seed = this.w.map.seed, h = (k: number) => hash2(b.x, b.z, seed + k); const forms = new Array<number>(FORMS).fill(0), walls = new Array<number>(WALLS).fill(0);
    for (const o of near) { const d = Math.hypot(o.x - b.x, o.z - b.z); if (d > 9) continue; const f = this.looks.get(o.id)!, k = d < 4.5 ? 10 : 1; forms[f.form] += k; walls[f.wall] += k; }
    const least = (used: number[], s: number) => { let best = 0, bv = 1e9; used.forEach((u, i) => { const v = u + hash2(i, Math.floor(h(s) * 1e6), 11) * 0.9; if (v < bv) { bv = v; best = i; } }); return best; };
    return { form: least(forms, 21), wall: least(walls, 22), seed: Math.floor(h(23) * 1e6) };
  }
  /** Соседи вплотную с этой стороны; общей должна быть хотя бы клетка стены. */
  private beside(b: Lot, side: number, lots: readonly Lot[]): Lot[] {
    const [dx, dz] = SIDES[side]; return lots.filter((o) => { if (o.owner !== b.owner) return false; const x = o.x - b.x, z = o.z - b.z, half = (o.size + b.size) / 2; return x * dx + z * dz === half && half - Math.abs(x * dz + z * dx) >= 1; });
  }
  /** Ширина улицы до здания напротив или 0, если напротив никого. */
  private across(b: Lot, side: number, lots: readonly Lot[]): number {
    const [dx, dz] = SIDES[side]; let best = 0; for (const o of lots) { if (o.owner !== b.owner) continue; const x = o.x - b.x, z = o.z - b.z, half = (o.size + b.size) / 2, gap = x * dx + z * dz - half; if (gap > 0 && gap <= STREET_MAX && Math.abs(x * dz + z * dx) < half && (!best || gap < best)) best = gap; } return best;
  }
  private chain(b: Lot, side: number, lots: readonly Lot[]): Lot[] {
    const out = new Set([b]); for (const s of [side, side + 2]) { const todo = [b]; while (todo.length) for (const q of this.beside(todo.pop()!, s, lots)) if (!out.has(q)) { out.add(q); todo.push(q); } } return [...out];
  }
  private layout(b: Lot, lots: readonly Lot[]): LotPlan {
    const near = SIDES.map((_, s) => this.beside(b, s, lots)), linked = near.map((l) => l.length > 0), ew = this.chain(b, 1, lots), ns = this.chain(b, 0, lots); let side = 0; const row = Math.max(ew.length, ns.length);
    const road = roadSides(this.w, { cx: b.x - b.size / 2, cz: b.z - b.size / 2, size: b.size, owner: b.owner });
    if (row > 1) {
      // весь ряд смотрит в одну сторону: туда, где напротив есть здания, иначе к зрителю
      const alongX = ew.length >= ns.length, line = alongX ? ew : ns, two = alongX ? [0, 2] : [1, 3]; const score = (s: number) => line.reduce((k, o) => k + (this.beside(o, s, lots).length ? -2 : this.across(o, s, lots) ? 3 : 0) + (roadSides(this.w, { cx: o.x - o.size / 2, cz: o.z - o.size / 2, size: o.size, owner: o.owner })[s] ? 4 : 0), 0);
      side = score(two[1]) > score(two[0]) ? two[1] : two[0]; if (linked[side]) side = [(side + 2) % 4, 0, 1, 2, 3].find((s) => !linked[s]) ?? side;
    } else if (road.some((k) => k > 0)) side = road.indexOf(Math.max(...road)); // к дороге встают лицом
    else {
      // одиночное здание поворачивается только к улице; дома встают лицом и друг к другу
      const rows = (s: number) => lots.filter((o) => o !== b && (this.beside(o, (s + 1) % 4, lots).length || this.beside(o, (s + 3) % 4, lots).length)); side = [0, 2, 1, 3].find((s) => this.across(b, s, b.type === 'house' && s % 2 === 0 ? lots.filter((o) => o.type === 'house') : rows(s))) ?? 0;
    }
    const wall = (s: number) => (SOLID.has(b.type) ? near[s % 4].filter((o) => SOLID.has(o.type)) : []); const [dx, dz] = SIDES[side];
    const at = (l: Lot[]) => { if (!l.length) return 0; const o = l[0], c = (o.x - b.x) * dx + (o.z - b.z) * dz, lo = Math.max(-b.size, 2 * c - o.size) / 2, hi = Math.min(b.size, 2 * c + o.size) / 2; return (lo + hi) / 2; };
    const R = wall(side + 1), L = wall(side + 3); return { side, row, right: R.length > 0, back: wall(side + 2).length > 0, left: L.length > 0, front: wall(side).length > 0, leftAt: at(L), rightAt: at(R) };
  }
  /** Мостят перед фасадами рядов, между зданиями, которые смотрят друг на друга, дворы больших зданий и площади у памятников. */
  private pave() {
    const w = this.w, n = w.n, pv = this.paving; pv.clear(); this.props.length = 0; const lots = new Map(this.lots.map((b) => [b.id, b]));
    const put = (x: number, z: number, v: number) => { x = Math.floor(x); z = Math.floor(z); if (x < 1 || z < 1 || x >= n - 1 || z >= n - 1) return; const c = z * n + x; if (w.map.terrain[c]) return; const o = w.building(w.occ[c]); if (o ? !lots.has(o.id) : w.occ[c]) return; pv.set(c, Math.max(v, pv.get(c) ?? 0)); };
    for (const b of this.lots) {
      const p = this.plans.get(b.id)!, h = b.size / 2, [dx, dz] = SIDES[p.side]; if (MONUMENT.has(b.type) && [0, 1, 2, 3].some((s) => this.beside(b, s, this.lots).length || this.across(b, s, this.lots))) for (let j = -h - 0.5; j <= h + 0.5; j++) for (let i = -h - 0.5; i <= h + 0.5; i++) put(b.x + i, b.z + j, 230);
      const gap = p.front ? 0 : this.across(b, p.side, this.lots.filter((o) => this.plans.get(o.id)!.side === (p.side + 2) % 4)); const paved = roadSides(w, b)[p.side] > 0; if (b.cozy && cosy(b.cozy) && !p.front) { const [x, z] = [b.x + dx * (h + 0.1) + dz * (h - 0.25), b.z + dz * (h + 0.1) - dx * (h - 0.25)]; this.props.push({ x, z, r: hash2(b.cx, b.cz, 72) * 6.28, tree: true }); } if (paved || p.front || (p.row < 2 && !gap)) { if (paved && b.size > 2 && SOLID.has(b.type) && b.type !== 'manor') for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) put(b.cx + i, b.cz + j, 230); continue; } const wide = gap || 2;
      // дорожка чуть длиннее ряда, чтобы у крайних зданий она не обрывалась у порога
      const spot = (u: number, v: number): [number, number] => [b.x + dx * v + dz * u, b.z + dz * v - dx * u]; for (let t = p.left ? 0 : -1; t < b.size + (p.right ? 0 : 1); t++) for (let k = -1; k < wide; k++) { const edge = t < 0 || t >= b.size; if (k < 0 && edge) continue; put(...spot(t + 0.5 - h, h + 0.5 + k), !gap && k === 1 ? 120 : edge ? 130 : 255); }
      if (b.size > 2 && b.type !== 'manor') for (let j = 0; j < b.size; j++) for (let i = 0; i < b.size; i++) put(b.cx + i, b.cz + j, 230);
      // фонари и кадки на стыках фасадов
      const [x, z] = spot(-h, h + 0.12), c = Math.floor(z) * n + Math.floor(x), k = hash2(b.cx, b.cz, 71); if (pv.has(c) && (b.size > 2 || k > 0.45)) this.props.push({ x, z, r: k * 6.28, tree: k > 0.72 });
    }
    // дороги игрока: сплошная мостовая, по кромке фонари и деревца через равные промежутки
    if (w.roadCount) for (let c = 0; c < w.roads.length; c++) { if (!w.roads[c]) continue; pv.set(c, 255); const x = c % n, z = (c / n) | 0;
      for (const [ex, ez] of SIDES) { const e = c + ez * n + ex, along = ex ? z : x; if (w.roads[e] || w.occ[e] || w.map.terrain[e] || along % 4) continue; this.props.push({ x: x + 0.5 + ex * 0.62, z: z + 0.5 + ez * 0.62, r: hash2(x, z, 73) * 6.28, tree: along % 8 === 4 }); } }
    // углы и просветы между мостовыми закрываются сами: так получаются перекрёстки и площади
    for (let pass = 0; pass < 2; pass++) { const add: number[] = [], seen = new Set<number>(); for (const c of pv.keys()) for (const q of [c - 1, c + 1, c - n, c + n]) { if (seen.has(q) || pv.has(q)) continue; seen.add(q); if (!w.occ[q] && [q - 1, q + 1, q - n, q + n].filter((e) => (pv.get(e) ?? 0) > 125).length > 2) add.push(q); } for (const q of add) put(q % n, Math.floor(q / n), 200); }
  }
}

/** Куда притянуть новое здание: вплотную к соседу, вровень с его фасадом или задней стеной, либо напротив через улицу. */
export function snapLot(w: World, type: BuildingId, owner: number, fx: number, fz: number): { cx: number; cz: number } | null {
  if (!joins(type)) return null; const s = BUILDINGS[type].size; let best: { cx: number; cz: number } | null = null, bd = 1;
  for (const b of w.buildings) { if (!joins(b.type) || b.owner !== owner || Math.abs(b.cx - fx) > 9 || Math.abs(b.cz - fz) > 9) continue;
    const edge = b.size - s, slide = [...new Set([0, edge, Math.round(edge / 2)])];
    // поперёк стены ловим строже, чтобы можно было оставить проход, вдоль щедрее, чтобы ряд выходил ровным
    for (const [dx, dz] of SIDES) for (const [gap, reach, slip] of [[0, 0.95, 1.4], [2, 0.7, 1.2]]) for (const o of gap ? slide : slide.slice(0, edge ? 2 : 1)) { const far = (d: number) => (d > 0 ? b.size + gap : -s - gap), cx = b.cx + (dx ? far(dx) : o), cz = b.cz + (dz ? far(dz) : o), x = cx - fx, z = cz - fz, d = Math.hypot((x * dx + z * dz) / reach, (x * dz + z * dx) / slip); if (d < bd && w.canPlace(type, cx, cz, owner)) { bd = d; best = { cx, cz }; } } }
  return best;
}
