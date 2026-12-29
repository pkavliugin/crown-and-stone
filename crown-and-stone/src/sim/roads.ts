// Дороги, уют домов и лавки. Числа правятся здесь.
import { BuildingId, isPlot } from './defs';
import type { Building, World } from './world';

/** Под этим именем дороги открываются в миссиях кампании (список allow). */
export const ROAD_ID = 'road';
/** Камня за клетку; во сколько раз быстрее ходят по мостовой; как далеко от своих зданий её можно вести. */
export const ROAD = { stone: 1, speed: 1.3, near: 12 };
/** Уют: на каком расстоянии от дома считаются зелень и всё нужное; сколько мест добавляет уютный дом; наибольшая прибавка к настроению. */
export const COZY = { near: 9, across: 4, pop: 2, mood: 10 };
/** Лавка получает по монете с каждых двух домов, для которых она ближайшая. */
export const SHOP = { near: 9, homes: 2, max: 4 };

export const HOMES = new Set<BuildingId>(['house', 'manor']);
const GREEN = new Set<BuildingId>(['park', 'orchard', 'fountain', 'masters', 'column', 'ploughman', 'wayfarer', 'obelisk', 'glasshouse']), LIFE = new Set<BuildingId>(['well', 'market', 'tavern', 'church', 'shop', 'bathhouse', 'theatre']);
export interface Comfort { street: boolean; green: boolean; life: boolean }
export const cosy = (c: Comfort) => c.street && c.green && c.life;

export const hasRoad = (w: World, c: number, owner: number) => w.roads[c] === owner + 1;
/** Можно ли замостить клетку: своя сторона, сухая свободная земля недалеко от своих зданий. */
export function canPave(w: World, owner: number, x: number, z: number): boolean {
  const n = w.n; if (x < 2 || z < 2 || x >= n - 2 || z >= n - 2) return false; const c = z * n + x; if (w.map.terrain[c] || w.occ[c] || w.roads[c]) return false;
  if (owner === 0 && !w.players[0].ai && !w.explored[c] && !w.reveal) return false;
  return w.buildings.some((b) => b.owner === owner && b.done && Math.hypot(b.x - x - 0.5, b.z - z - 0.5) < ROAD.near + b.size / 2);
}
/** Замостить клетки по порядку, пока хватает камня. @returns сколько уложено. */
export function pave(w: World, owner: number, cells: readonly { x: number; z: number }[]): number {
  if (w.locked(owner, ROAD_ID)) return 0; const p = w.players[owner]; let k = 0;
  for (const { x, z } of cells) { if (!canPave(w, owner, x, z)) continue; if (p.res.stone < ROAD.stone) break; p.res.stone -= ROAD.stone; w.roads[z * w.n + x] = owner + 1; k++; }
  if (k) touch(w); return k;
}
export function unpave(w: World, owner: number, cells: readonly { x: number; z: number }[]): number {
  let k = 0; for (const { x, z } of cells) if (x >= 0 && z >= 0 && x < w.n && z < w.n && hasRoad(w, z * w.n + x, owner)) { w.roads[z * w.n + x] = 0; k++; } if (k) touch(w); return k;
}
/** Дорога изменилась: пересчитать уют и перерисовать землю. */
function touch(w: World) { w.roadCount = w.roads.reduce((s, v) => s + (v ? 1 : 0), 0); w.roadVersion++; w.groundVersion++; w.recount(); }
/** Здание встало на дорогу: под ним мостовой больше нет. */
export function buryRoad(w: World, b: Building) {
  if (!w.roadCount) return; let k = 0; for (let j = b.cz; j < b.cz + b.size; j++) for (let i = b.cx; i < b.cx + b.size; i++) { const c = j * w.n + i; if (w.roads[c]) { w.roads[c] = 0; k++; } } if (k) { w.roadCount -= k; w.roadVersion++; }
}
/** Сколько клеток своей дороги лежит у каждой стены: +z, +x, −z, −x. */
export function roadSides(w: World, b: { cx: number; cz: number; size: number; owner: number }): [number, number, number, number] {
  const r: [number, number, number, number] = [0, 0, 0, 0]; if (!w.roadCount) return r; const at = (x: number, z: number) => (x >= 0 && z >= 0 && x < w.n && z < w.n && hasRoad(w, z * w.n + x, b.owner) ? 1 : 0);
  for (let i = 0; i < b.size; i++) { r[0] += at(b.cx + i, b.cz + b.size); r[1] += at(b.cx + b.size, b.cz + i); r[2] += at(b.cx + i, b.cz - 1); r[3] += at(b.cx - 1, b.cz + i); } return r;
}
/** Что есть у дома: улица у порога, зелень и всё нужное рядом. */
export function comfort(w: World, h: Building, own = w.buildings): Comfort {
  const c: Comfort = { street: roadSides(w, h).some((k) => k > 0), green: false, life: false };
  for (const b of own) { if (b === h || b.owner !== h.owner || !b.done) continue; const dx = Math.abs(b.x - h.x), dz = Math.abs(b.z - h.z), half = (b.size + h.size) / 2;
    if (GREEN.has(b.type) || LIFE.has(b.type)) { if (Math.hypot(dx, dz) <= COZY.near + (b.def.reach ?? 0)) { if (GREEN.has(b.type)) c.green = true; else c.life = true; } }
    // дом напротив через улицу тоже делает улицу
    if (!c.street && HOMES.has(b.type)) { const gap = Math.max(dx, dz) - half; if (gap >= 1 && gap <= COZY.across && Math.min(dx, dz) < half) c.street = true; } }
  return c;
}
/** Сколько золота лавка получает с соседей раз в 10 секунд. */
export function shopCoin(w: World, s: Building): number {
  const shops = w.buildings.filter((b) => b.type === 'shop' && b.owner === s.owner && b.done); let k = 0;
  for (const h of w.buildings) { if (!HOMES.has(h.type) || h.owner !== s.owner || !h.done) continue; const d = Math.hypot(h.x - s.x, h.z - s.z); if (d <= SHOP.near && !shops.some((o) => o !== s && (Math.hypot(h.x - o.x, h.z - o.z) < d || (Math.hypot(h.x - o.x, h.z - o.z) === d && o.id < s.id)))) k += h.type === 'manor' ? 2 : 1; }
  return Math.min(SHOP.max, Math.floor(k / SHOP.homes));
}

/** Клетки дороги шириной в две от узла a к узлу b, буквой Г. */
export function roadCells(a: { x: number; z: number }, b: { x: number; z: number }): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [], seen = new Set<string>(), put = (x: number, z: number) => { for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const k = `${x + i},${z + j}`; if (!seen.has(k)) { seen.add(k); out.push({ x: x + i, z: z + j }); } } };
  let { x, z } = a; put(x, z); const goX = () => { while (x !== b.x) { x += Math.sign(b.x - x); put(x, z); } }, goZ = () => { while (z !== b.z) { z += Math.sign(b.z - z); put(x, z); } }; if (Math.abs(b.x - a.x) >= Math.abs(b.z - a.z)) { goX(); goZ(); } else { goZ(); goX(); } return out;
}
/** Узел, к которому тянется конец дороги: вплотную к фасадам и вровень с уже уложенной мостовой. */
export function roadNode(w: World, owner: number, fx: number, fz: number, from?: { x: number; z: number } | null): { x: number; z: number } {
  let best = { x: Math.round(fx), z: Math.round(fz) }, bs = -1e9; const X = best.x, Z = best.z, n = w.n, lot = (x: number, z: number) => { const b = w.building(w.occ[z * n + x]); return !!b && b.owner === owner && !isPlot(b.type); }, road = (x: number, z: number) => hasRoad(w, z * n + x, owner);
  for (let x = X - 1; x <= X + 1; x++) for (let z = Z - 1; z <= Z + 1; z++) {
    if (x < 3 || z < 3 || x > n - 4 || z > n - 4) continue; let s = -Math.hypot(x - fx, z - fz) * 0.9, free = 0, laid = 0; for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const c = (z + j) * n + x + i; if (!w.occ[c] && !w.map.terrain[c]) free++; if (road(x + i, z + j)) laid++; }
    s += free * 0.3 + (laid === 4 ? 0.7 : laid ? -0.4 : 0); for (const [p, q] of [[[x - 1, z + 1], [x, z + 1]], [[x - 1, z - 2], [x, z - 2]], [[x + 1, z - 1], [x + 1, z]], [[x - 2, z - 1], [x - 2, z]]]) { if (lot(p[0], p[1]) || lot(q[0], q[1])) s += 0.35; if (road(p[0], p[1]) && road(q[0], q[1])) s += 0.2; }
    if (from && (x === from.x || z === from.z)) s += 0.6; if (s > bs) { bs = s; best = { x, z }; }
  }
  return best;
}
