import { describe, expect, it } from 'vitest';
import { MAPS, flood, generateMap } from '../src/sim/maps';
import { World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };

describe('карты', () => {
  for (const m of MAPS) for (const seed of [1, 2, 3, 77, 1234]) it(`${m.name} (${seed}): все старты связаны, ресурсы на месте`, () => {
    const d = generateMap(m.id, seed); const block = new Uint8Array(d.terrain);
    for (const q of d.nodes) if (q.type !== 'chest') { const s = q.type === 'gold' || q.type === 'stone' ? 2 : 1; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) block[(q.z + j) * d.n + q.x + i] = 1; }
    const f = flood(block, d.n, d.starts[0]);
    for (const s of d.starts) { expect(f[s.z * d.n + s.x]).toBe(m.isles && s !== d.starts[0] ? 0 : 1); for (const [t, min] of [['gold', 2], ['stone', 2], ['berries', 5], ['tree', 40]] as const) expect(d.nodes.filter((q) => q.type === t && Math.hypot(q.x - s.x, q.z - s.z) < 22).length, t).toBeGreaterThanOrEqual(min); }
    expect(d.camps.length).toBeGreaterThan(0); expect(d.nodes.filter((q) => q.type === 'chest').length).toBeGreaterThan(3);
  });
});

describe('экономика и стройка', () => {
  it('крестьяне рубят лес и сдают дерево', () => {
    const w = new World({ map: 'valley', seed: 5, opponents: 0, difficulty: 'easy' }); const us = w.units.filter((u) => u.owner === 0); const c = w.castle(0)!; const before = w.players[0].res.wood;
    for (const u of us) { const n = w.findNode(0, c.x, c.z, 'wood', 40, u)!; w.give(u, { t: 'gather', id: n.id }); } run(w, 60); expect(w.players[0].res.wood).toBeGreaterThan(before + 60);
  });
  it('дом строится и повышает предел населения, поле кормит', () => {
    const w = new World({ map: 'lakes', seed: 5, opponents: 1, difficulty: 'easy' }); const us = w.units.filter((u) => u.owner === 0); const c = w.castle(0)!; const cap = w.players[0].popCap;
    const spot = (t: 'house' | 'farm') => { for (let r = 4; r < 14; r++) for (let a = 0; a < 6.28; a += 0.3) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) return [x, z] as const; } throw new Error('нет места'); };
    expect(w.place(0, 'house', ...spot('house'), us.slice(0, 2))).toBeTruthy(); expect(w.place(0, 'farm', ...spot('farm'), [us[3]])).toBeTruthy(); run(w, 40); expect(w.players[0].popCap).toBe(cap + 8); const f = w.players[0].res.food; run(w, 60); expect(w.players[0].res.food).toBeGreaterThan(f);
  });
  it('замок обучает крестьян, очередь можно отменить', () => {
    const w = new World({ map: 'valley', seed: 5, opponents: 0, difficulty: 'easy' }); const c = w.castle(0)!; expect(w.train(c, 'worker')).toBe(true); expect(w.train(c, 'worker')).toBe(true); w.cancel(c, 1); expect(w.players[0].res.food).toBe(250); run(w, 13); expect(w.units.filter((u) => u.owner === 0).length).toBe(7);
  });
});

describe('бой', () => {
  const duel = (a: 'spearman' | 'cavalry' | 'archer' | 'swordsman', b: typeof a, na = 6, nb = 6) => {
    const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; const s = w.map.starts[0]; const A = [], B = [];
    for (let i = 0; i < na; i++) A.push(w.addUnit(a, 0, s.x + 6 + (i % 3), s.z - 3 + i)); for (let i = 0; i < nb; i++) B.push(w.addUnit(b, 1, s.x + 14 + (i % 3), s.z - 3 + i)); w.castle(0)!.def = { ...w.castle(0)!.def, atk: 0 }; w.orderMove(B, s.x + 7, s.z, true); run(w, 60);
    return A.filter((u) => !u.dead).length - B.filter((u) => !u.dead).length;
  };
  it('копейщики бьют конницу при равной цене', () => expect(duel('spearman', 'cavalry', 9, 5)).toBeGreaterThan(0));
  it('мечники бьют копейщиков', () => expect(duel('swordsman', 'spearman')).toBeGreaterThan(0));
  it('конница бьёт лучников', () => expect(duel('cavalry', 'archer', 5, 7)).toBeGreaterThan(0));
  it('стена держит врага, ворота пускают своих', () => {
    const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); const s = w.map.starts[0]; const b = w.addBuilding('gate', 0, s.x + 6, s.z, true); const c = b.cz * w.n + b.cx; expect(w.canPass(c, 0)).toBe(true); expect(w.canPass(c, 1)).toBe(false);
  });
});
