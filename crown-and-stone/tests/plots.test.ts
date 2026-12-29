import { describe, expect, it } from 'vitest';
import { BuildingId, isPlot } from '../src/sim/defs';
import { Building, World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = (age = 3) => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; const p = w.players[0]; p.age = age; for (const k of ['wood', 'food', 'stone', 'gold'] as const) p.res[k] = 5000; for (const u of w.units.filter((q) => q.owner === 0).slice(1)) w.units.splice(w.units.indexOf(u), 1); return w; };
/** Место для здания на расстоянии от r0 от точки. */
const put = (w: World, t: BuildingId, at: { x: number; z: number } = w.castle(0)!, r0 = 5): Building => { for (let r = r0; r < 40; r++) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.round(at.x + Math.cos(a) * r), z = Math.round(at.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) { const b = w.addBuilding(t, 0, x, z, true); w.recount(); return b; } } throw new Error('нет места'); };
const hand = (w: World) => w.units.find((u) => u.owner === 0 && u.type === 'worker')!;
/** Сколько набирает работник за 6 секунд труда. */
const reap = (w: World, b: Building) => { const u = hand(w); u.x = b.x; u.z = b.z; w.give(u, { t: 'gather', id: b.id }); for (let i = 0; i < 100 && u.act !== 'farm'; i++) run(w, 0.05); const c = u.carry; run(w, 6); return { n: u.carry - c, res: u.carryRes }; };

describe('хозяйства', () => {
  it('открываются по мере развития', () => {
    const w = make(1), p = w.players[0]; for (const t of ['patch', 'orchard', 'pigsty', 'sheepfold'] as const) expect(w.whyNotBuild(0, t), t).toBeTruthy(); p.built.add('windmill'); expect(w.whyNotBuild(0, 'patch')).toBeNull(); expect(w.whyNotBuild(0, 'orchard')).toBeTruthy(); p.built.add('granary'); expect(w.whyNotBuild(0, 'orchard')).toBeNull(); expect(w.whyNotBuild(0, 'pigsty')).toContain('Город'); p.age = 2; expect(w.whyNotBuild(0, 'pigsty')).toBeNull(); expect(w.whyNotBuild(0, 'sheepfold')).toBeTruthy(); p.built.add('market'); expect(w.whyNotBuild(0, 'sheepfold')).toBeNull();
  });
  it('огород у дома даёт на 35% больше', () => { const a = make(), b = make(), pa = put(a, 'patch', undefined, 14), pb = put(b, 'patch', undefined, 14); put(b, 'house', pb, 3); expect([pa.aided, pb.aided]).toEqual([0, 1]); expect(reap(b, pb).n / reap(a, pa).n).toBeCloseTo(1.35, 1); });
  it('свиноферма кормится с соседних полей, в счёт идут три', () => { const a = make(), b = make(), pa = put(a, 'pigsty', undefined, 14), pb = put(b, 'pigsty', undefined, 14); for (let i = 0; i < 4; i++) put(b, 'patch', pb, 3); expect(pb.aided).toBe(3); expect(reap(b, pb).n / reap(a, pa).n).toBeCloseTo(1.6, 1); });
  it('овчарня даёт золото, шерсть можно сдать на рынок', () => {
    const w = make(), m = put(w, 'market', undefined, 12), s = put(w, 'sheepfold', m, 4), u = hand(w); expect(w.dropFor(0, 'gold', s.x, s.z)).toBe(m); expect(reap(w, s).res).toBe('gold'); const { food } = w.players[0].res; let got = 0; for (let i = 0; i < 60 * 20 && !got; i++) { w.tick(); for (const e of w.events) if (e.t === 'deposit' && e.res === 'gold' && Math.hypot(e.x - u.x, e.z - u.z) < 0.1) got = e.n; w.events.length = 0; } expect(got).toBeGreaterThan(5); expect(w.players[0].res.food).toBe(food); run(w, 5); expect(u.order).toMatchObject({ t: 'gather', id: s.id });
  });
  it('сад сначала растёт, потом кормит без работников, амбар ему помогает', () => {
    const w = make(), s = put(w, 'orchard', undefined, 14); s.ripe = 0; const { food } = w.players[0].res; w.units.length = 0; run(w, 118); expect(s.ripe).toBeLessThan(1); expect(w.players[0].res.food).toBe(food); run(w, 14); expect(w.players[0].res.food).toBe(food + 4); put(w, 'granary', s, 4); run(w, 10); expect(w.players[0].res.food).toBe(food + 9);
  });
  it('построенный крестьянином сад начинает с саженцев, а строитель огорода остаётся в нём работать', () => {
    const w = make(), p = w.players[0], u = hand(w); p.built.add('windmill').add('granary'); const at = (t: BuildingId) => { const c = w.castle(0)!; for (let r = 5; r < 30; r++) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) return { x, z }; } throw new Error('нет места'); };
    let q = at('orchard'); const o = w.place(0, 'orchard', q.x, q.z, [u])!; run(w, 25); expect(o.done).toBe(true); expect(o.ripe).toBeLessThan(0.3); q = at('patch'); const b = w.place(0, 'patch', q.x, q.z, [u])!; run(w, 25); expect(b.done).toBe(true); expect(u.order).toMatchObject({ t: 'gather', id: b.id });
  });
  it('по хозяйствам можно ходить', () => { const w = make(); for (const t of ['farm', 'patch', 'orchard', 'pigsty', 'sheepfold'] as const) { const b = put(w, t); expect(isPlot(t)).toBe(true); expect(w.pass[b.cz * w.n + b.cx], t).toBe(1); } });
});
