import { describe, expect, it } from 'vitest';
import { BUILDINGS, BuildingId } from '../src/sim/defs';
import { LEVELS, levelDef } from '../src/sim/levels';
import { World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = (age = 3) => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; const p = w.players[0]; p.age = age; for (const k of ['wood', 'food', 'stone', 'gold'] as const) p.res[k] = 5000; return w; };
const put = (w: World, t: BuildingId) => { const c = w.castle(0)!; for (let r = 5; r < 30; r++) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) return w.addBuilding(t, 0, x, z, true); } throw new Error('нет места'); };

describe('улучшение зданий', () => {
  it('у каждой постройки игрока есть четыре улучшения, и числа растут', () => {
    for (const t of Object.keys(BUILDINGS) as BuildingId[]) { if (t === 'camp') continue; expect(LEVELS[t], t).toHaveLength(4); for (const l of [2, 3, 4, 5]) expect(levelDef(t, l).hp, t).toBeGreaterThan(levelDef(t, l - 1).hp); }
    expect(BUILDINGS.house.pop).toBe(8);
  });
  it('уровень ждёт свою эпоху', () => {
    const w = make(1), h = put(w, 'house'); expect(w.whyNotUpgrade(h)).toContain('Город'); expect(w.upgrade(h)).toBe(false); w.players[0].age = 2; expect(w.upgrade(h)).toBe(true); expect(w.upgrade(h)).toBe(false); run(w, 13); expect(h.lvl).toBe(2); expect(w.whyNotUpgrade(h)).toContain('Королевство');
  });
  it('дом: ресурсы списаны, мест и прочности больше, урон сохраняется, дальше пятого уровня нельзя', () => {
    /* крестьяне стоят, чтобы не починить дом */
    const w = make(), h = put(w, 'house'); w.recount(); const cap = w.players[0].popCap, max = h.maxHp; h.hp = 200; w.units.forEach((u) => (u.hold = true)); w.upgrade(h); expect(w.players[0].res.wood).toBe(4960); run(w, 13); expect(w.players[0].popCap).toBe(cap + 4); expect(h.maxHp).toBe(Math.round(max * 1.3)); expect(h.maxHp - h.hp).toBeCloseTo(max - 200, 0);
    w.upgrade(h); run(w, 17); expect(h.lvl).toBe(3); expect(w.players[0].popCap).toBe(cap + 8); expect(w.whyNotUpgrade(h)).toContain('Держава'); w.raise(h, 5); expect(w.players[0].popCap).toBe(cap + 16); expect(w.upgradeOf(h)).toBeUndefined(); expect(w.upgrade(h)).toBe(false);
  });
  it('отмена возвращает всё', () => { const w = make(), b = put(w, 'barracks'); w.upgrade(b); w.cancelUpgrade(b); w.cancelUpgrade(b); expect(w.players[0].res).toMatchObject({ wood: 5000, stone: 5000 }); run(w, 30); expect(b.lvl).toBe(1); });
  it('казарма обучает во время улучшения, а потом быстрее', () => {
    const w = make(), b = put(w, 'barracks'), n = () => w.units.filter((u) => u.type === 'spearman').length; w.upgrade(b); w.train(b, 'spearman'); run(w, 15); expect(n()).toBe(1); run(w, 10); expect(b.lvl).toBe(2); w.train(b, 'spearman'); run(w, 12); expect(n()).toBe(2);
  });
  it('кладка и уровень складываются в любом порядке', () => {
    const w = make(), a = put(w, 'tower'), b = put(w, 'tower'); w.raise(a); w.learn(w.players[0], 'masonry'); w.raise(b); expect(Math.abs(a.maxHp - b.maxHp)).toBeLessThan(2);
  });
  it('лесопилка, рынок, амбар и таверна дают больше', () => {
    const w = make(); const m = put(w, 'market'), t = put(w, 'tavern'); w.recount(); expect(w.price(0, false)).toBe(60); expect(w.players[0].moodGoal).toBe(65); w.raise(m); w.raise(m); w.raise(t); /* уровень III и «Торговая гильдия» */ expect(w.price(0, false)).toBe(80); expect(w.price(0, true)).toBe(100); expect(w.players[0].moodGoal).toBe(70);
    const g = w.players[0].res.gold; run(w, 10.5); expect(w.players[0].res.gold - g).toBe(33); const f = put(w, 'farm'), gr = w.addBuilding('granary', 0, f.cx, f.cz, true); w.recount(); expect(f.rich).toBe(1.2); w.raise(gr); expect(f.rich).toBe(1.3);
  });
  it('в миссиях, где улучшения ещё закрыты, их нет', () => { const w = new World({ map: 'valley', seed: 2, opponents: 0, difficulty: 'easy', mission: { id: 'ashes', stars: 0, flags: {} } }); w.players[0].age = 3; expect(w.upgradeOf(w.castle(0)!)).toBeUndefined(); });
});
