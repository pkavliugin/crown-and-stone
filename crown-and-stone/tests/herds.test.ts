import { describe, expect, it } from 'vitest';
import type { UnitId } from '../src/sim/defs';
import { GameId, HERDS, HUNT } from '../src/sim/herds';
import { MAPS } from '../src/sim/maps';
import { HERD, Unit, WILD, World } from '../src/sim/world';

const run = (w: World, sec: number, until?: () => boolean) => { const ev: World['events'] = []; for (let i = 0; i < sec * 20 && !w.over && !until?.(); i++) { w.tick(); ev.push(...w.events); w.events.length = 0; } return ev; };
/** Мир без чужих и без стад: их поставит проверка. */
const make = () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'normal' }); w.players[1].ai = null; for (const u of [...w.units]) if (u.owner !== 0) w.leave(u); w.players[0].popCap = 60; return w; };
/** Свободное место недалеко от замка. */
const near = (w: World, r = 13) => { const c = w.castle(0)!; for (let a = 0; a < 6.28; a += 0.1) { const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; let ok = true; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (!w.canPass(w.cell(x + i, z + j), 0)) ok = false; if (ok) return { x, z }; } throw new Error('нет места'); };
const add = (w: World, t: UnitId, x: number, z: number, n: number) => Array.from({ length: n }, (_, i) => { const s = w.nearestFree(x + i * 0.8, z, 0)!; return w.addUnit(t, 0, s.x, s.z); });
const mid = (l: Unit[]) => ({ x: l.reduce((s, u) => s + u.x, 0) / l.length, z: l.reduce((s, u) => s + u.z, 0) / l.length });

describe('стада на картах', () => {
  for (const m of MAPS) it(`${m.name}: есть рядом с каждым замком и вдали, логова в стороне`, () => {
    for (const size of ['small', 'big'] as const) for (const seed of [1, 2, 3]) {
      const w = new World({ map: m.id, seed, opponents: m.maxPlayers - 1, difficulty: 'normal', size }), l = w.units.filter((u) => u.owner === HERD), herds = new Set(l.map((u) => u.camp)); expect(herds.size, `${size} ${seed}`).toBeGreaterThanOrEqual(m.isles ? 2 : m.maxPlayers + 2);
      const s = w.map.starts[0], d = Math.min(...l.map((u) => Math.hypot(u.x - s.x, u.z - s.z))); expect(d, `${size} ${seed}`).toBeGreaterThan(9); expect(d, `${size} ${seed}`).toBeLessThan(32); for (const u of l) for (const o of w.units) if (o.owner === WILD) expect(Math.hypot(u.homeX - o.homeX, u.homeZ - o.homeZ)).toBeGreaterThan(7);
    }
  });
  it('в миссиях стад нет', () => { const w = new World({ map: 'valley', seed: 2, opponents: 0, difficulty: 'easy', mission: { id: 'ashes', stars: 0, flags: {} } }); expect(w.units.some((u) => u.owner === HERD)).toBe(false); });
});

describe('поведение', () => {
  it('пасутся у своих мест, их никто не трогает без приказа', () => {
    const w = make(), p = near(w), l = w.addHerd('deer', p.x, p.z), us = add(w, 'archer', p.x + 6, p.z, 3), wolf = w.addDen('wolf', p.x - 5.5, p.z, 1)[0]; us.forEach((u) => (u.hold = true)); wolf.hold = true; run(w, 60); expect(l.every((u) => !u.dead && u.hp === u.maxHp)).toBe(true); const m = mid(l); expect(Math.hypot(m.x - p.x, m.z - p.z)).toBeLessThan(HUNT.far + 4);
  });
  it('пугаются, когда подходят близко, и убегают', () => { const w = make(), p = near(w, 16), l = w.addHerd('deer', p.x, p.z); run(w, 1); const m = mid(l), u = add(w, 'spearman', m.x, m.z, 1)[0]; run(w, 4); const d = Math.min(...l.map((o) => Math.hypot(o.x - u.x, o.z - u.z))); expect(d).toBeGreaterThan(HERDS.deer.shy); });
});

describe('охота', () => {
  for (const id of Object.keys(HERDS) as GameId[]) it(`четверо крестьян добывают всё стадо и приносят мясо: ${HERDS[id].many}`, () => {
    const w = make(), p = near(w), l = w.addHerd(id, p.x, p.z), us = add(w, 'worker', p.x + 6, p.z, 4), food = w.players[0].res.food; for (const n of [...w.nodes]) if (n.type === 'berries') w.removeNode(n); us.forEach((u) => w.give(u, { t: 'hunt', id: l[0].id }));
    run(w, 420, () => l.every((u) => u.dead) && !w.nodes.some((n) => n.type === 'carcass') && us.every((u) => !u.order)); const got = w.players[0].res.food - food, all = HERDS[id].meat * l.length; console.log(id, 'секунд', w.time | 0, 'мяса', got, 'из', all); expect(l.every((u) => u.dead)).toBe(true); expect(got).toBeGreaterThan(all * 0.85); expect(us.every((u) => !u.dead)).toBe(true);
  });
  it('лучники бьют по приказу, туша достаётся крестьянам', () => { const w = make(), p = near(w), l = w.addHerd('deer', p.x, p.z), us = add(w, 'archer', p.x + 6, p.z, 3); us.forEach((u) => w.give(u, { t: 'attack', id: l[0].id })); run(w, 20); expect(l[0].dead).toBe(true); expect(l.slice(1).every((u) => !u.dead)).toBe(true); const q = w.nodes.find((n) => n.type === 'carcass')!; expect(q.amount).toBe(HERDS.deer.meat); expect(w.players[0].stats.killed).toBe(0); });
  it('другой приказ прекращает охоту', () => { const w = make(), p = near(w), l = w.addHerd('hare', p.x, p.z), u = add(w, 'worker', p.x + 7, p.z, 1)[0]; w.give(u, { t: 'hunt', id: l[0].id }); run(w, 2); const c = w.castle(0)!; w.orderMove([u], c.x, c.z + 5); run(w, 15); expect(u.order).toBe(null); expect(u.prey).toBe(0); });
  it('в мирной игре стада тоже есть, и на них можно охотиться', () => { const w = new World({ map: 'valley', seed: 5, opponents: 0, difficulty: 'normal', peace: 3 }), l = w.units.filter((u) => u.owner === HERD); expect(l.length).toBeGreaterThan(8); w.players[0].popCap = 60; const p = near(w), h = w.addHerd('deer', p.x, p.z), us = add(w, 'worker', p.x + 6, p.z, 3), food = w.players[0].res.food; us.forEach((u) => w.give(u, { t: 'hunt', id: h[0].id })); run(w, 90); expect(h[0].dead).toBe(true); expect(w.players[0].res.food).toBeGreaterThan(food); });
});
