// Места свободной игры: бочонки пива, пещеры, таверны и вольные замки с заданиями. Ими пользуется только человек. Числа правятся здесь.
import { EN } from '../i18n';
import { NodeId, Res, UnitId } from './defs';
import type { BeastId } from './beasts';
import { XP, isChamp } from './heroes';
import { Rng } from './rng';
import { BANDIT, DT, NEUTRAL, ResNode, Unit, WILD, World } from './world';

export type PlaceId = 'keg' | 'cave' | 'inn' | 'keep';
export const PLACES: PlaceId[] = ['keg', 'cave', 'inn', 'keep'];
export const isPlace = (t: NodeId | string): t is PlaceId => (PLACES as string[]).includes(t);
export const PLACE_INFO: Record<PlaceId, { seen: string; text: string }> = {
  keg: { seen: 'Найден бочонок пива! Он вылечит отряд, но бойцы на 10 секунд опьянеют', text: 'Раны заживут сразу, но 10 секунд отряд будет шататься, промахиваться и бить слабее. Пить посреди боя рискованно.' },
  cave: { seen: 'Найдена пещера. Что внутри, снаружи не видно', text: 'Снаружи не видно, кто или что там прячется.' },
  inn: { seen: 'Найдена таверна. Пошлите туда бойца: у хозяев всегда есть работа', text: 'Здесь дают задания и угощают отряд.' },
  keep: { seen: 'Найден вольный замок. Его хозяин ищет помощников', text: 'Хозяин замка щедро платит и отпускает своих воинов на службу.' },
};
/** Пиво: сколько секунд отряд пьян, на сколько клеток вокруг бочонка пьют, во сколько раз он медленнее и слабее, как часто промахивается, сколько ждут отставших. */
export const BEER = { time: 10, near: 5.5, speed: 0.75, atk: 0.6, miss: 0.25, wait: 6 };
/** Пещера: сколько бойцов входит, сколько ждут отставших и осматриваются в темноте, за сколько секунд залечиваются раны у хозяев, добыча. */
export const CAVE = { most: 12, wait: 8, dark: 4, mend: 90, gold: [110, 60], extra: [70, 40], spread: 40 };
/** Угощение в таверне: цена и сколько клеток вокруг. */
export const TREAT = { gold: 40, near: 7 };
/** Задания: сколько их у таверны и замка, пауза между ними, время на задание, награда, сколько держится осада. */
export const QUEST = { inn: 4, keep: 3, pause: 75, time: 300, pay: [90, 25], keepPay: 1.4, siege: { warn: 25, hold: 45 } };

type Pt = { x: number; z: number };
export interface Cave { q: ResNode; kind: 'beast' | 'gang' | 'hoard'; /** Насколько глубока: от этого зависят хозяева и добыча. */ lvl: number; phase: 'closed' | 'gather' | 'dark' | 'fight' | 'done'; foes: Unit[] | null; /** Отряд внутри. На карте его в это время нет. */ in: Unit[]; since: number; left: number; lost: number }
export type QuestId = 'bring' | 'rob' | 'beast' | 'lost' | 'letter' | 'cave' | 'siege';
export interface Quest {
  id: QuestId; host: number; title: string; /** Слова хозяина. */ text: string; /** Что сделать, одной строкой. */ goal: string; pay: { gold: number; res?: [Res, number]; men?: UnitId; worker?: boolean };
  until: number; at?: Pt; res?: Res; n?: number; foes?: Unit[]; man?: Unit; to?: number; cave?: Cave; type?: BeastId; count?: number; /** Осада: когда начнётся и сколько секунд враг стоит у ворот. */ from?: number; held?: number;
}
export interface Host { id: number; q: ResNode; kind: 'inn' | 'keep'; name: string; who: string; met: boolean; done: number; /** Когда появятся новые предложения. */ next: number; offers: Quest[]; quest: Quest | null; last: QuestId | null }
export type PlaceNews = 'drink' | 'enter' | 'reveal' | 'fight' | 'out' | 'loot' | 'fallen' | 'quest' | 'done' | 'fail' | 'note';

const INNS: [string, string][] = [['Таверна «Три гуся»', 'Трактирщица Марфа'], ['Таверна «Пьяный ёж»', 'Трактирщик Ерёма'], ['Таверна «Медный чайник»', 'Трактирщица Глаша']];
const KEEPS: [string, string][] = [['Замок Орлиное Гнездо', 'Рыцарь Велимир'], ['Замок Серый Клык', 'Воевода Всеслава'], ['Замок Тихий Холм', 'Барон Любомир']];
const TITANS: Record<string, [BeastId, string][]> = { summer: [['bear', 'медведь Топтыгин'], ['boar', 'вепрь Секач']], autumn: [['bear', 'медведь Топтыгин'], ['boar', 'вепрь Секач']], winter: [['bear', 'белый медведь Мороз'], ['wolverine', 'росомаха Лютая']], desert: [['wolverine', 'росомаха Песчанка'], ['boar', 'вепрь Рыжий Клык']] };
const PACKS: Record<string, BeastId[]> = { summer: ['wolf', 'bear', 'boar'], autumn: ['wolf', 'boar', 'bear'], winter: ['wolf', 'wolverine', 'bear'], desert: ['wolverine', 'boar', 'wolf'] };
const RES_OF: Record<Res, string> = { wood: 'дерева', food: 'еды', stone: 'камня', gold: 'золота' };
const LEVEL = { novice: 0, easy: 1, normal: 2, hard: 3 };
const many = (n: number, a: string, b: string, c: string) => `${n} ${(EN ? n === 1 : n % 10 === 1 && n % 100 !== 11) ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c}`;
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
/** Во что обходится выпитое: множитель удара. */
export const tipsy = (u: Unit, time: number) => (u.drunk > time ? BEER.atk : 1);

export class Places {
  readonly caves: Cave[] = []; readonly hosts: Host[] = []; /** Хозяин, который сейчас говорит с игроком: мир ждёт ответа. */ talk: Host | null = null; done = 0;
  private rng: Rng; private waits = new Map<number, number>();
  constructor(private w: World) { this.rng = new Rng(w.opt.seed ^ 0x3bee7); this.place(); }

  // ---------- расстановка ----------
  private place() {
    const w = this.w, n = w.n, S = w.map.starts[0], rivals = w.map.starts.slice(1, w.players.length), open = w.wilds(), near = this.reach({ x: S.x + 4, z: S.z }, open), wide = w.map.info.isles ? new Uint8Array(n * n).map((_, c) => (open(c) ? 1 : 0)) : near;
    const away: { x: number; z: number; r: number }[] = [...w.buildings.filter((b) => b.owner !== 0).map((b) => ({ x: b.x, z: b.z, r: b.owner === NEUTRAL ? 8 : 9 })), ...w.sites.map((q) => ({ x: q.x, z: q.z, r: 9 })), ...w.units.filter((u) => u.owner >= BANDIT).map((u) => ({ x: u.x, z: u.z, r: u.owner === WILD ? 8 : 5 }))];
    const big = n > 150 ? 2 : n > 110 ? 1 : 0, plan: PlaceId[] = ['inn', 'cave', 'keep', 'cave', ...(['cave', 'inn', 'cave', 'keep', 'cave'] as PlaceId[]).slice(0, [0, 2, 5][big])], first = new Set<PlaceId>(); for (let i = 0; i < [3, 5, 8][big]; i++) plan.push('keg');
    const kinds: Cave['kind'][] = ['beast', 'gang', 'hoard']; for (let i = 2; i > 0; i--) { const j = this.rng.int(0, i); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; } const put: { x: number; z: number; t: PlaceId }[] = [], names = this.rng.int(0, 2);
    for (const t of plan) {
      const size = t === 'keg' ? 1 : 3, one = !first.has(t); first.add(t); const p = this.find(size, one ? near : wide, S, rivals, t === 'keg' ? 17 : 21, one && t !== 'keep' ? 38 : 999, away, put, t) ?? (one ? this.find(size, wide, S, rivals, 15, 999, away, put, t) : null); if (!p) continue;
      put.push({ ...p, t }); const q = w.addNode(t, p.x, p.z, this.rng.next());
      if (t === 'cave') { const far = Math.min(2, Math.floor(dist(q, S) / (n * 0.3))); this.caves.push({ q, kind: w.quiet ? 'hoard' : kinds[this.caves.length % 3], lvl: far, phase: 'closed', foes: null, in: [], since: 0, left: 0, lost: 0 }); }
      if (t === 'inn' || t === 'keep') { const l = t === 'inn' ? INNS : KEEPS, k = this.hosts.filter((h) => h.kind === t).length, [name, who] = l[(k + names) % l.length]; this.hosts.push({ id: this.hosts.length, q, kind: t, name, who, met: false, done: 0, next: 0, offers: [], quest: null, last: null }); }
    }
  }
  /** Куда можно дойти пешком от этой точки. */
  private reach(from: Pt, open: (c: number) => boolean) { const n = this.w.n, seen = new Uint8Array(n * n), s = this.w.cell(from.x, from.z), q = [s]; seen[s] = 1; while (q.length) { const c = q.pop()!; for (const d of [1, -1, n, -n]) { const e = c + d; if (e >= 0 && e < n * n && !seen[e] && open(e)) { seen[e] = 1; q.push(e); } } } return seen; }
  private find(s: number, ok: Uint8Array, S: Pt, rivals: Pt[], min: number, max: number, away: { x: number; z: number; r: number }[], put: { x: number; z: number; t: PlaceId }[], t: PlaceId): Pt | null {
    const n = this.w.n; for (let soft = 0; soft < 6; soft++) for (let i = 0; i < 300; i++) {
      const p = { x: this.rng.int(5, n - 6 - s), z: this.rng.int(5, n - 9 - s) }, k = 1 - soft * 0.14, d = dist(p, S); if (d < Math.max(12, min * k) || d > max * (1 + soft * 0.2)) continue; if (rivals.some((e) => dist(p, e) < 22 * k || dist(p, e) + 5 + soft * 6 < d) || away.some((e) => dist(p, e) < e.r * k)) continue;
      if (put.some((e) => dist(p, e) < (e.t === t ? n * 0.2 : t === 'keg' || e.t === 'keg' ? 7 : 14) * k)) continue; const pad = s > 1 && soft < 4 ? 2 : 1; let free = true; /* перед входом просторно, чтобы деревья его не закрывали */ const front = soft < 3 ? 5 : pad; for (let j = p.z - pad; free && j < p.z + s + front; j++) for (let q = p.x - pad; q < p.x + s + pad; q++) if (!ok[j * n + q]) { free = false; break; } if (free) return p;
    } return null;
  }
  /** Свободное место в стороне от дома игрока и соперников, куда от хозяина можно дойти. */
  private spot(h: Host, r0: number, r1: number): Pt | null {
    const w = this.w, n = w.n, ok = this.reach(this.door(h.q), (c) => w.canPass(c, 0)), bases = w.buildings.filter((b) => b.owner !== BANDIT);
    for (let i = 0; i < 240; i++) { const a = this.rng.range(0, 6.283), r = this.rng.range(r0, r1 + i * 0.04), x = (h.q.x + Math.cos(a) * r) | 0, z = (h.q.z + Math.sin(a) * r) | 0; if (x < 4 || z < 4 || x > n - 5 || z > n - 5 || !ok[z * n + x] || !w.canPass(z * n + x, NEUTRAL)) continue; const p = { x: x + 0.5, z: z + 0.5 }; if (bases.some((b) => dist(b, p) < 11) || w.units.some((u) => u.owner === WILD && dist(u, p) < 7) || this.hosts.some((o) => dist(o.q, p) < 9)) continue; return p; } return null;
  }
  /** Площадка перед входом. */
  door(q: ResNode): Pt { return { x: q.x, z: q.z + q.size / 2 + 0.6 }; }

  // ---------- справки ----------
  cave(id: number) { return this.caves.find((c) => c.q.id === id); }
  host(id: number) { return this.hosts.find((h) => h.q.id === id); }
  /** Бойцы, которые сейчас в пещерах. */
  inside(): Unit[] { return this.caves.flatMap((c) => c.in); }
  lamps() { return this.hosts.map((h) => ({ at: h.q, r: h.kind === 'inn' ? 5.5 : 6.5 })); }
  /** Сколько у хозяина ещё осталось работы. */
  left(h: Host) { return QUEST[h.kind] - h.done; }
  quests() { return this.hosts.flatMap((h) => (h.quest ? [h.quest] : [])); }
  /** Может ли боец лезть в пещеру. */
  brave(u: Unit) { return !u.def.naval && u.def.cls !== 'siege' && u.type !== 'cart' && (this.w.quiet || this.w.fights(u)); }
  private tell(k: PlaceNews, text: string, p: Pt, more: { q?: ResNode; us?: Unit[] } = {}) { this.w.events.push({ t: 'place', k, text, x: p.x, z: p.z, ...more }); }

  // ---------- бойцы у места ----------
  /** Шаг приказа «зайти». @returns false, когда приказ исполнен или невыполним. */
  visit(u: Unit, id: number): boolean {
    const w = this.w, q = w.get(id); if (!q || q.kind !== 'node' || !isPlace(q.type)) return false;
    if (w.rectDist(u.x, u.z, q) > 1.1) { w.goEntity(u, q, 1); if (w.follow(u) && w.rectDist(u.x, u.z, q) > 1.1) { u.pathKey = ''; if (!u.pathOk || ++u.stuck > 12) return false; } return true; }
    u.act = 'idle';
    if (q.type === 'keg') { const from = this.waits.get(id) ?? w.time; this.waits.set(id, from); if (w.time - from < BEER.wait && w.units.some((o) => o !== u && o.order?.t === 'visit' && o.order.id === id && dist(o, q) > BEER.near - 1 && dist(o, q) < 16)) return true; this.waits.delete(id); this.drink(q); return false; }
    if (q.type === 'cave') return this.enter(u, this.cave(id)!); this.arrive(u, this.host(id)!); return false;
  }
  private drink(q: ResNode) { const us = this.treatAll(q, BEER.near); this.w.removeNode(q); this.w.events.push({ t: 'fell', n: q }); this.tell('drink', `Отряд выпил пива: раны зажили, но ${BEER.time} секунд бойцы шатаются`, q, { us }); }
  private treatAll(p: Pt, r: number) { const w = this.w, us = w.units.filter((u) => u.owner === 0 && !u.def.naval && u.def.cls !== 'siege' && u.type !== 'cart' && dist(u, p) <= r); for (const u of us) { u.hp = u.maxHp; u.burn = 0; u.drunk = w.time + BEER.time; } return us; }
  whyNotTreat(h: Host): string | null { const w = this.w; return !w.canAfford(0, { gold: TREAT.gold }) ? 'Не хватает золота' : !w.units.some((u) => u.owner === 0 && !u.def.naval && dist(u, h.q) <= TREAT.near) ? 'Рядом с таверной нет ваших бойцов' : null; }
  treat(h: Host): string | null { const why = this.whyNotTreat(h); if (why) return why; this.w.spendOn(0, { gold: TREAT.gold }); const us = this.treatAll(h.q, TREAT.near); this.tell('drink', `${h.who}: «За ваше здоровье!» Раны зажили, но ${BEER.time} секунд отряд нетрезв`, h.q, { us }); return null; }

  // ---------- пещеры ----------
  private enter(u: Unit, c: Cave): boolean {
    const w = this.w; if (c.phase === 'done') return false; if (!this.brave(u)) { return false; } if (c.in.length >= CAVE.most) return false;
    if (!c.in.length) { c.phase = 'gather'; c.since = w.time; if (!c.foes) this.settle(c); else { const k = Math.min(1, (w.time - c.left) / CAVE.mend); for (const f of c.foes) f.hp += (f.maxHp - f.hp) * k; } }
    u.order = null; u.queue = []; u.path = null; u.pathKey = ''; u.waiting = false; u.target = 0; u.swing = -1; w.leave(u); u.cd = this.rng.range(0, 0.8); u.x = u.px = c.q.x; u.z = u.pz = c.q.z; c.in.push(u); w.recount(); this.tell('enter', '', c.q, { q: c.q, us: [u] }); return true;
  }
  /** Кто живёт в пещере: решается, когда туда вошли впервые. */
  private settle(c: Cave) {
    const w = this.w, d = LEVEL[w.opt.difficulty], out: UnitId[] = []; c.foes = []; if (c.kind === 'hoard') return;
    if (c.kind === 'gang') for (let i = 0; i < 2 + d + c.lvl; i++) out.push('bandit'); else { const t = PACKS[w.map.info.biome][(c.lvl + this.rng.int(0, 1)) % 3], n = t === 'wolf' ? 3 + c.lvl + Math.min(d, 2) : t === 'bear' ? 1 + (c.lvl + d > 3 ? 1 : 0) : 2 + (c.lvl + d > 2 ? 1 : 0); for (let i = 0; i < n; i++) out.push(t); }
    for (const t of out) { const u = w.addUnit(t, t === 'bandit' ? BANDIT : WILD, c.q.x, c.q.z); w.leave(u); u.cd = this.rng.range(0.4, 1.4); c.foes.push(u); }
  }
  /** Скольких врагов отряд видит внутри: пока глаза не привыкли к темноте, никого. */
  seen(c: Cave) { return c.phase === 'fight' ? c.foes!.filter((f) => f.hp > 0) : null; }
  private name(c: Cave) { const f = c.foes!.filter((u) => u.hp > 0), t = f[0].type; return t === 'bandit' ? many(f.length, 'разбойник', 'разбойника', 'разбойников') : t === 'wolf' ? many(f.length, 'волк', 'волка', 'волков') : t === 'bear' ? many(f.length, 'медведь', 'медведя', 'медведей') : t === 'boar' ? many(f.length, 'кабан', 'кабана', 'кабанов') : many(f.length, 'росомаха', 'росомахи', 'росомах'); }
  private explore(c: Cave) {
    const w = this.w; if (!c.in.length) return;
    if (c.phase === 'gather') { if (w.time - c.since > CAVE.wait || c.in.length >= CAVE.most || !w.units.some((u) => u.order?.t === 'visit' && u.order.id === c.q.id && dist(u, c.q) < 18)) { c.phase = 'dark'; c.since = w.time; } return; }
    if (c.phase === 'dark') { if (w.time - c.since < CAVE.dark) return; if (!c.foes!.some((f) => f.hp > 0)) { this.clear(c); return; } c.phase = 'fight'; this.tell('reveal', `В пещере ${this.name(c)}! Нажмите на пещеру, чтобы следить за боем или отступить`, c.q, { q: c.q }); return; }
    if (c.phase !== 'fight') return; const foes = c.foes!.filter((f) => f.hp > 0);
    for (const u of [...c.in]) this.blow(u, foes, c); for (const f of foes) if (f.hp > 0) this.blow(f, c.in, c);
    if (!c.in.length) { c.phase = 'closed'; c.left = w.time; this.tell('fallen', 'Отряд погиб в пещере. Хозяева ещё там, но ранены', c.q, { q: c.q }); } else if (!c.foes!.some((f) => f.hp > 0)) this.clear(c);
  }
  /** Удар в тесноте: впереди пехота, за ней стрелки. */
  private blow(u: Unit, list: Unit[], c: Cave, free = false) {
    if (!free && (u.cd -= DT) > 0) return; const w = this.w, alive = list.filter((t) => t.hp > 0); if (!alive.length) return; if (!free) u.cd = w.reload(u); const melee = alive.filter((t) => !t.def.projectile), t = this.rng.pick((u.def.projectile || !melee.length ? alive : melee).slice(0, 4));
    if (u.drunk > w.time && this.rng.next() < BEER.miss) return; const far = !!u.def.projectile; t.hp -= Math.max(1, w.atkOf(u) * tipsy(u, w.time) + (u.def.bonus?.[t.def.cls] ?? 0) - w.armorOf(t, far)); t.hurtAt = w.time; if (this.rng.next() < 0.5) w.events.push({ t: 'hit', x: c.q.x, z: c.q.z, metal: t.def.armor > 0 });
    if (t.hp > 0) return; t.hp = 0; t.dead = true; const p = w.players[0];
    if (t.owner === 0) { c.in.splice(c.in.indexOf(t), 1); c.lost++; p.stats.lost++; w.recount(); w.events.push({ t: 'death', u: t }); } else { p.stats.killed++; if (c.in.some((o) => isChamp(o.type))) w.gainXp(0, XP.foe * Math.max(1, t.def.pop)); }
  }
  /** Вывести отряд. Если внутри ещё дерутся, враги успевают ударить в спину. */
  retreat(c: Cave) { if (!c.in.length || c.phase === 'done') return; if (c.phase === 'fight') for (const f of c.foes!) if (f.hp > 0) this.blow(f, c.in, c, true); c.phase = 'closed'; c.left = this.w.time; const us = this.out(c); this.tell('out', us.length ? 'Отряд вышел из пещеры' : 'Из пещеры никто не вернулся', c.q, { q: c.q, us }); }
  private out(c: Cave): Unit[] {
    const w = this.w, d = this.door(c.q), us = c.in; c.in = []; us.forEach((u, i) => { const p = w.nearestFree(d.x + Math.cos(i * 2.4) * Math.sqrt(i) * 0.6, d.z + 0.6 + Math.abs(Math.sin(i * 2.4)) * Math.sqrt(i) * 0.6, 0) ?? d; u.dead = false; u.x = u.px = u.lastX = p.x; u.z = u.pz = u.lastZ = p.z; u.homeX = p.x; u.homeZ = p.z; u.dir = 0; u.stuck = 0; w.units.push(u); w.byId.set(u.id, u); }); w.recount(); return us;
  }
  private clear(c: Cave) {
    const w = this.w, p = w.players[0], fought = c.foes!.length > 0; c.phase = 'done'; c.q.amount = 0; const gold = Math.round((CAVE.gold[0] + CAVE.gold[1] * c.lvl + this.rng.range(0, CAVE.spread)) / 10) * 10, r: Res = c.kind === 'beast' ? 'food' : this.rng.pick(['wood', 'stone', 'food'] as const), n = Math.round((CAVE.extra[0] + CAVE.extra[1] * c.lvl + this.rng.range(0, CAVE.spread)) / 10) * 10;
    p.res.gold += gold; p.earned += gold; p.res[r] += n; w.gainXp(0, XP.site); const us = this.out(c); this.tell('loot', `${fought ? 'Пещера ваша!' : 'В пещере никого, зато нашлись сокровища!'} +${gold} золота, +${n} ${RES_OF[r]}`, c.q, { q: c.q, us });
  }

  // ---------- таверны и замки ----------
  private arrive(u: Unit, h: Host) {
    const w = this.w, d = this.door(h.q); h.met = true; /* говорит первый, остальные просто подходят: иначе окно открывалось бы снова для каждого */ w.orderMove(w.units.filter((o) => o !== u && o.order?.t === 'visit' && o.order.id === h.q.id), d.x, d.z + 1.5);
    for (const o of this.hosts) if (o.quest?.id === 'letter' && o.quest.to === h.id) { this.finish(o, `${h.who} читает письмо и благодарит гонца.`); return; }
    if (h.quest) { if (h.quest.id === 'bring' && this.deliver(h)) return; this.tell('note', h.quest.id === 'bring' ? `${h.who}: «Пока мало. ${h.quest.goal}»` : `${h.who}: «Жду вестей! ${h.quest.goal}»`, h.q); return; }
    const why = this.whyNotTalk(h); if (why) { this.tell('note', why, h.q); return; } this.offer(h); if (h.offers.length) this.talk = h; else this.tell('note', `${h.who}: «Сейчас работы нет, загляните позже»`, h.q);
  }
  whyNotTalk(h: Host): string | null { return !h.met ? 'Сначала пошлите сюда бойца' : h.quest ? 'Задание уже взято' : this.left(h) <= 0 ? 'Все задания здесь выполнены' : h.next > this.w.time ? `Новая работа появится через ${Math.ceil(h.next - this.w.time)} с` : null; }
  /** Открыть разговор ещё раз: после первого знакомства посылать бойца не нужно. */
  ask(h: Host): string | null { const why = this.whyNotTalk(h); if (why) return why; this.offer(h); if (!h.offers.length) return 'Сейчас работы нет'; this.talk = h; return null; }
  private offer(h: Host) {
    if (h.offers.length) { /* пещеру могли разведать, пока игрок думал */ h.offers = h.offers.filter((q) => !q.cave || q.cave.phase !== 'done'); if (h.offers.length) return; } const all: QuestId[] = this.w.quiet ? ['bring', 'lost', 'letter', 'cave'] : h.kind === 'keep' ? ['siege', 'rob', 'beast', 'letter', 'bring'] : ['bring', 'rob', 'beast', 'lost', 'letter', 'cave'];
    const l = all.filter((k) => k !== h.last); for (let i = l.length - 1; i > 0; i--) { const j = this.rng.int(0, i); [l[i], l[j]] = [l[j], l[i]]; } for (const k of l) { if (h.offers.length > 1) break; const q = this.make(h, k); if (q) h.offers.push(q); }
  }
  private make(h: Host, id: QuestId): Quest | null {
    const w = this.w, k = h.done, gold = Math.round(((QUEST.pay[0] + QUEST.pay[1] * k) * (h.kind === 'keep' ? QUEST.keepPay : 1)) / 5) * 5, base = { id, host: h.id, until: 0, pay: { gold } as Quest['pay'] }, d = LEVEL[w.opt.difficulty], keep = h.kind === 'keep' && !w.quiet; if (keep && id !== 'letter' && id !== 'bring') base.pay.men = w.players[0].age > 1 ? 'swordsman' : 'spearman';
    if (id === 'bring') { const r = this.rng.pick(['food', 'wood', 'stone'] as const), n = r === 'stone' ? 180 + k * 40 : 320 + k * 60; return { ...base, title: `Пустая кладовая`, text: r === 'food' ? 'Гостей полно, а кормить нечем. Выручите припасами, заплачу щедро.' : r === 'wood' ? 'Крыша течёт, а дров на зиму ни полена. Привезите дерева, в долгу не останусь.' : 'Стена того и гляди рухнет. Нужен хороший камень.', goal: `Соберите ${n} ${RES_OF[r]} и пошлите сюда любого бойца`, res: r, n, pay: { ...base.pay, gold: gold + 90 } }; }
    if (id === 'rob') { const n = 2 + d + Math.min(2, k); return { ...base, title: 'Разбойники на дороге', text: 'Шайка засела неподалёку и грабит всех, кто идёт мимо. Разгоните их!', goal: `Разгромите шайку: ${many(n, 'разбойник', 'разбойника', 'разбойников')}`, count: n }; }
    if (id === 'beast') { const [type, name] = this.rng.pick(TITANS[w.map.info.biome]); return { ...base, title: 'Страшный зверь', text: `В округе объявился ${name}. Люди боятся выйти за порог.`.replace('объявился рос', 'объявилась рос'), goal: `Одолейте зверя: ${name}`, type, pay: { ...base.pay, gold: gold + 30, res: ['food', 100] } }; }
    if (id === 'lost') return { ...base, title: 'Пропавший ученик', text: 'Мой ученик ушёл за хворостом и не вернулся. Найдите, и пусть остаётся у вас: руки у него золотые.', goal: 'Найдите ученика: он где-то у отметки на карте', pay: { gold: Math.round(gold * 0.14) * 5, worker: true } };
    if (id === 'letter') { const to = this.hosts.filter((o) => o !== h && this.near(h, o)); if (!to.length) return null; const o = this.rng.pick(to); return { ...base, title: 'Срочное письмо', text: `Нужен быстрый гонец, а мои люди заняты. Письмо ждут вот здесь: ${o.name}.`, goal: `Пошлите любого бойца: ${o.name}`, to: o.id, pay: { gold: gold + 20 } }; }
    if (id === 'cave') { const c = this.caves.filter((e) => e.phase === 'closed' && this.near(h, { q: e.q })).sort((a, b) => dist(a.q, h.q) - dist(b.q, h.q))[0]; if (!c) return null; return { ...base, title: 'Тайна пещеры', text: 'Из пещеры по ночам слышны странные звуки. Узнайте, что там, а всё найденное оставьте себе.', goal: 'Разведайте пещеру до конца', cave: c }; }
    const n = 3 + d + k; return { ...base, title: 'Замок в осаде', text: `Лазутчики донесли: на замок идут разбойники, ${n} человек. Одним нам ворота не удержать. Приведите войско!`, goal: `Защитите замок: не дайте врагу простоять у ворот ${QUEST.siege.hold} секунд`, count: n, pay: { ...base.pay, gold: gold + 50 } };
  }
  /** Можно ли дойти от одного места до другого пешком. На архипелаге между островами письма возят корабли, поэтому такое не предлагаем. */
  private near(a: { q: ResNode }, b: { q: ResNode }) { const w = this.w, l = (q: ResNode) => { const d = this.door(q); return w.land[w.cell(d.x, d.z)]; }; return l(a.q) === l(b.q); }
  /** Игрок взялся за дело. */
  accept(h: Host, i: number): boolean {
    const w = this.w, q = h.offers[i]; this.talk = null; if (!q || h.quest) return false; let at: Pt | null = null;
    if (q.id === 'rob' || q.id === 'beast' || q.id === 'lost' || q.id === 'siege') { at = this.spot(h, q.id === 'siege' ? 17 : 15, q.id === 'siege' ? 21 : 24); if (!at) { h.offers.splice(i, 1); this.tell('note', `${h.who}: «Ложная тревога, помощь уже не нужна»`, h.q); return false; } }
    h.offers = []; h.quest = q; h.last = q.id; q.until = w.time + QUEST.time; if (at) q.at = at;
    if (q.id === 'rob') q.foes = this.gang(at!, q.count!); else if (q.id === 'beast') { q.foes = w.addDen(q.type!, at!.x, at!.z, 1); for (const u of q.foes) { u.maxHp = Math.round(u.maxHp * (u.type === 'bear' ? 1.4 : 1.9)); u.hp = u.maxHp; } }
    else if (q.id === 'lost') { const u = w.addUnit('worker', NEUTRAL, at!.x, at!.z); u.hold = true; q.man = u; q.at = { x: at!.x + this.rng.range(-3, 3), z: at!.z + this.rng.range(-3, 3) }; } else if (q.id === 'siege') { q.from = w.time + QUEST.siege.warn; q.held = 0; } else if (q.id === 'letter') q.at = { x: this.hosts[q.to!].q.x, z: this.hosts[q.to!].q.z }; else if (q.id === 'cave') q.at = { x: q.cave!.q.x, z: q.cave!.q.z };
    if (q.at && q.id !== 'lost' && q.id !== 'siege') w.glimpses.push({ x: q.at.x, z: q.at.z, r: 5, until: w.time + 8 }); if (q.id === 'bring' && this.deliver(h)) return true; this.tell('quest', `${q.title}. ${q.goal}`, q.id === 'siege' ? h.q : q.at ?? h.q); return true;
  }
  later() { this.talk = null; }
  /** Отказаться от взятого. */
  drop(h: Host) { if (h.quest) this.fail(h, 'Задание отменено'); }
  private gang(p: Pt, n: number): Unit[] { const w = this.w, out: Unit[] = [], camp = -1 - ((w.time * 20) | 0); for (let i = 0; i < n; i++) { const a = i * 2.4, s = w.nearestFree(p.x + Math.cos(a) * Math.sqrt(i) * 0.9, p.z + Math.sin(a) * Math.sqrt(i) * 0.9, BANDIT); if (!s) continue; const u = w.addUnit('bandit', BANDIT, s.x, s.z); u.camp = camp; out.push(u); } return out; }
  private deliver(h: Host): boolean { const q = h.quest!; if (!this.w.spendOn(0, { [q.res!]: q.n! })) return false; this.finish(h, `${h.who}: «Вот спасибо!»`); return true; }
  private finish(h: Host, text: string) {
    const w = this.w, q = h.quest!, p = w.players[0], at = this.door(h.q), got = [`+${q.pay.gold} золота`]; h.quest = null; h.done++; this.done++; h.next = w.time + QUEST.pause; p.res.gold += q.pay.gold; p.earned += q.pay.gold; if (q.pay.res) { p.res[q.pay.res[0]] += q.pay.res[1]; got.push(`+${q.pay.res[1]} ${RES_OF[q.pay.res[0]]}`); }
    if (q.pay.men) { let k = 0; for (let i = 0; i < 2 && p.pop + 1 <= p.popCap; i++) { const s = w.nearestFree(at.x + i, at.z + 1, 0); if (s) { w.addUnit(q.pay.men, 0, s.x, s.z); w.recount(); k++; } } if (k) got.push(`${k === 1 ? 'воин' : 'два воина'} к вам на службу`); else { p.res.gold += 60; p.earned += 60; got[0] = `+${q.pay.gold + 60} золота`; } }
    w.gainXp(0, XP.site); this.tell('done', `${text} Задание выполнено: ${got.join(', ')}`, h.q);
  }
  private fail(h: Host, text: string) { const q = h.quest!, w = this.w; h.quest = null; h.next = w.time + QUEST.pause; /* кого не видно, тот ушёл */ for (const u of [...(q.foes ?? []), ...(q.man ? [q.man] : [])]) if (!u.dead && u.owner !== 0 && (q.id === 'siege' || !w.isVisible(u.x, u.z))) w.leave(u); this.tell('fail', `${text}: ${q.title.toLowerCase()}`, h.q); }
  private follow(h: Host) {
    const w = this.w, q = h.quest!; if (q.id === 'rob' || q.id === 'beast') { if (q.foes!.every((u) => u.dead || u.owner === 0)) { this.finish(h, q.id === 'rob' ? 'Шайка разбита!' : q.foes!.some((u) => u.owner === 0 && !u.dead) ? 'Зверь приручён!' : 'Зверь повержен!'); return; } }
    else if (q.id === 'cave') { if (q.cave!.phase === 'done') { this.finish(h, 'Тайна пещеры раскрыта!'); return; } }
    else if (q.id === 'lost') { const m = q.man!; if (m.dead) { this.fail(h, 'Не удалось'); return; } if (w.units.some((u) => u.owner === 0 && !u.def.naval && dist(u, m) < 3.2)) { const p = w.players[0]; if (p.pop + 1 <= p.popCap) { m.owner = 0; m.hold = false; w.recount(); this.finish(h, 'Ученик нашёлся и остаётся работать у вас!'); } else { w.leave(m); q.pay.gold += 40; this.finish(h, 'Ученик нашёлся и вернулся домой: у вас негде жить.'); } return; } }
    else if (q.id === 'siege') {
      if (!q.foes) { if (w.time < q.from!) return; q.foes = this.gang(q.at!, q.count!); const d = this.door(h.q); w.orderMove(q.foes, d.x, d.z + 1, true); q.until = w.time + 150; this.tell('fight', 'Разбойники идут на замок! Встречайте их у ворот', h.q); return; }
      if (q.foes.every((u) => u.dead)) { this.finish(h, 'Осада снята!'); return; } if (q.foes.some((u) => !u.dead && dist(u, h.q) < 5)) q.held! += 0.5; if (q.held! >= QUEST.siege.hold) { this.fail(h, 'Ворота не удержали'); return; }
    }
    if (w.time > q.until) this.fail(h, 'Время вышло');
  }

  update() { const p = this.w.players[0]; if (p.defeated) return; for (const c of this.caves) this.explore(c); if (this.w.tickNo % 10 === 0) for (const h of this.hosts) if (h.quest) this.follow(h); }
}
/** Награда словами. */
export function payText(p: Quest['pay']): string { return [`${p.gold} золота`, p.res && `${p.res[1]} ${RES_OF[p.res[0]]}`, p.men && 'два воина', p.worker && 'новый крестьянин'].filter(Boolean).join(', '); }
