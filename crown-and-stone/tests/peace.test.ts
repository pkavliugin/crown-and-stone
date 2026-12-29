import { describe, expect, it } from 'vitest';
import { MAPS, MapSize } from '../src/sim/maps';
import { BOND, DEAL, Peace, Town } from '../src/sim/peace';
import { BuildingId } from '../src/sim/defs';
import { Building, World } from '../src/sim/world';

const run = (w: World, sec: number, each?: () => void) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); if (i % 20 === 0) each?.(); w.events.length = 0; } };
const calm = (map = 'valley', seed = 5, size: MapSize = 'big', peace = 3) => new World({ map, seed, opponents: 1, difficulty: 'novice', size, peace });
/** Поставить готовое здание рядом с замком. */
const put = (w: World, t: BuildingId): Building => { const c = w.castle(0)!; for (let r = 4; r < 40; r++) for (let a = 0; a < 6.28; a += 0.1) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); w.reveal = true; const ok = w.canPlace(t, x, z, 0, t === 'port' ? 0 : 1) && (t !== 'port' || w.bodySize[w.shoreBody(x, z, 4)] > 1000); w.reveal = false; if (ok) return w.addBuilding(t, 0, x, z, true); } throw new Error('нет места: ' + t); };
const meet = (w: World) => { for (const t of w.peace!.towns) t.hall.seen = true; run(w, 1); };
const rich = (w: World) => Object.assign(w.players[0].res, { wood: 5000, food: 5000, stone: 5000, gold: 5000 });

describe('вольные города', () => {
  for (const m of MAPS) for (const size of ['small', 'big', 'huge'] as const) it(`${m.name}, ${size}: города стоят, и до каждого есть дорога`, () => {
    for (const seed of [1, 7, 42]) {
      const w = calm(m.id, seed, size, 4), p = w.peace!; expect(p.towns.length, `зерно ${seed}`).toBeGreaterThanOrEqual(2); if (size !== 'small') expect(p.towns.length).toBeGreaterThanOrEqual(3);
      for (const t of p.towns) {
        expect(t.houses, `${t.folk.name}, зерно ${seed}`).toBeGreaterThanOrEqual(3); const dry = w.landAt(t.x, t.z) === w.landAt(w.map.starts[0].x, w.map.starts[0].z); if (!dry) { expect(t.pier).toBeTruthy(); continue; }
        const s = w.nearestFree(w.map.starts[0].x, w.map.starts[0].z + 4, 0)!, h = t.hall; expect(w.pf.find(s.x | 0, s.z | 0, { x0: h.cx, z0: h.cz, x1: h.cx + 3, z1: h.cz + 3 }, 1, (c) => w.canPass(c, 0), w.n * w.n).ok, `${t.folk.name}, зерно ${seed}`).toBe(true);
      }
    }
  });
  it('врагов нет: ни соперников, ни разбойников, звери не нападают, замок цел', () => {
    const w = calm('lakes', 3); expect(w.players.length).toBe(1); expect(w.units.some((u) => u.type === 'bandit')).toBe(false); expect(w.buildings.some((b) => b.type === 'camp')).toBe(false);
    const beast = w.units.find((u) => u.owner === 9)!; const us = w.units.filter((u) => u.owner === 0); w.orderMove(us, beast.x, beast.z); run(w, 120); expect(us.every((u) => u.hp === u.maxHp && !u.dead)).toBe(true); expect(w.over).toBe(null);
  });
  it('войска закрыты, рынок открыт с первой эпохи', () => { const w = calm(); put(w, 'windmill'); expect(w.locked(0, 'barracks')).toBe(true); expect(w.locked(0, 'militia1')).toBe(true); expect(w.whyNotBuild(0, 'market')).toBe(null); const war = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); expect(war.peace).toBe(null); expect(war.locked(0, 'barracks')).toBe(false); expect(war.locked(0, 'cart')).toBe(true); });
  it('гонец показывает первый город', () => { const w = calm(); run(w, 20); expect(w.peace!.towns.filter((t) => t.met).length).toBe(1); });
});

describe('караваны', () => {
  const ready = (map = 'valley') => { const w = calm(map), m = put(w, 'market'); rich(w); meet(w); const p = w.peace!, t = p.towns[0]; return { w, m, p, t }; };
  const trip = (w: World, p: Peace, t: Town, sec = 400) => { const n = t.trips; for (let i = 0; i < sec && t.trips === n; i++) run(w, 1); return t.trips > n; };
  it('рынок снаряжает караван, он возит товар и привозит золото', () => {
    const { w, m, p, t } = ready(); expect(w.train(m, 'cart')).toBe(true); run(w, 18); const u = w.units.find((q) => q.owner === 0 && q.type === 'cart')!; expect(u.def.name).toBe('Караван'); p.setGood(t, t.folk.needs, false); if (!t.sell) p.setGood(t, t.folk.needs, false);
    expect(p.send(t)).toBe(null); const r = t.folk.needs, had = w.players[0].res[r], price = p.price(t, r, false) + p.toll(t); expect(trip(w, p, t)).toBe(true); expect(w.players[0].res[r]).toBe(had - DEAL.cart); expect(t.rel).toBeGreaterThan(BOND.start); expect(p.price(t, r, false) + p.toll(t)).toBeLessThan(price + 1);
    const gold = w.players[0].res.gold; for (let i = 0; i < 200 && p.vans.get(u.id)!.leg === 'back'; i++) run(w, 1); expect(w.players[0].res.gold).toBeGreaterThan(gold + 60); expect(w.players[0].earned).toBeGreaterThan(60); expect(trip(w, p, t)).toBe(true);
  });
  it('закупает товар, а отозванный караван возвращает непроданное', () => {
    const { w, p, t } = ready(); const c = w.castle(0)!, u = w.addUnit('cart', 0, c.x, c.z + 5); run(w, 1); t.sell = null; const r = t.folk.makes ?? 'wood'; t.buy = null; p.setGood(t, r, true); expect(p.send(t)).toBe(null); const had = w.players[0].res[r]; expect(trip(w, p, t)).toBe(true); run(w, 150); expect(w.players[0].res[r]).toBeGreaterThanOrEqual(had + 100);
    t.buy = null; t.sell = 'wood'; for (let i = 0; i < 300 && !(p.vans.get(u.id)!.leg === 'out' && p.vans.get(u.id)!.n); i++) run(w, 1); const wood = w.players[0].res.wood; expect(p.recall(t)).toBe(null); run(w, 200); expect(w.players[0].res.wood).toBe(wood + 100); expect(u.order).toBe(null);
  });
  it('просьбу выполняют один раз, город благодарит', () => {
    const { w, p, t } = ready(); const c = w.castle(0)!; w.addUnit('cart', 0, c.x, c.z + 5); run(w, 1); t.ask = { res: 'food', n: 200, pay: 220, until: w.time + 200, sent: false }; expect(p.answer(t)).toBe(null); expect(p.answer(t)).toBeTruthy(); expect(w.players[0].res.food).toBe(4800); const rel = t.rel; run(w, 350); expect(t.ask === null || !t.ask.sent).toBe(true); expect(t.rel).toBeGreaterThanOrEqual(rel + BOND.ask);
  });
  it('договор, союз и золотой век', () => {
    const { w, p } = ready(); for (const t of p.towns) { expect(p.agree(t)).toBeTruthy(); t.rel = 90; expect(p.agree(t)).toBe(null); expect(t.pact).toBe(true); expect(p.agree(t)).toBe(null); expect(t.union).toBe(true); } expect(p.allies).toBe(3); const gold = w.players[0].earned; run(w, 200); expect(w.players[0].earned).toBeGreaterThan(gold); expect(w.over).toBe(null); w.players[0].age = 3; run(w, 2); expect(w.over).toBe('win'); w.over = null; run(w, 5); expect(w.over).toBe(null);
  });
  it('торговля не вывозит то, о чём просит город', () => {
    const { w, p } = ready(), t = p.towns[0], c = w.castle(0)!; w.addUnit('cart', 0, c.x, c.z + 5); w.players[0].res.food = 350; for (const q of p.towns) { q.ask = null; q.askAt = 1e9; } p.towns[1].ask = { res: 'food', n: 300, pay: 330, until: 1e9, sent: false }; t.sell = 'food'; expect(p.send(t)).toBe(null); run(w, 30);
    expect(w.players[0].res.food).toBeGreaterThanOrEqual(300); p.towns[1].ask = null; const had = w.players[0].res.food; run(w, 10); expect(w.players[0].res.food).toBeLessThan(had);
  });
  it('золотой век достижим за разумное время одной торговлей и просьбами', () => {
    const { w, p } = ready(), c = w.castle(0)!, r = w.players[0].res; put(w, 'market'); for (let i = 0; i < 6; i++) w.addUnit('cart', 0, c.x - 3 + i, c.z + 5); Object.assign(r, { wood: 300, food: 300, stone: 300, gold: 100 }); w.players[0].age = 3; w.recount();
    run(w, 3600, () => { r.wood += 2; r.food += 2; r.stone += 1.5; for (const t of p.towns) { p.answer(t); p.agree(t); if (p.on(t).length < 2) p.send(t); } });
    expect(w.over).toBe('win'); const min = w.time / 60; expect(min).toBeGreaterThan(8); expect(min).toBeLessThan(45);
  });
  it('на архипелаге торгуют кораблями', () => {
    const w = calm('isles', 3), port = put(w, 'port'); rich(w); meet(w); const p = w.peace!; expect(w.train(port, 'tradeship')).toBe(true); run(w, 28); const u = w.units.find((q) => q.type === 'tradeship')!; w.give(u, null); const t = p.towns.find((q) => p.reaches(u, q))!; expect(t).toBeTruthy(); expect(p.send(t, u)).toBe(null); expect(trip(w, p, t, 500)).toBe(true);
  });
});
