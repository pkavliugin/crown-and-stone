import { describe, expect, it } from 'vitest';
import type { BuildingId } from '../src/sim/defs';
import { World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = (age = 3) => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; const p = w.players[0]; p.age = age; for (const k of ['wood', 'food', 'stone', 'gold'] as const) p.res[k] = 5000; return w; };
const put = (w: World, t: BuildingId) => { const c = w.castle(0)!; for (let r = 5; r < 30; r++) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) return w.addBuilding(t, 0, x, z, true); } throw new Error('нет места'); };
/** Сколько еды крестьянин наберёт на поле за 5 секунд. */
const harvest = (mood: number) => { const w = make(), f = put(w, 'farm'), u = w.units.find((q) => q.owner === 0)!; w.give(u, { t: 'gather', id: f.id }); while (u.act !== 'farm') run(w, 0.05); w.players[0].mood = w.players[0].moodGoal = mood; const c = u.carry; for (let i = 0; i < 100; i++) { w.players[0].mood = mood; w.tick(); } return u.carry - c; };

describe('настроение', () => {
  it('без построек и налогов спокойное и ничего не меняет', () => { const w = make(); run(w, 5); expect(w.players[0].mood).toBe(50); });
  it('пункт настроения это процент труда', () => { const base = harvest(50); expect(harvest(70) / base).toBeCloseTo(1.2, 2); expect(harvest(30) / base).toBeCloseTo(0.8, 2); });
  it('таверна и памятники складываются, второй такой же не в счёт, меняется постепенно', () => {
    const w = make(); put(w, 'tavern'); put(w, 'fountain'); put(w, 'fountain'); put(w, 'masters'); put(w, 'column'); w.recount(); expect(w.players[0].moodGoal).toBe(85); run(w, 10); expect(w.players[0].mood).toBe(60); run(w, 40); expect(w.players[0].mood).toBe(85);
  });
  it('разрушенный памятник больше не радует', () => { const w = make(), f = put(w, 'fountain'); w.recount(); expect(w.players[0].moodGoal).toBe(58); w.demolish(f); expect(w.players[0].moodGoal).toBe(50); });
});

describe('налоги', () => {
  it('открываются с эпохой «Город»', () => { const w = make(1); expect(w.setTax(0, 1)).toBe(false); w.players[0].age = 2; expect(w.setTax(0, 1)).toBe(true); });
  it('платят крестьяне, настроение падает', () => { const w = make(); w.setTax(0, 2); const g = w.players[0].res.gold; run(w, 60.1); expect(w.players[0].res.gold - g).toBeGreaterThanOrEqual(44); expect(w.players[0].res.gold - g).toBeLessThanOrEqual(45); expect(w.players[0].mood).toBe(30); });
  it('в ранних миссиях закрыты вместе с памятниками, в четвёртом акте открыты', () => {
    const m = (id: string, map: string) => { const w = new World({ map, seed: 1, opponents: 3, difficulty: 'easy', mission: { id, stars: 0, flags: {} } }); w.players[0].age = 3; return w; };
    const a = m('gold', 'lakes'); expect(a.setTax(0, 1)).toBe(false); expect(a.locked(0, 'fountain')).toBe(true); const b = m('whitewall', 'passes'); expect(b.setTax(0, 1)).toBe(true); expect(b.locked(0, 'fountain')).toBe(false);
  });
});

describe('памятники', () => {
  it('мастерам: улучшение идёт быстрее', () => { const t = (m: boolean) => { const w = make(), h = put(w, 'house'); if (m) put(w, 'masters'); w.recount(); w.upgrade(h); let s = 0; while (h.lvl < 2) { run(w, 0.05); s += 0.05; } return s; }; expect(t(false) / t(true)).toBeCloseTo(1.15, 1); });
  it('колонна ускоряет воинов, но не крестьян', () => { const w = make(); const b = put(w, 'barracks'); put(w, 'column'); w.recount(); expect(w.pace(b, 'spearman')).toBeCloseTo(1.15); expect(w.pace(w.castle(0)!, 'worker')).toBe(1); expect(w.pace(b, 'armor1')).toBe(1); });
});
