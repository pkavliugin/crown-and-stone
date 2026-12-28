import { describe, expect, it } from 'vitest';
import { UNITS, UnitId, VAST } from '../src/sim/defs';
import { MAPS, MapSize, generateMap, regions } from '../src/sim/maps';
import { Building, Unit, World } from '../src/sim/world';

const run = (w: World, sec: number) => { const ev: World['events'] = []; for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); ev.push(...w.events); w.events.length = 0; } return ev; };
/** Архипелаг без хозяев: только наш замок и то, что поставит проверка. */
const make = (map = 'isles', size: MapSize = 'small') => { const w = new World({ map, seed: 5, opponents: 1, difficulty: 'normal', size }); w.players[1].ai = null; for (const u of [...w.units]) w.leave(u); w.reveal = true; w.players[0].popCap = 200; for (const p of w.players) { p.age = 3; for (const k of ['wood', 'food', 'stone', 'gold'] as const) p.res[k] = 9000; } return w; };
const sea = (w: World) => w.bodySize.indexOf(Math.max(...w.bodySize));
const shore = (w: World, owner = 0) => { const c = w.castle(owner)!; return w.dock(sea(w), w.landAt(c.x, c.z), c.x, c.z, owner)!; };
const ship = (w: World, t: UnitId, x: number, z: number, owner = 0) => { const s = w.nearestFree(x, z, owner, undefined, true, sea(w))!; return w.addUnit(t, owner, s.x, s.z); };
const men = (w: World, t: UnitId, n: number, owner = 0) => { const c = w.castle(owner)!; return Array.from({ length: n }, (_, i) => { const s = w.nearestFree(c.x + 4 + (i % 4), c.z + 4 + ((i / 4) | 0), owner)!; return w.addUnit(t, owner, s.x, s.z); }); };
/** Открытое море подальше от замков. */
const open = (w: World) => { let best = { x: 0, z: 0 }, k = -1; for (let z = 6; z < w.n - 6; z += 3) for (let x = 6; x < w.n - 6; x += 3) { let free = 0; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const X = x + i, Z = z + j; if (X >= 0 && Z >= 0 && X < w.n && Z < w.n && w.body[Z * w.n + X] === sea(w)) free++; } const far = Math.min(...w.map.starts.map((s) => Math.hypot(s.x - x, s.z - z))); if (free > k && far > 24) { k = free; best = { x, z }; } } return best; };
const yard = (w: World, t: 'port' | 'shipyard', owner = 0): Building => { const s = shore(w, owner); for (let r = 0; r < 24; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = (s.x | 0) + i, z = (s.z | 0) + j; if (w.canPlace(t, x, z, owner) && w.bodySize[w.shoreBody(x, z, 4)] >= VAST && w.landAt(x + 2, z + 2) === w.landAt(w.castle(owner)!.x, w.castle(owner)!.z)) return w.addBuilding(t, owner, x, z, true); } throw new Error('нет места у воды'); };
const duel = (a: UnitId, na: number, b: UnitId, nb: number) => { const w = make(), o = open(w); const A = Array.from({ length: na }, (_, i) => ship(w, a, o.x - 4, o.z + i * 2 - na)), B = Array.from({ length: nb }, (_, i) => ship(w, b, o.x + 4, o.z + i * 2 - nb, 1)); w.orderMove(A, o.x + 3, o.z, true); w.orderMove(B, o.x - 3, o.z, true); run(w, 90); const hp = (l: Unit[]) => l.filter((u) => !u.dead).reduce((s, u) => s + u.hp, 0); return hp(A) - hp(B); };

describe('водные карты', () => {
  for (const m of MAPS) for (const size of ['small', 'big', 'huge'] as const) if (m.sea || size !== 'small') it(`${m.name}, ${size}: есть море, замки стоят на суше, у каждого есть лес, золото и берег`, () => {
    for (const seed of [1, 2, 3, 4, 5, 9]) {
      const d = generateMap(m.id, seed, size), w = regions(d.terrain, d.n, 1), l = regions(d.terrain, d.n, 0), big = w.size.indexOf(Math.max(...w.size)); expect(w.size[big], `${seed}`).toBeGreaterThan(VAST);
      const home = d.starts.map((s) => l.id[s.z * d.n + s.x]); expect(new Set(home).size, `${seed}`).toBe(m.isles ? d.starts.length : 1);
      d.starts.forEach((s, i) => { const near = (t: string, r: number) => d.nodes.filter((q) => q.type === t && l.id[q.z * d.n + q.x] === home[i] && Math.hypot(q.x - s.x, q.z - s.z) < r).length; expect(near('gold', 26), `${seed}:${i} золото`).toBeGreaterThan(0); expect(near('stone', 30), `${seed}:${i} камень`).toBeGreaterThan(0); expect(near('tree', 26), `${seed}:${i} лес`).toBeGreaterThan(25); });
    }
  }, 60000);
  it('порт и верфь есть где поставить у каждого замка', () => { for (const id of ['sea', 'isles']) for (const seed of [1, 2, 3]) { const w = new World({ map: id, seed, opponents: 3, difficulty: 'normal', size: 'big' }); w.reveal = true; for (let p = 0; p < 4; p++) { yard(w, 'port', p); yard(w, 'shipyard', p); } } });
});

describe('верфь', () => {
  it('спускает боевые корабли, а науки меняют и построенные, и будущие', () => {
    const w = make(); yard(w, 'port'); const y = yard(w, 'shipyard'); expect(w.train(y, 'longship')).toBe(true); run(w, 25); const a = w.units.find((u) => u.type === 'longship')!; expect(w.body[w.cell(a.x, a.z)]).toBe(y.body);
    const r = w.rangeOf(a), d = w.atkOf(a); for (const t of ['hulls', 'ballistas'] as const) expect(w.research(y, t)).toBe(true); run(w, 120); expect(a.maxHp).toBe(Math.round(UNITS.longship.hp * 1.25)); expect(w.rangeOf(a)).toBe(r + 1); expect(w.atkOf(a)).toBe(d + 3);
    w.train(y, 'cog'); run(w, 40); expect(w.units.find((u) => u.type === 'cog')!.maxHp).toBe(Math.round(UNITS.cog.hp * 1.25));
  });
  it('без большой воды верфь недоступна', () => { const w = make('valley'); expect(w.whyNotBuild(0, 'shipyard')).toContain('нет моря'); });
  it('порт и верфь чинят свои корабли', () => { const w = make(), y = yard(w, 'shipyard'), p = w.dock(y.body, w.landAt(y.x, y.z), y.x, y.z, 0)!, s = ship(w, 'cog', p.x, p.z); s.hp = 100; run(w, 30); expect(s.hp).toBeGreaterThan(200); });
});

describe('морской бой', () => {
  it('ладьи топят брандеры, коги бьют ладьи, брандеры жгут когов', () => { expect(duel('longship', 4, 'fireship', 4)).toBeGreaterThan(0); expect(duel('cog', 2, 'longship', 4)).toBeGreaterThan(0); expect(duel('fireship', 6, 'cog', 3)).toBeGreaterThan(-300); });
  it('осадный корабль рушит порт, а ког защищает берег от пеших', () => {
    const w = make(), p = yard(w, 'port', 1), s = w.dock(p.body, w.landAt(p.x, p.z), p.x, p.z, 1)!, b = ship(w, 'bombard', s.x, s.z); w.give(b, { t: 'attack', id: p.id }); run(w, 120); expect(p.dead).toBe(true);
    const q = shore(w), c = ship(w, 'cog', q.x, q.z), f = w.addUnit('spearman', 1, q.lx, q.lz); run(w, 25); expect(f.dead).toBe(true); expect(c.hp).toBeGreaterThan(300);
  });
});

describe('транспорт', () => {
  it('отряд сам грузится, плывёт и высаживается у чужого замка', () => {
    const w = make(), s = shore(w), t = ship(w, 'transport', s.x, s.z), us = men(w, 'swordsman', 10), e = w.castle(1)!, there = w.landAt(e.x, e.z); expect(w.ferry(us, e.x, e.z + 6, true)).toBe(10); w.recount(); const pop = w.players[0].pop; let full = 0;
    for (let i = 0; i < 200 && us.some((u) => u.dead || w.landAt(u.x, u.z) !== there); i++) { run(w, 1); full = Math.max(full, t.cargo.length); if (t.cargo.length === 10) { w.recount(); expect(w.players[0].pop).toBe(pop); } }
    expect(full).toBe(10); expect(us.every((u) => !u.dead && w.unit(u.id) === u && w.landAt(u.x, u.z) === there)).toBe(true); expect(t.cargo).toHaveLength(0);
  });
  it('мест четырнадцать, конница занимает больше', () => { const w = make(), s = shore(w); const t = ship(w, 'transport', s.x, s.z); expect(w.embark(men(w, 'spearman', 20), t)).toBe(14); });
  it('потопленный транспорт уносит всех, кто был на борту', () => { const w = make(), s = shore(w), t = ship(w, 'transport', s.x, s.z), us = men(w, 'spearman', 6); w.embark(us, t); run(w, 40); expect(t.cargo).toHaveLength(6); w.recount(); const pop = w.players[0].pop; w.kill(t); expect(us.every((u) => u.dead)).toBe(true); expect(w.players[0].pop).toBe(pop - 7); });
  it('без корабля отряд остаётся на своём острове', () => { const w = make(), us = men(w, 'spearman', 3), e = w.castle(1)!, home = w.landAt(us[0].x, us[0].z); expect(w.ferry(us, e.x, e.z, true)).toBe(0); w.orderMove(us, e.x, e.z + 6); run(w, 30); expect(us.every((u) => w.landAt(u.x, u.z) === home)).toBe(true); });
});
