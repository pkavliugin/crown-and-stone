// Мирная игра с испытаниями: набеги разбойников, хищники у околицы, снегопад, неурожай, пожар и другие события. Числа правятся здесь.
import { BUILDINGS, Res, UNITS, UnitId, isPlot } from './defs';
import type { BeastId } from './beasts';
import { Rng } from './rng';
import { BANDIT, Building, Unit, WILD, World } from './world';

/** Набеги: первый, пауза между ними, за сколько секунд предупреждают, сколько бьются до отхода, сколько разбойников приходит и сколько уносит каждый. */
export const RAID = { first: 420, every: [230, 320], warn: 40, fight: 110, leave: 90, n: 3, grow: 0.9, age: 1, most: 14, bag: 20, pay: [40, 15], prize: 20, bond: 3, /** Все лагеря сожжены: набеги реже и меньше. */ quiet: 1.8, weak: 0.6 };
export type TrialId = 'snow' | 'sand' | 'gale' | 'hunger' | 'sick' | 'fire' | 'mice' | 'wolves' | 'bounty' | 'circus' | 'settlers' | 'vein';
interface Trial { name: string; /** Предупреждение за omen секунд. */ omen: string; start: string; /** Что меняется, пока событие идёт. */ effect: string; time: number; weight: number; good?: boolean }
export const TRIALS: Record<TrialId, Trial> = {
  snow: { name: 'Снегопад', omen: 'Старики говорят, что скоро повалит снег. Костёр поможет согреться', start: 'Повалил снег', effect: 'караваны едут медленнее, еды меньше на треть', time: 90, weight: 3 },
  sand: { name: 'Песчаная буря', omen: 'Горизонт пожелтел: идёт песчаная буря', start: 'Налетела песчаная буря', effect: 'караваны едут медленнее, еды меньше на треть', time: 80, weight: 3 },
  gale: { name: 'Шторм', omen: 'Чайки прячутся на берегу: скоро шторм', start: 'Начался шторм', effect: 'караваны едут медленнее, еды меньше на треть', time: 80, weight: 3 },
  hunger: { name: 'Неурожай', omen: 'Колосья пустые. Похоже, будет неурожай, амбар смягчит удар', start: 'Неурожай', effect: 'еды добывается вдвое меньше, с амбаром на четверть', time: 120, weight: 2 },
  sick: { name: 'Простуда', omen: 'На улицах кашляют. Баня или церковь помогут людям', start: 'Горожане простудились', effect: 'работа идёт медленнее, настроение ниже', time: 90, weight: 2 },
  fire: { name: 'Пожар', omen: '', start: 'Пожар', effect: 'пошлите крестьян чинить здание, колодец рядом тушит быстрее', time: 40, weight: 2 },
  mice: { name: 'Мыши', omen: '', start: 'Мыши добрались до припасов', effect: '', time: 0, weight: 1 },
  wolves: { name: 'Хищники', omen: '', start: 'У околицы видели хищников', effect: 'не пускайте крестьян без охраны', time: 150, weight: 2 },
  bounty: { name: 'Щедрый урожай', omen: '', start: 'Щедрый урожай', effect: 'еды добывается в полтора раза больше', time: 90, weight: 2, good: true },
  circus: { name: 'Бродячий цирк', omen: '', start: 'В город приехал бродячий цирк', effect: 'настроение +12', time: 80, weight: 1, good: true },
  settlers: { name: 'Переселенцы', omen: '', start: 'Пришли переселенцы', effect: '', time: 0, weight: 1, good: true },
  vein: { name: 'Находка', omen: '', start: 'Рудокопы нашли золотую жилу', effect: '', time: 0, weight: 1, good: true },
};
export const LUCK = { first: 130, every: [70, 130], omen: 20, food: { cold: 0.7, hunger: 0.5, granary: 0.75, bounty: 1.5 }, work: { cold: 0.9, sick: 0.8, cured: 0.92 }, cart: 0.75, mood: { cold: -4, sick: -8, circus: 12, raid: -4 }, burn: 0.014, well: 10, mice: 0.12, miceMost: 200, vein: 150, settlers: 2, safe: 0.1 };

type Pt = { x: number; z: number };
export interface Raid { phase: 'warn' | 'fight' | 'leave'; at: Pt; n: number; until: number; us: Map<number, number> }
export class Trials {
  raid: Raid | null = null; now: { id: TrialId; until: number; b?: number } | null = null; omen: { id: TrialId; at: number } | null = null; raids = 0; beaten = 0;
  private rng: Rng; private nextRaid = RAID.first; private nextLuck = LUCK.first; private last: TrialId | null = null; private first = true; private pack: Unit[] = [];
  constructor(private w: World) { this.rng = new Rng((w.opt.seed * 6007) ^ 0x51de); this.settle(); }

  // ---------- логова ----------
  /** Лагеря разбойников: там, где они стоят в обычной игре, но не у вольных городов. Хотя бы один есть всегда. */
  private settle() {
    const w = this.w, s = w.map.starts[0], ok = (x: number, z: number) => w.canPlace('camp', x, z, BANDIT, 1) && w.landAt(x + 1.5, z + 1.5) === w.landAt(s.x, s.z) && Math.hypot(x - s.x, z - s.z) > 26 && w.peace!.towns.every((t) => Math.hypot(t.x - x, t.z - z) > 19); let n = 0; const list = w.map.camps.filter((c) => ok(c.x, c.z)).slice(0, 4);
    for (let i = 0; !list.length && i < 400; i++) { const x = this.rng.int(6, w.n - 8), z = this.rng.int(6, w.n - 8); if (ok(x, z) && Math.hypot(x - s.x, z - s.z) < 75) list.push({ x, z }); }
    for (const c of list) { const b = w.addBuilding('camp', BANDIT, c.x, c.z, true); for (let i = 0; i < 3 + Math.min(2, n); i++) { const u = this.bandit('bandit', b.x + Math.cos(i * 1.6 + 0.7) * 2.6, b.z + Math.sin(i * 1.6 + 0.7) * 2.6); if (u) u.camp = b.id; } n++; }
  }
  private bandit(t: UnitId, x: number, z: number): Unit | null { const w = this.w, s = w.nearestFree(x, z, BANDIT); if (!s) return null; const u = w.addUnit(t, BANDIT, s.x, s.z); if (t !== 'bandit') u.def = { ...u.def, name: `Разбойник: ${UNITS[t].name.toLowerCase()}` }; return u; }
  get time() { return this.w.time; }
  get camps() { return this.w.buildings.filter((b) => b.type === 'camp' && b.owner === BANDIT); }

  // ---------- что меняется ----------
  private is(id: TrialId) { return this.now?.id === id; }
  get cold() { return this.is('snow') || this.is('sand') || this.is('gale'); }
  private has(t: Building['type']) { return this.w.buildings.some((b) => b.owner === 0 && b.type === t && b.done); }
  /** Во сколько раз быстрее или медленнее добыча. */
  yield(r: Res) { const f = LUCK.food, k = LUCK.work; return (this.cold ? k.cold : this.is('sick') ? (this.cured ? k.cured : k.sick) : 1) * (r !== 'food' ? 1 : this.cold ? f.cold : this.is('hunger') ? (this.has('granary') ? f.granary : f.hunger) : this.is('bounty') ? f.bounty : 1); }
  get cured() { return this.has('bathhouse') || this.has('church'); }
  get cart() { return this.cold ? LUCK.cart : 1; }
  cheer(): { name: string; n: number }[] { const m = LUCK.mood, out: { name: string; n: number }[] = []; if (this.cold && !this.has('bonfire')) out.push({ name: 'Непогода', n: m.cold }); if (this.is('sick')) out.push({ name: 'Простуда', n: this.cured ? m.sick / 2 : m.sick }); if (this.is('circus')) out.push({ name: 'Бродячий цирк', n: m.circus }); if (this.raid && this.raid.phase !== 'leave') out.push({ name: 'Страх набега', n: m.raid }); return out; }
  private say(k: 'omen' | 'bad' | 'good' | 'raid' | 'won', text: string, at?: Pt) { this.w.events.push({ t: 'trial', k, text, x: at?.x, z: at?.z }); }

  // ---------- набеги ----------
  get ransom() { return this.raid ? RAID.pay[0] + RAID.pay[1] * this.raid.n : 0; }
  whyNotPay(): string | null { return this.raid?.phase !== 'warn' ? 'Поздно договариваться' : this.w.players[0].res.gold < this.ransom ? 'Не хватает золота' : null; }
  /** Откупиться, пока разбойники ещё в пути. */
  pay(): string | null { const why = this.whyNotPay(); if (why) return why; const w = this.w; w.players[0].res.gold -= this.ransom; this.say('good', `Разбойники взяли ${this.ransom} золота и повернули назад`); this.raid = null; this.rest(1); return null; }
  private rest(k: number) { this.nextRaid = this.w.time + this.rng.range(RAID.every[0], RAID.every[1]) * k * (this.camps.length ? 1 : RAID.quiet); }
  /** Откуда придут: из ближайшего лагеря, а если их не осталось, с окраины, которую вы не видите. */
  private source(): Pt | null {
    const w = this.w, c = w.castle(0); if (!c) return null; const land = w.landAt(w.map.starts[0].x, w.map.starts[0].z), d = (p: Pt) => Math.hypot(p.x - c.x, p.z - c.z); const camp = this.camps.sort((a, b) => d(a) - d(b))[0]; if (camp) return { x: camp.x, z: camp.z + 3 };
    let best: Pt | null = null, bs = -1e9; for (let i = 0; i < 60; i++) { const a = this.rng.range(0, 6.28), r = this.rng.range(26, 60), s = w.nearestFree(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, BANDIT); if (!s || w.landAt(s.x, s.z) !== land || w.peace!.towns.some((t) => Math.hypot(t.x - s.x, t.z - s.z) < 16)) continue; const q = d(s) - (w.isVisible(s.x, s.z) ? 60 : 0) - (w.explored[w.cell(s.x, s.z)] ? 15 : 0); if (q > bs) { bs = q; best = s; } } return best;
  }
  /** Куда идут: к крайней постройке со своей стороны. */
  private prey(at: Pt): Pt | null { let best: Building | null = null, bd = 1e9; for (const b of this.w.buildings) { if (b.owner !== 0 || !b.done || isPlot(b.type) || b.type === 'wall' || b.type === 'gate' || b.type === 'tower') continue; const d = Math.hypot(b.x - at.x, b.z - at.z); if (d < bd) { bd = d; best = b; } } return best; }
  /** Собрать набег сейчас. */
  muster() {
    const w = this.w, at = this.source(); if (!at) { this.rest(1); return; } const k = this.camps.length ? 1 : RAID.weak, n = Math.max(2, Math.min(RAID.most, Math.round((RAID.n + this.raids * RAID.grow + (w.players[0].age - 1) * RAID.age) * k)));
    this.raid = { phase: 'warn', at, n, until: w.time + RAID.warn, us: new Map() }; w.glimpses.push({ x: at.x, z: at.z, r: 6, until: w.time + 10 }); this.say('raid', `Идут разбойники: ${n}. Готовьте оборону или откупитесь в замке`, at);
  }
  private march() {
    const r = this.raid!, w = this.w, us: Unit[] = [], bows = this.raids > 1 ? Math.floor(r.n / 4) : 0, horse = this.raids > 4 ? Math.floor(r.n / 5) : 0; for (let i = 0; i < r.n; i++) { const u = this.bandit(i < bows ? 'archer' : i < bows + horse ? 'cavalry' : 'bandit', r.at.x + (i % 4) - 1.5, r.at.z + ((i / 4) | 0)); if (u) us.push(u); }
    this.raids++; r.phase = 'fight'; r.until = w.time + RAID.fight + 60; for (const u of us) r.us.set(u.id, 0); const to = this.prey(r.at); if (to && us.length) w.orderMove(us, to.x, to.z + 3, true); w.events.push({ t: 'attacked', x: to?.x ?? r.at.x, z: to?.z ?? r.at.z, owner: 0 });
  }
  private drive() {
    const r = this.raid!, w = this.w, p = w.players[0], now = w.time; if (r.phase === 'warn') { if (now >= r.until) this.march(); return; }
    for (const [id, bag] of r.us) if (!w.unit(id)) { r.us.delete(id); if (bag) { p.res.gold += bag; w.recount(); } }
    if (!r.us.size) { const gold = r.n * RAID.prize; if (r.phase === 'fight') { this.beaten++; p.res.gold += gold; p.earned += gold; for (const t of w.peace!.towns) if (t.met) t.rel = Math.min(100, t.rel + RAID.bond); this.say('won', `Набег отбит! Трофеи: ${gold} золота, соседи рады, что дороги безопасны`); } this.raid = null; this.rest(1); return; }
    const us = [...r.us.keys()].map((id) => w.unit(id)!);
    if (r.phase === 'fight') {
      if (now >= r.until) { let took = 0; for (const u of us) { const n = Math.min(RAID.bag, Math.floor(p.res.gold)); p.res.gold -= n; took += n; r.us.set(u.id, n); u.target = 0; w.give(u, null); } r.phase = 'leave'; r.until = now + RAID.leave; w.orderMove(us, r.at.x, r.at.z); this.say('bad', took ? `Разбойники уходят и уносят ${took} золота. Догоните их, и золото вернётся` : 'Разбойники уходят ни с чем', us[0]); return; }
      const lazy = us.filter((u) => !u.order && !u.target); for (const u of lazy) { const to = this.prey(u); if (to) w.orderMove([u], to.x + this.rng.range(-3, 3), to.z + this.rng.range(2, 4), true); } return;
    }
    for (const u of us) { if (Math.hypot(u.x - r.at.x, u.z - r.at.z) < 5 || (now > r.until && !w.isVisible(u.x, u.z)) || now > r.until + 60) { r.us.delete(u.id); w.leave(u); } else if (!u.order && !u.target) w.orderMove([u], r.at.x, r.at.z); }
    if (!r.us.size) { this.raid = null; this.rest(1); }
  }

  // ---------- события ----------
  /** Что может случиться сейчас. */
  private can(id: TrialId): boolean {
    const w = this.w, isles = !!w.map.info.isles, dry = w.map.info.biome === 'desert'; if (id === this.last) return false; if (id === 'snow') return !dry; if (id === 'sand') return dry && !isles; if (id === 'gale') return isles || !!w.map.info.sea; if (id === 'fire') return !this.raid && this.fuel().length > 3; if (id === 'mice') return w.players[0].res.food > 250; if (id === 'wolves') return w.time > 260 && !this.raid; if (id === 'vein') return this.has('mine'); return true;
  }
  private fuel() { return this.w.buildings.filter((b) => b.owner === 0 && b.done && !isPlot(b.type) && !['castle', 'wall', 'gate', 'well', 'fountain', 'bonfire', 'park'].includes(b.type) && BUILDINGS[b.type].group !== 'art'); }
  private draw(): TrialId { if (this.first) { this.first = false; return (['snow', 'sand', 'gale'] as const).find((id) => this.can(id))!; } const l = (Object.keys(TRIALS) as TrialId[]).filter((id) => this.can(id)); let k = this.rng.next() * l.reduce((s, id) => s + TRIALS[id].weight, 0); return l.find((id) => (k -= TRIALS[id].weight) <= 0) ?? l[0]; }
  /** Начать событие. */
  begin(id: TrialId) {
    const w = this.w, p = w.players[0], d = TRIALS[id]; this.last = id; this.omen = null; const c = w.castle(0); this.now = d.time ? { id, until: w.time + d.time } : null; w.recount();
    if (id === 'fire') { const l = this.fuel(); if (!l.length) { this.now = null; return; } const b = this.rng.pick(l); this.now!.b = b.id; this.say('bad', `Пожар! Горит ${b.def.name.toLowerCase()}: пошлите крестьян, ${this.wet(b) ? 'колодец рядом поможет' : 'колодца рядом нет'}`, b); return; }
    if (id === 'mice') { const cat = w.units.some((u) => u.owner === 0 && u.type === 'cat'), n = cat ? 0 : Math.min(LUCK.miceMost, Math.round(p.res.food * LUCK.mice)); p.res.food -= n; this.say(cat ? 'good' : 'bad', cat ? 'Мыши сунулись в кладовую, но ваш кот никого не пустил' : `Мыши съели ${n} еды. Приручённый кот их отвадит`); return; }
    if (id === 'settlers') { let n = 0; for (; n < LUCK.settlers && c && p.pop < p.popCap; n++) { const s = w.nearestFree(c.x + n, c.z + 4, 0); if (!s) break; w.addUnit('worker', 0, s.x, s.z); p.pop++; } if (!n) { p.res.wood += 150; this.say('good', 'Переселенцам не хватило места. Они пошли дальше и оставили 150 дерева за ночлег'); } else this.say('good', `Пришли переселенцы: крестьян стало больше на ${n}`, c); w.recount(); return; }
    if (id === 'vein') { p.res.gold += LUCK.vein; p.earned += LUCK.vein; this.say('good', `Рудокопы нашли золотую жилу: +${LUCK.vein} золота`); return; }
    if (id === 'wolves') { this.hunters(); return; } this.say(d.good ? 'good' : 'bad', `${d.start}: ${d.effect}`);
  }
  private hunters() {
    const w = this.w, c = w.castle(0), land = c && w.landAt(w.map.starts[0].x, w.map.starts[0].z), type: BeastId = { desert: 'wolverine', winter: 'wolf', autumn: 'wolf', summer: 'boar' }[w.map.info.biome as string] as BeastId ?? 'wolf'; if (!c) return;
    let far = 8; for (const b of w.buildings) if (b.owner === 0) far = Math.max(far, Math.min(30, Math.hypot(b.x - c.x, b.z - c.z))); for (let i = 0; i < 40; i++) { const a = this.rng.range(0, 6.28), r = far + this.rng.range(7, 11), s = w.nearestFree(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, WILD); if (!s || w.landAt(s.x, s.z) !== land) continue; if (w.buildings.some((b) => Math.hypot(b.x - s.x, b.z - s.z) < 7)) continue; this.pack = w.addDen(type, s.x, s.z, 2 + (w.players[0].age > 2 ? 1 : 0)); w.glimpses.push({ x: s.x, z: s.z, r: 5, until: w.time + 12 }); this.say('bad', `У околицы видели ${type === 'wolf' ? 'волков' : type === 'boar' ? 'кабанов' : 'росомах'}: не пускайте туда крестьян или пошлите охрану`, s); return; } this.now = null;
  }
  private wet(b: Building) { return this.w.buildings.some((q) => q.owner === 0 && q.done && (q.type === 'well' || q.type === 'fountain') && Math.hypot(q.x - b.x, q.z - b.z) < LUCK.well); }
  /** Горящее здание. */
  get burning(): Building | undefined { return this.now?.id === 'fire' ? this.w.building(this.now.b!) : undefined; }
  private live() {
    const w = this.w, n = this.now!; if (n.id === 'fire') { const b = this.burning, crew = b ? w.units.filter((u) => u.owner === 0 && u.order?.t === 'build' && u.order.id === b.id && w.rectDist(u.x, u.z, b) < 1.6).length : 0; if (b) { b.hp = Math.max(b.maxHp * LUCK.safe, b.hp - b.maxHp * LUCK.burn * (this.wet(b) ? 0.5 : 1)); n.until -= (this.wet(b) ? 1.5 : 0) + crew * 3; } if (!b || n.until <= w.time) { this.now = null; this.say('good', b ? `Пожар потушен: ${b.def.name.toLowerCase()} нуждается в починке` : 'Пожар догорел', b); } return; }
    if (n.id === 'wolves') { this.pack = this.pack.filter((u) => !u.dead && u.owner === WILD); if (!this.pack.length) { this.now = null; this.say('good', 'Хищников у околицы больше нет'); return; } if (n.until <= w.time) { for (const u of this.pack) if (!w.isVisible(u.x, u.z) || n.until + 60 < w.time) w.leave(u); } return; }
    if (n.until <= w.time) { this.now = null; w.recount(); this.say('omen', { snow: 'Снег перестал, выглянуло солнце', sand: 'Буря улеглась', gale: 'Шторм утих', hunger: 'Поля оправились: неурожай позади', sick: 'Горожане поправились', bounty: 'Урожай собран', circus: 'Цирк уехал дальше' }[n.id as string] ?? `${TRIALS[n.id].name}: всё позади`); }
  }
  /** Раз в секунду. */
  update() {
    const w = this.w, t = w.time; if (!w.castle(0)) return; if (this.raid) this.drive(); else if (t >= this.nextRaid) this.muster();
    if (this.now) { this.live(); if (!this.now) this.nextLuck = t + this.rng.range(LUCK.every[0], LUCK.every[1]); return; } if (this.omen) { if (t >= this.omen.at) { this.begin(this.omen.id); if (!this.now) this.nextLuck = t + this.rng.range(LUCK.every[0], LUCK.every[1]); } return; }
    if (t < this.nextLuck) return; const id = this.draw(), o = TRIALS[id].omen; this.omen = { id, at: t + (o ? LUCK.omen : 0) }; if (o) this.say('omen', o);
  }
}
