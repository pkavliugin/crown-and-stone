import { describe, expect, it } from 'vitest';
import { ARMS, ARM_IDS, ArmId, POT } from '../src/sim/arms';
import { BuildingId, DIFF, UnitId } from '../src/sim/defs';
import { Ai } from '../src/sim/ai';
import { Building, World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = (age = 3) => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'normal' }); w.players[1].ai = null; w.reveal = true; for (const p of w.players) { p.age = age; for (const k of ['wood', 'food', 'stone', 'gold'] as const) p.res[k] = 5000; } /* ровное пустое поле */ w.map.terrain.fill(0); for (const q of [...w.nodes]) w.removeNode(q); for (const u of [...w.units]) w.leave(u); return w; };
const put = (w: World, t: BuildingId, x = 56, z = 56, owner = 0) => { expect(w.canPlace(t, x, z, owner), `${t} ${x},${z}`).toBe(true); return w.addBuilding(t, owner, x, z, true); };
const armed = (w: World, id: ArmId, t: BuildingId = 'tower', x = 56, z = 56) => { const b = put(w, t, x, z); expect(w.fit(b, id)).toBe(true); run(w, ARMS[id].time + 0.5); expect(b.arm).toBe(id); return b; };
/** Неподвижные мишени, которые не отвечают. */
const dummy = (w: World, t: UnitId, x: number, z: number, hp = 1e4) => { const u = w.addUnit(t, 1, x, z); u.hold = true; u.def = { ...u.def, atk: 0, speed: 0 }; u.hp = u.maxHp = hp; return u; };
/** Сколько урона получат мишени за время sec. */
const damage = (w: World, sec: number, us: { hp: number }[]) => { const a = us.map((u) => u.hp); run(w, sec); return us.map((u, i) => a[i] - u.hp); };
const sum = (l: number[]) => l.reduce((s, q) => s + q, 0);
const crowd = (w: World, t: UnitId, b: Building, d = 6) => Array.from({ length: 6 }, (_, i) => dummy(w, t, b.x + d + (i % 3) * 0.8, b.z + ((i / 3) | 0) * 0.8));

describe('вооружение башен и стен', () => {
  it('у каждого оружия есть своё место, цена и эпоха; на башню три на выбор, на стену и ворота масло', () => {
    const w = make(), t = put(w, 'tower'), s = put(w, 'wall', 50, 50), g = put(w, 'gate', 60, 50); expect(w.armsOf(t)).toEqual(['flame', 'ballista', 'gun']); expect(w.armsOf(s)).toEqual(['oil']); expect(w.armsOf(g)).toEqual(['oil']); expect(w.armsOf(w.castle(0)!)).toEqual([]); expect(new Set(ARMS && ARM_IDS.filter((k) => k !== 'oil').map((k) => ARMS[k].key)).size).toBe(3);
  });
  it('пушка ждёт эпоху «Королевство», огонь и баллиста эпоху «Город»', () => { const w = make(1), t = put(w, 'tower'); expect(w.whyNotArm(t, 'flame')).toContain('Город'); w.players[0].age = 2; expect(w.whyNotArm(t, 'flame')).toBeNull(); expect(w.whyNotArm(t, 'gun')).toContain('Королевство'); expect(w.fit(t, 'gun')).toBe(false); });
  it('цена списана, отмена её возвращает, новое оружие заменяет старое, уровень оружия не снимает', () => {
    const w = make(), t = put(w, 'tower'), r = w.players[0].res; w.fit(t, 'ballista'); expect(r.wood).toBe(4880); expect(w.fit(t, 'flame')).toBe(false); expect(w.upgrade(t)).toBe(false); w.cancelUpgrade(t); expect(r).toMatchObject({ wood: 5000, stone: 5000, gold: 5000 }); run(w, 20); expect(t.arm).toBeNull();
    w.fit(t, 'flame'); run(w, 15); expect(w.whyNotArm(t, 'flame')).toBe('Уже стоит'); w.fit(t, 'gun'); run(w, 29); expect(t.arm).toBe('gun'); w.raise(t, 3); expect([t.arm, t.lvl]).toEqual(['gun', 3]);
  });
  it('огонь перекидывается на соседей, броня от него не спасает', () => { const w = make(), b = armed(w, 'flame'), us = crowd(w, 'swordsman', b); const d = damage(w, 10, us); expect(d.filter((q) => q > 10).length).toBeGreaterThan(2); });
  it('огненная башня поджигает вражеское здание, обычная нет', () => { for (const hot of [false, true]) { const w = make(), b = put(w, 'tower'), h = put(w, 'house', 62, 56, 1); if (hot) { w.fit(b, 'flame'); run(w, 15); } const hp = h.hp; run(w, 10); if (hot) expect(hp - h.hp).toBeGreaterThan(60); else expect(h.hp).toBe(hp); } });
  it('каждое оружие сильнее там, где обещано', () => {
    const vs = (id: ArmId | null, lvl: number, t: UnitId, many: boolean) => { const w = make(), b = id ? armed(w, id) : put(w, 'tower'); if (lvl > 1) w.raise(b, lvl); const us = many ? crowd(w, t, b) : [dummy(w, t, b.x + 6, b.z)]; return sum(damage(w, 30, us)); };
    for (const lvl of [1, 3, 5]) {
      const mob = { none: vs(null, lvl, 'spearman', true), flame: vs('flame', lvl, 'spearman', true), gun: vs('gun', lvl, 'spearman', true), ballista: vs('ballista', lvl, 'spearman', true) }, knight = { none: vs(null, lvl, 'cavalry', false), flame: vs('flame', lvl, 'cavalry', false), gun: vs('gun', lvl, 'cavalry', false), ballista: vs('ballista', lvl, 'cavalry', false) };
      expect(mob.flame).toBeGreaterThan(mob.none * 1.15); expect(mob.gun).toBeGreaterThan(mob.none * 1.15); expect(mob.ballista).toBeLessThan(mob.gun); expect(mob.ballista).toBeLessThan(mob.flame); expect(knight.ballista).toBeGreaterThan(knight.none * 1.3); expect(knight.ballista).toBeGreaterThan(knight.gun); expect(knight.ballista).toBeGreaterThan(knight.flame);
    }
  });
  it('пушка не достаёт до тех, кто у самой башни, баллиста бьёт дальше стрел', () => {
    const w = make(), b = armed(w, 'gun'), u = dummy(w, 'spearman', b.x + 2, b.z); expect(damage(w, 12, [u])[0]).toBe(0); const far = make(), c = put(far, 'tower'), v = dummy(far, 'spearman', c.x + c.def.range! + 2.5, c.z); expect(damage(far, 5, [v])[0]).toBe(0); far.fit(c, 'ballista'); run(far, 19); expect(damage(far, 6, [v])[0]).toBeGreaterThan(0);
  });
  it('масло обжигает всех у стены раз в семь секунд и только вблизи', () => {
    const w = make(), b = armed(w, 'oil', 'wall'), near = [0, 1, 2].map((i) => dummy(w, 'spearman', b.x - 0.8 + i * 0.8, b.z + 1.8)), far = dummy(w, 'spearman', b.x, b.z + 5); const d = damage(w, 1, near); for (const q of d) expect(q).toBeCloseTo(POT.dmg - 0.5, 1); expect(damage(w, 5, near)).toEqual([0, 0, 0]); expect(sum(damage(w, 2, near))).toBeGreaterThan(60); expect(far.hp).toBe(far.maxHp);
  });
  it('облитый маслом горит вдвое дольше', () => { const burn = (wet: boolean) => { const w = make(), b = armed(w, 'flame'), u = dummy(w, 'spearman', b.x + 4, b.z); if (wet) u.wet = w.time + 60; for (let i = 0; i < 100 && u.burn < w.time; i++) run(w, 0.05); return u.burn - w.time; }; expect(burn(true) / burn(false)).toBeCloseTo(2, 1); });
  it('греческий огонь дополняет любое оружие', () => { for (const id of ['ballista', 'gun'] as const) { const w = make(), b = armed(w, id); w.grant(0, 'fire'); expect(w.addLore(b)).toBe(true); run(w, 17); expect([b.arm, b.lore]).toEqual([id, 'fire']); const u = dummy(w, 'spearman', b.x + 6, b.z); run(w, 6); expect(u.burn).toBeGreaterThan(0); } });
  it('в мирной игре и в первых миссиях вооружения нет', () => { const w = new World({ map: 'valley', seed: 2, opponents: 0, difficulty: 'easy', mission: { id: 'ashes', stars: 0, flags: {} } }); w.players[0].age = 3; const c = w.castle(0)!, t = w.addBuilding('tower', 0, c.cx + 9, c.cz, true); expect(w.armsOf(t)).toEqual([]); });
  it('соперник вооружает башню на лишнее, а на лёгком уровне нет', () => {
    for (const difficulty of ['novice', 'hard'] as const) {
      const w = make(); w.opt.difficulty = difficulty; const c = w.castle(1)!; let t: Building | null = null; for (let x = -12; x < 12 && !t; x++) for (const z of [-9, 9]) if (!t && w.canPlace('tower', c.cx + x, c.cz + z, 1)) t = w.addBuilding('tower', 1, c.cx + x, c.cz + z, true);
      w.time = 500; const ai = new Ai(w, 1, DIFF.normal) as unknown as { improve(): void }; ai.improve(); expect(!!t!.up?.arm, difficulty).toBe(difficulty === 'hard'); const poor = make(), q = poor.castle(1)!, k = poor.addBuilding('tower', 1, q.cx + 9, q.cz, true); poor.time = 500; poor.players[1].res = { wood: 200, food: 200, stone: 200, gold: 200 }; (new Ai(poor, 1, DIFF.normal) as unknown as { improve(): void }).improve(); expect(k.up?.arm).toBeUndefined();
    }
  });
});
