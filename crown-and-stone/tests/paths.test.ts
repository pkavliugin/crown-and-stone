import { newChamp } from '../src/sim/heroes';
import { describe, expect, it } from 'vitest';
import { BUILDINGS, BuildingId, TECHS, UNITS, isCivil, isPeaceful } from '../src/sim/defs';
import { PATHS, PathId, pathDef } from '../src/sim/paths';
import { Building, World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = (age = 3) => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; const p = w.players[0]; p.age = age; for (const k of ['wood', 'food', 'stone', 'gold'] as const) p.res[k] = 5000; return w; };
const spot = (w: World, t: BuildingId) => { const c = w.castle(0)!; for (let r = 5; r < 40; r++) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) return { x, z }; } throw new Error('нет места'); };
const put = (w: World, t: BuildingId, lvl = 1, path?: PathId): Building => { const s = spot(w, t), b = w.addBuilding(t, 0, s.x, s.z, true); if (lvl > 1) w.raise(b, lvl); if (path) expect(w.choose(b, path), path).toBe(true); w.recount(); return b; };

describe('пути развития', () => {
  it('выбор появляется на втором уровне, он один, а на третьем уровне есть оба', () => {
    const w = make(), b = put(w, 'barracks'); expect(w.pathsOf(b)).toHaveLength(0); expect(w.choose(b, 'temper')).toBe(false); w.raise(b); expect(w.pathsOf(b).map((q) => q.id)).toEqual(['temper', 'levy']); expect(w.choose(b, 'longbow')).toBe(false);
    expect(w.choose(b, 'levy')).toBe(true); expect(w.choose(b, 'temper')).toBe(false); expect(b.paths).toEqual(['levy']); w.raise(b); expect(b.paths).toEqual(['levy', 'temper']); const c = put(w, 'archery', 3); expect(c.paths).toHaveLength(2);
  });
  it('у путей свои имена, и числа здания не портятся', () => {
    const all = Object.values(PATHS).flat(); expect(new Set(all.map((p) => p!.id)).size).toBe(all.length); expect(new Set(all.map((p) => p!.name)).size).toBe(all.length);
    for (const t of Object.keys(PATHS) as BuildingId[]) for (const v of Object.values(pathDef(t, 3, PATHS[t]!.map((p) => p.id)))) if (typeof v === 'number') expect(Number.isFinite(v), t).toBe(true);
  });
  it('казарма: скидка и её возврат, закалённые воины', () => {
    const w = make(), b = put(w, 'barracks', 2, 'levy'); w.players[0].popCap = 50; w.train(b, 'spearman'); expect(w.players[0].res.food).toBe(4960); w.cancel(b, 0); expect(w.players[0].res).toMatchObject({ food: 5000, wood: 5000 });
    const c = put(w, 'barracks', 2, 'temper'); w.train(c, 'spearman'); run(w, 13); expect(w.units.find((u) => u.type === 'spearman')!.maxHp).toBe(102); expect(UNITS.spearman.hp).toBe(85);
  });
  it('стрельбище, конюшня и мастерская дают особых бойцов', () => {
    const w = make(); for (let i = 0; i < 3; i++) put(w, 'house', 3); w.train(put(w, 'archery', 2, 'longbow'), 'archer'); w.train(put(w, 'stables', 2, 'trotters'), 'cavalry'); w.train(put(w, 'workshop', 2, 'heavyshot'), 'catapult'); run(w, 30); const u = (t: string) => w.units.find((q) => q.owner === 0 && q.type === t)!;
    expect(w.rangeOf(u('archer'))).toBe(8.5); expect(u('cavalry').def.speed).toBeCloseTo(4.6 * 1.12); expect(u('catapult').def.bonus!.building).toBe(150); expect(UNITS.catapult.bonus!.building).toBe(110);
  });
  it('казна, пасека и солонина приносят доход', () => {
    const w = make(); w.raise(w.castle(0)!, 2); w.choose(w.castle(0)!, 'vault'); put(w, 'windmill', 2, 'apiary'); put(w, 'granary', 2, 'saltmeat'); const { gold, food } = w.players[0].res; run(w, 10.2); expect(w.players[0].res.gold).toBe(gold + 10); expect(w.players[0].res.food).toBe(food + 16);
  });
  it('столярня платит за ношу, лесничий бережёт лес', () => {
    const cut = (path: PathId) => { const w = make(), t = w.nodes.filter((q) => q.type === 'tree').sort((a, b) => Math.hypot(a.x - w.castle(0)!.x, a.z - w.castle(0)!.z) - Math.hypot(b.x - w.castle(0)!.x, b.z - w.castle(0)!.z))[0]; let b: Building | undefined; for (let r = 2; r < 9 && !b; r++) for (let a = 0; a < 6.28 && !b; a += 0.3) { const x = Math.round(t.x + Math.cos(a) * r - 1.5), z = Math.round(t.z + Math.sin(a) * r - 1.5); if (w.canPlace('lumbermill', x, z, 0)) b = w.addBuilding('lumbermill', 0, x, z, true); } w.raise(b!); w.choose(b!, path); w.recount(); const sum = () => w.nodes.reduce((s, q) => s + (q.type === 'tree' ? q.amount : 0), 0), s0 = sum(), g = w.players[0].res.gold, u = w.units.find((q) => q.owner === 0)!; w.give(u, { t: 'gather', id: t.id }); run(w, 60); return { wood: s0 - sum(), gold: w.players[0].res.gold - g, got: w.players[0].stats.gathered }; };
    const j = cut('joinery'), f = cut('forester'); expect(j.gold).toBeGreaterThanOrEqual(2); expect(f.gold).toBe(0); expect(f.got).toBe(j.got); expect(f.wood / j.wood).toBeCloseTo(0.5, 1);
  });
  it('смола и стража ратуши бьют врагов, церковь прикрывает своих', () => {
    const near = (b: Building, w: World, d = 0.8) => { const s = w.nearestFree(b.x, b.cz + b.size + d, 1)!; const e = w.addUnit('swordsman', 1, s.x, s.z); e.hold = true; e.hp = e.maxHp = 2000; return e; };
    const w = make(), h = put(w, 'townhall', 2, 'watch'), e = near(h, w, 4); run(w, 5); expect(e.hp).toBeLessThan(e.maxHp); const c = w.castle(0)!; const plain = make(), pc = plain.castle(0)!; w.raise(c, 2); w.choose(c, 'oil'); plain.raise(pc, 2); plain.choose(pc, 'vault'); const a = near(c, w), b = near(pc, plain); run(w, 6); run(plain, 6); expect(a.hp).toBeLessThan(b.hp);
    const ch = put(w, 'church', 2, 'blessing'), s = w.nearestFree(ch.x, ch.z, 0)!, u = w.addUnit('spearman', 0, s.x, s.z), k = w.armorOf(u, false); run(w, 1); expect(w.armorOf(u, false)).toBe(k + 2);
  });
  it('шипы третьего уровня ранят нападающих', () => { const w = make(), b = put(w, 'wall', 3), s = w.nearestFree(b.x, b.z, 1)!, e = w.addUnit('swordsman', 1, s.x, s.z); w.give(e, { t: 'attack', id: b.id }); run(w, 6); expect(b.hp).toBeLessThan(b.maxHp); expect(e.hp).toBeLessThan(e.maxHp); });
  it('вышка второго уровня стреляет', () => { const w = make(), b = put(w, 'outpost', 2), s = w.nearestFree(b.x + 5, b.z, 1)!, e = w.addUnit('spearman', 1, s.x, s.z); e.hold = true; run(w, 5); expect(e.hp).toBeLessThan(e.maxHp); });
});

describe('здания открываются постепенно', () => {
  it('в начале доступна только деревня', () => {
    const w = make(1), open = (Object.keys(BUILDINGS) as BuildingId[]).filter((t) => t !== 'camp' && !w.whyNotBuild(0, t)); expect(open.sort()).toEqual(['bonfire', 'farm', 'house', 'lumbermill', 'mine', 'windmill']);
    const s = spot(w, 'kennel'); expect(w.place(0, 'kennel', s.x, s.z, [])).toBeNull(); expect(w.whyNotBuild(0, 'kennel')).toContain('Город'); expect(w.whyNotBuild(0, 'barracks')).toContain('Дом');
  });
  it('каждую постройку можно открыть, и требования не ждут поздней эпохи', () => {
    const w = make(); w.addHero(0, newChamp('vlada'), 20, 20); /* школа есть только у того, с кем герой */ const left = new Set((Object.keys(BUILDINGS) as BuildingId[]).filter((t) => t !== 'camp' && !isPeaceful(t))); for (let k = 0; k < 10; k++) for (const t of [...left]) if (!w.whyNotBuild(0, t)) { left.delete(t); w.players[0].built.add(t); } expect([...left], 'верфь нужна только там, где есть море').toEqual(['shipyard']);
    const sea = new World({ map: 'isles', seed: 5, opponents: 1, difficulty: 'easy' }); sea.players[0].age = 3; for (const t of Object.keys(BUILDINGS) as BuildingId[]) if (t !== 'shipyard') sea.players[0].built.add(t); expect(sea.whyNotBuild(0, 'shipyard')).toBeNull();
    for (const d of Object.values(BUILDINGS)) for (const q of d.needs ?? []) if (q !== 'market' || !isPeaceful(d.id)) /* в мирной игре рынок доступен сразу */ expect(BUILDINGS[q].age, d.id).toBeLessThanOrEqual(d.age);
  });
  it('стройка объявляет, что открылось, и потеря здания ничего не закрывает', () => {
    const w = make(1), s = spot(w, 'house'), b = w.place(0, 'house', s.x, s.z, w.units.filter((u) => u.owner === 0))!; const seen: string[] = []; for (let i = 0; i < 600; i++) { w.tick(); for (const e of w.events) if (e.t === 'opened' && e.owner === 0) seen.push(...e.ids); w.events.length = 0; } expect(b.done).toBe(true); expect(seen).toEqual(['fountain', 'park', 'well', 'barracks']); w.demolish(b); expect(w.whyNotBuild(0, 'barracks')).toBeNull();
  });
  it('в кампании закрытая сюжетом постройка не держит остальные', () => { const w = new World({ map: 'dunes', seed: 1, opponents: 2, difficulty: 'easy', mission: { id: 'thirst', stars: 0, flags: {} } }); expect(w.missing(0, 'church')).not.toContain('kennel'); const v = new World({ map: 'lakes', seed: 1, opponents: 1, difficulty: 'easy', mission: { id: 'castle', stars: 0, flags: {} } }); expect(v.whyNotBuild(0, 'market')).toBe('Откроется позже'); expect(v.missing(0, 'nomads')).not.toContain('granary'); });
});

describe('науки академии', () => {
  it('старшим наукам нужна академия второго и третьего уровня', () => { const w = make(), a = put(w, 'academy'); expect(w.whyNotTech(0, 'housing')).toContain('уровня II'); expect(w.research(a, 'elite')).toBe(false); w.raise(a); expect(w.whyNotTech(0, 'housing')).toBeNull(); expect(w.whyNotTech(0, 'elite')).toContain('уровня III'); w.raise(a); expect(w.whyNotTech(0, 'elite')).toBeNull(); });
  it('у каждой науки академии есть раздел, и клавиши в нём не повторяются', () => { const seen = new Set<string>(); for (const id of BUILDINGS.academy.techs!) { const d = TECHS[id]; expect(d.branch, id).toBeTruthy(); if (d.needs) continue; const k = d.branch! + d.key; expect(seen.has(k), id).toBe(false); expect('UGZX'.includes(d.key), id).toBe(false); seen.add(k); } });
  it('библиотека и горн дают скидку', () => { const w = make(); put(w, 'academy', 2, 'library'); put(w, 'blacksmith', 2, 'forge'); expect(w.techCost(0, 'march')).toEqual({ food: 160, gold: 80 }); expect(w.techCost(0, 'blades1')).toEqual({ food: 120, gold: 64 }); expect(w.techCost(0, 'saws')).toBe(TECHS.saws.cost); });
  it('дома, гвардия, краны, бастионы и осадное дело', () => {
    const w = make(), p = w.players[0], h = put(w, 'house'), s = w.nearestFree(h.x, h.z, 0)!, u = w.addUnit('spearman', 0, s.x, s.z), cap = p.popCap; w.learn(p, 'housing'); w.recount(); expect(p.popCap).toBe(cap + 2);
    w.learn(p, 'elite'); expect(u.maxHp).toBe(98); expect(w.addUnit('spearman', 0, s.x, s.z).maxHp).toBe(98); const full = w.upgradeOf(h)!.cost.wood!; w.learn(p, 'cranes'); expect(w.upgradeOf(h)!.cost.wood).toBe(full * 0.8); const c = w.addUnit('catapult', 0, s.x, s.z), r = w.rangeOf(c); w.learn(p, 'siegecraft'); expect(w.rangeOf(c)).toBe(r + 1); expect(isCivil(c.def)).toBe(false);
  });
  it('лекари лечат только тех, кто вышел из боя', () => { const w = make(), c = w.castle(0)!, s = w.nearestFree(c.x + 9, c.z, 0)!, u = w.addUnit('spearman', 0, s.x, s.z); u.hp = 20; u.hurtAt = w.time; w.learn(w.players[0], 'medics'); run(w, 5); expect(u.hp).toBe(20); run(w, 5); expect(u.hp).toBeGreaterThan(20); });
});
