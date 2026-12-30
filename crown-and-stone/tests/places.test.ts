import { describe, expect, it } from 'vitest';
import { MAPS, MapSize } from '../src/sim/maps';
import { UnitId } from '../src/sim/defs';
import { BEER, CAVE, Cave, Host, QUEST, QuestId, TREAT, isPlace } from '../src/sim/places';
import { BANDIT, GameEvent, GameOptions, World } from '../src/sim/world';

const make = (o: Partial<GameOptions> = {}) => { const w = new World({ map: 'valley', seed: 5, opponents: 0, difficulty: 'normal', size: 'big', ...o }); w.players[0].res = { wood: 5000, food: 5000, stone: 5000, gold: 5000 }; return w; };
const log: GameEvent[] = [];
const run = (w: World, sec: number, stop: () => boolean = () => false) => { for (let i = 0; i < sec * 20 && !stop(); i++) { w.tick(); log.push(...w.events); w.events.length = 0; } };
const squad = (w: World, type: UnitId, at: { x: number; z: number }, n: number, off = 4) => Array.from({ length: n }, (_, i) => { const s = w.nearestFree(at.x + (i % 4) - 1.5, at.z + off + ((i / 4) | 0), 0)!; const u = w.addUnit(type, 0, s.x, s.z); u.homeX = s.x; u.homeZ = s.z; return u; });
/** Пещера с нужными хозяевами, вокруг никого лишнего. */
const cave = (w: World, kind: Cave['kind']) => { const c = w.places!.caves[0]; c.kind = kind; c.foes = null; for (const u of [...w.units]) if (u.owner >= BANDIT) w.leave(u); return c; };
const go = (w: World, us: ReturnType<typeof squad>, id: number) => us.forEach((u) => w.give(u, { t: 'visit', id }));
const take = (w: World, kind: Host['kind'], id: QuestId) => { const p = w.places!, h = p.hosts.find((q) => q.kind === kind)!; h.met = true; for (const u of [...w.units]) if (u.owner >= BANDIT) w.leave(u); for (let i = 0; i < 60; i++) { h.offers = []; h.last = null; expect(p.ask(h)).toBeNull(); const k = h.offers.findIndex((q) => q.id === id); if (k >= 0 && p.accept(h, k)) return { h, q: h.quest! }; } throw new Error('нет задания ' + id); };

describe('расстановка', () => {
  for (const m of MAPS) for (const size of ['small', 'big', 'huge'] as MapSize[]) it(`${m.name}, ${size}: есть и пиво, и пещеры, и таверна, и замок, до них можно дойти`, () => {
    for (const seed of [1, 7]) {
      const w = make({ map: m.id, size, seed, opponents: m.maxPlayers - 1 }), p = w.places!, l = w.nodes.filter((q) => isPlace(q.type)), S = w.map.starts[0];
      expect(l.filter((q) => q.type === 'keg').length).toBeGreaterThanOrEqual(2); expect(p.caves.length).toBeGreaterThanOrEqual(2); expect(p.hosts.filter((h) => h.kind === 'inn').length).toBeGreaterThanOrEqual(1); expect(p.hosts.filter((h) => h.kind === 'keep').length).toBeGreaterThanOrEqual(1);
      expect(new Set(p.hosts.map((h) => h.name)).size).toBe(p.hosts.length); for (const q of l) { expect(Math.hypot(q.x - S.x, q.z - S.z)).toBeGreaterThan(9.5); for (let j = -1; j <= q.size; j++) for (let i = -1; i <= q.size; i++) if (i < 0 || j < 0 || i === q.size || j === q.size) expect(w.map.terrain[(q.cz + j) * w.n + q.cx + i]).toBe(0); }
      const inn = p.hosts.find((h) => h.kind === 'inn')!, near = p.door(inn.q); expect(w.land[w.cell(near.x, near.z)]).toBe(w.land[w.cell(S.x + 4, S.z)]);
    }
  });
  it('одинаковое зерно даёт одинаковые места, в кампании их нет', () => {
    const f = (w: World) => w.nodes.filter((q) => isPlace(q.type)).map((q) => [q.type, q.cx, q.cz]); expect(f(make())).toEqual(f(make())); const w = new World({ map: 'valley', seed: 2, opponents: 0, difficulty: 'easy', mission: { id: 'ashes', stars: 0, flags: {} } }); expect(w.places).toBeNull(); expect(f(w)).toEqual([]);
  });
});

describe('пиво', () => {
  it('лечит отряд, пьянит на 10 секунд, бочонок исчезает', () => {
    const w = make(), k = w.nodes.find((q) => q.type === 'keg')!; for (const u of [...w.units]) if (u.owner >= BANDIT) w.leave(u); const us = squad(w, 'swordsman', k, 6); us.forEach((u) => (u.hp = 20)); go(w, us, k.id); run(w, 15, () => k.dead); expect(k.dead).toBe(true);
    for (const u of us) { expect(u.hp).toBe(u.maxHp); expect(u.drunk - w.time).toBeCloseTo(BEER.time, 1); } run(w, 11); expect(us.every((u) => u.drunk < w.time)).toBe(true);
  });
  it('мимо проходят не выпивая, пьяный медленнее и бьёт слабее', () => {
    const w = make(), k = w.nodes.find((q) => q.type === 'keg')!; squad(w, 'spearman', k, 3, 1); run(w, 3); expect(k.dead).toBe(false);
    const way = (drunk: boolean) => { const v = make(), u = squad(v, 'swordsman', { x: v.castle(0)!.x, z: v.castle(0)!.z + 4 }, 1)[0], x = u.x; if (drunk) u.drunk = 1e9; v.give(u, { t: 'move', x: x + 9, z: u.z }); run(v, 2.5); return u.x - x; }; expect(way(true)).toBeLessThan(way(false) * 0.85);
    const hit = (drunk: boolean) => { const v = make(), k = v.nodes.find((q) => q.type === 'keg')!; for (const u of [...v.units]) if (u.owner >= BANDIT) v.leave(u); const p = squad(v, 'swordsman', k, 1)[0], f = v.addUnit('bandit', BANDIT, p.x + 0.8, p.z); f.hp = f.maxHp = 9999; f.cd = 1e9; if (drunk) p.drunk = 1e9; run(v, 40); return 9999 - f.hp; }; expect(hit(true)).toBeLessThan(hit(false) * 0.65);
  });
});

describe('пещеры', () => {
  for (const kind of ['beast', 'gang', 'hoard'] as const) it(`отряд входит, побеждает и выходит с добычей: ${kind}`, () => {
    const w = make(), c = cave(w, kind); w.players[0].popCap = 80; const us = squad(w, 'swordsman', c.q, 8); w.recount(); const pop = w.players[0].pop, gold = w.players[0].res.gold; go(w, us, c.q.id); run(w, 12, () => c.in.length === 8); expect(c.in.length).toBe(8); expect(w.units.some((u) => us.includes(u))).toBe(false); w.recount(); expect(w.players[0].pop).toBe(pop); expect(w.everyone().filter((u) => us.includes(u))).toHaveLength(8);
    run(w, 90, () => c.phase === 'done'); expect(c.phase).toBe('done'); expect(w.players[0].res.gold - gold).toBeGreaterThanOrEqual(CAVE.gold[0]); const alive = us.filter((u) => !u.dead); console.log(kind, 'уровень', c.lvl, 'хозяева', c.foes!.map((f) => f.type).join(), 'выжили', alive.length, 'здоровье', alive.map((u) => Math.round((u.hp / u.maxHp) * 100)).join()); expect(alive.length).toBeGreaterThan(4); for (const u of alive) { expect(w.unit(u.id)).toBe(u); expect(w.canPass(w.cell(u.x, u.z), 0)).toBe(true); } expect(new Set(w.units).size).toBe(w.units.length);
    const v = squad(w, 'spearman', c.q, 1); go(w, v, c.q.id); run(w, 8); expect(v[0].dead).toBe(false); expect(v[0].order).toBeNull();
  });
  it('можно отступить, а слабый отряд гибнет, и хозяева остаются ранеными', () => {
    const w = make(), c = cave(w, 'gang'), us = squad(w, 'swordsman', c.q, 3); go(w, us, c.q.id); run(w, 30, () => c.phase === 'fight'); run(w, 2); w.places!.retreat(c); expect(c.in).toHaveLength(0); expect(c.phase).toBe('closed'); expect(w.units.filter((u) => us.includes(u)).length).toBeGreaterThan(0);
    const one = squad(w, 'archer', c.q, 1); one[0].hp = 5; for (const u of us) if (!u.dead) w.kill(u); const lost = w.players[0].stats.lost; go(w, one, c.q.id); run(w, 60, () => one[0].dead && c.phase === 'closed'); expect(one[0].hp).toBe(0); expect(w.players[0].stats.lost).toBe(lost + 1); expect(c.phase).toBe('closed'); run(w, 5); expect(w.units.includes(one[0])).toBe(false);
  });
  it('из пещеры герой не бьёт боевым навыком, а после выхода снова может', () => {
    const w = make({ champ: { id: 'anton', xp: 0, bonus: 9, skills: ['iron'] } }), h = w.units.find((u) => u.type === 'anton')!, c = cave(w, 'gang'), us = squad(w, 'swordsman', c.q, 3), s = w.nearestFree(c.q.x, c.q.z + 5, 0)!; h.x = h.px = s.x; h.z = h.pz = s.z; go(w, [h, ...us], c.q.id); run(w, 30, () => c.phase === 'fight');
    expect(c.in).toContain(h); expect(w.blows.use(h, h.x + 4, h.z + 4)).not.toBeNull(); expect(w.blows.leaps).toHaveLength(0); w.places!.retreat(c); expect(w.unit(h.id)).toBe(h); expect(w.blows.whyNot(h)).toBeNull();
  });
  it('крестьяне без оружия и осадные машины внутрь не идут', () => { const w = make(), c = cave(w, 'gang'), us = [...squad(w, 'worker', c.q, 1), ...squad(w, 'catapult', c.q, 1, 6)]; go(w, us, c.q.id); run(w, 12); expect(c.in).toHaveLength(0); expect(us.every((u) => !u.dead)).toBe(true); });
  it('в «Мире» в пещерах только сокровища, туда могут зайти и крестьяне', () => { const w = make({ peace: 3 }); expect(w.places!.caves.every((c) => c.kind === 'hoard')).toBe(true); const c = w.places!.caves[0], us = squad(w, 'worker', c.q, 2); go(w, us, c.q.id); run(w, 30, () => c.phase === 'done'); expect(c.phase).toBe('done'); expect(us.every((u) => !u.dead)).toBe(true); });
});

describe('таверны и замки', () => {
  it('первый визит открывает разговор с двумя заданиями, отказ его закрывает', () => { const w = make(), h = w.places!.hosts[0], us = squad(w, 'spearman', h.q, 5); go(w, us, h.q.id); run(w, 10, () => !!w.places!.talk); expect(w.places!.talk).toBe(h); expect(h.offers).toHaveLength(2); const o = [...h.offers]; w.places!.later(); run(w, 6); expect(w.places!.talk, 'отряд не открывает разговор заново').toBeNull(); expect(w.places!.ask(h)).toBeNull(); expect(h.offers).toEqual(o); });
  it('припасы: без них не засчитывают, с ними платят', () => { const w = make(), r = w.players[0].res; r.wood = r.food = r.stone = 0; const { h, q } = take(w, 'inn', 'bring'); const u = squad(w, 'worker', h.q, 1); go(w, u, h.q.id); run(w, 8); expect(h.quest).toBe(q); r[q.res!] = q.n! + 5; const gold = r.gold; go(w, u, h.q.id); run(w, 5); expect(h.quest).toBeNull(); expect(r[q.res!]).toBe(5); expect(r.gold).toBe(gold + q.pay.gold); expect(w.places!.whyNotTalk(h)).toContain('Новая работа'); });
  for (const id of ['rob', 'beast'] as const) it(`бой: ${id}, восемь мечников справляются`, () => { const w = make(), { h, q } = take(w, 'inn', id), us = squad(w, 'swordsman', q.at!, 8, 5); w.orderMove(us, q.at!.x, q.at!.z, true); run(w, 80, () => !h.quest); expect(h.done).toBe(1); console.log(id, 'выжили', us.filter((u) => !u.dead).length); expect(us.filter((u) => !u.dead).length).toBeGreaterThan(5); });
  it('пропавшего ученика находят, и он остаётся', () => { const w = make(), { h, q } = take(w, 'inn', 'lost'); expect(Math.hypot(q.man!.x - q.at!.x, q.man!.z - q.at!.z)).toBeLessThan(4.5); w.players[0].popCap = 50; run(w, 5); expect(h.quest).toBe(q); squad(w, 'spearman', q.man!, 1, 1); run(w, 2); expect(h.quest).toBeNull(); expect(q.man!.owner).toBe(0); expect(w.units.includes(q.man!)).toBe(true); });
  it('письмо доставляет любой боец', () => { const w = make(), { h, q } = take(w, 'inn', 'letter'), to = w.places!.hosts[q.to!], us = squad(w, 'worker', to.q, 1); go(w, us, to.q.id); run(w, 10, () => !h.quest); expect(h.done).toBe(1); expect(w.places!.talk).toBeNull(); });
  it('тайна пещеры раскрыта, когда её зачистили', () => { const w = make(), { h, q } = take(w, 'inn', 'cave'), us = squad(w, 'swordsman', q.cave!.q, 10); go(w, us, q.cave!.q.id); run(w, 90, () => !h.quest); expect(h.done).toBe(1); });
  it('осада: с войском замок стоит и даёт двух воинов, без войска нет', () => {
    for (const help of [true, false]) { const w = make(), c = w.castle(0)!; for (let i = 0; i < 4; i++) { const s = w.nearestFree(c.x + 8, c.z + i * 4, 0)!; w.addBuilding('house', 0, s.x | 0, s.z | 0, true); } w.recount(); const { h, q } = take(w, 'keep', 'siege'), us = help ? squad(w, 'swordsman', h.q, 8) : [], n = w.units.length; run(w, 200, () => !h.quest); expect(h.done).toBe(help ? 1 : 0); expect(w.units.some((u) => u.owner === BANDIT)).toBe(false); if (help) expect(w.units.length).toBe(n - us.filter((u) => u.dead).length + 2); expect(q.count).toBe(5); }
  });
  it('время выходит, задания кончаются, угощение лечит', () => {
    const w = make(), { h, q } = take(w, 'inn', 'lost'); run(w, QUEST.time + 1); expect(h.quest).toBeNull(); expect(h.done).toBe(0); expect(q.man!.dead).toBe(true); h.done = QUEST.inn; h.next = 0; expect(w.places!.ask(h)).toContain('выполнены');
    expect(w.places!.treat(h)).toContain('нет ваших'); const u = squad(w, 'archer', h.q, 1, 3)[0]; u.hp = 5; const g = w.players[0].res.gold; expect(w.places!.treat(h)).toBeNull(); expect(u.hp).toBe(u.maxHp); expect(w.players[0].res.gold).toBe(g - TREAT.gold);
  });
  it('в «Мире» никаких боевых заданий', () => { const w = make({ peace: 3 }), p = w.places!; for (const h of p.hosts) { h.met = true; for (let i = 0; i < 30; i++) { h.offers = []; p.ask(h); for (const q of h.offers) expect(['bring', 'lost', 'letter', 'cave']).toContain(q.id); p.later(); } } });
  it('на архипелаге отряд приплывает прямо в пещеру', () => {
    const w = make({ map: 'isles', seed: 3 }), S = w.map.starts[0], home = w.land[w.cell(S.x + 4, S.z)], c = w.places!.caves.find((q) => { const d = w.places!.door(q.q); return w.land[w.cell(d.x, d.z)] !== home; }); if (!c) return; for (const u of [...w.units]) if (u.owner >= BANDIT) w.leave(u); w.players[0].popCap = 90; let s = null as { x: number; z: number } | null; for (let r = 2; r < 60 && !s; r++) for (let a = 0; a < 6.28 && !s; a += 0.1) { const x = S.x + Math.cos(a) * r, z = S.z + Math.sin(a) * r, k = w.cell(x, z); if (w.sea[k] && w.bodySize[w.body[k]] > 400) s = { x, z }; }
    w.addUnit('transport', 0, s!.x, s!.z); const us = squad(w, 'swordsman', S, 6, 5); expect(w.ferry(us, c.q.x, c.q.z + 2.1, false, undefined, { t: 'visit', id: c.q.id })).toBe(6); run(w, 240, () => c.in.length > 0); expect(c.in.length).toBeGreaterThan(0);
  });
});
