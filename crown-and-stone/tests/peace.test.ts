import { describe, expect, it } from 'vitest';
import { MAPS, MapSize } from '../src/sim/maps';
import { BOND, DEAL, Peace, Town } from '../src/sim/peace';
import { BUILDINGS, BuildingId, PEACE_IDS, isPeaceful } from '../src/sim/defs';
import { CRAFTING, CRATE, CURIOS, FEAST, RECIPES, TRIP, WARES, WARE_IDS } from '../src/sim/wares';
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
  it('рынок берёт изделия, но дешевле любого города', () => {
    const { w, p } = ready(), r = w.players[0].res; for (const g of WARE_IDS) { p.wares[g] = 30; for (const t of p.towns) expect(p.stallPay(g, 10), g).toBeLessThan(p.warePrice(g, t) * 10); expect(p.stallPay(g, 10), g).toBeGreaterThan(p.warePrice(g) * 10); }
    const gold = r.gold, sum = p.stallPay('pots', 12); expect(p.vend('pots', 12)).toBe(null); expect(p.wares.pots).toBe(18); expect(r.gold).toBe(gold + sum); expect(p.vend('pots', 19)).toBeTruthy(); expect(p.vend('pots', 0)).toBeTruthy(); expect(p.wares.pots).toBe(18);
  });
  it('продаёт ровно столько, сколько назначено, и останавливается', () => {
    const { w, p, t } = ready(), c = w.castle(0)!; for (let i = 0; i < 3; i++) w.addUnit('cart', 0, c.x - 2 + i * 2, c.z + 5); run(w, 1); for (const q of p.towns) q.askAt = 1e9; const r = t.folk.needs, had = w.players[0].res[r]; t.sell = r; p.setLeft(t, false, 250); for (let i = 0; i < 3; i++) expect(p.send(t)).toBe(null);
    run(w, 500); expect(w.players[0].res[r]).toBe(had - 250); expect(t.sell).toBe(null); expect(t.left.sell).toBe(null); expect(t.earned).toBeGreaterThan(200);
  });
  it('закупает ровно столько, сколько назначено, а лишние караваны пустыми не гоняет', () => {
    const { w, p, t } = ready(), c = w.castle(0)!; for (let i = 0; i < 3; i++) w.addUnit('cart', 0, c.x - 2 + i * 2, c.z + 5); run(w, 1); for (const q of p.towns) q.askAt = 1e9; const r = t.folk.makes ?? 'wood', had = w.players[0].res[r]; t.sell = null; p.setGood(t, r, true); p.setLeft(t, true, 130); for (let i = 0; i < 3; i++) expect(p.send(t)).toBe(null);
    run(w, 500); expect(w.players[0].res[r]).toBe(had + 130); expect(t.buy).toBe(null); expect(t.trips).toBe(2);
  });
  it('отозванный с дороги груз снова ждёт отправки', () => {
    const { w, p, t } = ready(), c = w.castle(0)!, u = w.addUnit('cart', 0, c.x, c.z + 5); run(w, 1); for (const q of p.towns) q.askAt = 1e9; const r = t.folk.needs, had = w.players[0].res[r]; t.sell = r; p.setLeft(t, false, 100); p.send(t); for (let i = 0; i < 300 && !p.vans.get(u.id)!.n; i++) run(w, 1);
    expect(t.left.sell).toBe(0); expect(p.recall(t)).toBe(null); expect(t.left.sell).toBe(100); run(w, 200); expect(w.players[0].res[r]).toBe(had); expect(t.sell).toBe(r);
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

describe('мастерские, ярмарки и путешествия', () => {
  const town = () => { const w = calm(), p = w.peace!; rich(w); for (const q of [...w.nodes]) if (q.type === 'tree') w.removeNode(q); meet(w); for (const t of p.towns) t.askAt = 1e9; return { w, p }; };
  /** Поставить рядом с другим зданием, не дальше шести клеток. */
  const by = (w: World, t: BuildingId, a: Building): Building => { for (let r = 2; r < 9; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (w.canPlace(t, a.cx + i, a.cz + j, 0, 0)) return w.addBuilding(t, 0, a.cx + i, a.cz + j, true); } throw new Error('нет места: ' + t); };
  it('новые постройки есть только в мирной игре и открываются по мере роста города', () => {
    const w = calm(), P = w.players[0], left = new Set<BuildingId>(PEACE_IDS); expect(PEACE_IDS.length).toBe(17); rich(w); expect(PEACE_IDS.some((t) => !w.whyNotBuild(0, t))).toBe(false); const by: number[] = [];
    for (const age of [1, 2, 3, 4]) { P.age = age; for (const t of Object.keys(BUILDINGS) as BuildingId[]) if (!isPeaceful(t) && BUILDINGS[t].age <= age) P.built.add(t); for (let k = 0; k < 6; k++) for (const t of [...left]) if (!w.whyNotBuild(0, t)) { left.delete(t); P.built.add(t); } by.push(left.size); }
    expect(left.size).toBe(0); for (let i = 1; i < 4; i++) expect(by[i]).toBeLessThan(by[i - 1]);
    for (const o of [{ opponents: 1 }, { opponents: 2, mission: { id: 'thirst', stars: 0, flags: {} } }]) { const war = new World({ map: 'dunes', seed: 1, difficulty: 'easy', ...o } as ConstructorParameters<typeof World>[0]); expect(PEACE_IDS.every((t) => war.locked(0, t))).toBe(true); }
  });
  it('мастерская тратит сырьё и делает изделия, сосед её ускоряет', () => {
    const { w, p } = town(), b = put(w, 'gingerbread'), food = w.players[0].res.food; expect(p.helpers(b)).toBe(0); const slow = p.speed(b); run(w, 41); expect(p.wares.sweets).toBeGreaterThanOrEqual(CRAFTING.batch * 2 - 1); expect(w.players[0].res.food).toBeLessThan(food); by(w, 'windmill', b); expect(p.helpers(b)).toBe(1); expect(p.speed(b)).toBeGreaterThan(slow * 1.2);
    p.toggle(b); const n = p.wares.sweets; run(w, 60); expect(p.wares.sweets).toBeLessThanOrEqual(n); expect(p.whyIdle(b)).toContain('Остановлена'); p.toggle(b); w.players[0].res.food = 40; expect(p.whyIdle(b)).toContain('Не хватает'); w.players[0].res.food = 5000; p.wares.sweets = p.store; expect(p.whyIdle(b)).toContain('полон'); put(w, 'guestyard'); expect(p.whyIdle(b)).toBe(null);
  });
  it('сукну нужна овчарня, сидру сад, окорокам свиноферма', () => {
    const { w, p } = town(); for (const [t, from] of [['weavery', 'sheepfold'], ['cidery', 'orchard'], ['smokehouse', 'pigsty']] as const) { const b = put(w, t), g = RECIPES[t]!.ware; expect(p.whyIdle(b)).toContain('рядом'); run(w, 25); expect(p.wares[g]).toBe(0); const q = by(w, from, b); if (q.def.ripen) { q.ripe = 0; expect(p.helpers(b)).toBe(0); q.ripe = 1; } expect(p.whyIdle(b)).toBe(null); run(w, 26); expect(p.wares[g]).toBeGreaterThan(0); }
  });
  it('жители покупают изделия и радуются', () => { const { w, p } = town(); put(w, 'house'); p.wares.pots = 20; p.wares.cloth = 20; const mood = w.moodParts(0).reduce((s, q) => s + q.n, 0), gold = w.players[0].earned; run(w, 45); expect(p.wares.pots).toBeLessThan(20); expect(w.players[0].earned).toBeGreaterThan(gold); expect(w.moodParts(0).reduce((s, q) => s + q.n, 0)).toBeGreaterThan(mood); });
  it('караван берёт изделия, которые в городе любят, и продаёт их сверх товара', () => {
    const { w, p } = town(), t = p.towns[0], c = w.castle(0)!, g = t.folk.likes[0]; put(w, 'market'); const u = w.addUnit('cart', 0, c.x, c.z + 5); p.wares[g] = 50; expect(p.send(t)).toBe(null); for (let i = 0; i < 40 && !p.vans.get(u.id)!.crate; i++) run(w, 1); expect(p.vans.get(u.id)!.crate).toEqual({ ware: g, n: CRATE.load }); expect(p.wares[g]).toBe(50 - CRATE.load); const n = t.trips; for (let i = 0; i < 400 && t.trips === n; i++) run(w, 1); expect(p.vans.get(u.id)!.crate).toBe(null); expect(p.vans.get(u.id)!.purse).toBeGreaterThan(CRATE.load * WARES[g].price);
  });
  it('просьбу об изделиях выполняют со склада', () => {
    const { w, p } = town(), t = p.towns[0], c = w.castle(0)!; put(w, 'market'); w.addUnit('cart', 0, c.x, c.z + 5); run(w, 1); t.ask = { res: 'wood', ware: 'pots', n: 12, pay: 118, until: w.time + 200, sent: false }; expect(p.answer(t)).toContain('посуды'); p.wares.pots = 15; expect(p.spare('pots')).toBe(3); expect(p.answer(t)).toBe(null); expect(p.wares.pots).toBe(3); const rel = t.rel; run(w, 350); expect(t.ask === null || !t.ask.sent).toBe(true); expect(t.rel).toBeGreaterThanOrEqual(rel + BOND.ask);
  });
  it('ярмарка продаёт изделия дороже, радует жителей и соседей, а потом нужен перерыв', () => {
    const { w, p } = town(), b = put(w, 'fairground'); expect(p.holdFeast(b)).toContain('вида изделий'); for (const g of WARE_IDS.slice(0, FEAST.kinds)) p.wares[g] = FEAST.n; const gold = p.feastGold(b), had = w.players[0].earned, rel = p.towns[0].rel; expect(p.holdFeast(b)).toBe(null); expect(p.feasting).toBe(true); expect(p.towns[0].rel).toBeGreaterThan(rel); expect(w.moodParts(0).some((q) => q.name === 'Ярмарка')).toBe(true);
    run(w, FEAST.time + 2); expect(p.feasting).toBe(false); expect(Math.abs(w.players[0].earned - had - gold)).toBeLessThan(10); expect(p.holdFeast(b)).toContain('Следующая');
  });
  it('путешественники привозят товары и все диковины по одной', () => {
    const { w, p } = town(); put(w, 'embassy'); const gold = w.players[0].earned; expect(p.explore('goods')).toBe(null); expect(p.explore('curio')).toBeTruthy(); run(w, TRIP.time + 1); expect(w.players[0].earned).toBeGreaterThanOrEqual(gold + TRIP.gold[0]);
    for (let i = 0; i < CURIOS.length; i++) { expect(p.curios).toBe(i); rich(w); expect(p.explore('curio')).toBe(null); run(w, TRIP.time + 1); } expect(p.curios).toBe(CURIOS.length); expect(p.whyNotTrip('curio')).toContain('уже у вас'); expect(p.boon('mood')).toBeGreaterThan(0);
  });
  it('у каждого памятника своя сила', () => {
    const { w, p } = town(), shop = put(w, 'joiner'), v = p.speed(shop), food = p.help(0, 'food'), price = p.warePrice('pots', p.towns[0]); put(w, 'ploughman'); expect(p.help(0, 'food')).toBeGreaterThan(food); put(w, 'clocktower'); expect(p.speed(shop)).toBeGreaterThan(v); put(w, 'glasshouse'); expect(p.warePrice('pots', p.towns[0])).toBeGreaterThan(price);
    const cart = () => w.addUnit('cart', 0, w.castle(0)!.x, w.castle(0)!.z + 5); const a = cart(); run(w, 1); const s = a.def.speed; put(w, 'wayfarer'); run(w, 1); const b = cart(); run(w, 1); expect(b.def.speed).toBeGreaterThan(s); const room = p.room(); put(w, 'guestyard'); expect(p.room()).toBeGreaterThan(room); expect(p.power('obelisk')).toBe(0); put(w, 'obelisk'); expect(p.power('obelisk')).toBeGreaterThan(0);
  });
});
