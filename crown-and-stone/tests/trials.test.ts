import { describe, expect, it } from 'vitest';
import { BuildingId } from '../src/sim/defs';
import { MAPS, MapSize } from '../src/sim/maps';
import { LUCK, RAID, TRIALS, TrialId } from '../src/sim/trials';
import { BANDIT, Building, GameEvent, World } from '../src/sim/world';

const make = (map = 'valley', seed = 5, size: MapSize = 'big') => new World({ map, seed, opponents: 1, difficulty: 'novice', size, peace: 3, trials: true });
const run = (w: World, sec: number, each?: () => void) => { const out: GameEvent[] = []; for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); if (i % 20 === 0) each?.(); out.push(...w.events); w.events.length = 0; } return out; };
const put = (w: World, t: BuildingId): Building => { const c = w.castle(0)!; w.reveal = true; for (let r = 4; r < 40; r++) for (let a = 0; a < 6.28; a += 0.1) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (w.canPlace(t, x, z, 0, 1)) { w.reveal = false; return w.addBuilding(t, 0, x, z, true); } } throw new Error('нет места: ' + t); };
const rich = (w: World) => Object.assign(w.players[0].res, { wood: 5000, food: 5000, stone: 5000, gold: 5000 });
/** Тишина: сами по себе набеги и события не начинаются. */
const still = (w: World) => { const t = w.trials as unknown as { nextRaid: number; nextLuck: number }; t.nextRaid = t.nextLuck = 1e9; };

describe('мир с испытаниями', () => {
  for (const m of MAPS) it(`${m.name}: лагерь есть, стоит не у города, армия открыта, верфь закрыта`, () => {
    for (const seed of [1, 7]) { const w = make(m.id, seed), q = w.trials!, s = w.map.starts[0]; expect(q.camps.length, `зерно ${seed}`).toBeGreaterThan(0); for (const c of q.camps) { expect(Math.hypot(c.x - s.x, c.z - s.z)).toBeGreaterThan(24); expect(w.peace!.towns.every((t) => Math.hypot(t.x - c.x, t.z - c.z) > 15)).toBe(true); } expect(w.locked(0, 'barracks')).toBe(false); expect(w.locked(0, 'shipyard')).toBe(true); expect(w.players.length).toBe(1); expect(w.hostile(0, BANDIT)).toBe(true); expect(w.hostile(BANDIT, 8)).toBe(false); }
  });
  it('спокойный мир остаётся спокойным', () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'novice', peace: 3 }); expect(w.trials).toBe(null); expect(w.quiet).toBe(true); expect(w.locked(0, 'barracks')).toBe(true); const war = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'novice', trials: true }); expect(war.trials).toBe(null); expect(war.quiet).toBe(false); });
  it('о набеге предупреждают, и от него можно откупиться', () => {
    const w = make(), q = w.trials!; still(w); q.muster(); expect(q.raid!.phase).toBe('warn'); expect(q.raid!.n).toBeGreaterThanOrEqual(RAID.n); w.players[0].res.gold = 0; expect(q.pay()).toContain('золота'); w.players[0].res.gold = 500; const cost = q.ransom; expect(q.pay()).toBe(null); expect(w.players[0].res.gold).toBe(500 - cost); expect(q.raid).toBe(null); run(w, RAID.warn + 5); expect(q.raid).toBe(null);
  });
  it('стража отбивает набег и получает трофеи', () => {
    const w = make(), q = w.trials!, c = w.castle(0)!; still(w); for (let i = 0; i < 12; i++) w.addUnit('swordsman', 0, c.x - 3 + (i % 6), c.z + 5 + (i > 5 ? 1 : 0)); q.muster(); const gold = w.players[0].earned; const ev = run(w, RAID.warn + 160, () => { const u = q.raid && [...q.raid.us.keys()].map((id) => w.unit(id)).find((u) => u); if (u) { const l = w.units.filter((k) => k.owner === 0 && w.fights(k)); w.orderMove(l, u.x, u.z, true); } still(w); });
    expect(q.beaten).toBe(1); expect(w.players[0].earned).toBeGreaterThanOrEqual(gold + RAID.n * RAID.prize); expect(ev.some((e) => e.t === 'trial' && e.k === 'won')).toBe(true);
  });
  it('без защиты разбойники уносят немного золота и уходят, замок цел', () => {
    const w = make(), q = w.trials!; still(w); w.players[0].res.gold = 1000; q.muster(); const ev = run(w, RAID.warn + RAID.fight + RAID.leave + 160, () => still(w)); expect(w.over).toBe(null); expect(w.castle(0)).toBeTruthy(); expect(q.raid).toBe(null); expect(w.players[0].res.gold).toBeGreaterThan(1000 - RAID.most * RAID.bag); expect(ev.some((e) => e.t === 'trial' && /уносят|ни с чем|отбит/.test(e.text))).toBe(true); expect(w.units.filter((u) => u.owner === BANDIT && !u.camp).length).toBe(0);
  });
  it('снег, неурожай, простуда и урожай меняют работу, а нужные здания смягчают беду', () => {
    const w = make(), q = w.trials!, p = w.peace!; still(w); const food = p.help(0, 'food'); q.begin('snow'); expect(p.help(0, 'food')).toBeCloseTo(food * LUCK.food.cold * LUCK.work.cold); expect(q.cart).toBe(LUCK.cart); expect(q.cheer().length).toBe(1); put(w, 'bonfire'); expect(q.cheer().length).toBe(0); run(w, TRIALS.snow.time + 2, () => still(w)); expect(q.now).toBe(null); expect(p.help(0, 'food')).toBeCloseTo(food);
    q.begin('hunger'); expect(q.yield('food')).toBe(LUCK.food.hunger); expect(q.yield('wood')).toBe(1); put(w, 'granary'); expect(q.yield('food')).toBe(LUCK.food.granary); q.begin('sick'); const m = q.cheer()[0].n; expect(q.yield('stone')).toBe(LUCK.work.sick); put(w, 'bathhouse'); expect(q.yield('stone')).toBe(LUCK.work.cured); expect(q.cheer()[0].n).toBeGreaterThan(m); q.begin('bounty'); expect(q.yield('food')).toBe(LUCK.food.bounty); q.begin('circus'); expect(q.cheer()[0].n).toBe(LUCK.mood.circus);
  });
  it('пожар не сжигает здание дотла, а колодец и крестьяне тушат его быстрее', () => {
    const fire = (well: boolean, hands: boolean) => { const w = make(), q = w.trials!; still(w); const b = put(w, 'house'); if (!hands) for (const u of w.units.filter((k) => k.owner === 0)) w.leave(u); if (well) put(w, 'well'); q.begin('fire'); expect(q.burning!.id).toBe(b.id); if (hands) w.mendWith(w.units.filter((u) => u.owner === 0).slice(0, 3), b); run(w, 1); let low = 1; let t = 0; while (q.now && t < 80) { run(w, 1); low = Math.min(low, b.hp / b.maxHp); t++; still(w); } expect(b.dead).toBeFalsy(); expect(low).toBeGreaterThan(0.05); return { low, t }; };
    const none = fire(false, false), well = fire(true, false), men = fire(false, true); expect(none.low).toBeLessThan(0.7); expect(well.low).toBeGreaterThan(none.low); expect(well.t).toBeLessThan(none.t); expect(men.t).toBeLessThan(none.t);
  });
  it('мыши, жила, переселенцы и хищники', () => {
    const w = make(), q = w.trials!, r = w.players[0].res; still(w); r.food = 1000; q.begin('mice'); expect(r.food).toBe(1000 - 1000 * LUCK.mice); const c = w.castle(0)!; w.addUnit('cat', 0, c.x, c.z + 4); q.begin('mice'); expect(r.food).toBe(880); const g = r.gold; q.begin('vein'); expect(r.gold).toBe(g + LUCK.vein); w.recount(); const n = w.units.filter((u) => u.type === 'worker' && u.owner === 0).length; q.begin('settlers'); expect(w.units.filter((u) => u.type === 'worker' && u.owner === 0).length).toBeGreaterThan(n);
    const wild = w.units.filter((u) => u.owner === 9).length; q.begin('wolves'); expect(w.units.filter((u) => u.owner === 9).length).toBeGreaterThan(wild); run(w, TRIALS.wolves.time + 70, () => still(w)); expect(q.now).toBe(null);
  });
  for (const map of ['valley', 'passes', 'dunes', 'isles']) it(`час игры на карте ${map}: события разные, первая непогода приходит рано, город выстоял со стражей`, () => {
    const w = make(map, 3), q = w.trials!, seen = new Set<TrialId>(); rich(w); const c = w.castle(0)!; w.players[0].age = 3; for (const t of ['house', 'house', 'house', 'house', 'mine', 'well', 'barracks'] as const) put(w, t); for (const a of [0, 1.6, 3.1, 4.7]) for (let r = 7; r < 14; r++) if (w.canPlace('tower', Math.round(c.x + Math.cos(a) * r), Math.round(c.z + Math.sin(a) * r), 0, 0)) { w.addBuilding('tower', 0, Math.round(c.x + Math.cos(a) * r), Math.round(c.z + Math.sin(a) * r), true); break; }
    for (let i = 0; i < 16; i++) w.addUnit(i % 2 ? 'archer' : 'swordsman', 0, c.x - 4 + (i % 8), c.z + 5 + (i > 7 ? 1 : 0)); let first = 0;
    run(w, 3000, () => { if (q.now) { seen.add(q.now.id); first ||= w.time; } const u = q.raid && [...q.raid.us.keys()].map((id) => w.unit(id)).find((u) => u && Math.hypot(u.x - c.x, u.z - c.z) < 30), l = w.units.filter((k) => k.owner === 0 && w.fights(k)); if (u) w.orderMove(l, u.x, u.z, true); if (l.length < 16) w.addUnit('archer', 0, c.x, c.z + 6); });
    expect(w.over).toBe(null); expect(first).toBeLessThan(200); expect(seen.size).toBeGreaterThanOrEqual(5); expect(q.raids).toBeGreaterThanOrEqual(5); expect(q.beaten).toBeGreaterThanOrEqual(3); expect(seen.has(map === 'dunes' ? 'snow' : 'sand')).toBe(false); if (map === 'isles') expect(seen.has('snow')).toBe(false);
  }, 90000);
});
