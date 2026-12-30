// Мирная игра: вольные города, караваны, просьбы и союзы. Врагов нет, числа правятся здесь.
import { BUILDINGS, BuildingId, Cost, Res, TECHS, UNITS, UnitDef, VAST } from './defs';
import { XP } from './heroes';
import { labour } from './mood';
import { Rng } from './rng';
import { Boon, CRAFTING, CRATE, CURIOS, FEAST, LOCALS, RECIPES, Recipe, STALL, TRIP, TripKind, WARES, WARE_IDS, Ware } from './wares';
import { Building, NEUTRAL, Unit, World } from './world';

export type Good = Exclude<Res, 'gold'>;
export const GOODS: Good[] = ['wood', 'food', 'stone'];
const OF: Record<Res, string> = { wood: 'дерева', food: 'еды', stone: 'камня', gold: 'золота' };
export const MIN_TOWNS = 2, MAX_TOWNS = 5;

/** Числа торговли. Цены за 100 единиц: чего городу не хватает, что ему всё равно и что он делает сам. */
export const DEAL = {
  sell: { needs: 95, plain: 70, makes: 35 }, buy: { needs: 140, plain: 95, makes: 60 },
  /** Доплата за каждую клетку пути, груз повозки и корабля, сколько секунд грузятся. */ road: 0.3, cart: 100, ship: 160, wait: 2,
  /** Каждая сделка сдвигает цену товара, потом она понемногу возвращается. */ push: 0.06, most: 0.4, calm: 0.004,
  /** Повозок на рынок первого уровня и ещё за каждый уровень. */ carts: 3, more: 1,
};
/** Отношения от 0 до 100: с чего начинают, сколько дают сделки, просьбы и подарки. Одной торговлей выше trust не подняться. */
export const BOND = { start: 10, deal: 2, need: 3, trust: 70, ask: 14, gift: 6, giftCost: 100, giftMore: 50, giftWait: 60, pact: 35, pactCost: { gold: 100 } as Cost, union: 80, unionCost: { food: 200, gold: 200 } as Cost };
const ASK = { first: 60, every: [70, 130], time: 260, pay: 1.1, most: 2 };
const FAIR = { every: [100, 180], time: 110, k: 1.5 };
/** Дар союзника: работа идёт быстрее во столько раз; настроение выше на столько пунктов; за товар платят больше. */
export const BOON = { work: 1.15, mood: 10, trade: 1.15 };

interface Folk { name: string; /** О ком, о чём; у кого, у чего. */ of: string; who: string; makes: Good | null; needs: Good; boon: string; built: BuildingId[]; /** Какие изделия здесь покупают. */ likes: Ware[] }
export const FOLK: Folk[] = [
  { name: 'Липовец', of: 'Липовца', who: 'Город лесорубов и плотников', makes: 'wood', needs: 'food', boon: 'ваши крестьяне рубят лес на 15% быстрее', built: ['lumbermill', 'market', 'tavern'], likes: ['pots', 'cloth', 'ham'] },
  { name: 'Хлебодар', of: 'Хлебодара', who: 'Город пахарей и мельников', makes: 'food', needs: 'stone', boon: 'ваши крестьяне собирают еду на 15% быстрее', built: ['windmill', 'market', 'granary', 'farm'], likes: ['furniture', 'pots', 'jewels'] },
  { name: 'Каменка', of: 'Каменки', who: 'Город каменотёсов', makes: 'stone', needs: 'wood', boon: 'ваши крестьяне добывают камень и золото на 15% быстрее', built: ['mine', 'market', 'masters'], likes: ['sweets', 'cider', 'ham'] },
  { name: 'Златогорье', of: 'Златогорья', who: 'Город ювелиров и менял', makes: null, needs: 'stone', boon: 'все города платят за ваши товары на 15% больше', built: ['market', 'tavern', 'fountain'], likes: ['jewels', 'cloth', 'furniture'] },
  { name: 'Звонница', of: 'Звонницы', who: 'Город книжников и звонарей', makes: null, needs: 'food', boon: 'настроение ваших жителей выше на 10', built: ['church', 'academy', 'market'], likes: ['sweets', 'cider', 'furniture'] },
];

export interface Ask { res: Good; /** Просят не сырьё, а изделие; res тогда не важен. */ ware?: Ware; n: number; pay: number; until: number; /** Груз уже собран и едет: срок больше не важен. */ sent: boolean }
export interface Town {
  id: number; folk: Folk; x: number; z: number; hall: Building; pier: Building | null; houses: number; met: boolean; rel: number; pact: boolean; union: boolean;
  /** Что возим сюда и что закупаем здесь. */ sell: Good | null; buy: Good | null; /** Сколько ещё продать и закупить; null, если без счёта. */ left: { sell: number | null; buy: number | null }; /** Насколько сдвинуты цены: ниже нуля товара в избытке. */ flow: Record<Good, number>;
  ask: Ask | null; askAt: number; gifts: number; giftAt: number; /** Недород или праздник: за что и до какого времени платят больше. */ fair: { res: Good; until: number } | null; trips: number; earned: number;
}
/** Караван: куда ходит и что везёт. town: −1, если дороги не назначено. */
export interface Van { town: number; leg: 'home' | 'out' | 'back'; sell: Good; n: number; buy: Good; m: number; purse: number; /** Изделия сверх обычного груза. */ crate: { ware: Ware; n: number } | null; errand: { town: number; ask: Ask; loaded: boolean } | null; wait: number; lost: number; dry: boolean; /** Груз взят в счёт назначенного количества. */ due?: boolean }

/** Чего просят: «дерева», «посуды». */
export const askOf = (a: Ask) => (a.ware ? WARES[a.ware].of : OF[a.res]);
export const CARAVAN: UnitDef = { ...UNITS.cart, name: 'Караван', desc: 'Возит товары в вольные города и обратно. Нажмите на город правой кнопкой, и караван будет ходить туда сам.', speed: 2.7, sight: 9, cost: { wood: 80, gold: 30 }, time: 16, key: 'C' };
const CLOSED = new Set<string>(['barracks', 'archery', 'stables', 'nomads', 'blacksmith', 'workshop', 'shipyard', 'column', 'bastions', 'provisions', ...Object.values(TECHS).filter((t) => t.branch === 'army').map((t) => t.id)]);
/** С испытаниями армия нужна, а боевые корабли нет: на воде врагов не бывает. */
const NAVAL = new Set<string>(['shipyard', ...(BUILDINGS.shipyard.techs ?? []), ...(BUILDINGS.shipyard.trains ?? [])]);

export class Peace {
  private cart: UnitDef = CARAVAN; readonly towns: Town[] = []; readonly vans = new Map<number, Van>(); /** Золотой век наступил, но город можно растить дальше. */ golden = false; /** Сколько просьб выполнено. */ helped = 0;
  /** Склад изделий и мастерские, которые вы остановили. */ readonly wares: Record<Ware, number> = { sweets: 0, furniture: 0, pots: 0, cloth: 0, ham: 0, cider: 0, jewels: 0 }; readonly idleShops = new Set<number>();
  /** Работа мастерских в секундах; ярмарка; путешествие; сколько диковин собрано; что жители купили в последний раз. */ private made = new Map<number, number>(); feast = { until: 0, next: 0, pay: 0, payAt: 0, b: 0 }; trip: { kind: TripKind; until: number } | null = null; curios = 0; private joy = 0; private shopAt = 0; private full = new Set<Ware>();
  private rng: Rng; private fairAt: number; private told = false;
  constructor(private w: World, n: number) {
    this.rng = new Rng((w.opt.seed * 7919) ^ 0x7ead); this.fairAt = this.rng.range(150, 240); const folk = [...FOLK]; for (let i = folk.length - 1; i > 0; i--) { const j = this.rng.int(0, i); [folk[i], folk[j]] = [folk[j], folk[i]]; }
    // хотя бы один из первых двух городов что-то производит, иначе закупать негде
    if (!folk[0].makes && !folk[1].makes) { const j = folk.findIndex((f) => f.makes); [folk[1], folk[j]] = [folk[j], folk[1]]; }
    for (const at of this.spots(Math.max(MIN_TOWNS, Math.min(MAX_TOWNS, n)))) this.found(folk[this.towns.length], at.x, at.z);
  }
  /** Чего в мирной игре нет: войска, осады и военных наук. */
  closed(id: string) { return this.w.trials ? NAVAL.has(id) : CLOSED.has(id); }
  /** Рынок и порт доступны с первой эпохи: торговля начинается сразу. */
  early(id: BuildingId) { return id === 'market' || id === 'port'; }
  town(b: { x: number; z: number; owner: number } | null | undefined): Town | undefined { return b && b.owner === NEUTRAL ? this.towns.find((t) => Math.hypot(b.x - t.x, b.z - t.z) < 14) : undefined; }

  // ---------- города на карте ----------
  /** Места для городов: ровные, сухие, доступные от вашего замка и разнесённые по карте. На архипелаге до них плывут. */
  private spots(n: number): { x: number; z: number }[] {
    const w = this.w, N = w.n, T = w.map.terrain, me = w.map.starts[0], home = w.landAt(me.x, me.z), isles = !!w.map.info.isles, list: { x: number; z: number; d: number }[] = [];
    const flat = (x: number, z: number) => { let ok = 0, all = 0, lo = 1e9, hi = -1e9; for (let j = z - 8; j <= z + 8; j += 2) for (let i = x - 8; i <= x + 8; i += 2) { all++; const c = j * N + i, q = w.byId.get(w.occ[c]); if (T[c] || (q?.kind === 'node' && (q.type === 'gold' || q.type === 'stone'))) continue; ok++; const h = w.height(i, j); lo = Math.min(lo, h); hi = Math.max(hi, h); } return ok / all > 0.8 && hi - lo < 2.6; };
    const good = (x: number, z: number) => x > 13 && z > 13 && x < N - 13 && z < N - 13 && !T[z * N + x] && flat(x, z) && (w.landAt(x, z) === home || (isles && this.shore(x, z) !== null));
    for (let z = 14; z < N - 14; z += 3) for (let x = 14; x < N - 14; x += 3) { const d = Math.hypot(x - me.x, z - me.z); if (d > 30 && good(x, z)) list.push({ x, z, d }); }
    for (const s of w.map.starts.slice(1)) if (good(s.x, s.z)) list.push({ x: s.x, z: s.z, d: Math.hypot(s.x - me.x, s.z - me.z) });
    const out: { x: number; z: number }[] = []; if (!list.length) return out;
    // первый сосед недалеко, остальные как можно дальше друг от друга
    const near = N * 0.36; out.push(list.reduce((a, b) => (Math.abs(b.d - near) < Math.abs(a.d - near) ? b : a)));
    while (out.length < n) { let best = null as { x: number; z: number } | null, bs = 26; for (const p of list) { const s = Math.min(p.d, ...out.map((q) => Math.hypot(q.x - p.x, q.z - p.z))); if (s > bs) { bs = s; best = p; } } if (!best) break; out.push(best); }
    return out;
  }
  /** Место для причала рядом с городом. */
  private shore(x: number, z: number): { cx: number; cz: number } | null {
    const w = this.w; let best: { cx: number; cz: number } | null = null, bd = 13; for (let j = z - 13; j <= z + 9; j++) for (let i = x - 13; i <= x + 9; i++) { const d = Math.hypot(i + 2 - x, j + 2 - z); if (d < bd && d > 5.5 && i > 2 && j > 2 && w.canPlace('port', i, j, NEUTRAL) && w.bodySize[w.shoreBody(i, j, BUILDINGS.port.size)] >= VAST) { bd = d; best = { cx: i, cz: j }; } } return best;
  }
  private found(folk: Folk, x: number, z: number) {
    const w = this.w, at = this.shore(x, z); for (const q of [...w.nodes]) if (q.type !== 'gold' && q.type !== 'stone' && q.type !== 'fish' && q.type !== 'merchant' && Math.hypot(q.x - x, q.z - z) < 10) w.removeNode(q);
    const hall = this.put('townhall', x, z, 0) ?? w.addBuilding('townhall', NEUTRAL, x - 2, z - 2, true); hall.def = { ...hall.def, name: folk.name };
    const t: Town = { id: this.towns.length, folk, x: hall.x, z: hall.z, hall, pier: at && w.canPlace('port', at.cx, at.cz, NEUTRAL) ? w.addBuilding('port', NEUTRAL, at.cx, at.cz, true) : null, houses: 0, met: false, rel: BOND.start, pact: false, union: false, sell: folk.needs, buy: null, left: { sell: null, buy: null }, flow: { wood: 0, food: 0, stone: 0 }, ask: null, askAt: 0, gifts: 0, giftAt: 0, fair: null, trips: 0, earned: 0 };
    this.towns.push(t); for (const b of folk.built) this.put(b, t.x, t.z); for (let i = 0; i < 4; i++) this.house(t); this.road(t);
    for (let i = 0; i < 3; i++) { const s = w.nearestFree(t.x + 3 - i * 3, t.z + 3.2, NEUTRAL); if (s) { const u = w.addUnit('worker', NEUTRAL, s.x, s.z); u.def = { ...u.def, name: 'Горожанин', desc: `Живёт в городе ${folk.name}.` }; u.camp = t.id; } }
  }
  /** Поставить здание на ближайшее к (x, z) свободное место, не застраивая проходы. */
  private put(type: BuildingId, x: number, z: number, from = 4): Building | null {
    const w = this.w, s = BUILDINGS[type].size; let best: [number, number] | null = null, bd = 12; for (let j = -13; j <= 13; j++) for (let i = -13; i <= 13; i++) { const cx = Math.round(x + i - s / 2), cz = Math.round(z + j - s / 2), d = Math.hypot(cx + s / 2 - x, cz + s / 2 - z); if (d < bd && d >= from && w.canPlace(type, cx, cz, NEUTRAL, 1)) { bd = d; best = [cx, cz]; } }
    return best && w.addBuilding(type, NEUTRAL, best[0], best[1], true);
  }
  private house(t: Town) { const b = this.put('house', t.x, t.z); if (b) t.houses++; return b; }
  /** Просека до города: повозке нужна дорога, а лес мог её закрыть. */
  private road(t: Town) {
    const w = this.w, N = w.n, s = w.nearestFree(w.map.starts[0].x, w.map.starts[0].z + 4, 0); if (!s || w.landAt(t.x, t.z) !== w.landAt(s.x, s.z)) return;
    const tree = (c: number) => { const q = w.byId.get(w.occ[c]); return q?.kind === 'node' && q.type === 'tree' ? q : null; }, from = new Int32Array(N * N).fill(-1), S = w.cell(s.x, s.z); let now = [S], later: number[] = [], end = -1; const done = new Uint8Array(N * N); from[S] = S;
    while (end < 0 && (now.length || later.length)) { if (!now.length) { now = later; later = []; } const next: number[] = []; for (const c of now) { if (done[c]) continue; done[c] = 1; if (w.rectDist((c % N) + 0.5, ((c / N) | 0) + 0.5, t.hall) < 1) { end = c; break; } for (const e of [c - 1, c + 1, c - N, c + N]) { if (e < 0 || e >= N * N || done[e] || w.map.terrain[e]) continue; if (w.canPass(e, 0)) { from[e] = c; next.push(e); } else if (tree(e) && from[e] < 0) { from[e] = c; later.push(e); } } } now = next; }
    for (let c = end; c >= 0 && c !== S; c = from[c]) if (tree(c)) for (const e of [c, c - 1, c + 1, c - N, c + N]) { const q = tree(e); if (q) w.removeNode(q); }
  }

  // ---------- цены ----------
  private grade(t: Town, r: Good) { return t.folk.makes === r ? 'makes' : t.folk.needs === r ? 'needs' : 'plain'; }
  private allied(name: string) { return this.towns.some((t) => t.union && t.folk.name === name); }
  /** Сколько золота дают за 100 единиц (sell) или просят за них (buy), без доплаты за дорогу. */
  price(t: Town, r: Good, buy: boolean): number {
    const fair = t.fair?.res === r ? FAIR.k : 1, k = (1 + t.flow[r]) * fair; return Math.round(buy ? DEAL.buy[this.grade(t, r)] * k * (1 - t.rel / 1000) * (t.pact ? 0.95 : 1) : DEAL.sell[this.grade(t, r)] * k * (1 + t.rel / 500) * (t.pact ? 1.05 : 1) * (this.allied('Златогорье') ? BOON.trade : 1));
  }
  /** Доплата за дальнюю дорогу на 100 единиц товара. */
  toll(t: Town) { const m = this.home(t); return m ? Math.round(Math.hypot(m.x - t.x, m.z - t.z) * DEAL.road) : 0; }
  /** Во сколько раз быстрее работают крестьяне благодаря союзникам. */
  help(owner: number, r: Res) { return (owner === 0 && this.towns.some((t) => t.union && (t.folk.makes === r || (r === 'gold' && t.folk.makes === 'stone'))) ? BOON.work : 1) * (owner === 0 && r === 'food' ? 1 + this.power('ploughman') + this.boon('field') : 1) * (owner === 0 ? this.w.trials?.yield(r) ?? 1 : 1); }
  /** Что в мирной игре поднимает настроение. */
  cheer(owner: number): { name: string; n: number }[] {
    if (owner !== 0) return []; const out: { name: string; n: number }[] = []; if (this.allied('Звонница')) out.push({ name: 'Колокола Звонницы', n: BOON.mood }); if (this.joy) out.push({ name: 'Изделия мастерских', n: this.joy * LOCALS.joy }); if (this.feasting) out.push({ name: 'Ярмарка', n: FEAST.mood }); const c = this.boon('mood'); if (c) out.push({ name: 'Диковины', n: c }); if (this.w.trials) out.push(...this.w.trials.cheer()); return out;
  }

  // ---------- мастерские ----------
  /** Сила лучшего здания этого вида: одинаковые не складываются. */
  power(t: BuildingId) { let k = 0; for (const b of this.w.buildings) if (b.owner === 0 && b.type === t && b.done) k = Math.max(k, b.def.boost ?? 0); return k; }
  /** Прибавка от собранных диковин. */
  boon(k: keyof Boon) { let n = 0; for (let i = 0; i < this.curios; i++) n += CURIOS[i].add[k] ?? 0; return n; }
  recipe(b: Building): Recipe | undefined { return RECIPES[b.type]; }
  /** Сколько соседей помогает мастерской. Сад считается, когда вырос. */
  helpers(b: Building) { const r = RECIPES[b.type]; if (!r) return 0; let n = 0; for (const q of this.w.buildings) if (q.owner === 0 && q.done && q.type === r.near.from && (!q.def.ripen || q.ripe >= 1) && Math.hypot(q.x - b.x, q.z - b.z) <= CRAFTING.range) n++; return Math.min(r.near.max, n); }
  /** Скорость мастерской: 1 это batch штук за time секунд. */
  speed(b: Building) { const r = RECIPES[b.type]!, n = this.helpers(b); return (r.near.must && !n ? 0 : 1 + r.near.per * (r.near.must ? n - 1 : n)) * (b.def.work ?? 1) * (1 + this.power('clocktower') + this.boon('craft')) * this.w.brisk(b) * (1 + labour(this.w.players[0].mood)); }
  /** Сколько штук каждого изделия вмещает склад. */
  get store() { let n = CRAFTING.room; for (const b of this.w.buildings) if (b.owner === 0 && b.type === 'guestyard' && b.done) n += CRAFTING.more * b.lvl; return n; }
  /** Почему мастерская стоит. */
  whyIdle(b: Building): string | null {
    const r = RECIPES[b.type]; if (!r) return null; if (this.idleShops.has(b.id)) return 'Остановлена'; if (r.near.must && !this.helpers(b)) return `Нужна работающая постройка рядом: ${r.near.word}`; if (this.wares[r.ware] >= this.store) return 'Склад полон';
    for (const [q, n] of Object.entries(r.use) as [Res, number][]) if (this.w.players[0].res[q] < n * CRAFTING.batch + CRAFTING.keep + (q === 'gold' ? 0 : this.kept(q))) return `Не хватает ${OF[q]}: на складе всегда остаётся запас`; return null;
  }
  toggle(b: Building) { if (!this.idleShops.delete(b.id)) this.idleShops.add(b.id); }
  /** Цена одного изделия в этом городе; без города цена для жителей. */
  warePrice(g: Ware, t?: Town) { const k = WARES[g].price * (1 + this.power('glasshouse') + this.boon('price')); return t ? k * (1 + t.rel / 500) * (t.pact ? 1.05 : 1) * (this.allied('Златогорье') ? BOON.trade : 1) : k * LOCALS.pay; }
  /** Сколько золота дадут на рынке за n изделий. */
  stallPay(g: Ware, n: number) { return Math.floor((this.warePrice(g) / LOCALS.pay) * STALL.pay * n); }
  /** Продать изделия на своём рынке. @returns причину, если нельзя. */
  vend(g: Ware, n: number): string | null {
    const w = this.w, p = w.players[0]; if (!w.buildings.some((b) => b.owner === 0 && b.type === 'market' && b.done)) return 'Нужен рынок'; if (n < 1) return 'Продавать нечего'; if (this.wares[g] < n) return `Нужно ${n} ${WARES[g].of}`;
    const gold = this.stallPay(g, n); this.wares[g] -= n; p.res.gold += gold; p.earned += gold; return null;
  }
  private craft() {
    const w = this.w, p = w.players[0]; let homes = 0;
    for (const b of w.buildings) {
      if (b.owner !== 0 || !b.done) continue; if (b.type === 'house' || b.type === 'manor') homes += b.type === 'manor' ? 3 : 1; const r = RECIPES[b.type]; if (!r || this.whyIdle(b)) continue;
      const t = (this.made.get(b.id) ?? 0) + this.speed(b); if (t < CRAFTING.time) { this.made.set(b.id, t); continue; } this.made.set(b.id, t - CRAFTING.time);
      for (const [q, n] of Object.entries(r.use) as [Res, number][]) p.res[q] -= n * CRAFTING.batch; this.wares[r.ware] = Math.min(this.store, this.wares[r.ware] + CRAFTING.batch);
      if (this.wares[r.ware] >= this.store) { if (!this.full.has(r.ware)) { this.full.add(r.ware); w.events.push({ t: 'craft', k: 'full', b, text: `${WARES[r.ware].name}: склад полон. Отправьте караван туда, где их любят` }); } } else this.full.delete(r.ware);
    }
    if (w.time < this.shopAt) return; this.shopAt = w.time + LOCALS.every; let gold = 0; this.joy = 0; if (!homes) return;
    for (const g of WARE_IDS) { const n = Math.min(this.wares[g], Math.ceil(homes / LOCALS.homes)); if (n < 1) continue; this.wares[g] -= n; this.joy++; gold += n * this.warePrice(g); }
    p.res.gold += Math.round(gold); p.earned += Math.round(gold); w.recount();
  }

  // ---------- ярмарка и путешествия ----------
  get feasting() { return this.feast.until > this.w.time; }
  /** Какие изделия пойдут на ярмарку. */
  feastWares() { return WARE_IDS.filter((g) => this.wares[g] >= FEAST.n); }
  feastGold(b: Building) { return Math.round(this.feastWares().reduce((s, g) => s + (this.warePrice(g) / LOCALS.pay) * FEAST.n, 0) * FEAST.premium * (1 + (b.def.boost ?? 0))); }
  whyNotFeast(): string | null { const f = this.feast, now = this.w.time, n = this.feastWares().length; return this.feasting ? `Ярмарка идёт, ещё ${Math.ceil(f.until - now)} с` : f.next > now ? `Следующая ярмарка через ${Math.ceil(f.next - now)} с` : n < FEAST.kinds ? `Нужно ${FEAST.kinds} вида изделий по ${FEAST.n} штук, готово: ${n}` : this.w.canAfford(0, FEAST.cost) ? null : 'Не хватает ресурсов'; }
  holdFeast(b: Building): string | null {
    const why = this.whyNotFeast(); if (why) return why; const w = this.w, l = this.feastWares(), gold = this.feastGold(b), n = FEAST.time / FEAST.pay; w.spendOn(0, FEAST.cost); for (const g of l) this.wares[g] -= FEAST.n;
    this.feast = { until: w.time + FEAST.time, next: w.time + FEAST.wait, pay: Math.round(gold / n), payAt: w.time + FEAST.pay, b: b.id }; for (const t of this.towns) if (t.met) this.bond(t, FEAST.bond, 100); w.recount(); w.gainXp(0, XP.site); w.events.push({ t: 'craft', k: 'feast', b, text: `Ярмарка открыта! Торгуют: ${l.map((g) => WARES[g].name.toLowerCase()).join(', ')}` }); return null;
  }
  tripCost(k: TripKind): Cost { return k === 'goods' ? TRIP.goods : { ...TRIP.curio, gold: TRIP.curio.gold! + TRIP.more * this.curios }; }
  whyNotTrip(k: TripKind): string | null { return this.trip ? `Путешественники вернутся через ${Math.ceil(this.trip.until - this.w.time)} с` : k === 'curio' && this.curios >= CURIOS.length ? 'Все диковины уже у вас' : this.w.canAfford(0, this.tripCost(k)) ? null : 'Не хватает ресурсов'; }
  explore(k: TripKind): string | null { const why = this.whyNotTrip(k); if (why) return why; this.w.spendOn(0, this.tripCost(k)); this.trip = { kind: k, until: this.w.time + TRIP.time }; return null; }
  private abroad() {
    const w = this.w, p = w.players[0], f = this.feast, now = w.time; if (f.pay && now >= f.payAt) { p.res.gold += f.pay; p.earned += f.pay; const b = w.building(f.b); if (b) w.events.push({ t: 'deposit', x: b.x, z: b.z, owner: 0, res: 'gold', n: f.pay }); f.payAt += FEAST.pay; if (f.payAt > f.until + 0.5) { f.pay = 0; w.recount(); w.events.push({ t: 'craft', k: 'end', b, text: 'Ярмарка закончилась, гости разъехались довольные' }); } }
    if (!this.trip || this.trip.until > now) return; const k = this.trip.kind; this.trip = null; const b = w.buildings.find((q) => q.owner === 0 && q.type === 'embassy'); w.gainXp(0, XP.site); const hid = this.towns.find((t) => !t.met); if (hid) this.rumour(w.map.starts[0]);
    if (k === 'curio') { const c = CURIOS[this.curios++]; w.recount(); w.events.push({ t: 'craft', k: 'back', b, text: `Диковина: ${c.name}. ${c.tale} Теперь ${c.gain}` }); return; }
    const gold = Math.round(this.rng.range(TRIP.gold[0], TRIP.gold[1])), g = this.rng.pick(WARE_IDS); p.res.gold += gold; p.earned += gold; this.wares[g] = Math.min(this.store, this.wares[g] + TRIP.wares); w.events.push({ t: 'craft', k: 'back', b, text: `Путешественники вернулись: ${gold} золота и ${WARES[g].name.toLowerCase()}, ${TRIP.wares} штук` });
  }

  // ---------- караваны ----------
  private isVan(u: Unit) { return u.owner === 0 && (u.type === 'cart' || u.type === 'tradeship'); }
  carts() { let n = 0; for (const u of this.w.units) if (u.owner === 0 && u.type === 'cart') n++; for (const b of this.w.buildings) if (b.owner === 0) for (const q of b.queue) if (q.id === 'cart') n++; return n; }
  room() { let s = 0; for (const b of this.w.buildings) if (b.owner === 0 && b.done) s += b.type === 'market' ? DEAL.carts + DEAL.more * (b.lvl - 1) : b.type === 'guestyard' ? b.def.boost ?? 0 : 0; return s; }
  whyNotCart(): string | null { return this.carts() >= this.room() ? 'Больше караванов не вместить: улучшите рынок или постройте гостиный двор' : null; }
  /** Есть ли туда дорога: повозке по суше, кораблю к причалу. */
  reaches(u: Unit, t: Town) { const w = this.w; return u.def.naval ? !!t.pier && t.pier.body === w.body[w.cell(u.x, u.z)] : w.landAt(t.x, t.z) === w.landAt(u.x, u.z); }
  /** Где караван грузится: ближайший к городу рынок, у корабля порт на том же море. */
  private home(t: Town, u?: Unit): Building | undefined {
    const w = this.w; let best: Building | undefined, bd = 1e9; for (const b of w.buildings) { if (b.owner !== 0 || !b.done || (u ? b.type !== (u.def.naval ? 'port' : 'market') : b.type !== 'market' && b.type !== 'port')) continue; if (u && (u.def.naval ? b.body !== w.body[w.cell(u.x, u.z)] : w.landAt(b.x, b.z) !== w.landAt(u.x, u.z))) continue; const d = Math.hypot(b.x - t.x, b.z - t.z); if (d < bd) { bd = d; best = b; } } return best;
  }
  /** Караваны, которые ходят в этот город. */
  on(t: Town) { return this.w.units.filter((u) => this.isVan(u) && this.vans.get(u.id)?.town === t.id && u.order?.t === 'haul'); }
  /** Без дела; корабль, который сам нашёл заморского купца, тоже можно позвать. */
  private idle(u: Unit) { return !u.order || (!!u.def.naval && u.order.t === 'gather'); }
  /** Свободный караван, которому туда есть дорога. */
  free(t: Town) { return this.w.units.filter((u) => this.isVan(u) && this.idle(u) && !this.vans.get(u.id)?.errand && this.reaches(u, t)).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0]; }
  private noVan(t: Town) { const w = this.w; if (!w.units.some((u) => this.isVan(u) && this.reaches(u, t))) return w.landAt(t.x, t.z) !== w.landAt(w.map.starts[0].x, w.map.starts[0].z) ? 'Туда только по морю: постройте порт и торговый корабль' : 'Нужен караван: снарядите его на рынке'; return 'Все караваны заняты: снарядите ещё один или отзовите лишний'; }
  whyNotSend(t: Town) { return !t.met ? 'Этот город ещё не найден' : this.free(t) ? null : this.noVan(t); }
  /** Послать караван ходить в город. Без каравана берём свободный. @returns причину, если нельзя. */
  send(t: Town, u = this.free(t)): string | null {
    if (!t.met) return 'Этот город ещё не найден'; if (!u) return this.noVan(t); if (!this.reaches(u, t)) return u.def.naval ? 'У этого города нет причала на вашем море' : 'По суше туда не пройти'; if (!this.home(t, u)) return u.def.naval ? 'Нужен порт на этом берегу' : 'Каравану нужен рынок';
    const v = this.van(u); if (v.town !== t.id) this.refund(v); v.town = t.id; v.lost = 0; v.dry = false; this.w.give(u, { t: 'haul' }); return null;
  }
  recall(t: Town): string | null { const l = this.on(t), u = l.find((q) => this.vans.get(q.id)!.leg === 'home') ?? l[l.length - 1]; if (!u) return 'Сюда караваны не ходят'; const v = this.vans.get(u.id)!; if (!v.errand?.loaded) this.refund(v); v.town = -1; if (v.leg === 'out' && !v.errand?.loaded) v.leg = 'back'; return null; }
  private van(u: Unit): Van { let v = this.vans.get(u.id); if (!v) this.vans.set(u.id, (v = { town: -1, leg: 'home', sell: 'wood', n: 0, buy: 'wood', m: 0, purse: 0, crate: null, errand: null, wait: 0, lost: 0, dry: false })); return v; }
  /** Изделия, которые караван может взять: обещанное в просьбе остаётся дома. */
  spare(g: Ware): number { return this.wares[g] - Math.max(0, ...this.towns.map((t) => (t.met && t.ask && !t.ask.sent && t.ask.ware === g ? t.ask.n : 0))); }
  /** Сколько товара торговые караваны не трогают: его просит город, и просьба ещё ждёт ответа. */
  kept(r: Good): number { return Math.max(0, ...this.towns.map((t) => (t.met && t.ask && !t.ask.sent && !t.ask.ware && t.ask.res === r ? t.ask.n : 0))); }
  /** Чем караван занят, одной строкой. */
  doing(u: Unit): string {
    const v = this.vans.get(u.id); if (!v || (u.order?.t !== 'haul' && !v.n && !v.m && !v.purse && !v.crate)) return u.order ? 'В пути' : 'Стоит без дела. Нажмите на вольный город правой кнопкой, и караван будет ходить туда.';
    const t = this.towns[v.errand?.loaded ? v.errand.town : v.town] as Town | undefined, load = [v.n ? `${v.n} ${OF[v.sell]}` : '', v.crate ? `${v.crate.n} ${WARES[v.crate.ware].of}` : '', v.m ? `${v.m} ${OF[v.buy]}` : '', v.purse ? `${v.purse} золота` : ''].filter(Boolean).join(', ');
    if (u.order?.t !== 'haul') return `Остановлен с грузом: ${load}. Нажмите на город правой кнопкой.`; if (v.leg === 'home' && v.dry) return t?.sell && this.lot(u, t, false) ? `Ждёт у ворот: на складе меньше ${this.lot(u, t, false) + this.kept(t.sell)} ${OF[t.sell]}${this.kept(t.sell) ? ', а часть нужна соседям, они просили' : ''}.` : 'Ждёт: этому городу не назначены товары.';
    if (v.errand?.loaded && v.leg === 'out') return `Везёт в ${t!.folk.name} то, что просили: ${v.errand.ask.n} ${askOf(v.errand.ask)}.`;
    return v.leg === 'out' ? `Едет в ${t?.folk.name ?? 'город'}${load ? `, везёт ${load}` : ' за покупками'}.` : v.leg === 'back' ? `Возвращается${load ? `, везёт ${load}` : ''}.` : 'Идёт за грузом.';
  }
  private size(u: Unit) { return u.def.naval ? DEAL.ship : DEAL.cart; }
  /** Сколько этот караван продаст или закупит за рейс: полный груз или остаток назначенного. */
  private lot(u: Unit, t: Town, buy: boolean) { return (buy ? t.buy : t.sell) ? Math.min(this.size(u), t.left[buy ? 'buy' : 'sell'] ?? Infinity) : 0; }
  /** Сколько закупят караваны, которые уже едут в город: лишним незачем идти пустыми. */
  private booked(t: Town) { let n = 0; for (const [id, v] of this.vans) if (v.town === t.id && v.leg === 'out' && !v.errand?.loaded) { const u = this.w.unit(id); if (u && u.owner === 0) n += this.size(u); } return n; }
  /** Караван повернул, не продав груз: вернуть его в счёт назначенного. */
  private refund(v: Van) { const t = this.towns[v.town]; if (v.due && v.leg === 'out' && t && t.sell === v.sell && t.left.sell !== null) t.left.sell += v.n; v.due = false; }
  /** Назначить, сколько всего продать или закупить; null значит без счёта. */
  setLeft(t: Town, buy: boolean, n: number | null) { t.left[buy ? 'buy' : 'sell'] = n; this.nudge(t); }
  private finish(t: Town, buy: boolean) { const k = buy ? 'buy' : 'sell', r = t[k]!; t[k] = null; t.left[k] = null; this.w.events.push({ t: 'town', id: t.id, k: 'done', text: buy ? `${t.folk.name}: закупка закончена, товар (${OF[r]}) едет домой` : `${t.folk.name}: всё, что вы назначили, продано` }); }
  /** Один шаг каравана; вызывается вместо обычного приказа. */
  haul(u: Unit) {
    const w = this.w, v = this.van(u); if (v.wait > w.time) { u.act = 'idle'; return; }
    if (u.owner === NEUTRAL) { this.guest(u, v); return; }
    const going = v.leg === 'out', t = this.towns[v.errand && (v.errand.loaded || v.leg === 'home') ? v.errand.town : v.town] as Town | undefined, dest = going ? t && (u.def.naval ? t.pier : t.hall) : this.home(t ?? this.towns[0], u);
    if (!dest) { w.give(u, null); w.events.push({ t: 'note', owner: 0, text: u.def.naval ? 'Кораблю некуда вернуться: нужен порт' : 'Каравану некуда вернуться: нужен рынок' }); return; }
    if (!this.walk(u, dest, v)) return; const p = w.players[0]; v.lost = 0;
    if (going) { this.arrive(u, v, t!); return; }
    // дома: сдать выручку и покупки, потом загрузиться снова
    if (v.leg === 'back') {
      v.leg = 'home'; v.wait = w.time + DEAL.wait; for (const [r, n] of [[v.sell, v.n], [v.buy, v.m], ['gold', v.purse]] as [Res, number][]) if (n) { p.res[r] += n; if (r === 'gold') p.earned += n; w.events.push({ t: 'deposit', x: u.x + (r === 'gold' ? 0.8 : 0), z: u.z, owner: 0, res: r, n }); } if (v.crate) { this.wares[v.crate.ware] = Math.min(this.store, this.wares[v.crate.ware] + v.crate.n); v.crate = null; } v.n = v.m = v.purse = 0; u.carry = 0; u.carryRes = null; return;
    }
    const e = v.errand; if (e && !e.loaded) { e.loaded = true; v.sell = e.ask.res; u.carry = e.ask.n; u.carryRes = e.ask.ware ? null : e.ask.res; v.leg = 'out'; v.wait = w.time + DEAL.wait; return; }
    if (!t) { this.vans.delete(u.id); w.give(u, null); return; }
    const n = this.lot(u, t, false), m = Math.min(this.lot(u, t, true), (t.left.buy ?? Infinity) - this.booked(t)); if (!v.n && t.sell && n > 0 && p.res[t.sell] >= n + this.kept(t.sell)) { p.res[t.sell] -= n; v.sell = t.sell; v.n = n; if ((v.due = t.left.sell !== null)) t.left.sell! -= n; }
    if (!v.crate) { const g = t.folk.likes.filter((q) => this.spare(q) >= 5).sort((a, b) => this.spare(b) * WARES[b].price - this.spare(a) * WARES[a].price)[0]; if (g) { const k = Math.min(CRATE.load, this.spare(g)); this.wares[g] -= k; v.crate = { ware: g, n: k }; } }
    // пустым идёт только за покупками, на которые есть деньги
    if (v.n || v.crate || (!n && t.buy && m > 0 && p.res.gold >= this.price(t, t.buy, true) * m / 100)) { v.dry = false; v.leg = 'out'; u.carry = v.n; u.carryRes = v.n ? v.sell : null; v.wait = w.time + DEAL.wait; } else { if (!v.dry) { v.dry = true; if (t.sell && n > 0) w.events.push({ t: 'town', id: t.id, k: 'dry', text: this.kept(t.sell) ? `Караван в ${t.folk.name} ждёт: ${this.kept(t.sell)} ${OF[t.sell]} бережём для просьбы` : `Караван в ${t.folk.name} ждёт: на складе не хватает ${OF[t.sell]}` }); } v.wait = w.time + 1; }
  }
  private walk(u: Unit, dest: Building, v: Van): boolean {
    const w = this.w, near = () => w.rectDist(u.x, u.z, dest) <= 1.3; if (near()) { u.path = null; u.pathKey = ''; return true; }
    w.goEntity(u, dest, 1); if (!w.follow(u) || near()) return near(); u.pathKey = ''; v.wait = w.time + 1; if (++v.lost < 8) return false; v.lost = 0;
    if (u.owner === 0) { w.give(u, null); w.events.push({ t: 'note', owner: 0, text: 'Караван не может пройти: дорогу что-то перекрыло' }); } else v.wait = w.time + 20; return false;
  }
  private arrive(u: Unit, v: Van, t: Town) {
    const w = this.w, p = w.players[0], e = v.errand; v.leg = 'back'; v.wait = w.time + DEAL.wait; t.trips++; let got = 0;
    if (e?.loaded) {
      got = e.ask.pay; v.purse += got; v.errand = null; t.ask = null; this.helped++; t.askAt = w.time + this.rng.range(ASK.every[0], ASK.every[1]); this.bond(t, BOND.ask, 100); w.gainXp(0, XP.site);
      w.events.push({ t: 'town', id: t.id, k: 'thanks', text: `${t.folk.name} благодарит за помощь: ${got} золота, отношения +${BOND.ask}` });
    } else {
      if (v.n) { got = Math.round((this.price(t, v.sell, false) + this.toll(t)) * v.n / 100); v.purse += got; t.flow[v.sell] = Math.max(-DEAL.most, t.flow[v.sell] - DEAL.push * v.n / 100); this.bond(t, (t.folk.needs === v.sell ? BOND.need : BOND.deal) * Math.min(1, v.n / DEAL.cart), BOND.trust); v.n = 0; v.due = false; }
      if (v.crate) { const g = v.crate, sum = Math.round(this.warePrice(g.ware, t) * g.n); got += sum; v.purse += sum; v.crate = null; this.bond(t, BOND.deal, BOND.trust); }
      const n = this.lot(u, t, true); if (t.buy && n > 0) { const cost = Math.round(this.price(t, t.buy, true) * n / 100); if (v.purse + p.res.gold >= cost) { v.purse -= cost; if (v.purse < 0) { p.res.gold += v.purse; v.purse = 0; } v.buy = t.buy; v.m = n; t.flow[t.buy] = Math.min(DEAL.most, t.flow[t.buy] + DEAL.push * n / 100); this.bond(t, Math.min(1, n / DEAL.cart), BOND.trust); if (t.left.buy !== null && !(t.left.buy -= n)) this.finish(t, true); } }
    }
    t.earned += got; u.carry = v.m; u.carryRes = v.m ? v.buy : v.purse ? 'gold' : null; if (got) w.events.push({ t: 'deposit', x: u.x, z: u.z, owner: 0, res: 'gold', n: got });
    // от торговли город растёт
    if (t.trips % 6 === 0 && t.houses < 9) { const b = this.house(t); if (b) w.events.push({ t: 'upgraded', b }); }
  }
  /** Повозка города, с которым подписан договор: приезжает на ваш рынок и платит пошлину. */
  private guest(u: Unit, v: Van) {
    const w = this.w, t = this.towns[v.town], out = v.leg === 'out', dest = out ? w.buildings.filter((b) => b.owner === 0 && b.type === 'market' && b.done).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0] : t.hall; if (!dest) { v.wait = w.time + 5; return; }
    if (!this.walk(u, dest, v)) return; v.lost = 0; v.wait = w.time + (out ? 4 : 12); v.leg = out ? 'back' : 'out'; if (!out) return; const p = w.players[0], n = 20 + Math.round(this.toll(t) * 0.8); p.res.gold += n; p.earned += n; w.events.push({ t: 'deposit', x: u.x, z: u.z, owner: 0, res: 'gold', n });
  }

  // ---------- отношения ----------
  private bond(t: Town, n: number, cap: number) { n *= 1 + this.power('obelisk') + this.boon('bond'); const was = t.rel; if (was < cap) t.rel = Math.min(cap, was + n); const w = this.w; for (const [lim, text] of [[BOND.pact, 'готов подписать договор о торговле'], [BOND.union, 'готов заключить с вами союз']] as const) if (was < lim && t.rel >= lim) w.events.push({ t: 'town', id: t.id, k: 'ready', text: `${t.folk.name}: город ${text}` }); }
  /** Что возить в город или закупать в нём; тот же товар ещё раз снимает выбор. */
  setGood(t: Town, r: Good, buy: boolean) { const a = buy ? 'buy' : 'sell', b = buy ? 'sell' : 'buy'; t[a] = t[a] === r ? null : r; if (t[a] && t[b] === r) t[b] = null; if (t.left[a] === 0) t.left[a] = null; this.nudge(t); }
  /** Караваны у ворот сразу смотрят на новый заказ. */
  private nudge(t: Town) { for (const v of this.vans.values()) if (v.town === t.id) v.wait = Math.min(v.wait, this.w.time + 0.5); }
  giftCost(t: Town): Cost { return { gold: BOND.giftCost + BOND.giftMore * t.gifts }; }
  whyNotGift(t: Town): string | null { return !t.met ? 'Этот город ещё не найден' : t.rel >= 100 ? 'Отношения уже лучше некуда' : t.giftAt > this.w.time ? `Новый подарок через ${Math.ceil(t.giftAt - this.w.time)} с` : this.w.canAfford(0, this.giftCost(t)) ? null : 'Не хватает ресурсов'; }
  gift(t: Town): string | null { const why = this.whyNotGift(t); if (why) return why; this.w.spendOn(0, this.giftCost(t)); t.gifts++; t.giftAt = this.w.time + BOND.giftWait; this.bond(t, BOND.gift, 100); return null; }
  whyNotAsk(t: Town): string | null { const a = t.ask; return !a ? 'Город ни о чём не просит' : a.sent ? 'Груз уже в пути' : (a.ware ? this.wares[a.ware] < a.n : !this.w.canAfford(0, { [a.res]: a.n })) ? `Нужно ${a.n} ${askOf(a)}` : this.porter(t) ? null : this.noVan(t); }
  /** Кто повезёт помощь: свободный караван, а если таких нет, тот, что раньше вернётся домой. */
  private porter(t: Town) { const rank = (u: Unit) => (this.idle(u) ? 0 : { home: 1, back: 2, out: 3 }[this.vans.get(u.id)?.leg ?? 'home']); return this.w.units.filter((u) => this.isVan(u) && !this.vans.get(u.id)?.errand && this.reaches(u, t) && this.home(t, u) && (this.idle(u) || u.order!.t === 'haul')).sort((a, b) => rank(a) - rank(b))[0]; }
  answer(t: Town): string | null { const why = this.whyNotAsk(t); if (why) return why; const a = t.ask!, u = this.porter(t)!; if (a.ware) this.wares[a.ware] -= a.n; else this.w.spendOn(0, { [a.res]: a.n }); a.sent = true; this.van(u).errand = { town: t.id, ask: a, loaded: false }; if (u.order?.t !== 'haul') this.w.give(u, { t: 'haul' }); return null; }
  /** Следующая ступень дружбы: договор, потом союз. */
  step(t: Town): { k: 'pact' | 'union'; cost: Cost; need: number } | null { return t.union ? null : t.pact ? { k: 'union', cost: BOND.unionCost, need: BOND.union } : { k: 'pact', cost: BOND.pactCost, need: BOND.pact }; }
  whyNotStep(t: Town): string | null { const s = this.step(t); return !t.met ? 'Этот город ещё не найден' : !s ? 'Вы уже союзники' : t.rel < s.need ? `Нужны отношения ${s.need}, сейчас ${Math.floor(t.rel)}` : this.w.canAfford(0, s.cost) ? null : 'Не хватает ресурсов'; }
  agree(t: Town): string | null {
    const why = this.whyNotStep(t), s = this.step(t), w = this.w; if (why || !s) return why; w.spendOn(0, s.cost);
    if (s.k === 'pact') { t.pact = true; const h = t.hall, p = w.nearestFree(h.x, h.z + 3, NEUTRAL); if (p && w.landAt(t.x, t.z) === w.landAt(w.map.starts[0].x, w.map.starts[0].z)) { const u = w.addUnit('cart', NEUTRAL, p.x, p.z, { ...CARAVAN, name: `Купцы ${t.folk.of}`, desc: 'Едут торговать на ваш рынок и платят пошлину.' }); this.van(u).town = t.id; this.van(u).leg = 'out'; w.give(u, { t: 'haul' }); } this.rumour(t); }
    else { t.union = true; w.recount(); }
    w.events.push({ t: 'town', id: t.id, k: s.k, text: s.k === 'pact' ? `${t.folk.name}: договор о торговле подписан` : `Союз! ${t.folk.name} теперь с вами: ${t.folk.boon}` }); return null;
  }
  /** Гонец рассказывает о ближайшем ещё не найденном городе. */
  private rumour(from: { x: number; z: number }) { const t = this.towns.filter((q) => !q.met).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0]; if (t) this.w.glimpses.push({ x: t.x, z: t.z, r: 10, until: this.w.time + 12 }); }
  get allies() { return this.towns.filter((t) => t.union).length; }

  /** Раз в секунду. */
  update() {
    const w = this.w, now = w.time, p = w.players[0]; this.craft(); this.abroad(); const go = (1 + this.power('wayfarer') + this.boon('pace')) * (w.trials?.cart ?? 1), post = this.power('embassy') / 60; if (Math.abs(this.cart.speed - CARAVAN.speed * go) > 1e-6) this.cart = { ...CARAVAN, speed: CARAVAN.speed * go }; if (post) for (const t of this.towns) if (t.met) this.bond(t, post, BOND.trust);
    for (const u of w.units) { if (u.owner === 0 && u.type === 'cart' && u.def !== this.cart) u.def = this.cart; const v = this.vans.get(u.id); if (v?.errand && u.owner === 0 && !u.order) w.give(u, { t: 'haul' }); }
    // рынок снаряжает караваны; если его точка сбора на городе, новый караван сразу идёт туда
    for (const b of w.buildings) if (b.owner === 0 && b.type === 'market' && b.done) { if (!b.def.trains) b.def = { ...b.def, trains: ['cart'], desc: 'Обмен ресурсов и караваны в вольные города.' }; const t = this.town(b.rally?.id ? w.building(b.rally.id) : null); if (t?.met) for (const u of w.units) if (u.owner === 0 && u.type === 'cart' && !this.vans.has(u.id) && u.order?.t !== 'haul') this.send(t, u); }
    for (const id of this.vans.keys()) if (!w.unit(id)) this.vans.delete(id);
    if (!this.told && now > 15) { this.told = true; if (!this.towns.some((t) => t.met)) this.rumour(w.map.starts[0]); }
    for (const t of this.towns) {
      for (const r of GOODS) t.flow[r] -= Math.sign(t.flow[r]) * Math.min(Math.abs(t.flow[r]), DEAL.calm); if (t.fair && t.fair.until < now) t.fair = null;
      if (t.sell && t.left.sell === 0 && ![...this.vans.values()].some((v) => v.town === t.id && v.due && v.n > 0)) this.finish(t, false);
      if (!t.met) { if (!t.hall.seen) continue; t.met = true; w.glimpses.push({ x: t.x, z: t.z, r: 10, until: 1e9 }); t.askAt = now + ASK.first + this.rng.range(0, 40); w.events.push({ t: 'town', id: t.id, k: 'met', text: `Найден вольный город ${t.folk.name}` }); }
      if (t.ask && !t.ask.sent && t.ask.until < now) { t.ask = null; t.askAt = now + this.rng.range(ASK.every[0], ASK.every[1]); w.events.push({ t: 'town', id: t.id, k: 'late', text: `${t.folk.name} не дождался помощи и справился сам` }); }
      // просят то, чего не делают сами, и только когда у вас есть на чём везти
      if (!t.ask && t.askAt < now && this.room() + w.units.filter((u) => u.owner === 0 && u.type === 'tradeship').length > 0 && this.towns.filter((q) => q.ask).length < ASK.most) { const l = t.folk.likes.filter((g) => w.buildings.some((b) => b.owner === 0 && b.done && b.type === WARES[g].from)); if (l.length && this.rng.next() < 0.45) { const g = this.rng.pick(l), n = 10 * this.rng.int(2, 3 + Math.min(2, p.age - 1)); t.ask = { res: 'wood', ware: g, n, pay: Math.round((n * WARES[g].price * CRATE.ask) / 10) * 10, until: now + ASK.time, sent: false }; w.events.push({ t: 'town', id: t.id, k: 'ask', text: `${t.folk.name} просит ${WARES[g].what}: ${n} штук` }); continue; } const res = this.rng.next() < 0.5 ? t.folk.needs : this.rng.pick(GOODS.filter((r) => r !== t.folk.makes)), n = 50 * (this.rng.int(3, 5) + (Math.min(p.age, 3) - 1) * 2); t.ask = { res, n, pay: Math.round(n * ASK.pay / 10) * 10, until: now + ASK.time, sent: false }; w.events.push({ t: 'town', id: t.id, k: 'ask', text: `${t.folk.name} просит помощи: ${n} ${OF[res]}` }); }
    }
    if (now > this.fairAt) { this.fairAt = now + this.rng.range(FAIR.every[0], FAIR.every[1]); const l = this.towns.filter((t) => t.met && !t.fair); if (l.length) { const t = this.rng.pick(l), res = this.rng.pick(GOODS.filter((r) => r !== t.folk.makes)); t.fair = { res, until: now + FAIR.time }; w.events.push({ t: 'town', id: t.id, k: 'fair', text: `${t.folk.name}: ${{ wood: 'город строится, за дерево', food: 'неурожай, за еду', stone: 'чинят мостовые, за камень' }[res]} платят в полтора раза больше` }); } }
    // горожане гуляют по своему городу
    for (const u of w.units) if (u.owner === NEUTRAL && u.type === 'worker' && !u.order && this.rng.next() < 0.12) { const t = this.towns[u.camp]; if (t) { const a = this.rng.range(0, 6.28), s = w.nearestFree(t.x + Math.cos(a) * 6, t.z + Math.sin(a) * 6, NEUTRAL); if (s) { w.give(u, { t: 'move', x: s.x, z: s.z }); u.cap = 1.2; } } }
    if (!this.golden && this.towns.length && p.age >= 3 && this.towns.every((t) => t.union)) { this.golden = true; w.conclude(true); }
  }
}
export { OF as GOOD_OF };
