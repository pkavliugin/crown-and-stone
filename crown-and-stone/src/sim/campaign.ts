// Кампания: сценарии миссий и их ход. Здесь только правила, графика и окна лежат в ui/campaign.ts.
import type { BuildingId, Difficulty, Res, UnitId } from './defs';
import { UNITS } from './defs';
import type { Building, Unit, World } from './world';
import { BANDIT } from './world';

export type Who = 'ostromir' | 'rogvold' | 'zhdan' | 'elder';
export interface Line { who: Who; text: string; at?: { x: number; z: number } }
export interface Goal {
  id: string; text: string; touch?: string; optional?: boolean; state: 'open' | 'done' | 'fail';
  have?: number; need?: number;
  /** Сколько секунд осталось. */
  left?: number;
  /** Условие «не допустить»: засчитывается в момент победы. */
  keep?: boolean;
}
export interface Choice { who: Who; title: string; text: string; options: { label: string; note: string }[] }
export type Flags = Record<string, boolean>;
export interface MissionStart { id: string; /** Звёзды за прошлую миссию. */ stars: number; flags: Flags }
export interface MissionDef {
  id: string; n: number; act: string; title: string; place: string; map: string; seed: number; opponents: number; minutes: number;
  from: Who; letter: string[]; goals: string[]; bonus: string; third: string; win: string;
  /** Что игроку разрешено строить, обучать и изучать. */
  allow: string[];
  script: (m: Mission) => Script;
}
interface Script { update(): void; third(): boolean; choose?(i: number): void }

const FORCE: Record<Difficulty, number> = { novice: 0.4, easy: 0.65, normal: 1, hard: 1.4 };
const BASE = ['castle', 'house', 'lumbermill', 'mine', 'windmill', 'farm', 'barracks', 'worker', 'spearman'];
const HUNT = [...BASE, 'archery', 'archer', 'saws', 'picks', 'plough'];
const WAR = [...HUNT, 'tower', 'wall', 'gate'];

/** Ход одной миссии. Мир вызывает update() дважды в секунду игрового времени. */
export class Mission {
  readonly def: MissionDef; goals: Goal[] = []; choice: Choice | null = null; flags: Flags; stars = 0; bonusOk = false; thirdOk = false; reason = '';
  private script: Script; private allow: Set<string>; private raiders = new Set<number>();
  constructor(readonly w: World, readonly start: MissionStart) {
    this.def = MISSIONS.find((m) => m.id === start.id)!; this.flags = { ...start.flags }; this.allow = new Set(this.def.allow);
    this.script = this.def.script(this); const r = w.players[0].res, k = start.stars; r.wood += k * 60; r.food += k * 60; r.stone += k * 30; r.gold += k * 30;
  }
  allowed(id: string) { return this.allow.has(id); }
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
  /** Отправить отряд на замок игрока, при желании через точку. */
  raid(us: Unit[], via?: { x: number; z: number }) { const c = this.w.castle(0); if (!c) return; if (via) this.w.orderMove(us, via.x, via.z, true); this.w.orderMove(us, c.x, c.z + 4, true, !!via); for (const u of us) this.raiders.add(u.id); }
  raidersLeft() { return this.raiders.size; }
  /** Нападающие, потерявшие цель, снова идут к замку. */
  private drive() { const lazy: Unit[] = []; for (const id of this.raiders) { const u = this.w.unit(id); if (!u) this.raiders.delete(id); else if (!u.order && !u.target) lazy.push(u); } const c = this.w.castle(0); if (lazy.length && c) for (const u of lazy) this.w.orderMove([u], c.x + this.w.rng.range(-7, 7), c.z + this.w.rng.range(-7, 7), true); }
  /** Броды: где русло на всю ширину проходимо посуху. */
  fords(): { x: number; z: number; name: string }[] {
    const { n, terrain, height } = this.w.map, c = n / 2; return ([['Северный', 0.18], ['Средний', 0.5], ['Южный', 0.82]] as const).map(([name, k]) => {
      const z0 = Math.round(n * k); let sum = 0, rows = 0; for (let z = z0 - 8; z <= z0 + 8; z++) { let dry = true; for (let x = c - 26; x < c + 26; x++) if (terrain[z * n + x] === 1) dry = false; if (dry) { sum += z; rows++; } }
      const z = rows ? Math.round(sum / rows) : z0; let x = c, low = 1e9; for (let i = c - 20; i <= c + 20; i++) { const h = height[z * (n + 1) + i]; if (h < low) { low = h; x = i; } } return { x: x + 0.5, z: z + 0.5, name };
    });
  }
  /** Уже обжитая деревня: дома, лесопилка и лишние крестьяне. */
  settle(workers: number, houses: number, extra: BuildingId[]) {
    const c = this.w.castle(0)!; for (let i = 0; i < houses; i++) this.put('house', 0, c.x - 4 + i * 4, c.z - 8, 0);
    for (const id of extra) { const res = id === 'lumbermill' ? 'wood' : id === 'mine' ? 'gold' : id === 'windmill' ? 'food' : null; const q = res && this.w.nodes.filter((o) => (res === 'wood' ? o.type === 'tree' : res === 'gold' ? o.type === 'gold' : o.type === 'berries')).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[res === 'wood' ? 12 : 1]; if (q) this.put(id, 0, q.x - 1, q.z - 1, 1); else this.put(id, 0, c.x + 7, c.z - 1, 0); }
    const have = this.units((u) => u.type === 'worker').length; this.squad(0, Array(Math.max(0, workers - have)).fill('worker'), c.x + 1, c.z + 5); this.w.recount();
  }
}

const many = (id: UnitId, k: number): UnitId[] => Array(Math.max(0, Math.round(k))).fill(id);

// ---------- Миссия 1 ----------
function ashes(m: Mission): Script {
  const w = m.w, c = w.castle(0)!; c.hp = c.maxHp * 0.45; c.def = { ...c.def, arrows: 1 }; /* в сгоревшем замке почти нет стрелков */
  for (const [x, z] of [[-9, -3], [-6, 7], [8, -7], [9, 3]]) { const b = m.put('house', BANDIT, c.x + x, c.z + z); if (b) { b.seen = true; w.removeBuilding(b); w.events.push({ t: 'collapse', b }); } } /* пепелища домов */
  const known = new Set<number>(); let step = 0, raidAt = 0, raid = false;
  m.say('ostromir', 'Крепитесь. Набег пережили шестеро крестьян и этот обгорелый замок. С них и начнём.');
  m.say('ostromir', 'Первым делом займите людей: пусть рубят лес и собирают ягоды.');
  m.goal('work', 'Займите работой пять крестьян: выделите их и нажмите правой кнопкой на лес или ягоды', { need: 5, touch: 'Займите работой пять крестьян: коснитесь крестьянина дважды, потом леса или ягод' });
  m.goal('people', 'Сберегите всех крестьян', { optional: true, keep: true });
  return {
    update() {
      const workers = m.units((u) => u.type === 'worker'); for (const id of known) if (!w.unit(id)) m.fail('people'); for (const u of workers) known.add(u.id);
      if (!workers.length && w.players[0].res.food < 50) { m.lose('Крестьян не осталось, и поднимать деревню некому.'); return; }
      m.count('work', workers.filter((u) => u.order?.t === 'gather' || u.order?.t === 'return').length); m.count('hands', workers.length); m.count('house', m.mine('house')); m.count('mill', m.mine('lumbermill')); m.count('barracks', m.mine('barracks')); m.count('spears', m.units((u) => u.type === 'spearman').length);
      if (step === 0 && m.isDone('work')) {
        step = 1; m.give({ food: 100, wood: 100 }); m.say('ostromir', 'Хорошо. Теперь нужны руки и крыша над головой. Новых крестьян зовут в замке, а жить им где-то надо.');
        m.goal('hands', 'Обучите в замке крестьян, всего десять', { need: 10 }); m.goal('house', 'Постройте два дома', { need: 2 }); m.goal('mill', 'Поставьте лесопилку у леса');
      }
      if (step === 1 && m.isDone('hands') && m.isDone('house') && m.isDone('mill')) {
        step = 2; m.give({ wood: 150, food: 100 }); m.say('ostromir', 'Деревня ожила. Но дым из труб видно издалека, а те, кто жёг Брод, далеко не ушли. Нужны копья.');
        m.goal('barracks', 'Постройте казарму (вкладка «Война»)'); m.goal('spears', 'Обучите пять копейщиков', { need: 5 });
      }
      if (step === 2 && m.isDone('barracks') && m.isDone('spears')) { step = 3; raidAt = w.time + 40; m.goal('raid', 'Приготовьтесь: разбойники идут с севера', { left: 40 }); m.say('ostromir', 'Дозорный бежит с северного поля: разбойники возвращаются! Ставьте копейщиков перед деревней.', { x: c.x + 6, z: c.z - 20 }); }
      if (step !== 3) return; const g = m.get('raid')!;
      if (!raid) { g.left = Math.max(0, raidAt - w.time); if (g.left > 0) return; raid = true; g.left = undefined; g.text = 'Отбейте набег'; g.need = Math.max(4, Math.round(8 * m.force)); m.raid(m.squad(BANDIT, many('bandit', g.need), c.x + 8, c.z - 36)); return; }
      if (m.count('raid', g.need! - m.raidersLeft())) m.win();
    },
    third: () => w.time <= 12 * 60,
  };
}

// ---------- Миссия 2 ----------
function brotherhood(m: Mission): Script {
  const w = m.w, c = w.castle(0)!; m.settle(9, 2, ['lumbermill', 'barracks']); m.squad(0, many('spearman', 6), c.x + 7, c.z + 5); w.players[0].res.gold += 100;
  const lairs = [{ x: 45, z: 44, n: 4 }, { x: 31, z: 29, n: 5 }, { x: 77, z: 75, n: 7 }].map((q) => {
    const b = w.addBuilding('camp', BANDIT, q.x, q.z, true), us = m.squad(BANDIT, many('bandit', Math.max(3, q.n * m.force)), b.x + 2.5, b.z + 2.5); us.forEach((u) => (u.camp = b.id)); return { b, us, found: false, razed: false };
  });
  const chief = lairs[2].us[0]; chief.def = { ...UNITS.bandit, name: 'Атаман Ждан', desc: 'Глава лесного братства.', atk: 15, armor: 2 }; chief.hp = chief.maxHp = Math.round(320 * m.force);
  const chests = w.nodes.filter((q) => q.type === 'chest').length; let nextRaid = 270, asked = false;
  m.goal('lairs', 'Разрушьте три лагеря разбойников', { need: 3, have: 0 }); m.goal('chests', 'Найдите четыре сундука', { need: 4, have: 0, optional: true });
  m.say('ostromir', 'Разбойники увели наших людей в леса. Где их логова, никто не знает. Пошлите отряд в туман, смотрите в оба.');
  m.say('elder', 'Охотники видели дым к северо-востоку от деревни. Начните оттуда.', { x: 46, z: 45 });
  return {
    update() {
      m.count('chests', chests - w.nodes.filter((q) => q.type === 'chest').length);
      lairs.forEach((l, i) => {
        if (!l.found && w.isVisible(l.b.x, l.b.z)) { l.found = true; if (!l.razed) m.say('ostromir', i === 2 ? 'Вот оно, главное логово. Тот здоровяк у костра и есть Ждан.' : 'Лагерь! Перебейте охрану и сожгите его.', { x: l.b.x, z: l.b.z }); }
        if (l.razed || !l.b.dead) return; l.razed = true;
        if (i < 2) { m.squad(0, many(i ? 'archer' : 'spearman', 3), l.b.x, l.b.z); w.recount(); m.say('elder', i ? 'Трое охотников были в плену. Стреляют метко, и луки им уже нашли.' : 'Пленники свободны! Трое взяли копья и просятся в ваш отряд.', { x: l.b.x, z: l.b.z }); if (!lairs[2].razed) m.say('elder', i ? 'Слышали от охраны: атаман сидит за рекой, на востоке. Пройти можно только бродом.' : 'Второе логово, говорят, на севере, у самых скал.', i ? { x: 78, z: 76 } : { x: 32, z: 30 }); }
      });
      const razed = lairs.filter((l) => l.razed).length; m.count('lairs', razed);
      if (razed === 3 && !w.unit(chief.id)) {
        if (!asked) { asked = true; m.ask({ who: 'zhdan', title: 'Суд над атаманом', text: 'Раненого Ждана привели в верёвках. В его шатре лежит кошель с красной печатью. «Баронское серебро, — говорит он. — Рогволд платил, чтобы Брод сгорел. Я был егерем короля, а стал его псом. Решайте».', options: [{ label: 'Пощадить', note: 'Ждан даст клятву и приведёт лучников, когда придёт беда.' }, { label: 'Казнить', note: 'Народ увидит правосудие, а казна братства достанется вам: 300 золота в следующей миссии.' }] }); } return;
      }
      if (razed === 3 && !m.get('chief')) m.goal('chief', 'Схватите атамана Ждана');
      if (w.time > nextRaid && razed < 3) { nextRaid = w.time + 210; const l = lairs.filter((q) => !q.razed)[0]; m.raid(m.squad(BANDIT, many('bandit', Math.max(2, 3 * m.force + razed)), l.b.x + 1.5, l.b.z + 4.5)); m.say('ostromir', 'Разбойники вышли из леса и идут на деревню. Не оставляйте её без охраны.', { x: l.b.x, z: l.b.z }); }
    },
    choose(i) { m.flags.spared = i === 0; m.done('chief'); m.win(); },
    third: () => w.time <= 18 * 60,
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
  let i = 0, help = false, engine = false; const g = m.goal('hold', 'Готовьтесь: войско Рогволда подойдёт через', { left: PREP }); m.goal('fords', 'Не отдайте врагу ни одного брода', { optional: true, keep: true, have: 3, need: 3 });
  m.say('ostromir', 'Рогволд понял, что вы нашли его серебро. Он ведёт войско. Река нас прикроет, но на ней три брода.', { x: E.x, z: E.z });
  m.say('ostromir', 'У нас пять минут. Стены перекроют брод, башни удержат его, а лучники за стеной стоят троих.'); m.say('rogvold', 'Каменный Брод! Откройте ворота, и я оставлю вам крыши. Нет? Тогда не оставлю и крыш.');
  return {
    update() {
      const t = w.time - PREP; if (t < 0) { g.left = -t; return; } if (g.text.startsWith('Гот')) g.text = 'Продержитесь до подхода королевской дружины'; g.left = Math.max(0, SIEGE - t);
      while (i < waves.length && t >= waves[i].at) { const v = waves[i++]; v.f.forEach((f, j) => { m.raid(m.squad(1, v.us, w.n - 9, f.z), f); if (!j && v.say) m.say('ostromir', v.say, f); else w.events.push({ t: 'attacked', x: f.x, z: f.z, owner: 0 }); }); }
      if (!engine && t >= 640) { engine = true; m.raid(m.squad(1, many('catapult', Math.max(1, 1.5 * k)), w.n - 9, E.z), E); m.say('rogvold', 'Хватит скрестись о стены. Катите камнемёты!', E); m.say('ostromir', 'Камнемёты бьют дальше башен, но вблизи беззащитны. Доберитесь до них!'); }
      if (!help && t >= 460 && m.flags.spared) { help = true; m.squad(0, many('archer', 6), c.x - 1, c.z + 5); w.recount(); m.say('zhdan', 'Обещали не звать, а я пришёл сам. Со мной шестеро лучших луков в этом лесу.', c); }
      for (const f of fords) { if (f.lost) continue; let foes = 0, own = 0; w.near(f.x, f.z, 9, (u) => { if (u.owner === 1) foes++; else if (u.owner === 0 && u.type !== 'worker') own++; }); if (foes >= 3 && !own && !w.buildings.some((b) => b.owner === 0 && b.done && b.type !== 'farm' && Math.hypot(b.x - f.x, b.z - f.z) < 9)) f.bad += 0.5; else f.bad = 0; if (f.bad >= 6) { f.lost = true; m.get('fords')!.have = fords.filter((q) => !q.lost).length; m.fail('fords'); m.say('ostromir', `${f.name} брод потерян! Встречайте их у деревни.`, f); } }
      if (g.left <= 0 || (i === waves.length && engine && m.raidersLeft() === 0)) { m.done('hold'); m.win(); }
    },
    third: () => { const b = w.castle(0); return !!b && b.hp >= b.maxHp * 0.9; },
  };
}

export const MISSIONS: MissionDef[] = [
  {
    id: 'ashes', n: 1, act: 'Акт I. Брод', title: 'Пепел на Броду', place: 'Каменный Брод, лето', map: 'valley', seed: 2, opponents: 0, minutes: 10, from: 'ostromir', allow: BASE, script: ashes,
    letter: ['Король Всеволод умер, не назвав наследника. Соседи точат мечи, а дороги отданы разбойникам.', 'Этой ночью сожгли Каменный Брод, владение вашей семьи. Приезжайте. Я обещал вашему отцу, что помогу вам встать на ноги.'],
    goals: ['Отстройте деревню', 'Обучите копейщиков и отбейте набег'], bonus: 'Сберечь всех крестьян', third: 'Победить за 12 минут',
    win: 'Набег отбит, и над Бродом снова дым очагов, а не пожара. Но разбойники били слишком метко: кто-то указал им дорогу.',
  },
  {
    id: 'brotherhood', n: 2, act: 'Акт I. Брод', title: 'Лесное братство', place: 'Леса вокруг Брода, лето', map: 'valley', seed: 2, opponents: 0, minutes: 15, from: 'elder', allow: HUNT, script: brotherhood,
    letter: ['Разбойники зовут себя лесным братством. Ведёт их Ждан, бывший королевский егерь. Они увели наших и держат в лагерях.', 'Логов три, и все в глуши. Люди просят вас: найдите их раньше, чем братство вернётся.'],
    goals: ['Найдите и разрушьте три лагеря', 'Решите судьбу атамана Ждана'], bonus: 'Найти четыре сундука', third: 'Победить за 18 минут',
    win: 'Братства больше нет. На столе перед вами кошель с красной печатью барона Рогволда. Значит, жёг Брод он, хотя и чужими руками.',
  },
  {
    id: 'fords', n: 3, act: 'Акт I. Брод', title: 'Три брода', place: 'Каменный Брод, конец лета', map: 'valley', seed: 2, opponents: 1, minutes: 20, from: 'ostromir', allow: WAR, script: fordsFight,
    letter: ['Рогволд идёт на вас открыто, под красными знамёнами. Войско у него большое, а терпения мало.', 'Королевская дружина уже в пути, но ей нужно время. Перекройте броды, поставьте башни и держитесь.'],
    goals: ['Продержитесь 15 минут осады'], bonus: 'Удержать все три брода', third: 'Сохранить замок почти целым (90%)',
    win: 'Красные знамёна уходят за реку. Барон заперся в своём замке на озёрах, и теперь ваша очередь идти к нему.',
  },
];
