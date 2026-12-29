import { missionDef } from '../src/sim/campaign';
import type { HeroKey } from '../src/sim/campaign';
import type { BuildingId, Difficulty } from '../src/sim/defs';
import { World } from '../src/sim/world';
import { army } from './campaign-bot';

export type P = { x: number; z: number };
export const D = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
/** Миссия кампании героя. Хозяйством правит компьютер, войско и героя ведёт проверка. */
export function begin(id: string, difficulty: Difficulty = 'normal', flags: Record<string, boolean> = {}, war?: (w: World) => void) {
  const d = missionDef(id), w = new World({ map: d.map, seed: d.seed, opponents: d.opponents, difficulty, humanAi: !d.camp, mission: { id, stars: 0, flags } }); if (w.players[0].ai) Object.assign(w.players[0].ai, { war: (_: unknown, c: unknown) => { void c; war?.(w); } }); return w;
}
/** Играть до конца; на развилках выбирать ответ pick. */
export function play(w: World, min: number, step?: (w: World) => void, pick: number | ((w: World) => number) = 0) {
  const log: string[] = []; for (let i = 0; i < min * 1200 && !w.over; i++) { if (w.mission!.choice) { const l = w.mission!.choice.options, n = Math.min(typeof pick === 'number' ? pick : pick(w), l.length - 1); log.push(`${w.time | 0} с: ? ${l[n].label}`); w.mission!.choose(n); } if (step && i % 20 === 0) step(w); if (i % 200 === 0) { const c = w.castle(0), h = c && w.fallenAll(0)[0]; if (c && h) w.train(c, h); } w.tick(); for (const e of w.events) if (e.t === 'goal') log.push(`${w.time | 0} с: ${e.ok ? '+' : '-'} ${e.text.slice(0, 44)}`); w.events.length = 0; }
  const m = w.mission!; console.log(`${m.def.title}, ${w.opt.difficulty}: ${w.over} за ${(w.time / 60).toFixed(1)} мин, звёзд ${m.stars}, войско ${army(w).length}, потери ${w.players[0].stats.lost} ${m.reason}\n  ${log.join('\n  ')}${w.over ? '' : '\n  не закрыто: ' + m.goals.filter((g) => g.state === 'open').map((g) => `${g.text} ${g.have ?? ''}/${g.need ?? ''}`).join('; ')}`); return log;
}
/** Отряд идёт вместе по точкам: бьёт тех, кто рядом, ждёт отставших, повозки держит сзади. */
export const squad = (w: World, to: P | undefined, o: { near?: number; train?: (u: { type: string }) => boolean; /** Повозки едут сами, отряд их не ведёт. */ free?: boolean } = {}) => {
  const us = army(w); if (!us.length || !to) return; const tail = o.free ? [] : w.units.filter((u) => u.owner === 0 && u.type === 'cart'), body = us.filter((u) => u.hp > u.maxHp * 0.35 || !o.train);
  const lead = body.length ? body : us, cx = lead.reduce((s, u) => s + u.x, 0) / lead.length, cz = lead.reduce((s, u) => s + u.z, 0) / lead.length, mid = { x: cx, z: cz }, foe = w.units.filter((e) => w.hostile(e.owner, 0) && !e.def.naval && [mid, ...tail].some((q) => D(q, e) < 13)).sort((a, b) => D(a, mid) - D(b, mid))[0], den = w.buildings.filter((b) => w.hostile(b.owner, 0) && D(b, mid) < 12)[0];
  if (foe) { for (const u of us) if (!u.target) w.orderMove([u], foe.x, foe.z, true); if (tail.length) w.orderMove(tail, tail[0].x, tail[0].z); return; } if (den) { for (const u of us) if (!u.target && u.order?.t !== 'attack') w.give(u, { t: 'attack', id: den.id }); return; }
  const far = us.filter((u) => D(u, mid) > 14); if (D(mid, to) > (o.near ?? 3)) { if (far.length > us.length * 0.3) w.orderMove(us, cx, cz, true); else if (tail.every((c) => D(c, mid) < 15)) { for (const u of us) if (!u.order || (u.order.t !== 'amove') || D(u.order as unknown as P, to) > 8) w.orderMove([u], to.x + (u.id % 5) - 2, to.z + (u.id % 7) - 3, true); } else for (const u of us) if (u.order) w.give(u, null); }
  if (tail.length) w.orderMove(tail, cx, cz);
};
/** Герой идёт к точке, когда рядом с ней уже спокойно. */
export const hero = (w: World, id: HeroKey, to: P | undefined, r = 3) => { const h = w.mission!.lead(id); if (!h || !to) return; if (D(h, to) > r && (!h.order || h.order.t !== 'move' || D(h.order, to) > 3)) w.orderMove([h], to.x, to.z); };
/** Войско стоит у точки, а врага рядом с ней встречает. */
export const guard = (w: World, at: P, r = 7) => { const foe = w.units.filter((e) => w.hostile(e.owner, 0) && D(e, at) < 26).sort((a, b) => D(a, at) - D(b, at))[0]; for (const u of army(w)) if (!u.target) { if (foe) { if (!u.order || u.order.t !== 'amove' || D(u.order, foe) > 6) w.orderMove([u], foe.x, foe.z, true); } else if (D(u, at) > r && !u.order) w.orderMove([u], at.x + (u.id % 5) - 2, at.z + (u.id % 7) - 3, true); } };
/** Копить войско у замка и ходить к цели, когда набралось need бойцов. */
export const raid = (w: World, to: P | undefined, need: number) => { const c = w.castle(0); if (!c) return; const us = army(w); if (!to || (us.length < need && !us.some((u) => D(u, to) < 25))) guard(w, { x: c.x, z: c.z + 6 }, 12); else squad(w, to); };

/** Обойти точки по порядку: войско впереди, герой подходит, когда спокойно, и ждёт stay секунд. */
export const tour = (id: HeroKey, stay = 0, r = 4, free = false) => { let i = 0, n = 0; return { get i() { return i; }, step(w: World, list: P[]) { const t = list[i], m = w.mission!; if (!t) return false; squad(w, t, { near: 2, free }); if (!m.danger(t, 9)) hero(w, id, t, 2); if (m.heroNear(t, r, id) && !m.danger(t, 8) && ++n > stay) { n = 0; i++; } return true; } }; };
export const home = (w: World, dz = 6) => ({ x: w.castle(0)!.x, z: w.castle(0)!.z + dz });
/** Поставить здание, если таких меньше n. */
export const build = (w: World, t: BuildingId, n = 1, at?: P) => { if (w.buildings.filter((b) => b.owner === 0 && b.type === t).length >= n || w.whyNotBuild(0, t)) return false; const p = at ?? home(w, 8), s = w.mission!.spot(t, p.x, p.z); return !!s && !!w.place(0, t, s.x, s.z, w.units.filter((u) => u.owner === 0 && u.type === 'worker').slice(0, 5)); };
export const improve = (w: World, type?: BuildingId) => { const b = w.buildings.find((q) => q.owner === 0 && q.done && q.lvl < 2 && !q.up && (!type || q.type === type) && !['wall', 'gate', 'farm'].includes(q.type) && !w.whyNotUpgrade(q)); if (b) w.upgrade(b); };
