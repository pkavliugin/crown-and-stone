// Расчистка леса под стройку: игрок обводит деревья, крестьяне сводят их под корень. Числа правятся здесь.
import type { Order, ResNode, Unit, World } from './world';

/** Во сколько раз быстрее обычной рубки, какая доля дерева попадает на склад, сколько рук у одного ствола, наибольшая сторона участка в клетках. */
export const CLEAR = { speed: 4, keep: 0.2, crew: 3, side: 30 };
export type Clearing = Extract<Order, { t: 'clear' }>;
export interface Spot { x: number; z: number }

/** Участок между двумя клетками. Одно нажатие берёт пятачок вокруг клетки. */
export function plot(a: Spot, b: Spot): { x0: number; z0: number; x1: number; z1: number } {
  if (a.x === b.x && a.z === b.z) return { x0: a.x - 2, z0: a.z - 2, x1: a.x + 2, z1: a.z + 2 }; const far = (p: number, q: number) => p + Math.max(1 - CLEAR.side, Math.min(CLEAR.side - 1, q - p)), x = far(a.x, b.x), z = far(a.z, b.z);
  return { x0: Math.min(a.x, x), z0: Math.min(a.z, z), x1: Math.max(a.x, x), z1: Math.max(a.z, z) };
}
/** Разведанные деревья на участке. */
export const treesIn = (w: World, owner: number, a: Spot, b: Spot): ResNode[] => { const r = plot(a, b); return w.nodes.filter((q) => q.type === 'tree' && q.cx >= r.x0 && q.cx <= r.x1 && q.cz >= r.z0 && q.cz <= r.z1 && (owner !== 0 || !!w.players[0].ai || w.isExplored(q.x, q.z))); };
export const isMarked = (q: ResNode, owner: number) => !q.dead && q.fell === owner + 1;
export const marked = (w: World, owner: number) => w.nodes.filter((q) => isMarked(q, owner));
/** Отметить деревья и послать крестьян. После работы они вернутся к прежнему делу. */
export function clearWith(w: World, owner: number, us: Unit[], trees: readonly ResNode[], queue = false) { for (const q of trees) q.fell = owner + 1; for (const u of us) w.give(u, { t: 'clear', id: 0, skip: [], back: backOf(w, u) }, queue); }
/** Снять все отметки. Крестьяне вернутся к прежнему делу сами. */
export function unmark(w: World, owner: number) { const l = marked(w, owner); for (const q of l) q.fell = 0; return l.length; }
/** К чему крестьянин вернётся после расчистки. */
export function backOf(w: World, u: Unit): Order | null { const o = u.armed ? u.job : u.order; return !o ? null : o.t === 'clear' ? o.back : o.t === 'gather' || o.t === 'build' ? o : o.t === 'return' && w.byId.has(u.lastNode) ? { t: 'gather', id: u.lastNode } : null; }
/** Сколько крестьян уже занято этим деревом. */
export const crewOf = (w: World, q: ResNode, not?: Unit) => { let k = 0; for (const u of w.units) if (u !== not && u.order?.t === 'clear' && u.order.id === q.id) k++; return k; };
/** Деревья под будущим зданием. */
export const inTheWay = (w: World, cx: number, cz: number, size: number) => { for (let z = cz; z < cz + size; z++) for (let x = cx; x < cx + size; x++) { const e = x >= 0 && z >= 0 && x < w.n && z < w.n ? w.byId.get(w.occ[z * w.n + x]) : undefined; if (e?.kind === 'node' && e.type === 'tree') return true; } return false; };
