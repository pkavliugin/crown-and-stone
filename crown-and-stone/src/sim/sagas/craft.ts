// Общие приёмы сценариев: начало похода или города, сторона света словами, повозки, которые едут сами.
import type { Goal, HeroKey, Mission, Script, Spot } from '../campaign';
import type { BuildingId, Res, UnitId } from '../defs';
import type { Unit } from '../world';
import { BANDIT } from '../world';
import { many } from '../saga-kit';

export const D = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** Сторона света словами: игрок сверяет её с миникартой. */
export const side = (m: Mission, p: Spot) => { const c = m.w.n / 2, dx = p.x - c, dz = p.z - c, ns = dz < -8 ? 'север' : dz > 8 ? 'юг' : '', ew = dx < -8 ? 'запад' : dx > 8 ? 'восток' : ''; return ns && ew ? `${ns}о-${ew}` : ns || ew || 'середина края'; };
/** Поход без замка: герой с отрядом у начала карты. */
export function camp(m: Mission, army: UnitId[], o: { pets?: boolean; gold?: number } = {}) {
  const w = m.w, s = w.map.starts[0], me = w.players[0]; Object.assign(me.res, { wood: 0, food: 0, stone: 0, gold: o.gold ?? 0 }); me.age = 2; m.hero(s.x + 2, s.z + 1, { pets: o.pets ?? true }); const men = m.squad(0, army, s.x - 1, s.z); return { w, me, k: m.force, s: { x: s.x, z: s.z }, men };
}
/** Обжитой город героя: хозяйство, войско и запасы. */
export function city(m: Mission, o: { workers: number; houses: number; has?: BuildingId[]; army: UnitId[]; res: Record<Res, number>; age?: 1 | 2 }) {
  const w = m.w, c = w.castle(0)!, me = w.players[0]; m.settle(o.workers, o.houses, o.has ?? ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.hero(c.x - 6, c.z - 5); m.squad(0, o.army, c.x - 7, c.z - 8); Object.assign(me.res, o.res); if (o.age === 2) { me.age = 2; me.techs.add('age2'); } return { w, me, c, k: m.force };
}
/** Дикие звери из чащи: нападают первыми и не считаются ничьим войском. */
export const beasts = (m: Mission, list: UnitId[], p: Spot) => m.squad(BANDIT, list, p.x, p.z);
/** Повозка, которая сама едет к цели. */
export function wagon(m: Mission, from: Spot, to: Spot, name: string, desc: string, speed = 1.8): Unit | null {
  const [u] = m.squad(0, ['cart'], from.x, from.z); if (!u) return null; u.def = { ...u.def, name, desc, speed }; m.w.orderMove([u], to.x, to.z); m.w.recount(); return u;
}
/** Проверить повозки в пути; near: на каком расстоянии от воинов повозка ещё едет, без него она едет сама. @returns доехавшие и погибшие с прошлой проверки; доехавшие исчезают. */
export function roll(m: Mission, on: Map<Unit, Spot>, r = 7, near = 0): { home: Unit[]; lost: Unit[] } {
  const home: Unit[] = [], lost: Unit[] = []; for (const [u, to] of [...on]) if (u.dead) { on.delete(u); lost.push(u); } else if (D(u, to) < r) { on.delete(u); home.push(u); m.w.leave(u); } else if (near && !m.units((e) => e.def.atk > 0 && D(e, u) < near).length) { if (u.order) m.w.give(u, null); } else if (!u.order) m.w.orderMove([u], to.x, to.z); return { home, lost };
}
/** Герой делает дело на месте, пока рядом спокойно; цель g показывает, сколько осталось, а hit случается один раз на середине. Возвращает true один раз, когда закончил. */
export function work(m: Mission, p: Spot & { left: number; hit?: () => void }, r = 5, o: { id?: HeroKey; g?: Goal } = {}): boolean {
  if (p.left <= 0 || !m.heroNear(p, r, o.id)) return false; const g = o.g?.state === 'open' ? o.g : undefined; if (m.danger(p, 8)) { if (g) g.left = undefined; return false; }
  const all = (whole.get(p) ?? whole.set(p, p.left).get(p))!; p.left -= 0.5; if (p.hit && p.left <= all / 2) { const f = p.hit; p.hit = undefined; f(); } if (g) g.left = p.left > 0 ? p.left : undefined; return p.left <= 0;
}
const whole = new WeakMap<object, number>();
const CAPTIVES = [['Дом с заколоченной дверью', 'Внутри кто-то стучит. Прогоните стражу.'], ['Разбитый воз', 'Возницы связаны и сидят под колесом.'], ['Костёр у дороги', 'У огня сидят чужие, а хозяева костра лежат рядом с кляпом.'], ['Сторожка лесника', 'Лесник заперт в собственном погребе.']] as const;
/** Встречи в стороне от дороги: стража, пленники и подмога тем, кто их освободит. Они необязательные и в целях не значатся. */
export function trek(f: (m: Mission) => Script, n = 5): (m: Mission) => Script {
  return (m) => {
    const s = f(m), w = m.w, busy = [...m.marks], a = w.map.starts[0], spots: Spot[] = [], k = m.force; for (let i = 0; i < 24 && spots.length < n; i++) { const p = m.rel(0.3 + ((i * 5) % 24) * 0.065, ((i * 7) % 13) / 10 - 0.6); m.marks.pop(); if ([...busy, ...spots, a].every((q) => D(q, p) > 17)) spots.push(p); }
    const posts = spots.map((p, i) => { const far = D(p, a) / w.n; m.landmark(i % 4 === 2 ? 'bonfire' : 'house', p, CAPTIVES[i % 4][0], CAPTIVES[i % 4][1]); if (i % 3 === 1) beasts(m, many('wolf', (2 + far * 4) * k), { x: p.x + 3, z: p.z + 2 }); else m.greys([...many('bandit', (2 + far * 3) * k), ...many('archer', (1 + far * 2) * k)], p.x + 3, p.z + 2, 'Разбойник'); return { ...p, i, free: false }; });
    return { ...s, update() { s.update(); if (w.over || m.choice) return; m.track(); for (const p of posts) if (!p.free && !m.danger(p, 9) && m.units((u) => u.def.atk > 0 && D(u, p) < 7).length) { p.free = true; m.squad(0, many((['spearman', 'archer', 'spearman', 'swordsman'] as const)[p.i % 4], p.i % 4 === 3 ? 2 : 3), p.x, p.z + 3); m.give({ gold: 80 }); w.recount(); w.events.push({ t: 'loot', x: p.x, z: p.z, owner: 0, text: 'Пленники свободны и идут с вами' }); } } };
  };
}
