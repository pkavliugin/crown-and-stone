import { describe, expect, it } from 'vitest';
import { AGES, AGE_NAME, BUILDINGS, BuildingId, TECHS } from '../src/sim/defs';
import { LEVELS, MAX_LEVEL, PRICE, ROMAN, levelDef, nextLevel } from '../src/sim/levels';
import { MASTERY, PATHS, PathId, pathDef, recruitDef } from '../src/sim/paths';
import { Building, World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = (age = 5) => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; const p = w.players[0]; p.age = age; for (const k of ['wood', 'food', 'stone', 'gold'] as const) p.res[k] = 9000; return w; };
const put = (w: World, t: BuildingId, lvl = 1): Building => { const c = w.castle(0)!; for (let r = 5; r < 40; r++) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) { const b = w.addBuilding(t, 0, x, z, true); if (lvl > 1) w.raise(b, lvl); w.recount(); return b; } } throw new Error('нет места'); };

describe('пять эпох', () => {
  it('эпохи идут по порядку, у каждой есть имя и уровень зданий', () => {
    expect(AGE_NAME).toHaveLength(MAX_LEVEL + 1); expect(ROMAN).toHaveLength(MAX_LEVEL + 1); const w = make(1), c = w.castle(0)!;
    AGES.forEach((id, i) => { if (AGES[i + 1]) expect(w.whyNotTech(0, AGES[i + 1]), id).not.toBeNull(); expect(w.research(c, id), id).toBe(true); run(w, TECHS[id].time + 1); expect(w.players[0].age).toBe(i + 2); });
    expect(w.players[0].moodGoal).toBe(62);
  });
  it('в миссиях, где старшие эпохи закрыты, не дразнят уровнем, до которого не дойти', () => {
    const w = new World({ map: 'lakes', seed: 1, opponents: 1, difficulty: 'easy', mission: { id: 'castle', stars: 0, flags: {} } }), h = put(w, 'house'); expect(w.locked(0, 'age2')).toBe(false); expect(w.locked(0, 'age3')).toBe(true); expect(w.upgradeOf(h)).toBeDefined(); w.raise(h); expect(w.upgradeOf(h)).toBeUndefined();
  });
});

describe('уровни IV и V', () => {
  it('каждый следующий уровень дороже и крепче, ни одно число не становится хуже', () => {
    const sum = (t: BuildingId, l: number) => Object.values(nextLevel(t, l)!.cost).reduce((a, b) => a + b, 0);
    for (const t of Object.keys(LEVELS) as BuildingId[]) { expect(nextLevel(t, 5), t).toBeUndefined(); for (let l = 2; l <= MAX_LEVEL; l++) { const a = levelDef(t, l - 1), b = levelDef(t, l); expect(b.hp, t).toBeGreaterThan(a.hp); if (l > 2) expect(sum(t, l - 1), `${t} ${l}`).toBeGreaterThan(sum(t, l - 2)); for (const k of ['pop', 'work', 'yield', 'tax', 'mood', 'heal', 'aura', 'sight', 'range', 'arrows', 'atk', 'spikes', 'beds', 'fang', 'craft', 'drill'] as const) expect(b[k] ?? 0, `${t} ${l} ${k}`).toBeGreaterThanOrEqual(a[k] ?? 0); } }
  });
  it('на четвёртом уровне выбирают мастерство в одном пути, на пятом есть оба', () => {
    const w = make(), b = put(w, 'townhall', 3); expect(w.pathsOf(b)).toHaveLength(0); w.raise(b); expect(b.mastery).toEqual([]); expect(w.pathsOf(b).map((q) => q.id)).toEqual(['taxes', 'watch']); const coin = b.def.coin!;
    expect(w.choose(b, 'taxes')).toBe(true); expect(b.def.coin).toBe(coin + 8); expect(b.paths).toHaveLength(2); expect(w.choose(b, 'watch')).toBe(false); const arrows = b.def.arrows!; w.raise(b); expect(b.mastery).toEqual(['taxes', 'watch']); expect(b.def.arrows).toBe(arrows + 2);
  });
  it('у каждого пути мастерство что-то меняет', () => {
    const wide: PathId[] = ['oil', 'forester', 'deep', 'guild', 'bards', 'blessing', 'forge', 'edge', 'library', 'nets', 'tradehouse'];
    for (const [t, l] of Object.entries(PATHS) as [BuildingId, (typeof PATHS)['castle']][]) for (const p of l!) { expect(MASTERY[p.id].text, p.id).toBeTruthy(); if (wide.includes(p.id)) continue; const u = BUILDINGS[t].trains?.[0] ?? 'archer', same = JSON.stringify(pathDef(t, 4, [p.id], [p.id])) === JSON.stringify(pathDef(t, 4, [p.id])) && JSON.stringify(recruitDef(u, [p.id], [p.id])) === JSON.stringify(recruitDef(u, [p.id])); expect(same, p.id).toBe(false); }
  });
  it('общие пути у мастера сильнее', () => {
    const w = make(), u = w.addUnit('swordsman', 0, 20, 20), s = put(w, 'blacksmith', 3), a0 = w.atkOf(u), c0 = w.techCost(0, 'blades1').gold!; w.raise(s, 5); expect(w.atkOf(u)).toBe(a0 + 1); expect(w.techCost(0, 'blades1').gold).toBeLessThan(c0);
  });
  it('купить и тут же продать на рынке никогда не выгодно', () => {
    const w = make(); w.learn(w.players[0], 'stores'); for (let l = 1; l <= 5; l++) { const v = make(); v.learn(v.players[0], 'stores'); put(v, 'market', l); if (l === 4) v.choose(v.buildings.at(-1)!, 'guild'); expect(v.price(0, true), `уровень ${l}`).toBeGreaterThan(v.price(0, false)); } expect(PRICE.buy).toHaveLength(6); expect(PRICE.sell).toHaveLength(6);
  });
  it('науки старших эпох', () => {
    const w = make(), p = w.players[0], u = w.addUnit('swordsman', 0, 20, 20), h = put(w, 'house'), hp = u.maxHp, atk = w.atkOf(u), arm = w.armorOf(u, false), max = h.maxHp, cost = w.upgradeOf(h)!.cost.wood!; for (const id of ['blades3', 'armor3', 'veterans', 'legend', 'eternal', 'guilds'] as const) w.learn(p, id);
    expect(w.atkOf(u)).toBe(atk + 8); expect(w.armorOf(u, false)).toBe(arm + 2); expect(u.maxHp).toBeGreaterThan(hp); expect(h.maxHp).toBe(Math.round(max * 1.25)); expect(put(w, 'house').maxHp).toBe(h.maxHp); expect(w.upgradeOf(h)!.cost.wood).toBe(cost * 0.8);
  });
});

describe('пять эпох в режиме «Мир»', () => {
  it('здание доходит до пятого уровня, военные науки закрыты', () => {
    const w = new World({ map: 'valley', seed: 5, opponents: 0, difficulty: 'easy', peace: 3 }), p = w.players[0]; expect(w.peace).toBeTruthy(); for (const t of ['age4', 'age5', 'fairs', 'plenty', 'eternal']) expect(w.locked(0, t), t).toBe(false); for (const t of ['blacksmith', 'veterans', 'legend']) expect(w.locked(0, t), t).toBe(true);
    for (const r of Object.keys(p.res) as (keyof typeof p.res)[]) p.res[r] = 20000; p.age = 3; p.techs.add('age2').add('age3'); const c = w.castle(0)!; expect(w.whyNotTech(0, 'age4')).toBe(null); expect(w.research(c, 'age4')).toBe(true); for (let i = 0; i < 4000 && p.age < 4; i++) w.tick(); expect(p.age).toBe(4);
    const m = w.addBuilding('market', 0, c.cx + 9, c.cz + 4, true), room = w.peace!.room(); w.raise(m, 5); expect(w.peace!.room()).toBe(room + 4);
  });
});

describe('цена новой эпохи', () => {
  it('каждая следующая дороже, на «Паже» дешевле', () => {
    const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'normal' }), soft = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'novice' }), sum = (q: World, id: (typeof AGES)[number]) => Object.values(q.techCost(0, id)).reduce((a, b) => a + b, 0);
    AGES.forEach((id, i) => { expect(sum(soft, id)).toBeCloseTo(sum(w, id) * 0.8, 0); if (i) expect(sum(w, id)).toBeGreaterThan(sum(w, AGES[i - 1]) * 1.5); });
  });
});
