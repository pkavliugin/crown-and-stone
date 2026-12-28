import { describe, expect, it } from 'vitest';
import type { BuildingId, Difficulty, UnitId } from '../src/sim/defs';
import { BEASTS, BeastId, isBeast } from '../src/sim/beasts';
import { MAPS, flood } from '../src/sim/maps';
import { Unit, WILD, World } from '../src/sim/world';

const run = (w: World, sec: number) => { const ev: World['events'] = []; for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); ev.push(...w.events); w.events.length = 0; } return ev; };
/** Мир без чужих: только наш замок и звери, которых поставит проверка. */
const make = (difficulty: Difficulty = 'normal') => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty }); w.players[1].ai = null; for (const u of [...w.units]) if (u.owner !== 0) w.leave(u); w.players[0].popCap = 60; for (let i = 0; i < 4; i++) put(w, 'house'); return w; };
const put = (w: World, t: BuildingId) => { const c = w.castle(0)!; w.reveal = true; for (let r = 5; r < 30; r++) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) return w.addBuilding(t, 0, x, z, true); } throw new Error('нет места'); };
/** Поляна вдали от замков. */
const glade = (w: World) => { const s = w.sites[0]; return w.nearestFree(s.x + 6, s.z + 6, 0)!; };
const add = (w: World, t: UnitId, x: number, z: number, n = 1) => Array.from({ length: n }, (_, i) => { const s = w.nearestFree(x + (i % 4) * 0.7, z + ((i / 4) | 0) * 0.7, 0)!; return w.addUnit(t, 0, s.x, s.z); });
const tame = (w: World, us: Unit[], e: Unit) => us.forEach((u) => w.give(u, { t: 'tame', id: e.id }));

describe('логова', () => {
  for (const m of MAPS) for (const big of [false, true]) it(`${m.name}${big ? ' (большая)' : ''}: все шесть видов, далеко от замков, дойти можно`, () => {
    for (const seed of [1, 2, 3, 4, 77]) {
      const w = new World({ map: m.id, seed, opponents: m.maxPlayers - 1, difficulty: 'normal', big }), l = w.units.filter((u) => u.owner === WILD), s = w.map.starts[0]; expect(new Set(l.map((u) => u.type)).size, `${seed}`).toBe(6);
      const f = flood(Uint8Array.from(w.pass, (v) => (v === 1 ? 0 : 1)), w.n, { x: s.x + 4, z: s.z }); for (const u of l) { expect(f[w.cell(u.x, u.z)]).toBe(1); for (const q of w.map.starts) expect(Math.hypot(u.x - q.x, u.z - q.z)).toBeGreaterThan(22); }
    }
  });
  it('в миссиях кампании зверей нет, у «Пажа» стаи меньше', () => {
    const w = new World({ map: 'valley', seed: 2, opponents: 0, difficulty: 'easy', mission: { id: 'ashes', stars: 0, flags: {} } }); expect(w.units.some((u) => isBeast(u.type))).toBe(false);
    const n = (difficulty: Difficulty) => new World({ map: 'lakes', seed: 3, opponents: 1, difficulty }).units.filter((u) => u.owner === WILD).length; expect(n('novice')).toBeLessThan(n('normal'));
  });
  it('звери живут у логова и ни с кем не дерутся сами', () => { const w = new World({ map: 'lakes', seed: 3, opponents: 1, difficulty: 'normal' }); w.players[1].ai = null; const l = w.units.filter((u) => u.owner === WILD), at = l.map((u) => [u.homeX, u.homeZ]); run(w, 120); l.forEach((u, i) => { expect(u.dead).toBe(false); expect(Math.hypot(u.x - at[i][0], u.z - at[i][1])).toBeLessThan(5); }); });
});

describe('нападение', () => {
  for (const id of Object.keys(BEASTS) as BeastId[]) it(`${BEASTS[id].many}: нападает вблизи, издалека не замечает`, () => {
    const w = make(), g = glade(w), e = w.addDen(id, g.x, g.z, 1)[0]; const s = w.nearestFree(e.x + BEASTS[id].aggro + 5, e.z, 0)!, far = w.addUnit('spearman', 0, s.x, s.z); far.def = { ...far.def, sight: 1 }; far.hold = true; run(w, 4); expect(far.hp).toBe(far.maxHp); w.leave(far);
    const p = w.nearestFree(e.x + 1.8, e.z, 0)!, u = w.addUnit('worker', 0, p.x, p.z); const ev = run(w, 4); expect(u.hp).toBeLessThan(45); expect(ev.some((q) => q.t === 'growl')).toBe(true);
  });
  it('далеко от логова не гонится, возвращается и лечится', () => { const w = make(), g = glade(w), e = w.addDen('bear', g.x, g.z)[0], home = { x: e.homeX, z: e.homeZ }; const c = w.castle(0)!, u = add(w, 'cavalry', e.x + 3, e.z)[0]; e.hp = 200; run(w, 0.5); w.give(u, { t: 'move', x: c.x, z: c.z + 5 }); run(w, 40); expect(Math.hypot(e.x - home.x, e.z - home.z)).toBeLessThan(5); expect(e.hp).toBeGreaterThan(200); });
  it('охота даёт еду', () => { const w = make(), g = glade(w), e = w.addDen('boar', g.x, g.z, 1)[0], us = add(w, 'spearman', e.x + 2, e.z, 4), food = w.players[0].res.food; us.forEach((u) => w.give(u, { t: 'attack', id: e.id })); run(w, 15); expect(e.dead).toBe(true); expect(w.players[0].res.food - food).toBe(BEASTS.boar.meat); });
  it('пятеро копейщиков справляются с любым логовом', () => { for (const id of Object.keys(BEASTS) as BeastId[]) { const w = make(), g = glade(w), l = w.addDen(id, g.x, g.z), us = add(w, 'spearman', g.x + 6, g.z, 5); w.orderMove(us, g.x, g.z, true); run(w, 45); expect(l.every((e) => e.dead), id).toBe(true); const left = us.filter((u) => !u.dead).length; console.log(id, 'уцелело', left); expect(left, id).toBeGreaterThanOrEqual(3); } });
});

describe('приручение', () => {
  it('укротитель в одиночку приручает всё логово, двор не нужен', () => {
    for (const id of Object.keys(BEASTS) as BeastId[]) { const w = make(), g = glade(w), l = w.addDen(id, g.x, g.z), u = add(w, 'tamer', g.x + 8, g.z)[0]; tame(w, [u], l[0]); const ev = run(w, 45); expect(l.every((e) => e.owner === 0 && !e.dead), id).toBe(true); expect(u.dead, id).toBe(false); expect(ev.filter((e) => e.t === 'tamed')).toHaveLength(l.length); }
  });
  it('без двора воины не приручают, с двором приручают ослабленного и не убивают', () => {
    const w = make(), g = glade(w), e = w.addDen('bear', g.x, g.z)[0], us = add(w, 'swordsman', g.x + 4, g.z, 4); expect(w.canTame(us[0])).toBe(false); put(w, 'kennel'); expect(w.canTame(us[0])).toBe(true); expect(w.canTame(w.units.find((u) => u.type === 'worker')!)).toBe(false);
    tame(w, us, e); run(w, 40); expect(e.dead).toBe(false); expect(e.owner).toBe(0); expect(us.every((u) => !u.order)).toBe(true);
  });
  it('охрана не бьёт зверя, пока его приручают', () => { const w = make(), g = glade(w), l = w.addDen('wolf', g.x, g.z), u = add(w, 'tamer', g.x + 5, g.z)[0]; add(w, 'swordsman', g.x + 5.5, g.z + 1, 4); tame(w, [u], l[0]); run(w, 40); expect(l.filter((e) => e.owner === 0).length).toBe(3); });
  it('без места в населении приручить нельзя', () => { const w = make(), g = glade(w), e = w.addDen('bear', g.x, g.z)[0], u = add(w, 'tamer', g.x + 5, g.z)[0]; for (const b of [...w.buildings]) if (b.type === 'house') w.removeBuilding(b); add(w, 'spearman', g.x + 30, g.z, 4); w.recount(); tame(w, [u], e); const ev = run(w, 5); expect(e.owner).toBe(WILD); expect(ev.some((q) => q.t === 'note')).toBe(true); });
  it('приручённые слушаются, дерутся и сильнее с лучшим двором', () => {
    const w = make(), y = put(w, 'kennel'), c = w.castle(0)!, b = w.addUnit('bear', 0, c.x, c.z + 10); expect(w.atkOf(b)).toBe(25); w.raise(y); expect(w.atkOf(b)).toBe(28); w.raise(y); expect(w.atkOf(b)).toBe(31);
    const foe = w.addUnit('swordsman', 1, b.x + 3, b.z); foe.hold = true; run(w, 12); expect(foe.dead).toBe(true); b.hp = 100; b.x = y.x; b.z = y.z + 4; w.give(b, null); run(w, 8); expect(b.hp).toBeGreaterThan(110);
  });
  it('двор кормит, место ограничено, зверя можно вывести', () => {
    const w = make(), y = put(w, 'kennel'), us = Array.from({ length: 5 }, (_, i) => { const s = w.nearestFree(y.x, y.z + 2.6, 0)!; return w.addUnit(i ? 'buffalo' : 'boar', 0, s.x, s.z); }), pop = (w.recount(), w.players[0].pop); us.forEach((u) => w.give(u, { t: 'pen', id: y.id })); const ev = run(w, 12); expect(y.pen).toHaveLength(4); expect(ev.some((e) => e.t === 'note')).toBe(true); expect(w.players[0].pop).toBe(pop);
    const food = w.players[0].res.food; run(w, 10.1); expect(w.players[0].res.food).toBeGreaterThan(food); const u = w.unpen(y, 0)!; expect(isBeast(u.type)).toBe(true); expect(y.pen).toHaveLength(3); const n = w.units.length; w.demolish(y); expect(w.units.length).toBe(n + 3);
  });
  it('укротителя обучают на дворе в первую эпоху', () => { const w = make(), y = put(w, 'kennel'); expect(w.train(y, 'tamer')).toBe(true); run(w, 17); expect(w.units.some((u) => u.owner === 0 && u.type === 'tamer')).toBe(true); });
});
