import { hash2 } from '../sim/rng';
import type { Building, World } from '../sim/world';

/** Стороны света: 0 на +z, 1 на +x, 2 на −z, 3 на −x. Поворот модели равен номеру стороны, умноженному на четверть оборота. */
export const SIDES: readonly [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export const FORMS = 8, WALLS = 7;
/** Внешность дома. Выбирается один раз и не меняется, когда рядом строят или сносят. */
export interface Face { form: number; wall: number; seed: number }
export interface HousePlan extends Face {
  /** Куда смотрит фасад. */ side: number;
  /** Пристроенные соседи относительно фасада: слева, справа, сзади, спереди. */ left: boolean; right: boolean; back: boolean; front: boolean;
  /** Сколько домов в ряду. */ row: number;
}
/** Самая широкая мостовая между двумя рядами, в клетках. */
export const STREET_MAX = 4;
type Lot = { cx: number; cz: number; owner: number };

/** Как дома складываются в улицы. Только вид: на правила игры не влияет. */
export class Streets {
  version = 0; private seen = -1; private looks = new Map<number, Face>(); private plans = new Map<number, HousePlan>(); private lots: Building[] = [];
  /** Мостовая: клетка и сила от 0 до 255. */ readonly paving = new Map<number, number>();
  constructor(private w: World) {}

  sync(): boolean {
    if (this.seen === this.w.groundVersion) return false; this.seen = this.w.groundVersion; const w = this.w, all = w.buildings.filter((b) => b.type === 'house');
    for (const b of all) if (!this.looks.has(b.id)) this.looks.set(b.id, this.choose(b, all.filter((o) => this.looks.has(o.id))));
    if (this.looks.size > all.length) { const live = new Set(all.map((b) => b.id)); for (const id of this.looks.keys()) if (!live.has(id)) this.looks.delete(id); }
    this.lots = all.filter((b) => b.done); this.plans.clear(); for (const b of this.lots) this.plans.set(b.id, { ...this.looks.get(b.id)!, ...this.layout(b, this.lots) }); this.pave(); this.version++; return true;
  }
  of(b: Building): HousePlan | undefined { return this.plans.get(b.id); }
  /** Каким дом получится на этом месте: для призрака при стройке. */
  preview(cx: number, cz: number, owner: number): HousePlan { this.sync(); const me = { cx, cz, owner }, near = this.w.buildings.filter((b) => b.type === 'house' && this.looks.has(b.id)); return { ...this.choose(me, near), ...this.layout(me, [...this.lots, me]) }; }

  /** Форма и цвет зависят от места, но не повторяют соседей. */
  private choose(b: Lot, near: Building[]): Face {
    const seed = this.w.map.seed, h = (k: number) => hash2(b.cx, b.cz, seed + k); const forms = new Array<number>(FORMS).fill(0), walls = new Array<number>(WALLS).fill(0);
    for (const o of near) { const d = Math.hypot(o.cx - b.cx, o.cz - b.cz); if (d > 9) continue; const f = this.looks.get(o.id)!, k = d < 4.5 ? 10 : 1; forms[f.form] += k; walls[f.wall] += k; }
    const least = (used: number[], s: number) => { let best = 0, bv = 1e9; used.forEach((u, i) => { const v = u + hash2(i, Math.floor(h(s) * 1e6), 11) * 0.9; if (v < bv) { bv = v; best = i; } }); return best; };
    return { form: least(forms, 21), wall: least(walls, 22), seed: Math.floor(h(23) * 1e6) };
  }
  /** Сосед вплотную с этой стороны; сдвиг вдоль стены до одной клетки улицу не рвёт. */
  private beside(b: Lot, side: number, lots: readonly Lot[]): Lot | undefined {
    const [dx, dz] = SIDES[side]; let best: Lot | undefined, bd = 2; for (const o of lots) { if (o.owner !== b.owner) continue; const x = o.cx - b.cx, z = o.cz - b.cz, along = x * dx + z * dz, off = Math.abs(x * dz) + Math.abs(z * dx); if (along === 2 && off < bd) { bd = off; best = o; } } return best;
  }
  /** Ширина улицы до дома напротив или 0, если напротив никого. */
  private across(b: Lot, side: number, lots: readonly Lot[]): number {
    const [dx, dz] = SIDES[side]; let best = 0; for (const o of lots) { if (o.owner !== b.owner) continue; const x = o.cx - b.cx, z = o.cz - b.cz, gap = x * dx + z * dz - 2, off = Math.abs(x * dz) + Math.abs(z * dx); if (gap > 0 && gap <= STREET_MAX && off < 2 && (!best || gap < best)) best = gap; } return best;
  }
  private chain(b: Lot, side: number, lots: readonly Lot[]): Lot[] {
    const out = [b]; for (const s of [side, side + 2]) { let q = this.beside(b, s, lots); while (q && !out.includes(q)) { out.push(q); q = this.beside(q, s, lots); } } return out;
  }
  private layout(b: Lot, lots: readonly Lot[]): Omit<HousePlan, keyof Face> {
    const ew = this.chain(b, 1, lots), ns = this.chain(b, 0, lots), linked = SIDES.map((_, s) => !!this.beside(b, s, lots)); let side = 0; const row = Math.max(ew.length, ns.length);
    if (row > 1) {
      // весь ряд смотрит в одну сторону: туда, где напротив есть дома, иначе к зрителю
      const alongX = ew.length >= ns.length, line = alongX ? ew : ns, two = alongX ? [0, 2] : [1, 3]; const score = (s: number) => line.reduce((k, o) => k + (this.beside(o, s, lots) ? -2 : this.across(o, s, lots) ? 3 : 0), 0);
      side = score(two[1]) > score(two[0]) ? two[1] : two[0]; if (linked[side]) side = [(side + 2) % 4, 0, 1, 2, 3].find((s) => !linked[s]) ?? side;
    } else if (!this.across(b, 0, lots)) side = [2, 1, 3].find((s) => this.across(b, s, s === 2 ? lots : lots.filter((o) => this.beside(o, 0, lots) || this.beside(o, 2, lots)))) ?? 0; // одинокий дом поворачивается только к улице
    return { side, row, right: linked[(side + 1) % 4], back: linked[(side + 2) % 4], left: linked[(side + 3) % 4], front: linked[side] };
  }
  /** Мостят перед фасадами рядов и между домами, которые смотрят друг на друга. */
  private pave() {
    const w = this.w, n = w.n; this.paving.clear(); const put = (x: number, z: number, v: number) => { if (x < 1 || z < 1 || x >= n - 1 || z >= n - 1) return; const c = z * n + x; if (w.map.terrain[c]) return; const o = w.building(w.occ[c]); if (o && o.type !== 'house') return; this.paving.set(c, Math.max(v, this.paving.get(c) ?? 0)); };
    for (const b of this.lots) {
      const p = this.plans.get(b.id)!, gap = p.front ? 0 : this.across(b, p.side, this.lots.filter((o) => this.plans.get(o.id)!.side === (p.side + 2) % 4)); if (p.front || (p.row < 2 && !gap)) continue; const [dx, dz] = SIDES[p.side], wide = gap || 2;
      // дорожка чуть длиннее ряда, чтобы у крайних домов она не обрывалась у порога
      const a = p.left ? 0 : -1, e = p.right ? 1 : 2; for (let t = a; t <= e; t++) for (let k = -1; k < wide; k++) { const u = t - 0.5, v = 1.5 + k, X = b.cx + 0.5 + dx * v + dz * u, Z = b.cz + 0.5 + dz * v - dx * u; const edge = t < 0 || t > 1; if (k < 0 && edge) continue; put(Math.round(X), Math.round(Z), !gap && k === 1 ? 120 : edge ? 130 : 255); }
    }
  }
}

/** Куда притянуть новый дом: вплотную к соседу или ровно напротив через улицу. */
export function snapHouse(w: World, owner: number, fx: number, fz: number): { cx: number; cz: number } | null {
  let best: { cx: number; cz: number } | null = null, bd = 1; for (const b of w.buildings) { if (b.type !== 'house' || b.owner !== owner || Math.abs(b.cx - fx) > 6 || Math.abs(b.cz - fz) > 6) continue;
    for (const [dx, dz] of SIDES) for (const [step, reach, slip] of [[2, 0.95, 1.4], [4, 0.7, 1.2]]) { /* поперёк стены ловим строже, чтобы можно было оставить проход, вдоль щедрее, чтобы ряд выходил ровным */ const cx = b.cx + dx * step, cz = b.cz + dz * step, x = cx - fx, z = cz - fz, d = Math.hypot((x * dx + z * dz) / reach, (x * dz + z * dx) / slip); if (d < bd && w.canPlace('house', cx, cz, owner)) { bd = d; best = { cx, cz }; } } }
  return best;
}
