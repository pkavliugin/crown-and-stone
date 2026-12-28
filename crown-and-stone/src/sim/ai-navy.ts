import { DIFF, UnitId, VAST } from './defs';
import type { Building, Unit, World } from './world';

type Diff = (typeof DIFF)[keyof typeof DIFF];
type Pt = { x: number; z: number };
/** Адмирал компьютерного правителя: строит боевые корабли, бережёт свои воды, грабит чужие берега и возит десант. */
export class Navy {
  /** Замки соперников стоят за водой: без флота войны не будет. */
  apart = false;
  /** Сколько мест в населении занимают боевые корабли и транспорты. */
  pop = 0;
  private alarmAt: (Pt & { at: number }) | null = null; private raid = new Set<number>(); private nextRaid: number; private goal = 0; private wantSeats = 0; private landing: (Pt & { until: number }) | null = null; private known = -1; private sailors = new Set<number>();
  constructor(private w: World, readonly p: number, private d: Diff) { this.nextRaid = d.firstAttack + 120 + p * 30; }
  alarm(x: number, z: number) { this.alarmAt = { x, z, at: this.w.time }; }
  /** Плывёт ли этот боец на одном из наших кораблей. */
  aboard(id: number) { return this.sailors.has(id); }
  private yards(done = true) { return this.w.buildings.filter((b) => b.owner === this.p && b.type === 'shipyard' && (!done || b.done)); }
  private ports() { return this.w.buildings.filter((b) => b.owner === this.p && b.type === 'port' && b.done && this.w.bodySize[b.body] >= VAST); }
  /** Стоит ли заводить верфь: выйдут ли корабли из нашего порта к чужому берегу. */
  sea() { return this.ports().length > 0; }

  update(threat: (Pt & { at: number }) | null, saving: boolean, raids: boolean) {
    const w = this.w, me = w.players[this.p], home = w.castle(this.p); if (!w.vast || !home) return;
    const foes = w.players.filter((q) => w.hostile(q.id, this.p) && !q.defeated).map((q) => w.castle(q.id)).filter((q): q is Building => !!q); if (this.known !== foes.length) { this.known = foes.length; const isle = w.landAt(home.x, home.z); this.apart = foes.length > 0 && foes.every((e) => w.landAt(e.x, e.z) !== isle); }
    const mine = w.units.filter((u) => u.owner === this.p && u.def.naval), ships = mine.filter((u) => u.def.atk), boats = mine.filter((u) => u.def.seats); this.pop = [...ships, ...boats].reduce((s, u) => s + u.def.pop, 0); this.sailors = new Set(boats.flatMap((u) => u.cargo.map((c) => c.id)));
    for (const b of boats) if (!b.order && b.cargo.length) { const e = foes[0]; if (e && w.landAt(b.x, b.z, 6) !== w.landAt(home.x, home.z)) w.unload(b, e.x, e.z, true); else w.unload(b, home.x, home.z); }
    this.hire(ships, boats, saving, me.age); const base = this.yards()[0] ?? this.ports()[0]; if (!base) return; const idle = ships.filter((u) => !u.order && !u.target);
    for (const b of boats) if (!b.order && !b.cargo.length && Math.hypot(b.x - base.x, b.z - base.z) > 14) w.orderMove([b], base.x, base.z);
    for (const id of this.raid) if (!w.unit(id)) this.raid.delete(id); const guard = ships.filter((u) => !this.raid.has(u.id));
    // чужие корабли у своих берегов и десант важнее всего
    const al = this.alarmAt ?? threat; if (al && w.time - al.at < 8) { const f = guard.filter((u) => !u.target && Math.hypot(u.x - al.x, u.z - al.z) < 70); if (f.length) w.orderMove(f, al.x, al.z, true); return; }
    const enemy = this.foeShip(base, 30); if (enemy) { const f = guard.filter((u) => !u.target); if (f.length) w.orderMove(f, enemy.x, enemy.z, true); return; }
    // прикрыть высадку
    if (this.landing) { if (w.time > this.landing.until) this.landing = null; else { const f = idle.filter((u) => Math.hypot(u.x - this.landing!.x, u.z - this.landing!.z) > 9); if (f.length) w.orderMove(f, this.landing.x, this.landing.z, true); return; } }
    if (raids && w.time > this.nextRaid && guard.length >= Math.max(2, Math.min(5, this.d.navy / 2))) { const t = this.prey(base); this.nextRaid = w.time + this.d.pause * 1.2; if (t) { this.goal = t.id; guard.forEach((u) => this.raid.add(u.id)); w.orderMove(guard, t.x, t.z, true); return; } }
    if (this.raid.size) { const crew = ships.filter((u) => this.raid.has(u.id)); if (crew.length < 2 || !w.building(this.goal)) { const t = crew.length >= 3 ? this.prey(base) : null; if (t) { this.goal = t.id; w.orderMove(crew, t.x, t.z, true); } else { this.raid.clear(); if (crew.length) w.orderMove(crew, base.x, base.z); } } else { const l = crew.filter((u) => !u.order && !u.target), t = w.building(this.goal)!; if (l.length) w.orderMove(l, t.x, t.z, true); } return; }
    const far = idle.filter((u) => Math.hypot(u.x - base.x, u.z - base.z) > 14); if (far.length) w.orderMove(far, base.x, base.z, true);
  }
  private foeShip(b: Building, r: number) { let best: Unit | null = null, bd = r; for (const u of this.w.units) if (u.def.naval && this.w.hostile(this.p, u.owner) && this.w.body[this.w.cell(u.x, u.z)] === b.body) { const d = Math.hypot(u.x - b.x, u.z - b.z); if (d < bd) { bd = d; best = u; } } return best; }
  /** Что грабить: ближайший чужой порт или верфь на той же воде. */
  private prey(base: Building) { let best: Building | null = null, bd = 1e9; for (const b of this.w.buildings) if ((b.type === 'port' || b.type === 'shipyard') && this.w.hostile(this.p, b.owner) && b.body === base.body) { const d = Math.hypot(b.x - base.x, b.z - base.z); if (d < bd) { bd = d; best = b; } } return best; }
  /** Построить то, чего флоту не хватает. */
  private hire(ships: Unit[], boats: Unit[], saving: boolean, age: number) {
    const w = this.w, me = w.players[this.p]; if (age < 2) return; const port = this.ports().find((b) => b.queue.length < 2);
    // транспорты нужны и копящему королевству, иначе войско не попадёт на войну
    if (this.apart && port && boats.length < 6 && (boats.length + port.queue.filter((q) => q.id === 'transport').length) * 14 < Math.max(this.wantSeats, w.time > this.d.firstAttack * 0.8 ? 14 : 0)) w.train(port, 'transport');
    const cap = Math.min(this.d.navy, 1 + (w.time - this.d.firstAttack * 0.6) / (1400 / this.d.navy)); if (ships.length >= cap || (saving && ships.length >= 2) || me.pop > me.popCap * 0.92) return; const yard = this.yards().find((b) => !b.queue.length); if (!yard) return;
    const n = (t: UnitId) => ships.filter((u) => u.type === t).length, cogs = w.units.some((u) => u.type === 'cog' && w.hostile(this.p, u.owner)); const list: [UnitId, number][] = [['longship', 3], ['cog', n('longship') ? 3 : 0], ['fireship', cogs ? 2 : 0.4], ['bombard', age > 2 && n('cog') && n('bombard') < 3 ? 2 : 0]]; let k = w.rng.next() * list.reduce((s, q) => s + q[1], 0); for (const [id, p] of list) { k -= p; if (k <= 0) { w.train(yard, id); return; } }
  }
  /** Переправить войско к чужому замку. @returns кто поплыл; пусто, если мест пока мало. */
  land(home: Unit[], e: Building): Unit[] {
    const w = this.w, men = home.filter((u) => !u.target && u.order?.t !== 'board'), need = men.reduce((s, u) => s + w.seat(u), 0); this.wantSeats = Math.min(70, Math.max(14, need)); const boats = w.units.filter((u) => u.owner === this.p && u.def.seats && !u.cargo.length && (!u.order || u.order.t === 'move')); if (!boats.length || boats.length * 14 < need * 0.6) return [];
    const b = boats[0], L = Math.hypot(b.x - e.x, b.z - e.z) || 1, a = Math.atan2(b.z - e.z, b.x - e.x) + w.rng.range(-0.7, 0.7), r = Math.min(16, L), shore = { x: e.x + Math.cos(a) * r, z: e.z + Math.sin(a) * r };
    if (!w.ferry(men, e.x, e.z + 5, true, shore)) return []; this.landing = { ...shore, until: w.time + 100 }; return men.filter((u) => u.order?.t === 'board');
  }
}
