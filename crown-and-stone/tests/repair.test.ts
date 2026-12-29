import { describe, expect, it } from 'vitest';
import type { BuildingId } from '../src/sim/defs';
import { World, type Unit } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; w.players[0].age = 3; w.players[0].res = { wood: 9000, food: 9000, stone: 9000, gold: 9000 }; for (const u of w.units.filter((q) => q.owner !== 0)) w.leave(u); return w; };
const men = (w: World) => w.units.filter((u) => u.owner === 0 && u.type === 'worker');
/** Готовое здание рядом с замком. */
const put = (w: World, id: BuildingId, skip = 0) => { const c = w.castle(0)!; for (let r = 5; r < 16; r++) for (let a = 0; a < 40; a++) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(id, x, z, 0) && !skip--) return w.addBuilding(id, 0, x, z, true); } throw new Error('нет места'); };
const hit = (b: { hp: number; maxHp: number }, part = 0.5) => { b.hp = b.maxHp * part; };
const fixers = (w: World, id: number) => men(w).filter((u) => u.order?.t === 'build' && u.order.id === id);
const park = (w: World, us: Unit[]) => us.forEach((u) => { w.give(u, null); u.hold = true; });
const chop = (w: World, u: Unit) => { const n = w.findNode(0, u.x, u.z, 'wood', 40, u)!; w.give(u, { t: 'gather', id: n.id }); return n; };

describe('починка зданий', () => {
  it('кнопка зовёт ближайших крестьян, ресурсы не тратятся', () => { const w = make(), b = put(w, 'barracks'), gold = { ...w.players[0].res }; park(w, men(w)); hit(b); expect(w.mend(0, [b])).toBe(2); expect(fixers(w, b.id).length).toBe(2); run(w, 60); expect(b.hp).toBe(b.maxHp); expect(w.players[0].res).toEqual(gold); });
  it('после починки крестьяне возвращаются к прежнему делу', () => { const w = make(), b = put(w, 'mine'); men(w).forEach((u) => chop(w, u)); run(w, 3); hit(b, 0.9); expect(w.mend(0, [b])).toBe(1); run(w, 40); expect(b.hp).toBe(b.maxHp); for (const u of men(w)) expect(u.lastRes).toBe('wood'); expect(men(w).every((u) => u.order?.t === 'gather' || u.order?.t === 'return')).toBe(true); });
  it('ферму тоже можно починить', () => { const w = make(), b = put(w, 'farm'); park(w, men(w)); hit(b); expect(w.mend(0, [b])).toBeGreaterThan(0); run(w, 40); expect(b.hp).toBe(b.maxHp); });
  it('повторный вызов добавляет помощника, строителей и ополченцев не трогает', () => { const w = make(), b = put(w, 'barracks'), [a, c, d, ...rest] = men(w); park(w, [a, c, d]); w.arm(rest); hit(b, 0.9); expect(w.mend(0, [b])).toBe(1); expect(w.mend(0, [b])).toBe(1); expect(w.mend(0, [b])).toBe(1); expect(w.mend(0, [b])).toBe(0); expect(w.whyNotMend(0, [b])).toMatch(/крестьян/); expect(rest.every((u) => u.armed)).toBe(true); });
  it('свободный крестьянин чинит сам, но только когда бой закончился', () => { const w = make(), b = put(w, 'house'); men(w).forEach((u) => w.give(u, null)); hit(b, 0.8); b.hurtAt = w.time; run(w, 5); expect(b.hp).toBeCloseTo(b.maxHp * 0.8); run(w, 60); expect(b.hp).toBe(b.maxHp); });
  it('остановленный игроком крестьянин стоит, соперник не чинит за счёт этого правила', () => { const w = make(), b = put(w, 'house'); park(w, men(w)); hit(b); const c = w.castle(1)!; c.hp -= 200; w.addUnit('worker', 1, c.x + 5, c.z + 5); w.players[1].ai = { update() {}, onAttacked() {} } as never; run(w, 20); expect(b.hp).toBe(b.maxHp * 0.5); expect(c.hp).toBe(c.maxHp - 200); });
  it('выбранные крестьяне обходят все повреждённые здания', () => { const w = make(), l = [put(w, 'house'), put(w, 'house', 30), put(w, 'barracks', 60)], [u, ...rest] = men(w); park(w, rest); l.forEach((b) => hit(b, 0.8)); expect(w.mendAll([u])).toBe(1); run(w, 120); expect(l.every((b) => b.hp === b.maxHp)).toBe(true); });
  it('набат посреди починки не сбивает с дела', () => { const w = make(), b = put(w, 'barracks'), [u, ...rest] = men(w); park(w, rest); chop(w, u); hit(b, 0.7); w.mendWith([u], b); w.arm([u]); w.disarm([u]); run(w, 90); expect(b.hp).toBe(b.maxHp); expect(u.order?.t === 'gather' || u.order?.t === 'return').toBe(true); });
  it('остановленный крестьянин даёт сдачи, как и раньше', () => { const w = make(), [u, ...rest] = men(w); park(w, [u, ...rest]); const f = w.addUnit('spearman', 1, u.x + 1, u.z); f.def = { ...f.def, atk: 1 }; f.hp = f.maxHp = 1e5; for (const b of w.buildings) b.def = { ...b.def, atk: 0 }; w.give(f, { t: 'attack', id: u.id }); run(w, 8); expect(f.hp).toBeLessThan(f.maxHp); });
});
