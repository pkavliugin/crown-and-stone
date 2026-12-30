import { BUILDINGS, BuildingId, DIFF, SEA_MIN, TRADE, VAST, isCivil, isPlot, isShore, isOre, NODES, Res, TechId, UnitId } from './defs';
import { CALM, TAXES } from './mood';
import { Navy } from './ai-navy';
import type { Building, Unit, World } from './world';

type Diff = (typeof DIFF)[keyof typeof DIFF];
/** Компьютерный правитель. Пользуется теми же приказами, что и человек. */
export class Ai {
  private clock = 0; private wave = 0; private lastWave = 0; private nextAttack: number; private attackers = new Set<number>(); private threat: { x: number; z: number; at: number } | null = null; private target = -1; private failed = new Map<string, number>(); /** Здание, на которое королевство сейчас копит. */ private goal: BuildingId | null = null;
  /** false: правитель только обороняется и не ходит в походы. */
  raids = true;
  /** Больше стольких бойцов он не набирает. */
  limit = Infinity;
  /** Военный флот и десанты. */
  readonly navy: Navy;
  constructor(private w: World, readonly p: number, private d: Diff) { this.nextAttack = d.firstAttack + p * 25; this.clock = p * 0.3; this.navy = new Navy(w, p, d); }
  onAttacked(x: number, z: number) { this.navy.alarm(x, z); const c = this.w.castle(this.p); if (c && Math.hypot(c.x - x, c.z - z) < 30) this.threat = { x, z, at: this.w.time }; }
  private mine(t: BuildingId, done = false) { return this.w.buildings.filter((b) => b.owner === this.p && b.type === t && (!done || b.done)); }

  update() {
    this.clock -= 0.05; if (this.clock > 0) return; this.clock = this.d.think; const w = this.w, me = w.players[this.p], castle = w.castle(this.p); if (!castle) return;
    const workers = w.units.filter((u) => u.owner === this.p && u.type === 'worker'), army = w.units.filter((u) => u.owner === this.p && !isCivil(u.def) && !u.def.naval);
    this.economy(workers, castle); this.build(workers, castle); this.techs(); this.improve(); this.fleet(); this.rule(); this.train(workers.length, castle); this.navy.update(this.threat, this.saving() || !!this.goal, this.raids); this.war(army, castle);
    // корабли съедают лес: на морских картах лишнее золото идёт на дерево
    if (w.vast && this.d.navy > 2 && me.res.wood < 160 && me.res.gold > 700 && this.mine('market', true).length) w.trade(this.p, 'wood', true);
    if (me.res.gold < 140 && this.mine('market', true).length) for (const r of ['wood', 'food', 'stone'] as const) if (me.res[r] > 380) { w.trade(this.p, r, false); break; }
  }
  /** Налоги в свободной игре: брать понемногу, когда золота мало, а люди довольны. */
  private rule() { const w = this.w, me = w.players[this.p]; if (w.mission || w.whyNotTax(this.p)) return; const calm = me.moodGoal - TAXES[me.tax].mood; if (!me.tax && me.res.gold < 250 && calm >= CALM + 8) w.setTax(this.p, 1); else if (me.tax && (me.res.gold > 500 || calm < CALM + 8)) w.setTax(this.p, 0); }
  /** Лодки: послать свободных на промысел и достроить флот до разумного числа. */
  private fleet() {
    const w = this.w; const boats = w.units.filter((u) => u.owner === this.p && (u.type === 'fishboat' || u.type === 'tradeship')); for (const u of boats) if (!u.order) w.autoSail(u);
    if (this.saving() && boats.length >= 2) return; for (const port of this.mine('port', true)) { if (port.queue.length) continue; const at = w.nodes.filter((q) => w.body[q.cz * w.n + q.cx] === port.body), fish = at.filter((q) => q.type === 'fish').length, shop = at.filter((q) => q.type === 'merchant').length; const n = (t: UnitId) => boats.filter((u) => u.type === t).length; if (n('fishboat') < Math.min(this.navy.apart ? 6 : 4, fish * 2)) w.train(port, 'fishboat'); else if (n('tradeship') < Math.min(3, shop * TRADE.ships)) w.train(port, 'tradeship'); }
  }
  private economy(workers: Unit[], castle: Building) {
    const w = this.w, me = w.players[this.p]; const n = { wood: 0, food: 0, stone: 0, gold: 0 } as Record<Res, number>; const idle: Unit[] = [];
    for (const u of workers) { if (u.order?.t === 'gather' || u.order?.t === 'return') { if (u.lastRes) n[u.lastRes]++; } else if (!u.order) idle.push(u); }
    const age = me.age; const want: Record<Res, number> = age === 1 ? { food: 0.45, wood: 0.4, gold: 0.1, stone: 0.05 } : this.navy.sea() ? { food: 0.28, wood: 0.36, gold: 0.24, stone: 0.12 }: { food: 0.36, wood: 0.27, gold: 0.25, stone: 0.12 };
    // если чего-то накопилось слишком много, туда не посылаем
    for (const r of Object.keys(want) as Res[]) { if (me.res[r] > 900) want[r] *= 0.25; if (me.res[r] < 60) want[r] *= 1.35; }
    const total = Math.max(1, workers.length); const need = (r: Res) => want[r] * total - n[r]; const order = () => (Object.keys(want) as Res[]).sort((a, b) => need(b) - need(a));
    for (const u of idle) for (const r of order()) if (this.send(u, r, castle)) { n[r]++; break; }
    // понемногу перераспределяем
    const o = order(), low = o[0], high = o[3]; if (need(low) > 2 && need(high) < -1.5) { const u = workers.find((q) => q.order?.t === 'gather' && q.lastRes === high && q.carry < 2); if (u) this.send(u, low, castle); }
  }
  private send(u: Unit, r: Res, castle: Building): boolean {
    const w = this.w; if (r === 'food') { const farm = w.buildings.find((f) => f.owner === this.p && f.done && f.type === 'pigsty' && !w.usersOf(f.id)) ?? this.mine('farm', true).find((f) => w.usersOf(f.id) === 0); const b = w.findNode(this.p, castle.x, castle.z, 'food', 20, u); const t = b ?? farm; if (t) { w.give(u, { t: 'gather', id: t.id }); return true; } return false; }
    if (r === 'gold') { const f = this.mine('sheepfold', true).find((q) => !w.usersOf(q.id)); if (f) { w.give(u, { t: 'gather', id: f.id }); return true; } }
    const drops = w.buildings.filter((b) => b.owner === this.p && b.done && b.def.drop?.includes(r)); let best, bs = 1e9; for (const d of drops) { const q = w.findNode(this.p, d.x, d.z, r, 15, u); if (q) { const s = Math.hypot(q.x - d.x, q.z - d.z) + Math.hypot(d.x - castle.x, d.z - castle.z) * 0.15; if (s < bs) { bs = s; best = q; } } }
    best ??= w.findNode(this.p, castle.x, castle.z, r, 40, u); if (!best) return false; w.give(u, { t: 'gather', id: best.id }); return true;
  }
  private build(workers: Unit[], castle: Building) {
    const w = this.w, me = w.players[this.p], t = w.time; const pending = w.buildings.filter((b) => b.owner === this.p && !b.done);
    for (const b of pending) if (!workers.some((u) => u.order?.t === 'build' && u.order.id === b.id)) { const u = this.builder(workers, b.x, b.z); if (u) w.give(u, { t: 'build', id: b.id }); }
    // чинить повреждённое
    if (!this.threat || t - this.threat.at > 12) { const dmg = w.buildings.find((b) => b.owner === this.p && b.done && b.hp < b.maxHp * 0.8 && b.type !== 'wall'); if (dmg && !workers.some((u) => u.order?.t === 'build' && u.order.id === dmg.id)) { const u = this.builder(workers, dmg.x, dmg.z); if (u) w.give(u, { t: 'build', id: dmg.id }); } }
    if (pending.length >= (me.age > 1 ? 3 : 2)) return; const has = (id: BuildingId) => this.mine(id).length; const nw = workers.length; const free = me.popCap - me.pop; const mt = w.map.info.biome;
    const berries = w.findNode(this.p, castle.x, castle.z, 'food', 18); const farms = has('farm'); const farmWant = Math.min(this.d.workers * 0.4, Math.max(0, nw * 0.4 - (berries ? 4 : 0)));
    // город растёт по очереди: порт, академия, стойбище, ратуша у дальних залежей
    const can = (id: BuildingId) => !has(id) && !w.locked(this.p, id) && !w.missing(this.p, id).length && (this.failed.get(id) ?? 0) <= t; this.goal = me.age < 2 || (!has('stables') && !this.navy.apart) ? null : ((this.navy.apart ? ['port', 'shipyard', 'market', 'stables', 'academy', 'nomads', 'townhall'] : ['market', 'port', 'shipyard', 'academy', 'nomads', 'townhall']) as BuildingId[]).find((id) => can(id) && (id !== 'townhall' || (me.age >= 3 && t > 600)) && (id !== 'shipyard' || this.navy.sea())) ?? null;
    const plan: [boolean, BuildingId][] = [
      [free < 5 && me.popCap < 120 && !pending.some((b) => b.type === 'house'), 'house'], [!has('lumbermill') && nw >= 7, 'lumbermill'], [!has('windmill') && nw >= 9, 'windmill'], [!has('barracks') && nw >= 12, 'barracks'], [!has('mine') && nw >= 10, 'mine'],
      [has('windmill') > 0 && farms < farmWant && !pending.some((b) => b.type === 'farm'), 'farm'], [!has('granary') && farms >= 4, 'granary'], [!has('archery') && nw >= 15 && has('barracks') > 0, 'archery'], [has('tower') < 1 && t > 240, 'tower'],
      [me.age >= 2 && !has('blacksmith') && t > 300, 'blacksmith'], [me.age >= 2 && !has('stables'), 'stables'], [me.age >= 2 && !has('market') && me.res.wood > 250, 'market'], [this.goal !== null, this.goal ?? 'house'], [me.age >= 2 && !has('tavern') && me.res.wood > 250, 'tavern'], [me.age >= 2 && has('tower') < 3 && me.res.stone > 260, 'tower'],
      [me.age >= 3 && !has('workshop'), 'workshop'], [me.age >= 2 && has('barracks') < 2 && me.res.wood > 450, 'barracks'], [me.age >= 2 && !has('church') && me.res.stone > 300, 'church'], [has('lumbermill') < 2 && nw > 22, 'lumbermill'], [has('mine') < 2 && nw > 24, 'mine'], [me.age >= 3 && has('stables') < 2 && me.res.wood > 500, 'stables'],
      // разные хозяйства: только в свободной игре и на лишнее дерево
      [!w.mission && me.age >= 2 && has('pigsty') < 2 && farms >= 5 && me.res.wood > 320, 'pigsty'], [!w.mission && me.age >= 2 && !has('orchard') && farms >= 5 && me.res.wood > 380, 'orchard'], [!w.mission && me.age >= 2 && has('sheepfold') < 2 && t > 600 && me.res.wood > 380, 'sheepfold'],
      // костры у замка: ночью свет, а раненым отдых
      [!w.mission && t > 150 && has('bonfire') < 2 && me.res.wood > (has('bonfire') ? 150 : 50), 'bonfire'],
      // памятники: только в свободной игре, на лишний камень
      [!w.mission && me.age >= 2 && !has('fountain') && me.res.stone > 260, 'fountain'], [!w.mission && me.age >= 2 && !has('masters') && me.res.stone > 380 && me.res.gold > 260, 'masters'], [!w.mission && me.age >= 3 && !has('column') && me.res.stone > 520 && me.res.gold > 450, 'column'],
    ]; void mt;
    for (const [cond, id] of plan) { if (!cond || w.whyNotBuild(this.p, id) || (this.failed.get(id) ?? 0) > t) continue; if (!w.canAfford(this.p, BUILDINGS[id].cost)) { if (id === 'house' || id === 'barracks' || id === 'mine') return; continue; }
      const s = this.spot(id, castle); if (!s) { this.failed.set(id, t + (id === 'port' || id === 'townhall' || id === 'shipyard' ? 150 : 25)); continue; } const u = this.builder(workers, s.x, s.z); if (!u) return; const b = w.place(this.p, id, s.x, s.z, [u]); if (b && ['barracks', 'castle', 'stables', 'archery', 'workshop'].includes(id)) { const v = this.builder(workers, s.x, s.z, u); if (v) w.give(v, { t: 'build', id: b.id }); } return; }
  }
  private builder(workers: Unit[], x: number, z: number, not?: Unit) { let best: Unit | undefined, bd = 1e9; for (const u of workers) { if (u === not || u.order?.t === 'build') continue; const d = Math.hypot(u.x - x, u.z - z) + (u.carry > 6 ? 6 : 0); if (d < bd) { bd = d; best = u; } } return best; }
  private spot(id: BuildingId, castle: Building): { x: number; z: number } | null {
    const w = this.w, s = BUILDINGS[id].size; let cx = castle.x, cz = castle.z, r0 = 5, r1 = 18; const home = w.landAt(cx, cz), own = (x: number, z: number) => w.landAt(x + s / 2, z + s / 2) === home;
    if (isShore(id)) {
      // порт у большой воды важнее порта у близкого пруда: оттуда пойдёт флот
      if (!w.bodySize.some((k) => k >= SEA_MIN)) return null; const R = w.vast ? 48 : 34; let best = null, bd = R; for (let z = Math.max(2, Math.floor(cz - R)); z < Math.min(w.n - 6, cz + R); z++) for (let x = Math.max(2, Math.floor(cx - R)); x < Math.min(w.n - 6, cx + R); x++) { const d = Math.hypot(x + 2 - cx, z + 2 - cz); if (d - 14 < bd && d > 7 && w.canPlace(id, x, z, this.p) && (!w.vast || own(x, z))) { const q = d - (w.vast && w.bodySize[w.shoreBody(x, z, s)] >= VAST ? 14 : 0); if (q < bd) { bd = q; best = { x, z }; } } } return best;
    }
    if (id === 'townhall') {
      const foes = w.players.filter((q) => w.hostile(q.id, this.p) && !q.defeated).map((q) => w.castle(q.id)).filter((q): q is Building => !!q); let best, bs = 48;
      for (const q of w.nodes) { if (q.type !== 'gold' && q.type !== 'stone') continue; const d = Math.hypot(q.x - cx, q.z - cz); if (d < 22 || d >= bs || w.landAt(q.x, q.z) !== home || foes.some((e) => Math.hypot(q.x - e.x, q.z - e.z) < d + 6) || w.buildings.some((b) => (b.owner === this.p || b.type === 'camp') && Math.hypot(b.x - q.x, b.z - q.z) < 9)) continue; bs = d; best = q; }
      if (!best) return null; const L = Math.hypot(cx - best.x, cz - best.z) || 1; cx = best.x + ((cx - best.x) / L) * 4; cz = best.z + ((cz - best.z) / L) * 4; r0 = 0; r1 = 6;
    } else if (id === 'granary') { const f = this.mine('farm'); if (f.length) { cx = f.reduce((a, b) => a + b.x, 0) / f.length; cz = f.reduce((a, b) => a + b.z, 0) / f.length; r0 = 0; r1 = 7; } }
    if (id === 'lumbermill' || id === 'mine') {
      const res: Res[] = id === 'lumbermill' ? ['wood'] : ['gold', 'stone']; let best, bs = 1e9; for (const q of w.nodes) { if (!res.includes(NODES[q.type].res) || !isOre(q.type)) continue; const d = Math.hypot(q.x - castle.x, q.z - castle.z); if (d > 38 || w.landAt(q.x, q.z) !== home) continue; let near = 0; for (const b of w.buildings) if (b.owner === this.p && b.type === id && Math.hypot(b.x - q.x, b.z - q.z) < 9) near = 1; if (near) continue; if (d < 7 && id === 'lumbermill') continue; const sc = d + (q.type === 'stone' ? 3 : 0); if (sc < bs) { bs = sc; best = q; } }
      if (!best) return null; const dx = castle.x - best.x, dz = castle.z - best.z, L = Math.hypot(dx, dz) || 1; cx = best.x + (dx / L) * 2.5; cz = best.z + (dz / L) * 2.5; r0 = 0; r1 = 7;
    } else if (id === 'windmill') { const b = w.findNode(this.p, castle.x, castle.z, 'food', 18); if (b) { cx = b.x; cz = b.z; r0 = 1; } r1 = 14; } else if (isPlot(id)) { const m = this.mine('windmill')[0]; if (m) { cx = m.x; cz = m.z; r0 = 2; r1 = id === 'farm' ? 11 : 14; } }
    else if (id === 'tower' || id === 'barracks' || id === 'archery' || id === 'stables' || id === 'nomads') { const c = w.n / 2, dx = c - castle.x, dz = c - castle.z, L = Math.hypot(dx, dz); const k = id === 'tower' ? 11 : 9; cx += (dx / L) * k + (this.mine(id).length % 2 ? 4 : -2); cz += (dz / L) * k - (this.mine(id).length % 2 ? 4 : -2); r0 = 0; r1 = 13; }
    for (let r = r0; r <= r1; r++) { const k = Math.max(1, Math.round(r * 5)), off = w.rng.next() * 6.28; for (let i = 0; i < k; i++) { const a = off + (i / k) * 6.283, x = Math.round(cx + Math.cos(a) * r - s / 2), z = Math.round(cz + Math.sin(a) * r - s / 2); if (w.canPlace(id, x, z, this.p, isPlot(id) ? 0 : 1) && own(x, z)) return { x, z }; } } return null;
  }
  private techs() {
    const w = this.w, me = w.players[this.p], castle = w.castle(this.p)!; const nw = me.pop;
    if (me.age === 1 && nw >= 16 && castle.queue.length < 2) w.research(castle, 'age2'); if (me.age === 2 && nw >= 32 && castle.queue.length < 2) w.research(castle, 'age3');
    // старшие эпохи: только в свободной игре, в миссиях силы соперников выверены без них
    if (!w.mission && castle.queue.length < 2) { if (me.age === 3 && nw >= 45) w.research(castle, 'age4'); if (me.age === 4 && nw >= 55) w.research(castle, 'age5'); }
    const go = (b: BuildingId, ids: TechId[], spare: number) => { const q = this.mine(b, true)[0]; if (!q || q.queue.length) return; for (const id of ids) if (!w.whyNotTech(this.p, id) && me.res.food + me.res.wood > spare) { w.research(q, id); return; } };
    if (w.time > 200) { go('lumbermill', ['saws'], 500); go('windmill', ['plough'], 500); go('mine', ['picks'], 600); }
    // улучшения самих зданий: только на лишнее, чтобы не съесть запас на войско и эпоху
    const craft = (b: BuildingId, ids: TechId[]) => { const q = this.mine(b, true)[0]; if (!q || q.queue.length) return; const id = ids.find((k) => !w.whyNotTech(this.p, k) && Object.entries(w.techCost(this.p, k)).every(([r, n]) => me.res[r as Res] >= n + 350)); if (id) w.research(q, id); };
    if (me.age > 1 && !this.goal && !this.saving()) { craft('lumbermill', ['saws2', 'carpentry', 'planting']); craft('windmill', ['plough2', 'provisions', 'millstones']); craft('mine', ['picks2', 'goldwash', 'quarry']); craft('granary', ['manure', 'cellars']); craft('market', ['scales', 'stores']); craft('port', ['lures', 'holds']); craft('barracks', ['shields', 'pikes']); craft('archery', ['quivers', 'gambeson']); craft('stables', ['lances', 'horseshoes']); craft('nomads', ['saddles', 'herds']); craft('workshop', ['windlass', 'frames', 'wheels', 'grapeshot']); }
    go('blacksmith', ['blades1', 'armor1', 'arrows1', 'blades2', 'armor2', 'arrows2', 'masonry', 'blades3', 'armor3', 'arrows3'], 700); go('academy', ['barrows', 'march', 'drill', 'rotation', 'medics', 'architect', 'treasury', 'lanterns', 'colleges', 'elite', 'bastions', 'siegecraft', 'cranes', 'housing', 'veterans', 'fairs', 'guilds', 'legend', 'plenty', 'eternal'], 700); go('shipyard', ['hulls', 'sails', 'ballistas'], 700);
  }
  /** Улучшать здания, когда есть лишнее: сначала то, что ускоряет войско и добычу. Не больше одного за раз. */
  private improve() {
    const w = this.w, me = w.players[this.p]; for (const b of w.buildings) if (b.owner === this.p) { const l = w.pathsOf(b); if (l.length) w.choose(b, w.rng.pick(l).id); } if (me.age < 2 || w.time < 420 || this.saving() || (this.threat && w.time - this.threat.at < 15)) return; if (w.buildings.some((b) => b.owner === this.p && b.up)) return; if (this.equip()) return;
    const spare = this.goal ? 300 : 120; for (const t of ['barracks', 'stables', 'archery', 'tower', 'mine', 'lumbermill', 'windmill', 'market', 'castle', 'nomads', 'port', 'shipyard', 'granary', 'workshop', 'blacksmith', 'academy', 'farm', 'pigsty', 'orchard', 'sheepfold', 'tavern', 'fountain', 'masters', 'column', 'house'] as BuildingId[]) for (const b of this.mine(t, true)) { const u = w.upgradeOf(b); if (!u || w.whyNotUpgrade(b)) continue; if (Object.entries(u.cost).every(([r, k]) => me.res[r as Res] >= k + spare)) { w.upgrade(b); return; } }
  }
  /** Вооружить башню, если есть запас. В миссиях и на лёгком уровне соперник обходится стрелами. */
  private equip(): boolean {
    const w = this.w, me = w.players[this.p]; if (w.mission || w.opt.difficulty === 'novice') return false; const spare = this.goal ? 500 : 250; const b = this.mine('tower', true).find((q) => !q.arm && !q.up); if (!b) return false;
    const l = w.armsOf(b).filter((id) => !w.whyNotArm(b, id) && Object.entries(w.armCost(this.p, id)).every(([r, n]) => me.res[r as Res] >= n + spare)); return l.length > 0 && w.fit(b, w.rng.pick(l));
  }
  private saving() { const me = this.w.players[this.p]; const next = me.age === 1 ? 'age2' : 'age3'; return !this.w.locked(this.p, next) && ((me.age === 1 && me.pop >= 16) || (me.age === 2 && me.pop >= 34)); }
  private train(nw: number, castle: Building) {
    const w = this.w, me = w.players[this.p]; const men = me.pop - nw - this.navy.pop; if (nw + castle.queue.length < this.d.workers && castle.queue.length < 2 && !(this.saving() && nw > 14 && me.res.food < 550 && me.age === 1)) w.train(castle, 'worker');
    const hall = this.mine('townhall', true)[0]; if (hall && nw + castle.queue.length < this.d.workers && !hall.queue.length && !this.saving()) w.train(hall, 'worker');
    const danger = this.threat && w.time - this.threat.at < 15; if (this.saving() && !danger && men > 6 && !w.techBusy(this.p, 'age2') && !w.techBusy(this.p, 'age3')) return;
    const armyCap = Math.min(this.limit, (this.d.army > 60 ? 3 : 10) + w.time / this.d.army); if (!danger && men > armyCap) return;
    if (this.goal && !danger && men >= Math.min(12, armyCap * 0.7) && !w.canAfford(this.p, BUILDINGS[this.goal].cost)) return; // войска хватает, копим на город
    const opts: [BuildingId, UnitId][] = [['workshop', 'catapult'], ['stables', 'cavalry'], ['nomads', 'horsearcher'], ['barracks', 'swordsman'], ['archery', 'archer'], ['barracks', 'spearman']]; const cats = w.units.filter((u) => u.owner === this.p && u.type === 'catapult').length;
    for (const [b, u] of opts) { if (u === 'catapult' && cats >= 4) continue; if (u === 'spearman' && me.age > 1 && w.rng.next() < 0.6) continue; if (u === 'horsearcher' && w.rng.next() < 0.5) continue; for (const q of this.mine(b, true)) if (q.queue.length < 2) { w.train(q, u); } }
  }
  private war(army: Unit[], castle: Building) {
    const w = this.w, t = w.time; for (const id of this.attackers) if (!w.unit(id) && !this.navy.aboard(id)) this.attackers.delete(id); const isle = w.landAt(castle.x, castle.z); const c = w.n / 2, dx = c - castle.x, dz = c - castle.z, L = Math.hypot(dx, dz) || 1; const rx = castle.x + (dx / L) * 10, rz = castle.z + (dz / L) * 10;
    const home = army.filter((u) => !this.attackers.has(u.id));
    if (this.threat && t - this.threat.at < 8) { const f = home.filter((u) => !u.target && u.def.cls !== 'siege' && u.order?.t !== 'board'); if (f.length && w.landAt(this.threat.x, this.threat.z) === isle) w.orderMove(f, this.threat.x, this.threat.z, true); return; }
    const idle = home.filter((u) => !u.order && !u.target && Math.hypot(u.x - rx, u.z - rz) > 9); if (idle.length) w.orderMove(idle, rx, rz, true);
    const size = this.d.wave + this.wave * this.d.waveGrow; if (this.raids && t > this.nextAttack && home.length >= Math.min(size, 45)) {
      const foes = w.players.filter((q) => w.hostile(q.id, this.p) && !q.defeated && w.castle(q.id)); if (!foes.length) return; foes.sort((a, b) => { const A = w.castle(a.id)!, B = w.castle(b.id)!; return Math.hypot(A.x - castle.x, A.z - castle.z) - Math.hypot(B.x - castle.x, B.z - castle.z); }); this.target = foes[w.rng.next() < 0.65 ? 0 : Math.min(foes.length - 1, 1)].id;
      const e = w.castle(this.target)!; if (w.landAt(e.x, e.z) !== isle) { const gone = this.navy.land(home, e); if (gone.length) { gone.forEach((u) => this.attackers.add(u.id)); this.wave++; this.lastWave = t; this.nextAttack = t + this.d.pause; } else this.nextAttack = t + 12; return; }
      home.forEach((u) => this.attackers.add(u.id)); w.orderMove(home, e.x, e.z + 5, true); this.wave++; this.lastWave = t; this.nextAttack = t + this.d.pause;
    }
    if (this.attackers.size) { const e = w.castle(this.target); const over = !!e && w.landAt(e.x, e.z) !== isle; if (over && home.length >= 6 && t - this.lastWave > 60 && this.attackers.size < size) { this.navy.land(home, e!).forEach((u) => this.attackers.add(u.id)); this.lastWave = t; } if (e && !over && home.length >= 6 && t - this.lastWave > 45 && this.attackers.size < size) { home.forEach((u) => this.attackers.add(u.id)); w.orderMove(home, e.x, e.z + 5, true); this.lastWave = t; } const list = [...this.attackers].map((id) => w.unit(id)!).filter(Boolean); if (!e) { this.attackers.clear(); return; } /* кто не дождался корабля, остаётся дома */ if (over) for (const u of [...list]) if (!u.order && !u.target && w.landAt(u.x, u.z) === isle) { this.attackers.delete(u.id); list.splice(list.indexOf(u), 1); } const lazy = list.filter((u) => !u.order && !u.target); if (lazy.length) w.orderMove(lazy, e.x, e.z + (w.rng.next() - 0.5) * 6, true); if (!over && list.length && list.length < 3 && this.wave < 6) { w.orderMove(list, rx, rz); this.attackers.clear(); } }
  }
}
