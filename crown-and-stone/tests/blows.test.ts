import { describe, expect, it } from 'vitest';
import { ChampId, HERO, SkillId } from '../src/sim/heroes';
import { DT, Unit, World } from '../src/sim/world';

const B = HERO.blow;
const make = (id: ChampId, skills: SkillId[]) => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy', champ: { id, xp: 0, bonus: 9, skills } }); w.players[1].ai = null; for (const u of w.units.filter((q) => q.owner > 3 || q.owner === 1 || q.type === 'worker')) w.kill(u); const h = w.units.find((u) => u.def.champ)!; h.hold = true; w.castle(0)!.cd = 1e9; w.tick(); return { w, h }; };
/** Герой ударил и дальше стоит: сам он ни на кого не бросается. */
const cast = (w: World, h: Unit, x: number, z: number) => { const no = w.blows.use(h, x, z); h.stun = 1e9; return no; };
const run = (w: World, s: number, each?: () => void) => { for (let i = 0; i < s / DT; i++) { w.tick(); each?.(); } };
/** Мирно стоящий враг: не дерётся, поэтому урон только от навыка. */
const foe = (w: World, h: Unit, dx: number, dz: number, type: 'swordsman' | 'spearman' = 'swordsman') => { const u = w.addUnit(type, 1, h.x + dx, h.z + dz); u.hold = true; u.stun = 1e9; return u; };

describe('боевые навыки героев', () => {
  it('без навыка удара нет, после удара идёт перезарядка', () => {
    const { w, h } = make('anton', []); expect(w.blows.use(h, h.x + 4, h.z)).toContain('Железный Антон'); const q = make('anton', ['iron']); expect(q.w.blows.use(q.h, q.h.x + 4, q.h.z)).toBeNull(); expect(q.w.blows.use(q.h, q.h.x, q.h.z)).toContain(`${B.wait}`);
    const e = make('anton', ['iron', 'heavy', 'ember']); e.w.blows.use(e.h, e.h.x + 4, e.h.z); expect(e.w.blows.left(e.h)).toBe(B.anton.quick);
  });
  it('Антон взлетает, в воздухе его не ранить, приземляясь бьёт только врагов рядом', () => {
    const { w, h } = make('anton', ['iron']), x0 = h.x, a = foe(w, h, 6, 0.8), far = foe(w, h, 6, 6), own = w.addUnit('spearman', 0, h.x + 6, h.z - 0.8); own.hold = true; const hp = h.hp; let top = 0;
    expect(w.blows.use(h, h.x + 6, h.z)).toBeNull(); w.tick(); w.hurt(h, 100, 1, 0); expect(h.hp).toBe(hp); run(w, 1.6, () => { top = Math.max(top, w.blows.lift(h)); });
    expect(top).toBeGreaterThan(3); expect(w.blows.aloft(h)).toBe(false); expect(h.x - x0).toBeGreaterThan(4.5); expect(a.maxHp - a.hp).toBeGreaterThanOrEqual(B.anton.dmg - 4); expect(far.hp).toBe(far.maxHp); expect(own.hp).toBe(own.maxHp);
  });
  it('с сапогами враги горят, на другой берег Антон не улетает', () => { const { w, h } = make('anton', ['iron', 'heavy', 'ember']), a = foe(w, h, 5, 0.5); w.blows.use(h, h.x + 5, h.z); run(w, 1.4); expect(a.burn).toBeGreaterThan(w.time); expect(w.land[w.cell(h.x, h.z)]).toBeGreaterThan(0); });
  it('далеко: герой сам подходит и бьёт, а новый приказ это отменяет', () => {
    const { w, h } = make('vlada', ['venom']), a = foe(w, h, 14, 0); expect(w.blows.use(h, a.x, a.z)).toBeNull(); expect(w.blows.left(h)).toBe(0); run(w, 10); expect(w.blows.left(h)).toBeGreaterThan(0); expect(a.hp).toBeLessThan(a.maxHp);
    const q = make('vlada', ['venom']); const b = foe(q.w, q.h, 14, 0); q.w.blows.use(q.h, b.x, b.z); q.w.give(q.h, null); run(q.w, 5); expect(q.w.blows.left(q.h)).toBe(0);
  });
  it('яд съедает здоровье, вяжет ноги и переходит с погибшего на соседа', () => {
    const { w, h } = make('vlada', ['venom', 'mire', 'plague']), a = foe(w, h, 6, 0), near = foe(w, h, 6, 0.6); cast(w, h, a.x, a.z); run(w, 1); expect(w.blows.poisoned(a)).toBe(true); expect(w.blows.drag(a)).toBe(B.vlada.slow);
    run(w, B.vlada.sec + 1); expect(near.maxHp - near.hp).toBeGreaterThan(B.vlada.dps * B.vlada.sec * 0.8); expect(near.maxHp - near.hp).toBeLessThan(B.vlada.dps * B.vlada.sec * 1.2); expect(w.blows.poisoned(a)).toBe(false);
    const q = make('vlada', ['venom', 'mire', 'plague']), sick = foe(q.w, q.h, 6, 0), far = foe(q.w, q.h, 6, B.vlada.r + 0.7); sick.hp = 12; cast(q.w, q.h, sick.x, sick.z - 0.9); run(q.w, 0.8); expect(q.w.blows.poisoned(far)).toBe(false); far.x = far.px = sick.x + 2; far.z = far.pz = sick.z; run(q.w, 2); expect(sick.dead).toBe(true); expect(q.w.blows.poisoned(far)).toBe(true);
  });
  it('карты находят врагов сами, в пустоту не летят, козырь ранит ещё одного', () => {
    const { w, h } = make('yaroslava', ['fan']); expect(w.blows.use(h, h.x + 5, h.z)).toContain('нет врагов'); expect(w.blows.left(h)).toBe(0); const l = [0, 1, 2, 3, 4].map((i) => foe(w, h, 6, i * 0.9 - 1.8)); w.blows.use(h, h.x + 6, h.z); run(w, 1.5); for (const q of l) expect(q.hp).toBeLessThan(q.maxHp);
    const t = make('yaroslava', ['fan', 'deck', 'trump']), a = foe(t.w, t.h, 6, 0), b = foe(t.w, t.h, 6, HERO.blow.yaroslava.r + 0.6); t.w.blows.use(t.h, a.x, a.z - 0.4); run(t.w, 2); expect(a.dead).toBe(true); expect(b.hp).toBeLessThan(b.maxHp);
  });
  it('молот бьёт врага и здание, возвращается и по дороге задевает остальных', () => {
    const { w, h } = make('andrey', ['throw']), a = foe(w, h, 8, 0), mid = foe(w, h, 4, 0); expect(cast(w, h, a.x, a.z)).toBeNull(); expect(w.blows.empty(h)).toBe(true); run(w, 2); expect(a.maxHp - a.hp).toBeGreaterThan(120); expect(mid.hp).toBe(mid.maxHp); expect(w.blows.empty(h)).toBe(false);
    const q = make('andrey', ['throw', 'boomer', 'sledge']), c = foe(q.w, q.h, 8, 0), m = foe(q.w, q.h, 4, 0); cast(q.w, q.h, c.x, c.z); run(q.w, 2); expect(c.dead).toBe(true); expect(m.hp).toBeLessThan(m.maxHp);
    const e = make('andrey', ['throw', 'boomer', 'sledge']), t = e.w.addBuilding('tower', 1, (e.h.x | 0) + 7, e.h.z | 0, true), hp = t.hp; expect(e.w.blows.use(e.h, t.x, t.z)).toBeNull(); run(e.w, 0.8); expect(hp - t.hp).toBeGreaterThanOrEqual(B.andrey.breach); expect(e.w.blows.use(e.h, 0, 0)).not.toBeNull();
  });
  it('в мирной игре сражаться не с кем', () => { const w = new World({ map: 'valley', seed: 5, opponents: 0, difficulty: 'easy', peace: 3, champ: { id: 'anton', xp: 0, bonus: 9, skills: ['iron'] } }), h = w.units.find((u) => u.def.champ)!; expect(w.blows.whyNot(h)).toBe('Здесь не с кем сражаться'); });
});
