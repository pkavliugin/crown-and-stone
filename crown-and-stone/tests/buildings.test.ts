import { describe, expect, it } from 'vitest';
import { SEA_MIN, TECHS, BuildingId } from '../src/sim/defs';
import { MAPS } from '../src/sim/maps';
import { Building, World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = (map = 'valley', seed = 5) => { const w = new World({ map, seed, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; w.explored.fill(1); w.players[0].age = 3; for (const k of ['wood', 'food', 'stone', 'gold'] as const) w.players[0].res[k] = 5000; return w; };
/** Ближайшее к замку место, где здание можно поставить. */
const spot = (w: World, t: BuildingId) => { const c = w.castle(0)!; let best: { x: number; z: number } | null = null, bd = 1e9; for (let z = 2; z < w.n - 6; z++) for (let x = 2; x < w.n - 6; x++) { const d = Math.hypot(x - c.x, z - c.z); if (d < bd && d > 4 && w.canPlace(t, x, z, 0)) { bd = d; best = { x, z }; } } return best; };
const put = (w: World, t: BuildingId): Building => { const s = spot(w, t)!; return w.addBuilding(t, 0, s.x, s.z, true); };

describe('порт', () => {
  for (const m of MAPS) for (const seed of [1, 7, 42]) it(`${m.name} (${seed}): есть берег, рыба и купец`, () => {
    const w = make(m.id, seed); expect(spot(w, 'port')).toBeTruthy(); const port = put(w, 'port'); expect(w.bodySize[port.body]).toBeGreaterThanOrEqual(SEA_MIN);
    const at = w.nodes.filter((q) => w.body[q.cz * w.n + q.cx] === port.body); expect(at.filter((q) => q.type === 'fish').length).toBeGreaterThan(0); expect(at.filter((q) => q.type === 'merchant').length)[m.sea ? 'toBeGreaterThan' : 'toBe'](m.sea ? 0 : 1);
  });
  it('посреди суши порт не поставить', () => { const w = make(); const c = w.castle(0)!; expect(w.canPlace('port', c.cx + 7, c.cz, 0)).toBe(false); });
  it('крестьяне могут построить порт', () => { const w = make(); const s = spot(w, 'port')!; expect(w.place(0, 'port', s.x, s.z, [])).toBeNull(); put(w, 'market'); const b = w.place(0, 'port', s.x, s.z, w.units.filter((u) => u.owner === 0))!; expect(b).toBeTruthy(); run(w, 60); expect(b.done).toBe(true); });
  it('лодки кормят, корабли приносят золото, и все остаются на воде', () => {
    for (const m of MAPS) {
      const w = make(m.id, 7); const port = put(w, 'port'); w.players[0].popCap = 60; w.train(port, 'fishboat'); w.train(port, 'tradeship'); const { food, gold } = w.players[0].res; run(w, 150);
      const boats = w.units.filter((u) => u.def.naval); expect(boats.length).toBe(2); for (const u of boats) expect(w.sea[w.cell(u.x, u.z)], m.name).toBe(1); expect(w.players[0].res.food, m.name).toBeGreaterThan(food + 35); expect(w.players[0].res.gold, m.name).toBeGreaterThan(gold + 20);
    }
  });
  it('пешему не приказать ловить рыбу, лодке не приказать воевать', () => {
    const w = make(); const port = put(w, 'port'); const fish = w.nodes.find((q) => q.type === 'fish')!, u = w.units.find((q) => q.owner === 0)!; w.give(u, { t: 'gather', id: fish.id }); expect(u.order?.t).not.toBe('gather');
    w.train(port, 'fishboat'); run(w, 18); const boat = w.units.find((q) => q.type === 'fishboat')!; w.give(boat, { t: 'attack', id: w.castle(1)!.id }); expect(boat.order?.t).not.toBe('attack');
  });
});

describe('город', () => {
  it('ратуша принимает ресурсы, даёт жильё и обучает крестьян, но не спасает от потери замка', () => {
    const w = make(); const cap = w.players[0].popCap; const h = put(w, 'townhall'); w.recount(); expect(w.players[0].popCap).toBe(cap + 5); expect(w.dropFor(0, 'gold', h.x, h.z)).toBe(h); const n = w.units.length; expect(w.train(h, 'worker')).toBe(true); run(w, 13); expect(w.units.length).toBe(n + 1); w.surrender(); expect(w.over).toBe('lose');
  });
  it('амбар повышает урожай соседних полей', () => {
    const yieldOf = (barn: boolean) => { const w = make(); const f = put(w, 'farm'); if (barn) { let ok = false; for (let r = 3; r < 6 && !ok; r++) for (let a = 0; a < 6.28 && !ok; a += 0.3) { const x = Math.round(f.cx + Math.cos(a) * r), z = Math.round(f.cz + Math.sin(a) * r); if (w.canPlace('granary', x, z, 0)) { w.addBuilding('granary', 0, x, z, true); ok = true; } } expect(ok).toBe(true); } const u = w.units.find((q) => q.owner === 0)!; w.recount(); w.give(u, { t: 'gather', id: f.id }); while (u.act !== 'farm') run(w, 0.05); const c0 = u.carry; run(w, 5); return u.carry - c0; };
    expect(yieldOf(true) / yieldOf(false)).toBeCloseTo(1.2, 1);
  });
  it('вышка открывает больше карты, чем дом', () => { const see = (t: 'outpost' | 'house') => { const w = make(); w.explored.fill(0); w.reveal = false; const s = w.map.starts[0]; w.addBuilding(t, 0, s.x + 8, s.z, true); run(w, 1); return w.explored.reduce((a, b) => a + b, 0); }; expect(see('outpost')).toBeGreaterThan(see('house') * 1.5); });
  it('науки академии работают', () => {
    const w = make(); const a = put(w, 'academy'); for (const r of ['wood', 'food', 'stone', 'gold'] as const) w.players[0].res[r] = 20000; w.raise(a, 3); for (const late of [false, true]) { const list = a.def.techs!.filter((t) => !!TECHS[t].needs === late); while (list.length) { for (const t of list.splice(0, 6)) expect(w.research(a, t), t).toBe(true); run(w, 125); } } for (const t of a.def.techs!) expect(w.players[0].techs.has(t), t).toBe(true); expect(w.capOf(w.units.find((u) => u.type === 'worker' && u.owner === 0)!)).toBe(15); expect(w.capOf(w.units.find((u) => u.type === 'worker' && u.owner === 1)!)).toBe(10);
  });
});

describe('стойбище', () => {
  it('приносит еду и обучает конных лучников', () => { const w = make(); const b = put(w, 'nomads'); w.recount(); w.players[0].popCap = 40; const food = w.players[0].res.food; run(w, 10.2); expect(w.players[0].res.food).toBe(food + 8); w.train(b, 'horsearcher'); w.recount(); run(w, 21); expect(w.units.some((u) => u.type === 'horsearcher')).toBe(true); });
  it('копейщики в обороне не гонятся за лодками, лучники достают их с берега', () => {
    const w = make(); const m = w.nodes.find((q) => q.type === 'fish')!; const boat = w.addUnit('fishboat', 1, m.x, m.z); const s = w.nearestFree(m.x, m.z, 0)!; const sp = w.addUnit('spearman', 0, s.x, s.z); run(w, 3); expect(sp.target).toBe(0); const hp = boat.hp; w.addUnit('archer', 0, s.x, s.z); run(w, 8); expect(boat.hp).toBeLessThan(hp);
  });
});
