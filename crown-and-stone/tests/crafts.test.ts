import { describe, expect, it } from 'vitest';
import { BUILDINGS, BuildingId, CRAFT, CRAFTS, TECHS, TechId, UNITS } from '../src/sim/defs';
import { Building, World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; w.players[0].age = 3; for (const k of ['wood', 'food', 'stone', 'gold'] as const) w.players[0].res[k] = 5000; return w; };
const put = (w: World, t: BuildingId): Building => { const c = w.castle(0)!; for (let r = 7; r < 40; r++) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) { const b = w.addBuilding(t, 0, x, z, true); w.recount(); return b; } } throw new Error('нет места'); };
const learn = (w: World, ...l: TechId[]) => l.forEach((t) => w.learn(w.players[0], t));
const unit = (w: World, t: keyof typeof UNITS, owner = 0) => { const c = w.castle(0)!, s = w.nearestFree(c.x + 9, c.z + 3, 0)!; return w.addUnit(t, owner, s.x, s.z); };

describe('обмен на рынке', () => {
  it('меняет любое количество, а мелкими сделками не нажиться', () => {
    const w = make(), r = w.players[0].res; expect(w.trade(0, 'food', true, 50)).toBe(false); put(w, 'market'); expect(w.trade(0, 'food', true, 37)).toBe(true); expect(r.food).toBe(5037); expect(r.gold).toBe(5000 - Math.ceil(w.price(0, true) * 0.37)); expect(w.trade(0, 'food', false, 5037)).toBe(true); expect(r.food).toBe(0); expect(w.trade(0, 'food', false, 1)).toBe(false); expect(w.trade(0, 'food', false, 0)).toBe(false);
    const n = w.affordable(0); expect(w.trade(0, 'food', true, n + 1)).toBe(false); expect(w.trade(0, 'food', true, n)).toBe(true); expect(r.food).toBe(n); expect(r.gold).toBeGreaterThanOrEqual(0); expect(r.gold).toBeLessThan(2); r.stone = 1; expect(w.trade(0, 'stone', false, 1)).toBe(false); expect(r.stone).toBe(1);
  });
});

describe('улучшения в самих зданиях', () => {
  it('в мастерских, мельницах и рудниках есть из чего выбирать', () => {
    for (const t of ['lumbermill', 'mine', 'windmill', 'workshop'] as const) expect(BUILDINGS[t].techs!.length, t).toBeGreaterThanOrEqual(4); for (const id of CRAFTS) expect(Object.values(BUILDINGS).filter((b) => b.techs?.includes(id)), id).toHaveLength(1);
  });
  it('клавиши в здании не совпадают', () => {
    for (const b of Object.values(BUILDINGS)) { if (b.id === 'academy') continue; const keys = ['U', 'G', 'Z', 'X', ...(b.id === 'market' ? 'QWEASD' : ''), ...(b.trains ?? []).map((u) => UNITS[u].key), ...(b.techs ?? []).filter((t) => !TECHS[t].needs).map((t) => TECHS[t].key)]; expect(new Set(keys).size, b.id).toBe(keys.length); }
  });
  it('второе улучшение ждёт первого и своей эпохи', () => { const w = make(), b = put(w, 'lumbermill'); expect(w.whyNotTech(0, 'saws2')).toContain('Двуручные пилы'); learn(w, 'saws'); w.players[0].age = 1; expect(w.whyNotTech(0, 'saws2')).toContain('Город'); w.players[0].age = 2; expect(w.research(b, 'saws2')).toBe(true); run(w, 36); expect(w.studied(0, 'saws2')).toBe(true); });
  it('посаженный лес растёт у лесопилки и не прижимается к зданиям', () => {
    const w = make(), b = put(w, 'lumbermill'), ids = new Set(w.nodes.map((q) => q.id)); run(w, 60); expect(w.nodes.filter((q) => q.type === 'tree' && !ids.has(q.id))).toHaveLength(0); learn(w, 'planting'); run(w, 130); const fresh = w.nodes.filter((q) => q.type === 'tree' && !ids.has(q.id)); expect(fresh.length).toBeGreaterThanOrEqual(3); expect(fresh.length).toBeLessThanOrEqual(6);
    for (const q of fresh) { expect(Math.hypot(q.x - b.x, q.z - b.z)).toBeLessThan(11); for (const o of w.buildings) expect(w.rectDist(q.x, q.z, o)).toBeGreaterThanOrEqual(o === b ? 1 : 2.4); }
  });
  it('плотники, обозы и склады удешевляют', () => {
    const w = make(); learn(w, 'carpentry', 'provisions'); expect(w.buildCost(0, 'barracks')).toEqual({ wood: Math.round(150 * CRAFT.carpentry) }); expect(BUILDINGS.barracks.cost.wood).toBe(150); expect(w.unitCost(put(w, 'barracks'), 'spearman')).toEqual({ food: 45, wood: 30 }); expect(w.unitCost(w.castle(0)!, 'worker')).toEqual(UNITS.worker.cost);
    put(w, 'market'); learn(w, 'stores'); expect(w.price(0, true)).toBe(125); expect(w.price(0, false)).toBe(65);
  });
  it('рудознатцы показывают залежи', () => { const w = make(); w.reveal = false; const ore = w.nodes.filter((q) => q.type === 'gold' || q.type === 'stone'); expect(ore.some((q) => !w.isExplored(q.x, q.z))).toBe(true); learn(w, 'prospect'); expect(ore.every((q) => w.isExplored(q.x, q.z))).toBe(true); });
  it('погреба, весы и табуны приносят больше', () => { const w = make(); put(w, 'granary'); put(w, 'market'); put(w, 'nomads'); learn(w, 'cellars', 'scales', 'herds'); const { food, gold } = w.players[0].res; run(w, 10.2); expect(w.players[0].res.food - food).toBe(5 + 12); expect(w.players[0].res.gold - gold).toBe(18); });
  it('войско: здоровье, скорость, перезарядка, щиты и копья', () => {
    const w = make(), a = unit(w, 'archer'), c = unit(w, 'catapult'), k = unit(w, 'cavalry'), s = unit(w, 'spearman'), p = w.armorOf(s, true), d = w.armorOf(s, false), hit = w.atkOf(k); learn(w, 'gambeson', 'frames', 'quivers', 'windlass', 'shields', 'lances');
    expect([a.maxHp, unit(w, 'archer').maxHp, c.maxHp, unit(w, 'catapult').maxHp]).toEqual([66, 66, 208, 208]); expect(w.reload(a)).toBeCloseTo(1.53); expect(w.reload(c)).toBeCloseTo(3.36); expect(w.armorOf(s, true)).toBe(p + 2); expect(w.armorOf(s, false)).toBe(d); expect(w.atkOf(k)).toBe(hit + 3); expect(w.atkOf(a)).toBe(UNITS.archer.atk);
  });
  it('катапульта с окованными колёсами и правда едет быстрее', () => { const go = (fast: boolean) => { const w = make(); if (fast) learn(w, 'wheels'); const c = unit(w, 'catapult'), x = c.x, z = c.z; w.orderMove([c], c.x + 14, c.z); run(w, 4); return Math.hypot(c.x - x, c.z - z); }; expect(go(true) / go(false)).toBeCloseTo(1.2, 1); });
  it('с ноши золота, камня и еды получается больше', () => {
    const w = make(), m = put(w, 'mine'), u = w.units.find((q) => q.owner === 0 && q.type === 'worker')!; learn(w, 'goldwash'); const s = w.nearestFree(m.x, m.z, 0)!; u.x = s.x; u.z = s.z; u.carry = 10; u.carryRes = 'gold'; const g = w.players[0].res.gold; w.give(u, { t: 'return' }); run(w, 3); expect(w.players[0].res.gold - g).toBeGreaterThanOrEqual(11);
  });
});
