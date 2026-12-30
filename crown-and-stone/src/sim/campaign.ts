// Кампания: сценарии миссий и их ход. Здесь только правила, графика и окна лежат в ui/campaign.ts.
import type { BuildingId, Difficulty, Res, UnitId } from './defs';
import type { ChampState } from './heroes';
import { isChamp, newChamp } from './heroes';
import { Ai } from './ai';
import { DIFF, UNITS, isCivil, isPlot } from './defs';
import { fortress, outpost, temple } from './crown/kit';
import { DOZOR, FLEET_WAR, HOME, HUNTING, NEST, WOLVES } from './crown';
import { BASE, HUNT, REALM, SANDS, TOWN, TRADE, WAR, many } from './saga-kit';
import { SAGAS, sagaMissions } from './sagas';
import type { Building, Unit, World } from './world';
import { BANDIT, NEUTRAL } from './world';

export type HeroKey = 'vlada' | 'anton' | 'andrey' | 'yaroslava';
export type Who = 'stefania' | 'ostromir' | 'rogvold' | 'zhdan' | 'elder' | HeroKey | 'morok' | 'gorazd' | 'monday' | 'clerk' | 'wedge' | 'seer' | 'agafya' | 'luka' | 'elisey' | 'rzha';
export interface Line { who: Who; text: string; at?: { x: number; z: number } }
export interface Goal {
  id: string; text: string; touch?: string; optional?: boolean; state: 'open' | 'done' | 'fail';
  have?: number; need?: number;
  /** Сколько секунд осталось. */
  left?: number;
  /** Счёт соперника, показывается для сравнения. */
  rival?: boolean;
  /** Условие «не допустить»: засчитывается в момент победы. */
  keep?: boolean;
}
export interface Choice { who: Who; title: string; text: string; options: { label: string; note: string }[] }
export type Flags = Record<string, boolean>;
export interface MissionStart { id: string; /** Герои кампании: опыт и навыки из прошлых миссий. */ champs?: Partial<Record<HeroKey, ChampState>>; /** Звёзды за прошлую миссию. */ stars: number; flags: Flags }
export interface MissionDef {
  id: string; n: number; act: string; title: string; place: string; map: string; seed: number; opponents: number; minutes: number;
  from: Who; letter: string[]; goals: string[]; bonus: string; third: string; win: string;
  /** Продолжение победного текста, которое зависит от решений игрока. */
  epilogue?: (f: Flags) => string;
  /** Что игроку разрешено строить, обучать и изучать. */
  allow: string[];
  /** Большая карта: дорога вдвое длиннее. */
  wide?: boolean;
  /** Миссия без своего замка. */
  camp?: boolean;
  /** Герой кампании: его выводит на карту сценарий. */
  hero?: HeroKey;
  /** После каких миссий открывается (достаточно одной) и какая миссия лежит на другой стороне развилки. */
  after?: string[]; twin?: string;
  /** Одной строкой, чем эта дорога отличается от соседней. */
  road?: string;
  /** Место на карте королевства, в процентах. */
  at?: [number, number];
  script: (m: Mission) => Script;
}
export interface Script { update(): void; third(): boolean; choose?(i: number): void }

const FORCE: Record<Difficulty, number> = { novice: 0.4, easy: 0.65, normal: 1, hard: 1.4 };
export const missionDef = (id: string) => (MISSIONS.find((m) => m.id === id) ?? sagaMissions().find((m) => m.id === id))!;
export { SAGAS };

export interface Spot { x: number; z: number }
/** Ход одной миссии. Мир вызывает update() дважды в секунду игрового времени. */
export class Mission {
  readonly def: MissionDef; goals: Goal[] = []; choice: Choice | null = null; flags: Flags; stars = 0; bonusOk = false; thirdOk = false; reason = '';
  private script: Script; private allow: Set<string>; private raiders = new Map<number, { x: number; z: number } | undefined>();
  constructor(readonly w: World, readonly start: MissionStart) {
    this.def = missionDef(start.id); this.flags = { ...start.flags }; this.allow = new Set(this.def.allow);
    this.script = this.def.script(this); const r = w.players[0].res, k = start.stars; r.wood += k * 60; r.food += k * 60; r.stone += k * 30; r.gold += k * 30;
  }
  allowed(id: string) { return this.allow.has(id) || isChamp(id) || (id === 'school' && !!this.def.hero && this.def.n > 1); }
  get force() { return FORCE[this.w.opt.difficulty]; }
  update() { if (this.w.over || this.choice) return; this.drive(); this.script.update(); }

  // ---------- цели и разговоры ----------
  goal(id: string, text: string, o: Partial<Goal> = {}) { const g: Goal = { id, text, state: 'open', ...o }; this.goals.push(g); return g; }
  get(id: string) { return this.goals.find((g) => g.id === id); }
  isDone(id: string) { return this.get(id)?.state === 'done'; }
  /** Обновить счётчик цели. @returns true один раз, в момент выполнения. */
  count(id: string, have: number): boolean { const g = this.get(id); if (!g || g.state !== 'open') return false; g.have = Math.min(have, g.need ?? have); return have >= (g.need ?? 1) ? this.done(id) : false; }
  done(id: string): boolean { const g = this.get(id); if (!g || g.state !== 'open') return false; g.state = 'done'; this.w.events.push({ t: 'goal', text: g.text, ok: true }); return true; }
  fail(id: string) { const g = this.get(id); if (!g || g.state !== 'open') return; g.state = 'fail'; this.w.events.push({ t: 'goal', text: g.text, ok: false }); }
  say(who: Who, text: string, at?: { x: number; z: number }) { this.w.events.push({ t: 'talk', line: { who, text, at } }); }
  give(res: Partial<Record<Res, number>>) { const r = this.w.players[0].res; for (const k in res) r[k as Res] += res[k as Res]!; }
  ask(c: Choice) { this.choice = c; }
  choose(i: number) { this.choice = null; this.script.choose?.(i); }
  win() {
    if (this.w.over) return; for (const g of this.goals) if (g.keep && g.state === 'open') g.state = 'done';
    const extra = this.goals.filter((g) => g.optional); this.bonusOk = extra.every((g) => g.state === 'done'); this.thirdOk = this.script.third(); this.stars = 1 + +this.bonusOk + +this.thirdOk; this.w.conclude(true);
  }
  lose(reason: string) { if (this.w.over) return; this.reason = reason; this.w.conclude(false); }

  // ---------- помощь сценариям ----------
  mine(type: BuildingId) { return this.w.buildings.filter((b) => b.owner === 0 && b.type === type && b.done).length; }
  units(f: (u: Unit) => boolean) { return this.w.units.filter((u) => u.owner === 0 && f(u)); }
  /** Свободное место под здание рядом с точкой. */
  spot(type: BuildingId, x: number, z: number, r0 = 0, r1 = 16): { x: number; z: number } | null {
    for (let r = r0; r <= r1; r++) for (let i = 0; i < Math.max(1, r * 6); i++) { const a = (i / Math.max(1, r * 6)) * 6.283, X = Math.round(x + Math.cos(a) * r), Z = Math.round(z + Math.sin(a) * r); if (this.w.canPlace(type, X, Z, -1, 1)) return { x: X, z: Z }; } return null;
  }
  put(type: BuildingId, owner: number, x: number, z: number, r0 = 0): Building | null { const s = this.spot(type, x, z, r0); return s && this.w.addBuilding(type, owner, s.x, s.z, true); }
  squad(owner: number, list: UnitId[], x: number, z: number): Unit[] {
    const taken = new Set<number>(), out: Unit[] = []; for (const id of list) { const s = this.w.nearestFree(x, z, owner, taken); if (!s) break; taken.add(this.w.cell(s.x, s.z)); out.push(this.w.addUnit(id, owner, s.x, s.z)); } return out;
  }
  /** Куда идут нападающие: к замку, а без него к ближайшей повозке или бойцу. */
  private prey(x: number, z: number) { const far = (u: Unit) => Math.hypot(u.x - x, u.z - z) - (u.type === 'cart' ? 40 : 0); return this.w.castle(0) ?? this.units(() => true).sort((a, b) => far(a) - far(b))[0]; }
  /** Сколько воинов игрока и врагов стоит в круге; башни тоже считаются. */
  balance(at: { x: number; z: number }, r: number) { let own = 0, foe = 0; const add = (o: number, x: number, z: number) => { if (Math.hypot(x - at.x, z - at.z) > r) return; if (this.w.friends(o, 0)) own++; else if (this.w.hostile(o, 0)) foe++; }; for (const u of this.w.units) if (!isCivil(u.def)) add(u.owner, u.x, u.z); for (const b of this.w.buildings) if (b.type === 'tower' && b.done) add(b.owner, b.x, b.z); return { own, foe }; }
  /** Удерживает ли игрок место: своих там больше, чем врагов. */
  holds(at: { x: number; z: number }, r: number) { const { own, foe } = this.balance(at, r); return own > foe; }
  /** Ближайшее к цели место, которого игрок не видит: отсюда выходит погоня. */
  hidden(s: { x: number; z: number }, spots: { x: number; z: number }[]) { const d = (p: { x: number; z: number }) => Math.hypot(p.x - s.x, p.z - s.z); return spots.filter((p) => d(p) > 32 && !this.w.isVisible(p.x, p.z)).sort((a, b) => d(a) - d(b))[0]; }
  /** Отправить отряд на замок игрока, при желании через точку, или к другой цели. */
  raid(us: Unit[], via?: { x: number; z: number }, to?: { x: number; z: number }) { const c = to ?? (us[0] && this.prey(us[0].x, us[0].z)); if (!c) return; if (via) this.w.orderMove(us, via.x, via.z, true); this.w.orderMove(us, c.x, c.z + 4, true, !!via); for (const u of us) this.raiders.set(u.id, to); }
  raidersLeft() { return this.raiders.size; }
  /** В походе нет замка: нападающие, которые дошли до места и никого не нашли, идут по следу героя. */
  track() { const h = this.lead(); if (!h) return; for (const [id, to] of this.raiders) { const u = this.w.unit(id); if (u && to && !u.target && !u.hold && Math.hypot(u.x - to.x, u.z - to.z) < 14 && Math.hypot(u.x - h.x, u.z - h.z) > 12) { this.raiders.set(id, { x: h.x, z: h.z }); this.w.orderMove([u], h.x, h.z, true); } } }
  /** Нападающие, потерявшие цель, снова идут к замку. */
  private drive() { const lazy: Unit[] = []; for (const id of this.raiders.keys()) { const u = this.w.unit(id); if (!u) this.raiders.delete(id); else if (!u.order && !u.target) lazy.push(u); } for (const u of lazy) { const to = this.raiders.get(u.id), c = to ?? this.prey(u.x, u.z), k = to || this.w.castle(0) ? 7 : 1; if (c) this.w.orderMove([u], c.x + this.w.rng.range(-k, k), c.z + this.w.rng.range(-k, k), true); } }
  /** Броды: где русло на всю ширину проходимо посуху. */
  fords(): { x: number; z: number; name: string }[] {
    const { n, terrain, height } = this.w.map, c = n / 2; return ([['Северный', 0.18], ['Средний', 0.5], ['Южный', 0.82]] as const).map(([name, k]) => {
      const z0 = Math.round(n * k); let sum = 0, rows = 0; for (let z = z0 - 8; z <= z0 + 8; z++) { let dry = true; for (let x = c - 26; x < c + 26; x++) if (terrain[z * n + x] === 1) dry = false; if (dry) { sum += z; rows++; } }
      const z = rows ? Math.round(sum / rows) : z0; let x = c, low = 1e9; for (let i = c - 20; i <= c + 20; i++) { const h = height[z * (n + 1) + i]; if (h < low) { low = h; x = i; } } return { x: x + 0.5, z: z + 0.5, name };
    });
  }
  /** Поставить на карту королевство под управлением компьютера. mul меньше единицы делает его беднее и слабее. */
  kingdom(owner: number, at: { x: number; z: number }, mul: number) { const w = this.w, q = DIFF[w.opt.difficulty], d = { ...q, workers: Math.round(q.workers * mul), waveGrow: q.waveGrow * mul }; w.players[owner].gatherMul = q.gather * mul; w.addBuilding('castle', owner, at.x - 2, at.z - 2, true); return (w.players[owner].ai = new Ai(w, owner, d)); }
  /** Открыть на карте круг, не показывая, что там происходит сейчас. */
  scout(x: number, z: number, r: number) { const { n, explored } = this.w; for (let j = Math.max(0, (z - r) | 0); j < Math.min(n, z + r); j++) for (let i = Math.max(0, (x - r) | 0); i < Math.min(n, x + r); i++) if (Math.hypot(i - x, j - z) <= r) explored[j * n + i] = 1; }

  // ---------- помощь кампаниям героев ----------
  /** Вывести героя кампании. */
  hero(x: number, z: number, o: { id?: HeroKey; pets?: boolean } = {}): Unit { const id = o.id ?? this.def.hero!, s = this.w.nearestFree(x, z, 0)!, c = this.start.champs?.[id]; this.w.addHero(0, c ? { ...c, skills: [...c.skills] } : newChamp(id), s.x, s.z, { pets: o.pets ?? true }); this.w.recount(); const u = this.lead(id)!; /* ночью герой несёт фонарь */ if (this.w.clock.nights) u.light = 5; return u; }
  /** Герой, если он сейчас жив. */
  lead(id = this.def.hero!): Unit | undefined { return this.w.units.find((u) => u.owner === 0 && u.type === id); }
  private back = 0;
  /** В походе без замка раненого героя несут на руках: через полминуты он снова в строю. Поражение, только если нести некому. @returns true, пока героя нет. */
  downed(why: string): boolean {
    const id = this.def.hero!; if (this.lead(id)) { this.back = 0; return false; } const us = this.units((u) => !isCivil(u.def) && u.def.atk > 0 && !isChamp(u.type)); if (!us.length) { this.lose(why); return true; }
    if (!this.back) { this.back = this.w.time + 25; this.say('elder', 'Герой ранен! Несём на руках, перевяжем, и через полминуты снова встанет. Продержитесь.', us[0]); } else if (this.w.time >= this.back) { const s = this.w.nearestFree(us[0].x, us[0].z, 0); if (s) { this.w.addUnit(id, 0, s.x, s.z).hp *= 0.6; this.w.recount(); this.back = 0; } } return true;
  }
  heroNear(p: Spot, r: number, id = this.def.hero!) { const h = this.lead(id); return !!h && Math.hypot(h.x - p.x, h.z - p.z) <= r; }
  /** Враги рядом с точкой. */
  danger(p: Spot, r: number) { return this.w.units.filter((u) => this.w.hostile(u.owner, 0) && !isCivil(u.def) && Math.hypot(u.x - p.x, u.z - p.z) < r).length; }
  /** Все точки, которые расставил сценарий, по порядку. */
  readonly marks: Spot[] = [];
  /** Точка относительно старта: f доля пути к середине карты (2 это дальний угол), s сдвиг в сторону в долях половины карты. */
  rel(f: number, s = 0): Spot { const { starts, n } = this.w.map, a = starts[0], c = n / 2, dx = c - a.x, dz = c - a.z, L = Math.hypot(dx, dz); const p = this.open(a.x + dx * f - (dz / L) * s * c, a.z + dz * f + (dx / L) * s * c); this.marks.push(p); return p; }
  private reach: Uint8Array | null = null;
  /** Ближайшая к точке поляна, до которой можно дойти от старта. */
  open(x: number, z: number, r = 2): Spot {
    const { n } = this.w; if (!this.reach) { const s = this.w.map.starts[0], f = this.w.nearestFree(s.x + 4, s.z, 0)!, q = [this.w.cell(f.x, f.z)], seen = (this.reach = new Uint8Array(n * n)); seen[q[0]] = 1; while (q.length) { const c = q.pop()!; for (const d of [1, -1, n, -n]) { const e = c + d; if (e >= 0 && e < n * n && !seen[e] && this.w.canPass(e, 0)) { seen[e] = 1; q.push(e); } } } }
    let best: Spot | null = null, bd = 1e9; for (let j = 5 + r; j < n - 5 - r; j++) for (let i = 5 + r; i < n - 5 - r; i++) { const d = Math.hypot(i - x, j - z); if (d >= bd) continue; let ok = true; for (let b = -r; ok && b <= r; b++) for (let a = -r; a <= r; a++) { const c = (j + b) * n + i + a; if (!this.reach[c] || !this.w.canPass(c, 0)) { ok = false; break; } } if (ok) { bd = d; best = { x: i + 0.5, z: j + 0.5 }; } } return best ?? { x, z };
  }
  /** Откуда к цели незаметно подходит враг. */
  ambush(to: Spot): Spot { const { n } = this.w, c = n / 2, l: Spot[] = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; l.push(this.open(c + Math.cos(a) * n, c + Math.sin(a) * n, 1)); } return this.hidden(to, l) ?? l.sort((a, b) => Math.hypot(b.x - to.x, b.z - to.z) - Math.hypot(a.x - to.x, a.z - to.z))[0]; }
  /** Серые плащи: слуги Сумрака. Воюют со всеми, кроме разбойников. */
  greys(list: UnitId[], x: number, z: number, name = 'Серый плащ'): Unit[] { const us = this.squad(BANDIT, list, x, z); for (const u of us) if (u.type !== 'bandit') u.def = { ...u.def, name: `${name}: ${u.def.name.toLowerCase()}` }; else u.def = { ...u.def, name, desc: 'Слуга Сумрака.' }; return us; }
  /** Отряд врага выходит из темноты и идёт к цели. */
  strike(list: UnitId[], to: Spot | undefined, say?: string, who: Who = this.def.hero ?? 'elder', from?: Spot): Unit[] { const c = this.w.castle(0), goal = to ?? c ?? this.units(() => true)[0]; if (!goal) return []; const at = from ?? this.ambush(goal), us = this.greys(list, at.x, at.z); this.raid(us, undefined, to); if (say) this.say(who, say, goal); else this.w.events.push({ t: 'attacked', x: goal.x, z: goal.z, owner: 0 }); return us; }
  /** Именной враг: здоровье и урон задаёт сценарий. */
  boss(type: UnitId, name: string, desc: string, x: number, z: number, hp: number, atk: number): Unit { const [u] = this.squad(BANDIT, [type], x, z); u.def = { ...u.def, name, desc, atk }; u.hp = u.maxHp = Math.round(hp * this.force); return u; }
  /** Деревушка: несколько домов вокруг точки. */
  hamlet(p: Spot, n = 3, owner = 0) { const out: Building[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.6, b = this.put('house', owner, p.x + Math.cos(a) * 5 - 1, p.z + Math.sin(a) * 5 - 1); if (b) out.push(b); } this.w.recount(); return out; }
  private few = 0;
  /** Сколько нападающих ещё в строю. Последние трое через сорок секунд разбегаются, чтобы игрок не искал их по кустам. */
  standing(us: Unit[]) { const l = us.filter((u) => !u.dead); this.few = l.length && l.length < 4 && !l.some((u) => u.maxHp > 500) ? this.few + 0.5 : 0; if (this.few < 40) return l.length; for (const u of l) this.w.leave(u); return 0; }
  /** Памятное место: стоит ничьим, разрушить его нельзя. */
  landmark(type: BuildingId, p: Spot, name: string, desc: string): Building | null { const b = this.put(type, NEUTRAL, p.x - 1, p.z - 1); if (b) b.def = { ...b.def, name, desc }; return b; }
  /** Лагерь серых плащей с охраной. */
  lair(p: Spot, guards: UnitId[], name = 'Лагерь серых плащей', tower = false): { b: Building; us: Unit[]; x: number; z: number } { const b = this.put('camp', BANDIT, p.x - 1, p.z - 1)!; b.def = { ...b.def, name }; if (tower) this.put('tower', BANDIT, p.x + 3, p.z - 3); const us = this.greys(guards, b.x + 2.5, b.z + 2.5); for (const u of us) u.camp = b.id; return { b, us, x: b.x, z: b.z }; }
  /** Уже обжитая деревня: дома, лесопилка и лишние крестьяне. */
  settle(workers: number, houses: number, extra: BuildingId[], owner = 0) {
    const c = this.w.castle(owner)!; for (let i = 0; i < houses; i++) this.put('house', owner, c.x - 4 + i * 4, c.z - 8, 0);
    for (const id of extra) { const res = id === 'lumbermill' ? 'wood' : id === 'mine' ? 'gold' : id === 'windmill' ? 'food' : null; const q = res && this.w.nodes.filter((o) => (res === 'wood' ? o.type === 'tree' : res === 'gold' ? o.type === 'gold' : o.type === 'berries')).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[res === 'wood' ? 12 : 1]; if (q) this.put(id, owner, q.x - 1, q.z - 1, 1); else this.put(id, owner, c.x + 7, c.z - 1, 0); }
    const have = this.w.units.filter((u) => u.owner === owner && u.type === 'worker').length; this.squad(owner, Array(Math.max(0, workers - have)).fill('worker'), c.x + 1, c.z + 5); this.w.recount();
  }
}


// ---------- Миссия 1 ----------
function ashes(m: Mission): Script {
  const w = m.w, c = w.castle(0)!; c.hp = c.maxHp * 0.45; c.def = { ...c.def, arrows: 1 }; /* в сгоревшем замке почти нет стрелков */
  for (const [x, z] of [[-9, -3], [-6, 7], [8, -7], [9, 3]]) { const b = m.put('house', BANDIT, c.x + x, c.z + z); if (b) { b.seen = true; w.removeBuilding(b); w.events.push({ t: 'collapse', b }); } } /* пепелища домов */
  const known = new Set<number>(); let step = 0, raidAt = 0, raid = false, den: ReturnType<Mission['lair']> | null = null, sneak = 0;
  m.say('ostromir', 'Крепитесь. Набег пережили шестеро крестьян и этот обгорелый замок. С них и начнём.');
  m.say('ostromir', 'Первым делом займите людей: пусть рубят лес и собирают ягоды.');
  m.goal('work', 'Займите работой пять крестьян: выделите их и нажмите правой кнопкой на лес или ягоды', { need: 5, touch: 'Займите работой пять крестьян: коснитесь крестьянина дважды, потом леса или ягод' });
  m.goal('people', 'Сберегите всех крестьян', { optional: true, keep: true });
  return {
    update() {
      const workers = m.units((u) => u.type === 'worker'); for (const id of known) if (!w.unit(id)) m.fail('people'); for (const u of workers) known.add(u.id);
      if (!workers.length && w.players[0].res.food < 50) { m.lose('Крестьян не осталось, и поднимать деревню некому.'); return; }
      m.count('work', workers.filter((u) => u.order?.t === 'gather' || u.order?.t === 'return').length); m.count('hands', workers.length); m.count('house', m.mine('house')); m.count('mill', m.mine('lumbermill')); m.count('wind', m.mine('windmill')); m.count('farms', m.mine('farm')); m.count('barracks', m.mine('barracks')); m.count('spears', m.units((u) => u.type === 'spearman').length);
      if (step === 0 && m.isDone('work')) {
        step = 1; m.give({ food: 100, wood: 100 }); m.say('ostromir', 'Хорошо. Теперь нужны руки и крыша над головой. Новых крестьян зовут в замке, а жить им где-то надо.');
        m.goal('hands', 'Обучите в замке крестьян, всего десять', { need: 10 }); m.goal('house', 'Постройте два дома', { need: 2 }); m.goal('mill', 'Поставьте лесопилку у леса');
      }
      if (step === 1 && m.isDone('hands') && m.isDone('house') && m.isDone('mill')) {
        step = 2; m.give({ wood: 120 }); m.say('ostromir', 'Ягоды в лесу скоро кончатся, а кормить людей надо каждый день. Поставьте мельницу и распашите поля.');
        m.goal('wind', 'Постройте мельницу'); m.goal('farms', 'Распашите три поля рядом с ней', { need: 3 });
      }
      if (step === 2 && m.isDone('wind') && m.isDone('farms')) {
        step = 2.5; m.give({ wood: 150, food: 100 }); m.say('ostromir', 'Деревня ожила. Но дым из труб видно издалека, а те, кто жёг Брод, далеко не ушли. Нужны копья.');
        m.goal('barracks', 'Постройте казарму (вкладка «Война»)'); m.goal('spears', 'Обучите шесть копейщиков', { need: 6 });
      }
      if (step === 2.5 && m.isDone('barracks') && m.isDone('spears')) { step = 3; raidAt = w.time + 40; m.goal('raid', 'Приготовьтесь: разбойники идут с севера', { left: 40 }); m.say('ostromir', 'Дозорный бежит с северного поля: разбойники возвращаются! Ставьте копейщиков перед деревней.', { x: c.x + 6, z: c.z - 20 }); }
      if (step === 4) {
        const q = m.get('second')!; if (!raid) { q.left = Math.max(0, raidAt - w.time); if (q.left > 0) return; raid = true; q.left = undefined; q.text = 'Отбейте оба отряда'; q.need = 2 * Math.max(2, Math.round(6 * m.force)); m.raid(m.squad(BANDIT, many('bandit', q.need / 2), c.x + 4, c.z - 36)); const e = m.open(c.x + 28, c.z + 18); m.raid(m.squad(BANDIT, many('bandit', q.need / 2), e.x, e.z)); m.say('ostromir', 'Они разделились! Одни идут с севера, другие от реки.', e); return; }
        if (!m.count('second', q.need! - m.raidersLeft())) return; step = 5; m.give({ food: 200, wood: 150 }); const at = m.open(c.x + 14, c.z - 38); den = m.lair(at, [], 'Стан поджигателей'); for (const u of m.squad(BANDIT, many('bandit', 7 * m.force), den.x + 2.5, den.z + 2.5)) u.camp = den.b.id; m.scout(den.x, den.z, 7); sneak = w.time + 150;
        m.goal('den', 'Разрушьте стан поджигателей'); m.say('ostromir', 'Пленный показал, где их стан: к северу, за скалами. Соберите человек десять и сожгите его, иначе они будут ходить сюда каждый день.', den); return;
      }
      if (step === 5 && den) { if (den.b.dead) { m.done('den'); m.win(); return; } if (w.time >= sneak) { sneak = w.time + 120; m.raid(m.squad(BANDIT, many('bandit', 3 * m.force), den.x + 1, den.z + 5)); w.events.push({ t: 'attacked', x: c.x, z: c.z, owner: 0 }); } return; }
      if (step !== 3) return; const g = m.get('raid')!;
      if (!raid) { g.left = Math.max(0, raidAt - w.time); if (g.left > 0) return; raid = true; g.left = undefined; g.text = 'Отбейте набег'; g.need = Math.max(4, Math.round(8 * m.force)); m.raid(m.squad(BANDIT, many('bandit', g.need), c.x + 8, c.z - 36)); return; }
      if (m.count('raid', g.need! - m.raidersLeft())) { step = 4; raid = false; raidAt = w.time + 100; m.give({ food: 100, wood: 100 }); m.goal('second', 'Готовьтесь: разбойники вернутся с подмогой', { left: 100 }); m.say('ostromir', 'Отбились! Но это была только разведка. Чините дома, обучите ещё копейщиков, минуты две у нас есть.'); }
    },
    third: () => w.time <= 22 * 60,
  };
}

// ---------- Миссия 2 ----------
function brotherhood(m: Mission): Script {
  const w = m.w, c = w.castle(0)!; m.settle(9, 2, ['lumbermill', 'barracks']); m.squad(0, many('spearman', 6), c.x + 7, c.z + 5); w.players[0].res.gold += 100;
  const lairs = [{ x: 45, z: 44, n: 5 }, { x: 31, z: 29, n: 6 }, { x: 77, z: 75, n: 8 }].map((q) => {
    const b = w.addBuilding('camp', BANDIT, q.x, q.z, true), us = m.squad(BANDIT, many('bandit', Math.max(3, q.n * m.force)), b.x + 2.5, b.z + 2.5); us.forEach((u) => (u.camp = b.id)); return { b, us, found: false, razed: false };
  });
  let chief: Unit | null = null, nook: Building | null = null;
  const chests = w.nodes.filter((q) => q.type === 'chest').length; let nextRaid = 270, asked = false;
  m.goal('lairs', 'Разрушьте три лагеря разбойников', { need: 3, have: 0 }); m.goal('chests', 'Найдите четыре сундука', { need: 4, have: 0, optional: true });
  m.say('ostromir', 'Разбойники увели наших людей в леса. Где их логова, никто не знает. Пошлите отряд в туман, смотрите в оба.');
  m.say('elder', 'Охотники видели дым к северо-востоку от деревни. Начните оттуда.', { x: 46, z: 45 });
  return {
    update() {
      m.count('chests', chests - w.nodes.filter((q) => q.type === 'chest').length);
      lairs.forEach((l, i) => {
        if (!l.found && w.isVisible(l.b.x, l.b.z)) { l.found = true; if (!l.razed) m.say('ostromir', i === 2 ? 'Вот оно, главное логово. Самого Ждана не видно, но котёл на огне ещё кипит.' : 'Лагерь! Перебейте охрану и сожгите его.', { x: l.b.x, z: l.b.z }); }
        if (l.razed || !l.b.dead) return; l.razed = true;
        if (i < 2) { m.squad(0, many(i ? 'archer' : 'spearman', 3), l.b.x, l.b.z); w.recount(); m.say('elder', i ? 'Трое охотников были в плену. Стреляют метко, и луки им уже нашли.' : 'Пленники свободны! Трое взяли копья и просятся в ваш отряд.', { x: l.b.x, z: l.b.z }); if (!lairs[2].razed) m.say('elder', i ? 'Слышали от охраны: атаман сидит за рекой, на востоке. Пройти можно только бродом.' : 'Второе логово, говорят, на севере, у самых скал.', i ? { x: 78, z: 76 } : { x: 32, z: 30 }); }
      });
      const razed = lairs.filter((l) => l.razed).length; m.count('lairs', razed);
      if (razed === 3 && !nook) {
        nook = m.put('camp', BANDIT, 95, 17)!; nook.def = { ...nook.def, name: 'Старая застава' }; m.put('tower', BANDIT, nook.cx - 3, nook.cz + 4); const us = m.squad(BANDIT, [...many('bandit', 5 * m.force), ...many('archer', 2 * m.force)], nook.x + 2.5, nook.z + 2.5); [chief] = m.squad(BANDIT, ['bandit'], nook.x - 2, nook.z + 3); us.push(chief); for (const u of us) u.camp = nook.id;
        chief.def = { ...UNITS.bandit, name: 'Атаман Ждан', desc: 'Глава лесного братства.', atk: 17, armor: 2 }; chief.hp = chief.maxHp = Math.round(420 * m.force); m.scout(nook.x, nook.z, 7); m.goal('chief', 'Возьмите старую заставу и схватите Ждана'); nextRaid = w.time + 170;
        m.raid(m.squad(BANDIT, many('bandit', 6 * m.force), c.x + 26, c.z - 34)); m.say('zhdan', 'Опоздали! Пока вы жгли мой котёл, мои люди пошли к вашим домам.', c); m.say('elder', 'Ждан заперся в старой королевской заставе, в северо-восточном углу. Там башня и лучшие его стрелки.', nook); return;
      }
      if (nook?.dead && chief && !w.unit(chief.id)) {
        if (!asked) { asked = true; m.ask({ who: 'zhdan', title: 'Суд над атаманом', text: 'Раненого Ждана привели в верёвках. В его шатре лежит кошель с красной печатью. «Баронское серебро, — говорит он. — Рогволд платил, чтобы Брод сгорел. Я был егерем короля, а стал его псом. Решайте».', options: [{ label: 'Пощадить', note: 'Ждан даст клятву и приведёт лучников, когда придёт беда.' }, { label: 'Казнить', note: 'Народ увидит правосудие, а казна братства достанется вам: 300 золота в следующей миссии.' }] }); } return;
      }
      if (w.time > nextRaid && !nook?.dead) { nextRaid = w.time + 190; const l = nook ? { b: nook } : lairs.filter((q) => !q.razed)[0]; m.raid(m.squad(BANDIT, many('bandit', Math.max(2, 3 * m.force + razed * 0.7)), l.b.x + 1.5, l.b.z + 4.5)); m.say('ostromir', 'Разбойники вышли из леса и идут на деревню. Не оставляйте её без охраны.', { x: l.b.x, z: l.b.z }); }
    },
    choose(i) { m.flags.spared = i === 0; m.done('chief'); m.win(); },
    third: () => w.time <= 24 * 60,
  };
}

// ---------- Миссия 3 ----------
const PREP = 300, SIEGE = 900;
function fordsFight(m: Mission): Script {
  const w = m.w, c = w.castle(0)!; m.settle(14, 3, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.squad(0, [...many('spearman', 6), ...many('archer', 4)], c.x + 7, c.z + 5);
  Object.assign(w.players[0].res, { wood: 600, food: 500, stone: 500, gold: 250 + (m.flags.spared === false ? 300 : 0) });
  const fords = m.fords().map((f) => ({ ...f, bad: 0, lost: false })), [N, S, E] = [fords[0], fords[2], fords[1]]; const k = m.force;
  // время от начала осады, броды, состав отряда на каждый брод
  const waves: { at: number; f: (typeof N)[]; us: UnitId[]; say?: string }[] = [
    { at: 0, f: [E], us: many('spearman', 5 * k), say: 'Первые пошли через средний брод!' },
    { at: 140, f: [S], us: [...many('spearman', 5 * k), ...many('archer', 3 * k)], say: 'Теперь южный брод! Рогволд ищет слабое место.' },
    { at: 290, f: [N, E], us: [...many('spearman', 4 * k), ...many('archer', 3 * k)], say: 'Красные сразу на двух бродах: северный и средний!' },
    { at: 450, f: [E, S], us: [...many('spearman', 4 * k), ...many('archer', 3 * k), ...many('swordsman', 2 * k)], say: 'В строю латники. Пусть их встретят стрелы!' },
    { at: 610, f: [N, E, S], us: [...many('spearman', 4 * k), ...many('archer', 3 * k), ...many('swordsman', 2 * k)], say: 'Они идут через все три брода!' },
    { at: 750, f: [N, S], us: [...many('swordsman', 4 * k), ...many('archer', 3 * k), ...many('spearman', 2 * k)], say: 'Держитесь! У барона кончаются люди.' },
  ];
  for (let z = 2; z < w.n - 2; z++) for (let x = 2; x < w.n * 0.58; x++) w.explored[z * w.n + x] = 1; /* свою сторону реки игрок уже знает */
  let i = 0, help = false, engine = false, camp: Building[] | null = null, guard = 0; const g = m.goal('hold', 'Готовьтесь: войско Рогволда подойдёт через', { left: PREP }); m.goal('fords', 'Не отдайте врагу ни одного брода', { optional: true, keep: true, have: 3, need: 3 });
  m.say('ostromir', 'Рогволд понял, что вы нашли его серебро. Он ведёт войско. Река нас прикроет, но на ней три брода.', { x: E.x, z: E.z });
  m.say('ostromir', 'У нас пять минут. Стены перекроют брод, башни удержат его, а лучники за стеной стоят троих.'); m.say('rogvold', 'Каменный Брод! Откройте ворота, и я оставлю вам крыши. Нет? Тогда не оставлю и крыш.');
  return {
    update() {
      if (camp) { if (camp.every((b) => b.dead)) { m.done('camp'); m.win(); return; } if (w.time >= guard) { guard = w.time + 130; m.raid(m.squad(1, [...many('spearman', 4 * k), ...many('archer', 2 * k)], w.n - 14, E.z), E); w.events.push({ t: 'attacked', x: E.x, z: E.z, owner: 0 }); } return; }
      const t = w.time - PREP; if (t < 0) { g.left = -t; return; } if (g.text.startsWith('Гот')) g.text = 'Продержитесь до подхода королевской дружины'; g.left = Math.max(0, SIEGE - t);
      while (i < waves.length && t >= waves[i].at) { const v = waves[i++]; v.f.forEach((f, j) => { m.raid(m.squad(1, v.us, w.n - 9, f.z), f); if (!j && v.say) m.say('ostromir', v.say, f); else w.events.push({ t: 'attacked', x: f.x, z: f.z, owner: 0 }); }); }
      if (!engine && t >= 640) { engine = true; m.raid(m.squad(1, many('catapult', Math.max(1, 1.5 * k)), w.n - 9, E.z), E); m.say('rogvold', 'Хватит скрестись о стены. Катите камнемёты!', E); m.say('ostromir', 'Камнемёты бьют дальше башен, но вблизи беззащитны. Доберитесь до них!'); }
      if (!help && t >= 460 && m.flags.spared) { help = true; m.squad(0, many('archer', 6), c.x - 1, c.z + 5); w.recount(); m.say('zhdan', 'Обещали не звать, а я пришёл сам. Со мной шестеро лучших луков в этом лесу.', c); }
      for (const f of fords) { if (f.lost) continue; let foes = 0, own = 0; w.near(f.x, f.z, 9, (u) => { if (u.owner === 1) foes++; else if (u.owner === 0 && u.type !== 'worker') own++; }); if (foes >= 3 && !own && !w.buildings.some((b) => b.owner === 0 && b.done && !isPlot(b.type) && Math.hypot(b.x - f.x, b.z - f.z) < 9)) f.bad += 0.5; else f.bad = 0; if (f.bad >= 6) { f.lost = true; m.get('fords')!.have = fords.filter((q) => !q.lost).length; m.fail('fords'); m.say('ostromir', `${f.name} брод потерян! Встречайте их у деревни.`, f); } }
      if (g.left <= 0 || (i === waves.length && engine && m.raidersLeft() === 0)) {
        m.done('hold'); m.done('fords'); const at = m.open(w.n - 20, E.z); camp = [m.put('barracks', 1, at.x, at.z), m.put('archery', 1, at.x - 1, at.z + 7), m.put('tower', 1, at.x - 5, at.z + 3)].filter((b): b is Building => !!b); m.squad(1, [...many('spearman', 6 * k), ...many('archer', 5 * k), ...many('swordsman', 2 * k)], at.x - 4, at.z + 5); m.scout(at.x, at.z, 10); guard = w.time + 150;
        m.squad(0, [...many('swordsman', 6), ...many('archer', 4), ...many('cavalry', 4)], c.x + 7, c.z - 2); w.recount(); m.goal('camp', 'Сожгите осадный лагерь Рогволда за рекой'); m.say('ostromir', 'Дружина здесь! Четырнадцать королевских бойцов теперь под вашей рукой.', c); m.say('ostromir', 'Барон отступил, но лагерь за рекой ещё стоит. Не дайте ему собраться с силами: перейдите брод и сожгите всё.', at);
      }
    },
    third: () => { const b = w.castle(0); return !!b && b.hp >= b.maxHp * 0.9; },
  };
}

// ---------- Миссия 4 ----------
function redCastle(m: Mission): Script {
  const w = m.w, red = w.map.starts[1], c = w.castle(0)!, mid = w.n / 2; m.settle(14, 3, ['lumbermill', 'windmill', 'mine', 'barracks']); m.squad(0, [...many('spearman', 5), ...many('archer', 5)], c.x - 7, c.z - 7); Object.assign(w.players[0].res, { wood: 500, food: 500, stone: 300, gold: 300 });
  m.kingdom(1, red, 0.6).limit = 22 * Math.min(m.force, 1.1); m.settle(12, 3, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery'], 1); m.squad(1, many('spearman', 6 * m.force), red.x + 9, red.z + 9);
  const breach = fortress(m, 1, red, !!m.flags.spared), island = outpost(m, mid, mid); let path = false, warned = false, close = false, engines = 420, wrath = 700; const guns = () => m.units((u) => u.type === 'catapult').length;
  const manors = [w.map.starts[2], w.map.starts[3]].map((p, i) => { const mill = m.put('windmill', 1, p.x - 1, p.z - 1)!; mill.def = { ...mill.def, name: i ? 'Восточная усадьба' : 'Западная усадьба', desc: 'Отсюда в Красный замок возят зерно.' }; m.put('house', 1, p.x + 4, p.z - 3); m.put('house', 1, p.x - 5, p.z + 3); m.put('tower', 1, p.x + 3, p.z + 4); const us = m.squad(1, [...many('spearman', 5 * m.force), ...many('archer', 2.5 * m.force)], p.x + 1, p.z + 5); m.scout(p.x, p.z, 8); return { mill, us, x: p.x, z: p.z, done: false }; });
  m.goal('town', 'Изучите в замке эпоху «Город»'); m.goal('manors', 'Разорите две усадьбы барона', { need: 2, have: 0 }); m.goal('castle', 'Разрушьте замок барона Рогволда'); m.goal('island', 'Возьмите заставу на острове', { optional: true });
  m.scout(red.x, red.z, 12); m.say('ostromir', 'Вот он, Красный замок, на другом берегу озёр. С одними копьями на стены не лезут: сперва выучите латников и конницу.', { x: red.x, z: red.z });
  m.say('ostromir', 'Хлеб барону возят из двух усадеб. Сожгите их мельницы: без зерна он не наберёт нового войска, а нам пригодятся его запасы.', { x: manors[0].x, z: manors[0].z });
  m.say('ostromir', 'Прямая дорога идёт через остров, и там стоит его застава. Возьмём её, и озеро наше.', { x: mid, z: mid });
  return {
    update() {
      if (!w.castle(1)) { m.done('town'); m.done('manors'); m.done('castle'); m.win(); return; }
      for (const q of manors) if (q.mill.dead && !q.done) { q.done = true; m.give({ food: 250, wood: 200, gold: 100 }); const n = manors.filter((e) => e.done).length; w.players[1].ai!.limit = (22 - n * 5) * Math.min(m.force, 1.1); m.say('ostromir', n < 2 ? 'Усадьба горит, а в амбаре было 250 еды, 200 дерева и 100 золота. Осталась вторая.' : 'Обе усадьбы наши. Теперь барону нечем кормить войско, и защитников станет меньше.', q); m.count('manors', n); }
      if (w.time >= wrath) { wrath = w.time + 200; const n = (5 + Math.min(4, (w.time - 700) / 250)) * Math.min(1, m.force); m.raid(m.squad(1, [...many('spearman', n * 0.5), ...many('archer', n * 0.4), ...many('swordsman', n * 0.3)], red.x + 20, red.z + 4)); w.events.push({ t: 'attacked', x: c.x, z: c.z, owner: 0 }); }
      const t = w.time; if (w.players[0].age >= 2 && m.done('town')) m.say('ostromir', 'Теперь у вас город. Стройте конюшню и кузницу, а мечников учите в казарме: они рубят и ворота, и стены.');
      if (!path && t > 240) { path = true; if (m.flags.spared) { m.scout(breach.x, breach.z, 9); m.say('zhdan', 'Я эти стены помню. С тыла кладка обвалилась, барон пожалел денег на починку. Обойдите замок и войдёте без тарана.', breach); } else m.say('elder', 'Говорят, в крепости есть слабое место, да показать некому: Ждан знал эти стены лучше всех.'); }
      if (!warned && t > 330) { warned = true; m.say('rogvold', 'Вы пришли на мои озёра? Хорошо. Далеко ходить не придётся: я сам пришлю вам войско.'); }
      if (t >= engines && w.players[0].age >= 2) { const first = engines === 420, n = 3 - guns(); engines = t + 240; if (n > 0) { m.squad(0, many('catapult', n), c.x - 7, c.z - 7); w.recount(); m.say('ostromir', first ? 'Мои мастера собрали вам три катапульты. Они бьют дальше башен, но без охраны пропадут. Берегите их.' : 'Вместо разбитых катапульт мастера прислали новые.', c); } }
      if (!close && w.units.some((u) => u.owner === 0 && !isCivil(u.def) && Math.hypot(u.x - red.x, u.z - red.z) < 24)) { close = true; m.say('ostromir', 'Бейте в одно место. Сперва башни и ворота, их достанут катапульты, потом замок.'); }
      if (island.every((e) => e.dead) && m.done('island')) { m.give({ gold: 300, stone: 200 }); m.say('ostromir', 'Остров наш. В погребах заставы нашлось 300 золота и 200 камня.'); }
    },
    third: () => w.time <= 35 * 60,
  };
}
// ---------- Миссия 5 ----------
const NEED = 5000;
function goldIsland(m: Mission): Script {
  const w = m.w, mid = w.n / 2, c = w.castle(0)!, me = w.players[0], her = w.players[2]; m.settle(15, 3, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.squad(0, [...many('spearman', 5), ...many('archer', 4)], c.x - 7, c.z - 7); Object.assign(me.res, { wood: 500, food: 500, stone: 300, gold: 200 });
  const ai = m.kingdom(2, w.map.starts[1], 0.75); ai.raids = false; m.settle(14, 3, ['lumbermill', 'windmill', 'mine', 'barracks'], 2); for (const p of [me, her]) { p.age = 2; p.techs.add('age2'); }
  const lair = w.addBuilding('camp', BANDIT, mid - 1, mid + 5, true); m.squad(BANDIT, many('bandit', 5 * m.force), mid, mid + 9).forEach((u) => (u.camp = lair.id));
  let caravan = 210, thief = 400, thieves = 0, red = false, taken = 0, half = false, late = false; const carts: Unit[] = [];
  m.goal('gold', 'Заработайте золото: добыча, торговля и трофеи', { need: NEED, have: 0 }); const r = m.goal('rival', 'Герцогиня Стефания', { rival: true, need: NEED, have: 0 }); m.goal('carts', 'Перехватите караваны Стефании', { optional: true, need: 3, have: 0 });
  m.scout(mid, mid, 14); m.say('stefania', 'Озёрное золото достанется тому, кто богаче. Соберёте 5000 раньше меня, и я признаю вас ровней. Воевать я не стану: это дорого.', { x: mid, z: mid });
  m.say('ostromir', 'Поставьте на острове рудник и постройте рынок, а у воды порт: торговые корабли возят золото от заморского купца. А её караваны ходят почти без охраны.');
  return {
    update() {
      const t = w.time, h = w.castle(2), home = h && { x: h.x - 1, z: h.z + 4 };
      if (t >= caravan && home) { caravan += 150; const [u] = m.squad(2, ['cart'], mid + 2, mid - 3); if (u) { carts.push(u); w.orderMove([u], home.x, home.z); w.orderMove(m.squad(2, many('spearman', 1 + 2 * m.force), mid + 3, mid - 1), home.x, home.z, true); m.say('ostromir', 'Караван герцогини вышел с острова.', { x: u.x, z: u.z }); } }
      for (const u of [...carts]) {
        if (u.dead) { carts.splice(carts.indexOf(u), 1); taken++; m.give({ gold: 200 }); me.earned += 200; w.events.push({ t: 'loot', x: u.x, z: u.z, owner: 0, text: 'Караван перехвачен: +200 золота' }); }
        else if (h && home) { if (w.rectDist(u.x, u.z, h) < 4) { carts.splice(carts.indexOf(u), 1); w.leave(u); her.earned += 150; her.res.gold += 150; } else if (!u.order) w.orderMove([u], home.x, home.z); }
      }
      if (t >= thief) { thief = t + 200; const n = 3 + Math.min(6, thieves++), at = m.ambush(c); m.raid(m.squad(BANDIT, many('bandit', n * m.force + 0.4), at.x, at.z)); if (thieves === 1) m.say('ostromir', 'Золото чуют издалека. Разбойники идут грабить наши рудники, не оставляйте их без охраны.', at); else w.events.push({ t: 'attacked', x: c.x, z: c.z, owner: 0 }); }
      if (!red && me.earned >= NEED * 0.6) { red = true; const at = m.ambush(c); m.raid(m.squad(BANDIT, [...many('spearman', 6 * m.force), ...many('archer', 4 * m.force), ...many('cavalry', 2 * m.force)], at.x, at.z)); m.say('stefania', 'Это не мои. Красные плащи, люди Рогволда: он тоже умеет считать чужое золото.', at); }
      m.count('carts', taken); r.have = Math.min(NEED, her.earned); if (m.count('gold', me.earned)) { m.win(); return; }
      if (!half && me.earned >= NEED / 2) { half = true; m.say('stefania', 'Половина? Быстро считаете. Пожалуй, я найму ещё рудокопов.'); }
      if (!late && her.earned >= NEED * 0.75) { late = true; m.say('ostromir', 'Стефания почти у цели! Продавайте лишнее на рынке и не пускайте её караваны.'); }
      if (her.earned >= NEED) m.lose('Стефания собрала 5000 золота первой. Раньше стройте рынок, занимайте рудники и перехватывайте караваны.');
    },
    third: () => w.time <= 20 * 60,
  };
}

// ---------- Миссия 6 ----------
const LOAD = 60, STAND = 270;
function lastConvoy(m: Mission): Script {
  const w = m.w, [home, goal, west, north] = w.map.starts, mid = w.n / 2; Object.assign(w.players[0].res, { wood: 0, food: 0, stone: 0, gold: 0 }); w.players[0].age = 2;
  const guard = m.squad(0, [...many('spearman', 4), ...many('swordsman', 2), ...many('archer', 4), ...many('cavalry', 2), ...many('archer', m.flags.spared ? 2 : 0)], home.x, home.z), count = guard.length; m.squad(0, ['cart'], home.x + 3, home.z + 3);
  const hamlet = (s: { x: number; z: number }, id: string, name: string) => { m.put('house', 0, s.x - 5, s.z - 3); m.put('house', 0, s.x + 4, s.z - 4); m.put('church', 0, s.x, s.z + 4); m.scout(s.x, s.z, 10); return { x: s.x, z: s.z, id, name, load: LOAD, called: false }; }; const villages = [hamlet(west, 'west', 'Западный хутор'), hamlet(north, 'north', 'Северный хутор')];
  m.put('tower', 0, goal.x + 6, goal.z - 5); m.put('tower', 0, goal.x - 5, goal.z + 6); m.put('church', 0, goal.x - 3, goal.z - 3); m.scout(goal.x, goal.z, 11);
  outpost(m, mid, mid); outpost(m, mid, mid + 4); /* на острове сильная стража, на окружных дорогах послабее */ for (const [x, z] of [[mid, home.z], [home.x, mid], [mid, goal.z], [goal.x, mid]]) m.squad(1, [...many('spearman', 3 * m.force), ...many('archer', 2 * m.force)], x, z);
  let saved = 0, lost = 0, hunt = 100, met = false, wheel = 0, stand = 0, wave = 0, waves = 0; const church = w.buildings.find((b) => b.type === 'church' && Math.hypot(b.x - goal.x, b.z - goal.z) < 9)!; const known = new Set<Unit>(w.units.filter((u) => u.type === 'cart'));
  const main = m.goal('carts', 'Доведите повозки до заставы на северо-западе', { need: 3, have: 0 }); m.goal('west', 'Заберите беженцев в Западном хуторе'); m.goal('north', 'Заберите беженцев в Северном хуторе'); m.goal('all', 'Не потеряйте ни одной повозки', { optional: true, keep: true });
  m.say('ostromir', 'Люди Рогволда рыщут по озёрам. С вами только этот отряд, пополнения не будет. В первой повозке архив короля, берегите его.', { x: home.x, z: home.z });
  m.say('elder', 'На двух хуторах ждут беженцы, у каждого по повозке. Заберите их и ведите всех к нашей заставе.', { x: goal.x, z: goal.z }); m.say('ostromir', 'Через остров короче, но там сильная стража. У часовен на хуторах раненые быстро встают на ноги.', { x: mid, z: mid });
  /** Погоня выходит оттуда, где игрок её не видит. */
  let lame: { u: Unit; def: Unit['def'] } | null = null; /* повозка без колеса и какой она была */ const chase = (s: { x: number; z: number }, us: UnitId[]) => { const at = m.hidden(s, [home, west, north, { x: mid, z: 14 }, { x: mid, z: w.n - 14 }]); if (at) m.raid(m.squad(1, us, at.x, at.z)); return at; };
  return {
    update() {
      if (stand) {
        const g = m.get('gate')!, left = stand + STAND - w.time; g.left = Math.max(0, left); if (church.dead || !m.units((u) => !isCivil(u.def)).length) { m.lose('Застава пала, и погоня настигла обоз на дороге. Держите отряд у башен: они помогут стрелами.'); return; }
        if (w.time >= wave && left > 30) { wave = w.time + 42; const k = m.force, n = 3 + waves++ * 0.7, at = m.hidden(goal, [home, west, north, { x: mid, z: 14 }, { x: 14, z: mid }]) ?? west; m.raid(m.squad(1, [...many('spearman', n * 0.7 * k), ...many('archer', n * 0.4 * k), ...many('cavalry', (n - 3) * 0.4 * k)], at.x, at.z), undefined, church); if (waves > 1) w.events.push({ t: 'attacked', x: goal.x, z: goal.z, owner: 0 }); }
        if (left <= 0) { m.done('gate'); m.win(); } return;
      }
      if (!wheel && m.isDone('west') && m.isDone('north')) { const u = [...known][0]; if (u) { wheel = w.time + 60; const d = u.def; u.def = { ...d, name: 'Повозка без колеса', speed: 0.01 }; wheel = w.time + 60; m.say('elder', 'Колесо отлетело! Дайте минуту, поставим запасное. Прикройте нас.', u); chase(u, [...many('spearman', 3 * m.force + 1), ...many('cavalry', 2 * m.force)]); lame = { u, def: d }; } }
      if (lame && w.time >= wheel) { lame.u.def = lame.def; m.say('elder', 'Готово, колесо на месте. Поехали!', lame.u); lame = null; }
      for (const v of villages) {
        const g = m.get(v.id)!; if (v.load <= 0 || !m.units((u) => Math.hypot(u.x - v.x, u.z - v.z) < 10).length) continue;
        if (!v.called) { v.called = true; m.say('elder', `${v.name}: дайте нам минуту собрать скарб. Только не уходите, за дорогой следят!`, v); chase(v, many('spearman', 3 * m.force + 1)); }
        v.load -= 0.5; g.left = v.load; if (v.load > 0) continue; g.left = undefined; const [u] = m.squad(0, ['cart'], v.x + 2, v.z); if (u) known.add(u); m.done(v.id); m.say('elder', `${v.name}: все погрузились, можно трогаться.`, v);
      }
      for (const u of [...known]) if (u.dead) { known.delete(u); lost++; m.fail('all'); m.say('elder', 'Повозка разбита! Берегите остальные.', { x: u.x, z: u.z }); } else if (Math.hypot(u.x - goal.x, u.z - goal.z) < 6) { known.delete(u); saved++; w.leave(u); m.say('elder', saved === 1 ? 'Первая повозка в безопасности.' : 'Ещё одна повозка на месте.'); }
      main.have = saved; main.need = 3 - lost; if (lost >= 2) { m.lose('Две повозки разбиты, и везти к заставе почти нечего.'); return; }
      if (saved + lost === 3) { m.done('carts'); m.done('west'); m.done('north'); m.done('all'); stand = w.time; wave = w.time + 25; m.squad(0, [...many('spearman', 4), ...many('archer', 4)], goal.x + 2, goal.z + 2); w.recount(); m.goal('gate', 'Удержите заставу, пока обоз уходит за холмы', { left: STAND }); m.say('elder', 'Повозки пошли дальше, за холмы. Им нужно время, а погоня уже на дороге. Восемь стражников заставы с вами.', goal); m.say('rogvold', 'Архив там, за этой калиткой! Ломайте!'); return; }
      const s = [...known][0]; if (w.time < hunt || !s) return; hunt += 120; const at = chase(s, [...many('cavalry', m.force), ...many('spearman', 2 * m.force)]); if (!at) return;
      if (!met) { met = true; m.say('rogvold', 'Замок вы взяли, но меня нет. Догнать обоз и сжечь всё до последней бумаги!', at); } else w.events.push({ t: 'attacked', x: at.x, z: at.z, owner: 0 });
    },
    third: () => guard.filter((u) => !u.dead).length * 2 >= count,
  };
}

// ---------- Миссия 7 ----------
const OASIS = 600, DEBT = 1000;
function thirst(m: Mission): Script {
  const w = m.w, [, camp, , her] = w.map.starts, mid = w.n / 2, c = w.castle(0)!, me = w.players[0], pond = { x: mid, z: mid }; m.settle(15, 4, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.squad(0, [...many('spearman', 4), ...many('swordsman', 3), ...many('archer', 4)], c.x - 7, c.z - 7); Object.assign(me.res, { wood: 700, food: 700, stone: 400, gold: 1200 });
  const ai = m.kingdom(2, her, 0.6); ai.raids = false; ai.limit = 14; m.settle(12, 3, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery'], 2); for (const p of [me, w.players[2]]) { p.age = 2; p.techs.add('age2'); }
  m.scout(mid, mid, 16); m.say('stefania', 'Добро пожаловать в пески. Здесь воюют не за золото, а за воду. И вся вода в округе перед вами.', pond);
  const need = w.opt.difficulty === 'novice' ? OASIS * 0.6 : OASIS; let last: Unit[] | null = null; const hold = m.goal('hold', 'Захватите оазис и удерживайте его', { left: need }); let foe = 0, base: Building[] = [], next = 0, i = 0, help = 0, dry = 10, told = false, strike = false;
  return {
    update() {
      const t = w.time; if (!foe) { if (t >= 12 && !m.choice) m.ask({ who: 'stefania', title: 'Союз с герцогиней', text: 'Стефания приняла вас в шатре. «Рогволд собрал остатки войска и сел у моего оазиса. Тысяча золотых, и мы союзники: мои всадники поедут с вами. Нет? Тогда вода моя, и я найму себе охрану подешевле вас».', options: [{ label: `Заключить союз за ${DEBT} золота`, note: 'Вместе против Рогволда. Стефания пришлёт конных лучников и не забудет вас зимой.' }, { label: 'Отказаться', note: 'Золото останется у вас, но оазис придётся отнимать у Стефании.' }] }); return; }
      if (last) { const n = m.standing(last); m.get('last')!.have = last.length - n; if (!n) { m.done('last'); m.win(); } return; }
      const mine = m.holds(pond, 16); if (mine) hold.left = Math.max(0, hold.left! - 0.5); hold.text = mine ? 'Удерживайте оазис' : hold.left! < need ? 'Верните оазис: время остановилось' : 'Захватите оазис и удерживайте его'; if (mine && !told) { told = true; m.say('elder', 'Вода наша! Поставьте здесь башни: они держат берег, даже когда войско ушло.', pond); }
      if ((dry -= 0.5) <= 0) { dry = 10; if (!mine) me.res.food = Math.max(0, me.res.food - Math.round(me.pop * 0.3)); }
      if (base.length && base.every((b) => b.dead) && m.done('camp')) m.say(foe === 1 ? 'stefania' : 'elder', 'Вражеский лагерь сгорел. Теперь подкрепления будут вдвое реже.');
      if (t >= next && m.balance(pond, 18).foe < 6 + 6 * m.force) { next = t + (m.isDone('camp') ? 220 : 120); const k = m.force, n = Math.min(7, 2 + i++); const at = w.castle(2) && foe === 2 && i % 2 ? her : camp; m.raid(m.squad(foe, [...many('spearman', n * 0.7 * k), ...many('archer', n * 0.6 * k), ...many('cavalry', (n - 2) * 0.35 * k)], at.x + (at === her ? -9 : 9), at.z + 9), undefined, pond); if (i === 1) m.say('elder', 'К оазису идёт вражеский отряд.', pond); else w.events.push({ t: 'attacked', x: mid, z: mid, owner: 0 }); }
      if (foe === 1 && t >= help) { help = t + 200; m.squad(0, many('horsearcher', 3), c.x - 7, c.z - 7); w.recount(); m.say('stefania', 'Мои всадники прибыли к вашему замку. Они ваши.', c); }
      if (foe === 1 && !strike && t >= 480) { strike = true; const us = w.units.filter((u) => u.owner === 2 && !isCivil(u.def)); if (us.length && !m.isDone('camp')) { w.orderMove(us, camp.x, camp.z, true); m.say('stefania', 'Моя дружина пошла на лагерь барона. Не отставайте.', camp); } }
      if (hold.left! <= 0) {
        m.done('hold'); const k = m.force, boss = foe === 1; last = [camp, w.map.starts[3], { x: mid, z: 16 }].flatMap((p, j) => { const at = m.open(p.x + (j === 1 ? -14 : 6), p.z + 8), us = m.squad(foe, [...many('spearman', 3 * k), ...many('archer', 2 * k), ...many('swordsman', 2 * k), ...many('cavalry', j * k)], at.x, at.z); m.raid(us, undefined, pond); return us; }); m.goal('last', 'Отбейте последний приступ у оазиса', { need: last.length, have: 0 });
        if (boss) m.say('rogvold', 'Пейте, пока можете. Всем, кто слышит: к воде, с трёх сторон!', pond); else m.say('stefania', 'Восхищена. Но по обычаю пустыни вода достаётся тому, кто выстоял трижды. Это третий раз.', pond); m.say('elder', 'Идут с трёх сторон сразу. Поднимайте всех, кто держит копьё!', pond);
      }
    },
    choose(n) {
      const union = (m.flags.union = n === 0); foe = union ? 1 : 2; next = w.time + 170; help = w.time + 5; if (union) { me.res.gold = Math.max(0, me.res.gold - DEBT); w.ally(2, 0); }
      m.squad(foe, [...many('spearman', 5 * m.force), ...many('archer', 3 * m.force)], mid - 13, mid - 10); m.put('tower', foe, mid - 11, mid - 9);
      base = [m.put('barracks', foe, camp.x, camp.z), m.put('archery', foe, camp.x + 7, camp.z - 2), m.put('tower', foe, camp.x + 5, camp.z + 6)].filter((b): b is Building => !!b); m.squad(foe, many('spearman', 4 * m.force), camp.x + 8, camp.z + 4);
      m.goal('camp', union ? 'Сожгите лагерь Рогволда за песками' : 'Сожгите лагерь наёмников Стефании', { optional: true }); m.scout(camp.x, camp.z, 9); m.say('stefania', union ? 'Вот и славно. Лагерь барона на той стороне песков, а его дозор уже у воды.' : 'Гордость в пустыне стоит дорого. Пейте, если дойдёте.', camp); m.say('elder', 'Пока вода не наша, её приходится покупать: каждые десять секунд уходит еда. Поспешим к оазису.', pond);
    },
    third: () => w.time <= 25 * 60,
  };
}

// ---------- Миссия 8 ----------
const DAWN = 420;
function exodus(m: Mission): Script {
  const w = m.w, [home, west, north, east] = w.map.starts, mid = w.n / 2, me = w.players[0]; Object.assign(me.res, { wood: 800, food: 600, stone: 800, gold: 300 }); me.age = 3; me.techs.add('age2').add('age3');
  m.squad(0, many('worker', 12), home.x - 2, home.z); m.squad(0, [...many('spearman', 5), ...many('archer', 4), ...many('cavalry', 2)], home.x - 7, home.z - 4); const carts = new Set(m.squad(0, many('cart', 3), home.x + 3, home.z + 3)); m.squad(0, many(m.flags.spared ? 'archer' : 'spearman', 4), home.x - 7, home.z + 3); w.recount();
  const lostOnes: { x: number; z: number; us: Unit[]; ok: boolean }[] = []; let chase = m.flags.truth ? 210 : 130, chases = 0, built = 0, waves = 0, next = 0, warned = false; const valleys = [north, east, west];
  const g = m.goal('castle', 'Постройте новый замок (вкладка «Война») до рассвета', { left: DAWN }); m.goal('carts', 'Доведите все три повозки до нового замка', { optional: true, keep: true, need: 3, have: 0 });
  for (const v of valleys) m.scout(v.x, v.z, 9); m.say('elder', 'Остромир открыл ворота врагу. Сам, ночью! Каменный Брод горит, а зелёные знамёна уже на стенах.', home); m.say('ostromir', 'Прости. Я обещал твоему отцу беречь тебя, но Камень важнее обещаний. Уходи, пока я считаю до ста.');
  m.say('elder', 'Здесь оставаться нельзя: погоня придёт сюда. За хребтами есть три долины, в любой хватит леса и камня. Выбирайте.', north); m.say(m.flags.spared ? 'zhdan' : 'elder', m.flags.spared ? 'Я с вами, и четверо моих лучников тоже. Снег скроет следы, но ненадолго.' : 'Четверо наших мужиков взяли копья. Больше защищать людей некому.');
  if (m.flags.truth) { m.squad(0, many('swordsman', 4), home.x - 6, home.z); m.say('elder', 'Хорошо, что вы вызнали имя у барона. Мы выставили посты и ушли раньше, чем граф нас хватился.'); } else if (m.flags.truth === false) m.give({ gold: 500 }); w.recount();
  return {
    update() {
      const t = w.time, c = w.castle(0), k = m.force; for (const u of [...carts]) if (u.dead) { carts.delete(u); m.fail('carts'); m.say('elder', 'Повозка потеряна!', u); } else if (c?.done && Math.hypot(u.x - c.x, u.z - c.z) < 9) { carts.delete(u); w.leave(u); m.give({ wood: 150, food: 150, stone: 100 }); const q = m.get('carts')!; q.have = (q.have ?? 0) + 1; m.say('elder', 'Повозку разгрузили: дерево, зерно и камень.', c); if (q.have === 3) m.done('carts'); }
      if (!built) {
        g.left = Math.max(0, DAWN - t); if (!m.units((u) => u.type === 'worker').length && !c?.done) { m.lose('Крестьян не осталось, и строить новый замок некому.'); return; }
        if (t >= chase && chases < 5) { chase += 130; chases++; const s = m.units((u) => u.type === 'cart')[0] ?? m.units(() => true)[0]; const at = s && m.hidden(s, [home, west, north, east, { x: mid, z: mid + 12 }]); if (at) { m.raid(m.squad(3, [...many('spearman', 3 * k + chases * 0.5), ...many('cavalry', k)], at.x, at.z)); if (chases === 1) m.say('elder', 'Погоня! Прикройте людей и повозки.', at); else w.events.push({ t: 'attacked', x: at.x, z: at.z, owner: 0 }); } }
        if (c?.done) { built = t; next = t + 100; g.left = undefined; m.done('castle'); m.goal('stand', 'Отбейте атаки Остромира', { need: 6, have: 0 }); m.goal('lost', 'Найдите в снегах две отставшие семьи', { need: 2, have: 0 }); m.say('elder', 'Стены стоят, и очаг горит. Назовём его Новый Брод. Готовьтесь: Остромир нас уже нашёл.', c);
          valleys.filter((v) => Math.hypot(v.x - c.x, v.z - c.z) > 30).slice(0, 2).forEach((v) => { const p = m.open(v.x, v.z); m.landmark('bonfire', p, 'Чужой костёр', 'У огня греются люди из Каменного Брода.'); const us = m.squad(3, [...many('spearman', 3 * k), ...many('archer', 2 * k)], p.x + 3, p.z + 3); m.scout(p.x, p.z, 6); lostOnes.push({ ...p, us, ok: false }); }); m.say('elder', 'Две семьи отстали в пути. Видны их костры, а рядом люди графа. Пошлите отряд и приведите наших домой.', lostOnes[0]); } else if (!warned && g.left <= 0) { warned = true; g.text = 'Постройте новый замок: рассвело, погоня близко'; g.left = undefined; }
        return;
      }
      for (const q of lostOnes) if (!q.ok && q.us.every((u) => u.dead) && m.units((u) => !isCivil(u.def) && Math.hypot(u.x - q.x, u.z - q.z) < 8).length) { q.ok = true; m.squad(0, [...many('worker', 4), ...many('spearman', 2)], q.x, q.z + 1); w.recount(); m.count('lost', lostOnes.filter((e) => e.ok).length); m.say('elder', 'Нашлись! Четверо крестьян и двое с копьями идут с нами.', q); }
      const s = m.get('stand')!; if (waves < 6 && t >= next) { next = t + 130; const at = c && m.hidden(c, [home, west, north, east]); waves++; const n = 3 + waves; if (at) { m.raid(m.squad(3, [...many('spearman', n * 0.6 * k), ...many('archer', n * 0.5 * k), ...many('swordsman', (waves - 1) * k), ...many('catapult', waves % 3 === 0 && k >= 1 ? 1 : 0)], at.x, at.z)); m.say('elder', waves === 6 ? 'Это его последний отряд. Выстоим, и зима наша!' : 'Зелёные знамёна на перевале!', at); } }
      const left = m.raidersLeft(); s.have = Math.max(s.have ?? 0, waves - (left ? 1 : 0)); if (waves === 6 && !left) m.done('stand'); if (m.isDone('stand') && (m.isDone('lost') || lostOnes.length < 2)) m.win();
    },
    third: () => built > 0 && built <= DAWN,
  };
}

// ---------- Миссия 9 ----------
const STAND9 = 270;
function whiteWall(m: Mission): Script {
  const w = m.w, [, s] = w.map.starts, c = w.castle(0)!, me = w.players[0], k = m.force; m.settle(18, 4, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery', 'workshop', 'blacksmith']); m.squad(0, [...many('swordsman', 5), ...many('archer', 5), ...many('catapult', 2)], c.x - 7, c.z - 7); Object.assign(me.res, { wood: 800, food: 700, stone: 500, gold: 600 }); me.age = 3; me.techs.add('age2').add('age3');
  for (const q of [...w.nodes]) if (Math.hypot(q.x - s.x, q.z - s.z) < 5) w.removeNode(q); const shrine = temple(m, s, true), rings = [22, 16, 10]; const towers = rings.map((H) => { const old = new Set(w.buildings); fortress(m, 3, s, false, H); return w.buildings.filter((b) => b.type === 'tower' && !old.has(b)); });
  m.squad(3, [...many('spearman', 6 * k), ...many('archer', 5 * k)], s.x + 19, s.z + 13); m.squad(3, [...many('swordsman', 5 * k), ...many('archer', 5 * k)], s.x + 13, s.z + 9); m.squad(3, [...many('swordsman', 6 * k), ...many('archer', 5 * k)], s.x + 6, s.z + 6); m.put('tower', 3, s.x + 4, s.z + 1);
  const walls = m.goal('walls', 'Пробейте три ряда стен', { need: 3, have: 0 }); m.goal('temple', 'Очистите двор храма и приведите туда пятерых воинов'); m.goal('whole', 'Не заденьте храм ни одним камнем', { optional: true, keep: true });
  let next = 300, i = 0, ally = false, night = false, near = false, keep = false, wave = 0, n9 = 0; m.scout(s.x, s.z, 8); m.say('elder', 'Вот он, перевал. Остромир запер его тремя рядами стен, а за последней стоит храм. Камень там.', { x: s.x, z: s.z }); m.say('elder', 'Катапульты возьмут любую стену, но сами себя не защитят. Держите рядом мечников. Новые машины строит мастерская.', c); m.say('ostromir', 'Ты всё-таки дошёл. Стреляй, если хватит духу: за моей спиной храм, и ни один король не правил после того, как разбил его.');
  return {
    update() {
      const t = w.time; if (shrine.dead) { m.lose('Храм разрушен, и Камень раскололся вместе с ним. У внутреннего двора уводите катапульты и посылайте мечников.'); return; } if (shrine.hp < shrine.maxHp) m.fail('whole');
      if (keep) {
        const g = m.get('hold')!, own = m.balance(shrine, 14); if (own.own && own.own >= own.foe) g.left = Math.max(0, g.left! - 0.5); g.text = own.own >= own.foe && own.own ? 'Удержите двор храма' : 'Верните двор храма: время остановилось';
        if (t >= wave && g.left! > 25) { wave = t + 48; const q = 4 + n9 * 0.8, at = n9++ % 2 ? { x: s.x + 27, z: s.z + 3 } : m.open(s.x + 4, s.z + 30); m.raid(m.squad(3, [...many('spearman', q * 0.5 * k), ...many('swordsman', q * 0.35 * k), ...many('archer', q * 0.35 * k)], at.x, at.z), undefined, { x: s.x + 5, z: s.z + 4 }); w.events.push({ t: 'attacked', x: s.x, z: s.z, owner: 0 }); }
        if (g.left! <= 0) { m.done('hold'); m.win(); } return;
      }
      const inside = (H: number) => m.units((u) => !isCivil(u.def) && Math.abs(u.x - s.x) < H - 1 && Math.abs(u.z - s.z) < H - 1).length > 0; m.count('walls', Math.max(walls.have ?? 0, inside(9) ? 3 : inside(16) ? 2 : inside(22) ? 1 : 0));
      if (!near && walls.have! >= 2) { near = true; m.say('elder', 'Храм уже близко! Дальше машинам нельзя: камень, упавший рядом, заденет и его. Последнюю стену пусть рубят мечники.', { x: s.x, z: s.z }); }
      if (!night && m.flags.spared && t >= 240) { night = true; for (const b of towers[0]) if (!b.dead) { w.removeBuilding(b); w.events.push({ t: 'collapse', b }); } m.say('zhdan', 'Башни внешнего ряда сгорели этой ночью. Не спрашивайте как. Лес помнит своих.', { x: s.x + 19, z: s.z }); }
      if (!ally && m.flags.union && t >= 180) { ally = true; m.squad(0, many('catapult', 2), c.x - 7, c.z - 7); m.give({ gold: 300 }); w.recount(); m.say('stefania', 'Союзникам положены подарки: две катапульты и 300 золота. Верните перевал, а не катапульты.', c); }
      if (t >= next) { next = t + 170; const n = Math.min(8, 3 + i++), at = { x: s.x + 27, z: s.z + 3 }; m.raid(m.squad(3, [...many('spearman', n * 0.6 * k), ...many('archer', n * 0.4 * k), ...many('cavalry', n * 0.25 * k)], at.x, at.z)); if (i === 1) m.say('elder', 'Из ворот вышел отряд и идёт к нашему замку.', at); else w.events.push({ t: 'attacked', x: at.x, z: at.z, owner: 0 }); }
      const yard = m.balance(shrine, 8); if (yard.own >= 5 && !yard.foe) { m.done('walls'); m.done('temple'); keep = true; wave = t + 25; m.goal('hold', 'Удержите двор храма', { left: STAND9 }); m.say('ostromir', 'Ты вошёл. Теперь попробуй остаться. Все отряды назад, к храму!', { x: s.x, z: s.z }); m.say('elder', 'Они идут через те же проломы. Встаньте у храма и не уходите за стены, пока не кончится!', { x: s.x, z: s.z }); }
    },
    third: () => w.time <= 28 * 60,
  };
}

// ---------- Миссия 10 ----------
const REIGN = 720;
function crownAndStone(m: Mission): Script {
  const w = m.w, [, green, rock, east] = w.map.starts, c = w.castle(0)!, me = w.players[0], k = m.force; m.settle(20, 5, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery', 'stables', 'workshop', 'blacksmith']); m.squad(0, [...many('swordsman', 6), ...many('archer', 6), ...many('cavalry', 3)], c.x - 7, c.z - 7); Object.assign(me.res, { wood: 900, food: 900, stone: 700, gold: 700 }); me.age = 3; me.techs.add('age2').add('age3');
  for (const q of [...w.nodes]) if (Math.hypot(q.x - rock.x, q.z - rock.z) < 5) w.removeNode(q); temple(m, rock, false); m.squad(3, [...many('swordsman', 4 * k), ...many('archer', 4 * k)], rock.x + 6, rock.z);
  const ai = m.kingdom(3, green, 0.7); ai.raids = false; ai.limit = 20 * k; m.settle(12, 3, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery'], 3); m.squad(3, many('swordsman', 5 * k), green.x + 9, green.z + 9); w.players[3].age = 3; w.players[3].techs.add('age2').add('age3'); fortress(m, 3, green, false);
  if (m.flags.union) { w.ally(2, 0); const friend = m.kingdom(2, east, 0.6); friend.raids = false; friend.limit = 16; m.settle(12, 3, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery'], 2); } else w.ally(2, 3);
  const hold = m.goal('hold', 'Займите храм Камня и удерживайте его', { left: REIGN }); m.goal('towers', 'Поставьте у храма три башни', { optional: true, need: 3, have: 0 }); let first = 0, next = 480, i = 0, told = 0, count: Unit | null = null, host: Unit[] = [];
  m.scout(rock.x, rock.z, 11); m.scout(green.x, green.z, 9); m.say('elder', 'Камень здесь, под сводом храма. Кто удержит его двенадцать минут, того признают королём. Так велит закон.', { x: rock.x, z: rock.z }); m.say('ostromir', 'Закон? Закон напишет тот, кто останется. Я буду слать людей, пока они у меня есть.', { x: green.x, z: green.z }); m.say('elder', 'Есть и другой путь: разрушить его замок. Он хорошо укреплён, но тогда спорить станет некому.', { x: green.x, z: green.z });
  return {
    update() {
      const t = w.time; if (!w.castle(3)) { hold.text = 'Замок Остромира пал'; hold.left = undefined; m.done('hold'); m.win(); return; }
      if (count) { if (count.dead || count.hp < count.maxHp * 0.3) { if (!count.dead) w.leave(count); m.done('count'); m.win(); } else if (!count.order && !count.target) w.orderMove([count, ...host.filter((u) => !u.dead && !u.order && !u.target)], rock.x + 3, rock.z + 4, true); return; }
      const mine = m.holds(rock, 13), kept = REIGN - hold.left!; if (mine) { hold.left = Math.max(0, hold.left! - 0.5); if (!first) { first = t; next = Math.min(next, t + 100); m.say('elder', 'Храм наш! Укрепитесь: ставьте башни и стены, держите войско рядом.', { x: rock.x, z: rock.z }); } }
      hold.text = mine ? 'Удерживайте храм Камня' : first ? 'Верните храм Камня: время остановилось' : 'Займите храм Камня и удерживайте его'; m.count('towers', w.buildings.filter((b) => b.owner === 0 && b.type === 'tower' && b.done && Math.hypot(b.x - rock.x, b.z - rock.z) < 15).length);
      if (t >= next) { next = t + 120; const n = Math.min(11, 4 + i++), us = m.squad(3, [...many('swordsman', n * 0.4 * k), ...many('spearman', n * 0.4 * k), ...many('archer', n * 0.4 * k), ...many('catapult', i % 4 === 0 ? k : 0)], green.x + 4, green.z + 20), home = i % 3 === 0; m.raid(us, undefined, home ? undefined : rock); const at = home ? c : rock; if (i === 1) m.say('elder', 'Остромир выслал первый отряд к храму.', { x: rock.x, z: rock.z }); else if (i === 3) m.say('elder', 'Этот отряд идёт мимо храма, прямо на наш замок!', { x: c.x, z: c.z }); else w.events.push({ t: 'attacked', x: at.x, z: at.z, owner: 0 }); if (i === 5 && m.flags.union === false) { m.raid(m.squad(2, [...many('cavalry', 3 * k), ...many('horsearcher', 3 * k)], east.x, east.z), undefined, rock); m.say('stefania', 'Ничего личного. Граф заплатил ту самую тысячу.', { x: east.x, z: east.z }); } }
      if (told === 0 && kept >= 90) { told = 1; if (m.flags.union) { m.squad(0, [...many('cavalry', 4), ...many('horsearcher', 4)], rock.x + 6, rock.z + 5); w.recount(); m.say('stefania', 'Я вложила в вас тысячу золотых и намерена увидеть коронацию. Мои рыцари у храма, командуйте.', { x: rock.x, z: rock.z }); } }
      if (told === 1 && kept >= 240) { told = 2; m.squad(0, many(m.flags.spared ? 'archer' : 'spearman', 8), rock.x + 5, rock.z + 6); w.recount(); m.say(m.flags.spared ? 'zhdan' : 'elder', m.flags.spared ? 'Король, который умеет прощать, стоит восьми хороших луков. Лесное братство пришло.' : 'Со всех деревень пришли люди с копьями. Они помнят, что вы не дали разбойнику уйти.', { x: rock.x, z: rock.z }); }
      if (told === 2 && kept >= 420) { told = 3; m.say('ostromir', 'Ещё немного, и всё было бы иначе. Все, кто остался, к храму!', { x: green.x, z: green.z }); next = Math.min(next, t + 5); }
      if (hold.left! <= 0) {
        m.done('hold'); const at = m.open((green.x + rock.x) / 2, (green.z + rock.z) / 2); [count] = m.squad(3, ['cavalry'], at.x, at.z); count.def = { ...count.def, name: 'Граф Остромир', desc: 'Ведёт последний отряд сам.', atk: 26, armor: 5 }; count.hp = count.maxHp = Math.round(300 + 900 * k); host = m.squad(3, [...many('swordsman', 6 * k), ...many('cavalry', 4 * k), ...many('archer', 6 * k)], at.x + 2, at.z + 2); m.raid([count, ...host], undefined, rock);
        m.goal('count', 'Отбейте последний приступ графа'); m.say('ostromir', 'Закон на твоей стороне. А на моей двадцать всадников и дурной характер. За мной!', at); m.say('elder', 'Граф ведёт их сам, под большим зелёным знаменем. Выбейте его из седла!', at);
      }
    },
    third: () => w.time <= 34 * 60,
  };
}

const STORY: MissionDef[] = [
  {
    id: 'ashes', n: 1, act: 'Акт I. Брод', title: 'Пепел на Броду', place: 'Каменный Брод, лето', map: 'valley', seed: 2, opponents: 0, minutes: 18, from: 'ostromir', allow: BASE, script: ashes,
    letter: ['Король Всеволод умер, не назвав наследника. Соседи точат мечи, а дороги отданы разбойникам.', 'Этой ночью сожгли Каменный Брод, владение вашей семьи. Приезжайте. Я обещал вашему отцу, что помогу вам встать на ноги.'],
    goals: ['Отстройте деревню и распашите поля', 'Отбейте два набега', 'Сожгите стан поджигателей'], bonus: 'Сберечь всех крестьян', third: 'Победить за 22 минуты',
    win: 'Стан поджигателей сожжён, и над Бродом снова дым очагов, а не пожара. Но разбойники били слишком метко: кто-то указал им дорогу.',
  },
  {
    id: 'brotherhood', n: 2, act: 'Акт I. Брод', title: 'Лесное братство', place: 'Леса вокруг Брода, лето', map: 'valley', seed: 2, opponents: 0, minutes: 20, from: 'elder', allow: HUNT, script: brotherhood,
    letter: ['Разбойники зовут себя лесным братством. Ведёт их Ждан, бывший королевский егерь. Они увели наших и держат в лагерях.', 'Логов три, и все в глуши. Люди просят вас: найдите их раньше, чем братство вернётся.'],
    goals: ['Найдите и разрушьте три лагеря', 'Возьмите старую заставу', 'Решите судьбу атамана Ждана'], bonus: 'Найти четыре сундука', third: 'Победить за 24 минуты',
    win: 'Братства больше нет. На столе перед вами кошель с красной печатью барона Рогволда. Значит, жёг Брод он, хотя и чужими руками.',
  },
  {
    id: 'fords', n: 3, act: 'Акт I. Брод', title: 'Три брода', place: 'Каменный Брод, конец лета', map: 'valley', seed: 2, opponents: 1, minutes: 25, from: 'ostromir', allow: WAR, script: fordsFight,
    letter: ['Рогволд идёт на вас открыто, под красными знамёнами. Войско у него большое, а терпения мало.', 'Королевская дружина уже в пути, но ей нужно время. Перекройте броды, поставьте башни и держитесь.'],
    goals: ['Продержитесь 15 минут осады', 'Сожгите лагерь барона за рекой'], bonus: 'Удержать все три брода', third: 'Сохранить замок почти целым (90%)',
    win: 'Красные знамёна уходят за реку. Барон заперся в своём замке на озёрах, и теперь ваша очередь идти к нему.',
  },
  {
    id: 'castle', n: 4, act: 'Акт II. Озёра', title: 'Красный замок', place: 'Озёрный край, осень', map: 'lakes', seed: 1, opponents: 1, minutes: 30, from: 'ostromir', allow: TOWN, script: redCastle,
    letter: ['Рогволд отступил за озёра и чинит стены. Дайте ему зиму, и весной он вернётся с новым войском.', 'Я прислал мастеров: они научат ваших людей строить город, ковать латы и держать коней. Пора навестить барона.'],
    goals: ['Поднимите деревню до города', 'Разорите две усадьбы барона', 'Разрушьте замок Рогволда'], bonus: 'Взять заставу на острове', third: 'Победить за 35 минут',
    win: 'Красный замок пал, но барона среди пленных нет. Он ушёл тайным ходом, а с ним самые верные люди.',
  },
  {
    id: 'gold', n: 5, act: 'Акт II. Озёра', title: 'Золотой остров', place: 'Озёрный край, осень', map: 'lakes', seed: 5, opponents: 2, minutes: 20, from: 'stefania', allow: TRADE, script: goldIsland,
    letter: ['Соседушка, вы избавили меня от Рогволда даром. Не люблю быть в долгу, поэтому предлагаю честное соперничество.', 'На озёрном острове нашли золото. Кто первым соберёт 5000, тому и владеть островом. Проигравший не обижается.'],
    goals: ['Заработайте 5000 золота раньше Стефании'], bonus: 'Перехватить три каравана', third: 'Победить за 20 минут',
    win: 'Остров ваш. Стефания прислала поздравление, счёт за потерянные караваны и приглашение в гости, на юг.',
  },
  {
    id: 'convoy', n: 6, act: 'Акт II. Озёра', title: 'Последний обоз', place: 'Озёрный край, поздняя осень', map: 'lakes', seed: 3, opponents: 1, minutes: 15, from: 'elder', allow: BASE, camp: true, script: lastConvoy,
    letter: ['В подвалах Красного замка нашли архив короля Всеволода. Там сказано, где искать Камень.', 'Рогволд жив и хочет сжечь бумаги. Войско далеко, с вами только небольшой отряд. Выведите обоз и людей с озёрных хуторов.'],
    goals: ['Заберите беженцев с двух хуторов', 'Доведите повозки до заставы', 'Удержите заставу, пока обоз уходит'], bonus: 'Сберечь все три повозки', third: 'Сохранить половину отряда',
    win: 'Обоз дошёл. В архиве нашлась старая карта: Камень стоит за северными перевалами. Но дорога туда начинается на юге, у Стефании, а путь на юг лежит через море.',
  },
  {
    id: 'thirst', n: 7, act: 'Акт IV. Пески', title: 'Жажда', place: 'Золотые пески, юг', map: 'dunes', seed: 1, opponents: 2, minutes: 20, from: 'stefania', allow: SANDS, script: thirst,
    letter: ['Вы искали дорогу к Камню, а она идёт через мои пески. Проводников дам, но прежде поговорим о воде.', 'Оазис здесь один, и его уже делят. Приезжайте с войском и с кошельком: пригодится что-нибудь одно.'],
    goals: ['Решите, быть ли союзу со Стефанией', 'Удержите оазис десять минут', 'Отбейте последний приступ'], bonus: 'Сжечь вражеский лагерь', third: 'Победить за 25 минут',
    win: 'Вода ваша. Войско Рогволда рассыпалось по пустыне, а сам он ускакал с последним мешком серебра. Стефания прислала карту его убежищ.',
  },
  {
    id: 'exodus', n: 8, act: 'Акт V. Зима', title: 'Зимний исход', place: 'Северные перевалы, первый снег', map: 'passes', seed: 3, opponents: 3, minutes: 20, from: 'elder', allow: REALM, camp: true, script: exodus,
    letter: ['Беда. Остромир ночью открыл ворота врагу, и Брода больше нет. Он тоже ищет Камень и ждал только, пока вы найдёте к нему дорогу.', 'Мы вывели людей и три повозки. Возвращаться некуда, впереди перевалы. Вы построили один дом из пепла, постройте и второй.'],
    goals: ['Уведите людей и постройте новый замок', 'Найдите отставшие семьи', 'Отбейте шесть атак'], bonus: 'Довести все три повозки', third: 'Построить замок за 7 минут',
    win: 'Новый Брод выстоял, и все наши под одной крышей. Теперь их надо чем-то кормить до самой весны.',
  },
  {
    id: 'whitewall', n: 9, act: 'Акт V. Зима', title: 'Белая стена', place: 'Северные перевалы, зима', map: 'passes', seed: 1, opponents: 3, minutes: 22, from: 'elder', allow: REALM, script: whiteWall,
    letter: ['Остромир перекрыл перевал тремя рядами стен. За последней стоит старый храм, а в нём тот самый Камень.', 'Мастера построили мастерскую: без катапульт там делать нечего. Но берегите храм. Разобьём его, и короновать будет негде.'],
    goals: ['Пробейте три ряда стен', 'Займите двор храма и удержите его'], bonus: 'Не задеть храм ни разу', third: 'Победить за 28 минут',
    win: 'Вы стоите у Камня. Он меньше, чем в песнях, и тёплый даже зимой. Внизу трубят рога: Остромир собирает всех, кто у него остался.',
  },
  {
    id: 'crown', n: 10, act: 'Акт V. Зима', title: 'Корона и Камень', place: 'Северные перевалы, середина зимы', map: 'passes', seed: 2, opponents: 3, minutes: 30, from: 'ostromir', allow: REALM, script: crownAndStone,
    letter: ['Ты вырос, и я этому рад, хотя сейчас это неудобно. Уступи мне Камень, и Брод отстроят за мой счёт.', 'Не уступишь? Так я и думал. Твой отец ответил бы так же. Встретимся у храма.'],
    goals: ['Удержите храм Камня 12 минут и отбейте последний приступ', 'Или разрушьте замок Остромира'], bonus: 'Поставить у храма три башни', third: 'Победить за 34 минуты',
    win: 'Снег перестал. На Камне, где короновали первых королей, стоит хозяин сожжённой деревни, и корона приходится впору. Но граф увёл остатки войска и заперся в Каменном Броде. Пора домой.',
  },
];
/** Вся кампания по порядку. */
const at = (id: string) => STORY.find((m) => m.id === id)!;
export const MISSIONS: MissionDef[] = [at('ashes'), at('brotherhood'), DOZOR, at('fords'), at('castle'), at('gold'), at('convoy'), FLEET_WAR, NEST, at('thirst'), HUNTING, at('exodus'), WOLVES, at('whitewall'), at('crown'), HOME].map((m, i) => ({ ...m, n: i + 1 }));
