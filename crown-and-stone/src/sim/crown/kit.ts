// Помощники главной кампании: крепости, свой ход дня и ночи, корабли на заданиях.
import type { Mission, Spot } from '../campaign';
import type { BuildingId, UnitId } from '../defs';
import { VAST, isCivil } from '../defs';
import { many } from '../saga-kit';
import type { Building, Unit } from '../world';
import { BANDIT, NEUTRAL } from '../world';

/** Кольцо стен вокруг замка с двумя воротами к центру карты. @returns место пролома в тыльной стене. */
export function fortress(m: Mission, owner: number, s: { x: number; z: number }, breach: boolean, H = 16): { x: number; z: number } {
  const w = m.w, n = w.n, ev = (v: number) => Math.round(v / 2) * 2, x0 = ev(s.x - H), x1 = ev(s.x + H), z0 = ev(s.z - H), z1 = ev(s.z + H), inX = s.x < n / 2 ? x1 : x0, inZ = s.z < n / 2 ? z1 : z0, outZ = inZ === z1 ? z0 : z1, gx = ev(s.x), gz = ev(s.z);
  for (let x = x0; x <= x1; x += 2) for (let z = z0; z <= z1; z += 2) {
    if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue; if (breach && z === outZ && Math.abs(x - gx) <= 2) continue; let land = false; const things = new Set<number>(); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = (z + j) * n + x + i; if (!w.map.terrain[k]) land = true; if (w.occ[k]) things.add(w.occ[k]); }
    for (const id of things) { const e = w.get(id); if (e?.kind === 'node') w.removeNode(e); } if (!land || [...things].some((id) => w.building(id))) continue; w.addBuilding((x === inX && z === gz) || (z === inZ && x === gx) ? 'gate' : 'wall', owner, x, z, true);
  }
  if (breach) { const back = Math.sign(outZ - s.z), side = Math.sign(inX - s.x); for (const e of [...w.nodes]) { const dx = (e.x - gx) * side, dz = (e.z - outZ) * back; if (dx > -4 && dx < H + 4 && dz > -4 && dz < 8) w.removeNode(e); } } /* тропа к пролому */
  const k = inX === x1 ? -3 : 4, q = inZ === z1 ? -3 : 4; for (const [x, z] of [[inX + k, gz - 4], [gx - 4, inZ + q]]) m.put('tower', owner, x, z); return { x: gx + 1, z: outZ + 1 };
}
/** Застава Рогволда: башня и стража. */
export function outpost(m: Mission, x: number, z: number): (Unit | Building)[] { const t = m.put('tower', 1, x, z), us = m.squad(1, [...many('spearman', 4 * m.force), ...many('archer', 3 * m.force)], x + 2, z + 3); return t ? [t, ...us] : us; }
/** Храм Камня: стоит ничьим, но камень из катапульты его не пощадит. */
export function temple(m: Mission, at: { x: number; z: number }, sacred: boolean) { const b = m.w.addBuilding('church', NEUTRAL, at.x - 2, at.z - 2, true); b.def = { ...b.def, name: 'Храм Камня', desc: sacred ? 'Здесь короновали первых королей. Не заденьте его катапультами!' : 'Здесь короновали первых королей.' }; b.sacred = sacred; if (sacred) b.hp = b.maxHp = 1400; return b; }

/** Сутки, длину которых задаёт миссия: day секунд светло, night секунд темно. Начинаются утром. @returns идёт ли ночь, которая она по счёту и сколько осталось до перемены. */
export function daylight(m: Mission, day: number, night: number) {
  const w = m.w, t = w.time, turn = (t / (day + night)) | 0, k = t - turn * (day + night), dark = k >= day, hour = dark ? (20.5 + ((k - day) / night) * 9.5) % 24 : 6 + (k / day) * 14.5;
  const n = turn + +(dark && hour < 12); w.setClock({ hour, day: 1 + n, weekday: (3 + n) % 7, nights: true, hold: true }); return { dark, turn, left: dark ? day + night - k : day - k, k: dark ? k - day : k };
}
/** Отряд под своим именем: наёмники, поджигатели, люди барона. */
export const band = (m: Mission, list: UnitId[], p: Spot, name: string, light = 0) => { const us = m.greys(list, p.x, p.z, name); if (light) for (const u of us) u.light = light; return us; };
/** Свои воины рядом с точкой. */
export const ours = (m: Mission, p: Spot, r: number) => m.units((u) => !isCivil(u.def) && !u.def.naval && Math.hypot(u.x - p.x, u.z - p.z) < r).length;
/** Готовое здание игрока рядом с точкой. */
export const nearby = (m: Mission, type: BuildingId, p: Spot, r: number) => m.w.buildings.find((b) => b.owner === 0 && b.type === type && b.done && Math.hypot(b.x - p.x, b.z - p.z) < r);
/** Поставить порт или верфь на ближайший к точке берег большой воды. */
export function shore(m: Mission, type: 'port' | 'shipyard', owner: number, near: Spot): Building | null {
  const w = m.w; let best: Spot | null = null, bd = 1e9; for (let z = 3; z < w.n - 7; z++) for (let x = 3; x < w.n - 7; x++) { const d = Math.hypot(x + 2 - near.x, z + 2 - near.z); if (d < bd && w.canPlace(type, x, z, -1) && w.bodySize[w.shoreBody(x, z, 4)] >= VAST) { bd = d; best = { x, z }; } } return best && w.addBuilding(type, owner, best.x, best.z, true);
}
/** Ближайшее к точке открытое море. */
export function openSea(m: Mission, p: Spot, r = 2): Spot { const w = m.w, n = w.n; let best = p, bd = 1e9; for (let z = r; z < n - r; z++) for (let x = r; x < n - r; x++) { const d = Math.hypot(x - p.x, z - p.z); if (d >= bd || w.bodySize[w.body[z * n + x]] < VAST) continue; let ok = true; for (let b = -r; ok && b <= r; b++) for (let a = -r; a <= r; a++) if (!w.sea[(z + b) * n + x + a]) { ok = false; break; } if (ok) { bd = d; best = { x: x + 0.5, z: z + 0.5 }; } } return best; }
/** Вывести корабли на воду. */
export function flotilla(m: Mission, owner: number, list: UnitId[], p: Spot): Unit[] { const w = m.w, taken = new Set<number>(), out: Unit[] = []; for (const id of list) { const s = w.nearestFree(p.x, p.z, owner, taken, true); if (!s) break; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) taken.add(w.cell(s.x + a, s.z + b)); out.push(w.addUnit(id, owner, s.x, s.z)); } return out; }
/** Корабли, которые потеряли цель, снова идут к ближайшему порту игрока. */
export function sailOn(m: Mission, us: Unit[]) { const w = m.w, lazy = us.filter((u) => !u.dead && !u.order && !u.target); if (!lazy.length) return; const u = lazy[0], t = w.buildings.filter((b) => b.owner === 0 && (b.type === 'port' || b.type === 'shipyard') && w.bodySize[b.body] >= VAST).sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0] ?? w.units.find((e) => e.owner === 0 && e.def.naval); if (t) w.orderMove(lazy, t.x, t.z, true); }
export { BANDIT, NEUTRAL, many };
