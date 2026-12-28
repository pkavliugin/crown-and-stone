import { describe, expect, it } from 'vitest';
import type { BuildingId, UnitId } from '../src/sim/defs';
import { CAPTURE, SITES } from '../src/sim/finds';
import { MAPS, MapSize, SIZES, flood, generateMap } from '../src/sim/maps';
import { ResNode, World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
const make = (size: MapSize = 'small', seed = 5) => { const w = new World({ map: 'valley', seed, opponents: 1, difficulty: 'easy', size }); w.players[1].ai = null; w.players[0].age = 3; for (const k of ['wood', 'food', 'stone', 'gold'] as const) w.players[0].res[k] = 5000; return w; };
const put = (w: World, t: BuildingId) => { const c = w.castle(0)!; w.reveal = true; for (let r = 5; r < 30; r++) for (let a = 0; a < 6.28; a += 0.2) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0)) return w.addBuilding(t, 0, x, z, true); } throw new Error('нет места'); };
const site = (w: World, t: string) => w.sites.find((q) => q.type === t)!;
const at = (w: World, q: ResNode, t: UnitId, n = 1, owner = 0) => Array.from({ length: n }, (_, i) => { const s = w.nearestFree(q.x + i * 0.5, q.z + q.size / 2 + 1, owner)!; return w.addUnit(t, owner, s.x, s.z); });
const calm = (w: World) => w.units.filter((u) => u.type === 'bandit').forEach((u) => w.leave(u));

describe('места находок', () => {
  for (const m of MAPS) for (const size of ['small', 'big', 'huge'] as const) it(`${m.name} (${SIZES[size]}): ровно три, до каждого можно дойти`, () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 77, 1234]) {
      const w = new World({ map: m.id, seed, opponents: m.maxPlayers - 1, difficulty: 'normal', size }), s = w.map.starts[0]; expect(w.sites.map((q) => q.type).sort(), `${seed}`).toEqual([...SITES].sort());
      const block = Uint8Array.from(w.pass, (v) => (v === 1 ? 0 : 1)), f = flood(block, w.n, { x: s.x + 4, z: s.z });
      for (const q of w.sites) { expect(Math.hypot(q.x - s.x, q.z - s.z)).toBeGreaterThan(18); /* на архипелаге туда плывут, но на острове соперника находок нет */ if (m.isles) expect(w.map.starts.slice(1).some((e) => w.landAt(e.x, e.z) === w.landAt(q.x, q.z))).toBe(false); else expect(f[(q.cz + q.size) * w.n + q.cx]).toBe(1); expect(w.isExplored(q.x, q.z)).toBe(false); }
    }
  });
  it('в миссиях кампании находок нет, карты обычного размера', () => { const w = new World({ map: 'valley', seed: 2, opponents: 0, difficulty: 'easy', size: 'big', mission: { id: 'ashes', stars: 0, flags: {} } }); expect(w.sites).toHaveLength(0); expect(w.n).toBe(112); });
  it('на больших картах всё связано и залежей больше', () => {
    for (const m of MAPS.filter((q) => !q.isles)) for (const seed of [1, 2, 3, 77]) { const a = generateMap(m.id, seed), d = generateMap(m.id, seed, 'big'); expect(d.n * d.n).toBeGreaterThan(a.n * a.n * 1.7); const ore = (q: typeof a) => q.nodes.filter((k) => k.type === 'gold' || k.type === 'stone').length; expect(ore(d)).toBeGreaterThan(ore(a));
      const block = new Uint8Array(d.terrain); for (const q of d.nodes) if (q.type !== 'chest') { const s = q.type === 'gold' || q.type === 'stone' ? 2 : 1; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) block[(q.z + j) * d.n + q.x + i] = 1; } const f = flood(block, d.n, d.starts[0]); for (const s of d.starts) expect(f[s.z * d.n + s.x], `${m.id} ${seed}`).toBe(1); }
  });
});

describe('артефакты и знания', () => {
  it('алтарь отдаёт артефакт даже крестьянину, и только один раз', () => { const w = make(), q = site(w, 'altar'); at(w, q, 'worker'); run(w, 1); expect(w.players[0].finds.size).toBe(1); run(w, 5); expect(w.players[0].finds.size).toBe(1); });
  it('соперник артефакт не забирает', () => { const w = make(), q = site(w, 'altar'); at(w, q, 'spearman', 3, 1); run(w, 3); expect(q.amount).toBe(1); });
  it('библиотеку нужно удержать воинами, пока рядом нет врагов', () => {
    const w = make(), q = site(w, 'library'); at(w, q, 'worker'); calm(w); run(w, CAPTURE.time + 2); expect(w.offer).toBeNull(); const foe = at(w, q, 'spearman', 1, 1)[0]; foe.def = { ...foe.def, atk: 0 }; foe.hp = foe.maxHp = 1e6; at(w, q, 'spearman', 2); run(w, CAPTURE.time + 2); expect(w.offer).toBeNull();
    w.leave(foe); run(w, CAPTURE.time + 1); expect(w.offer).toHaveLength(3); w.study('cannon'); expect(w.offer).toBeNull(); expect(w.has(0, 'cannon')).toBe(true); w.study('fire'); expect(w.has(0, 'fire')).toBe(false);
  });
  it('стража погибает от пятерых копейщиков, и они захватывают место', () => { const w = make(), q = site(w, 'prison'); const us = at(w, q, 'spearman', 5); w.orderMove(us, q.x, q.z + 2.5, true); run(w, 60); expect(w.players[0].hero).toBeTruthy(); expect(us.filter((u) => !u.dead).length).toBeGreaterThanOrEqual(2); });
  it('без чертежа пушки нет; с ним ратуша получает её и бьёт врагов', () => {
    const w = make(), h = put(w, 'townhall'); expect(w.addLore(h)).toBe(false); w.grant(0, 'cannon'); const wood = w.players[0].res.wood; expect(w.addLore(h)).toBe(true); expect(w.players[0].res.wood).toBe(wood - 150); expect(w.upgrade(h)).toBe(false); run(w, 31); expect(h.lore).toBe('cannon'); expect(h.lvl).toBe(1); expect(w.loreOf(h)).toBeUndefined();
    const s = w.nearestFree(h.x + 8, h.z, 1)!; const foe = w.addUnit('catapult', 1, s.x, s.z); foe.hold = true; const hp = foe.hp; run(w, 6); expect(foe.hp).toBeLessThan(hp); expect(w.upgrade(h)).toBe(true); run(w, 37); expect([h.lvl, h.lore]).toEqual([2, 'cannon']);
  });
  it('отмена возвращает цену, печать зодчего её снижает', () => { const w = make(), h = put(w, 'house'); w.grant(0, 'seal'); w.upgrade(h); expect(w.players[0].res.wood).toBe(4970); w.cancelUpgrade(h); expect(w.players[0].res.wood).toBe(5000); });
  it('огненные стрелы жгут и после попадания', () => { const w = make(), t = put(w, 'tower'); w.grant(0, 'fire'); w.addLore(t); run(w, 17); const s = w.nearestFree(t.x + 5, t.z, 1)!, foe = w.addUnit('swordsman', 1, s.x, s.z); foe.hold = true; run(w, 2); expect(foe.burn).toBeGreaterThan(0); });
  it('механизм, чаша и камень работают', () => {
    const w = make(), m = put(w, 'lumbermill'); w.grant(0, 'gears'); w.addLore(m); run(w, 21); const u = w.addUnit('worker', 0, m.x, m.cz + m.size + 0.5); u.carry = 10; u.carryRes = 'wood'; const wood = w.players[0].res.wood; w.give(u, { t: 'return' }); run(w, 1); expect(w.players[0].res.wood - wood).toBe(13);
    w.grant(0, 'keystone'); m.hp = 100; run(w, 10); expect(m.hp).toBeGreaterThan(110);
  });
});

describe('герои', () => {
  it('воевода поднимает урон рядом, знамя всем', () => { const w = make(), c = w.castle(0)!; w.grant(0, 'ratibor'); const h = w.units.find((u) => u.type === 'ratibor')!; const a = w.addUnit('spearman', 0, h.x + 1, h.z), b = w.addUnit('spearman', 0, c.x, c.z + 14); run(w, 1); expect([w.atkOf(a), w.atkOf(b)]).toEqual([12, 9]); w.grant(0, 'banner'); expect(w.atkOf(b)).toBe(11); });
  it('умения: удар, лечение, град стрел и перезарядка', () => {
    for (const id of ['ratibor', 'lada', 'arina'] as const) { const w = make(); w.grant(0, id); const h = w.units.find((u) => u.type === id)!; expect(w.skill(h)).toContain('Рядом нет'); const foe = w.addUnit('swordsman', id === 'lada' ? 0 : 1, h.x + 1.5, h.z); foe.hp = 100; expect(w.skill(h)).toBeNull(); run(w, 0.5); if (id === 'lada') expect(foe.hp).toBeGreaterThan(130); else expect(foe.hp).toBeLessThan(40); expect(w.skill(h)).toMatch(/Готово через/); }
  });
  it('погибшего героя возвращает замок, второго не бывает', () => {
    const w = make(), c = w.castle(0)!; w.grant(0, 'lada'); w.grant(0, 'arina'); expect(w.players[0].hero).toBe('lada'); expect(w.train(c, 'lada')).toBe(false); w.kill(w.units.find((u) => u.type === 'lada')!); expect(w.fallen(0)).toBe('lada'); expect(w.train(c, 'lada')).toBe(true); expect(w.train(c, 'lada')).toBe(false); run(w, 46); expect(w.units.filter((u) => u.type === 'lada')).toHaveLength(1); expect(w.fallen(0)).toBeNull();
  });
});
