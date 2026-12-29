// Сколько ресурсов лежит в каждом месте. Свой генератор: запасы не сдвигают расстановку карты.
import { NODES, NodeId } from './defs';
import type { MapNode } from './maps';
import { Rng } from './rng';

/** Запас залежей у замка: у всех игроков поровну, но внутри тройки жилы разные. */
export const HOME = { gold: 4500, stone: 4200 };
const SHARE = [1.2, 0.8, 1];
/** Залежи вдали от замков, на одну жилу: доля случаев, от и до. Меньше 900 не бывает. */
const LODES = [{ p: 0.25, a: 900, b: 1200 }, { p: 0.45, a: 1400, b: 2100 }, { p: 0.3, a: 2500, b: 3600 }];
/** Начиная с какого запаса жила богатая и до какого скудная. */
export const RICH = 2400, POOR = 1250;
const FOOD = { berries: [220, 480], fish: [250, 600] }, WOOD = [100, 160];
const round = (v: number, k: number) => Math.round(v / k) * k;
const isLode = (t: NodeId): t is 'gold' | 'stone' => t === 'gold' || t === 'stone';

export class Stock {
  private rng: Rng;
  constructor(seed: number) { this.rng = new Rng(seed ^ 0x90d5); }
  /** Одно месторождение: home у замка, wild вдали, prize спорное богатство в центре карты. */
  fill(list: MapNode[], role: 'home' | 'wild' | 'prize') {
    const type = list[0]?.type; if (!type) return;
    if (type === 'berries') { const v = role === 'home' ? NODES.berries.amount : round(this.rng.range(FOOD.berries[0], FOOD.berries[1]), 10); for (const q of list) q.amount = v; return; }
    if (!isLode(type)) return;
    if (role === 'home') { const sum = list.reduce((s, _, i) => s + SHARE[i % 3], 0); list.forEach((q, i) => { q.amount = round((HOME[type] * SHARE[i % 3]) / sum, 10); }); return; }
    let r = this.rng.next(), t = LODES[LODES.length - 1]; if (role === 'wild') for (const l of LODES) { if (r < l.p) { t = l; break; } r -= l.p; }
    for (const q of list) q.amount = round(this.rng.range(t.a, t.b), 50);
  }
  /** Деревья и рыба: у каждого места свой запас. */
  rest(nodes: MapNode[]) {
    for (const q of nodes) if (q.type === 'tree') q.amount = round(WOOD[0] + (WOOD[1] - WOOD[0]) * q.v, 10); else if (q.type === 'fish') q.amount = round(this.rng.range(FOOD.fish[0], FOOD.fish[1]), 10);
  }
}

/** Имя места с учётом запаса. */
export function lodeName(t: NodeId, max: number) {
  if (!isLode(t) || (max < RICH && max > POOR)) return NODES[t].name; const rich = max >= RICH;
  return t === 'gold' ? (rich ? 'Богатая золотая жила' : 'Скудная золотая жила') : rich ? 'Богатые залежи камня' : 'Скудные залежи камня';
}
/** Во сколько раз жила крупнее обычной на вид. */
export const lodeSize = (max: number) => 0.85 + 0.4 * Math.min(1, Math.max(0, (max - 900) / 2700));
