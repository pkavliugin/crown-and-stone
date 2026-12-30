import { isPeaceful, AGES, AGE_MOOD, AGE_NAME, AGE_SOFT,
  BUILDINGS, BuildingDef, BuildingId, CARRY, CARRY_BARROW, CRAFT, Cost, DIFF, Difficulty, FISH, FLEET, GATHER, GRANARY, MEND, MILITIA, SEA_MIN, VAST, TRADE, isCivil, isCrop, isPlot, isOre, isShore, NODES, NodeId, POP_MAX, RES, Res, SCI, START_RES, TECHS, TechId, UNITS, UnitDef, UnitId,
} from './defs';
import { LevelUp, PRICE, ROMAN, UPGRADE, levelAge, nextLevel, toughness } from './levels';
import { ARMS, ArmId, BOLT, FLAME, GUN, POT, armsFor } from './arms';
import { INCOME, MASTER, OIL, PATH, PATHS, Path, PathId, pathDef, recruitDef } from './paths';
import { MapData, MapSize, generateMap, regions, waterBodies } from './maps';
import { PathFinder, Rect } from './path';
import { Rng } from './rng';
import { Ai } from './ai';
import { ClockStart, FRIDAY, GameDate, MONTH, MONTH_DAYS, SATURDAY, clockStart, darkness, dateAt } from './calendar';
import { CANNON, CAPTURE, CHALICE, FIRE, FindId, HEROES, HeroId, LORE, LORE_YIELD, Lore, LoreId, RELICS, RelicId, SEAL, SITES, SKILL, SiteId, isHero, isSite, loreFor, siteSpots } from './finds';
import { BEASTS, BeastId, GIFT, LEASH, TAME, WILD_ATK, YARD, dens, isBeast, isScout } from './beasts';
import { GameId, HERDS, HUNT, herds, isGame } from './herds';
import { CALM, MONUMENTS, MOOD_STEP, TAX, TAXES, TAX_AGE, TAX_EVERY, clampMood, labour } from './mood';
import { CHAMPS, Card, ChampId, ChampState, GROW, HERO, LESSON, Need, SkillId, XP, addXp, isChamp, learnSkill, levelOf, needsOf, newChamp, skillInfo, whyNotLearn } from './heroes';
import { Blows } from './blows';
import { FLARE, Flare, GLOW, GLOW_LEVEL, FIRE_LEVEL, LANTERNS, Lamp, NIGHT_BLUR, WARM } from './light';
import { CARAVAN, Peace } from './peace';
import { Trials } from './trials';
import { BEER, PlaceNews, Places, isPlace, tipsy } from './places';
import { CLEAR, Clearing, crewOf, isMarked, marked } from './clearing';
import { COZY, Comfort, HOMES, ROAD, buryRoad, comfort, cosy, shopCoin } from './roads';
import { Line, Mission, MissionStart, missionDef } from './campaign';

export const DT = 1 / 20;
export const BANDIT = 8;
/** Дикие звери. С разбойниками не враждуют. */
export const WILD = 9;
/** Мирные стада: их не трогают без приказа, и сами они никому не враги. */
export const HERD = 10;
/** Ничьё: храм в кампании. Ни с кем не враждует. */
export const NEUTRAL = 7;
/** Время от начала замаха до удара, сек. */
export const WINDUP: Record<UnitId, number> = { worker: 0.48, spearman: 0.6, swordsman: 0.45, archer: 1.1, cavalry: 0.48, catapult: 1.5, bandit: 0.8, horsearcher: 0.8, fishboat: 1, tradeship: 1, transport: 1, longship: 0.5, fireship: 0.15, cog: 0.5, bombard: 1.5, cart: 1, ratibor: 0.45, lada: 1.1, arina: 0.8, vlada: 0.6, anton: 0.4, andrey: 0.45, yaroslava: 0.6, blackcat: 0.35, tort: 0.4, tamer: 0.45, deer: 1, goat: 1, hare: 1, cat: 0.35, fox: 0.35, wolf: 0.4, boar: 0.45, wolverine: 0.4, bear: 0.6, buffalo: 0.55 };
const BUILD_ARMOR: Partial<Record<BuildingId, number>> = { castle: 6, wall: 7, gate: 6, tower: 5, barracks: 3 };

/** Что умеет настраивать Андрей: всё, что работает само, учит, стреляет или принимает груз. */
export const TUNABLE = (b: Building) => { const d = b.def; return b.type !== 'camp' && !!(d.trains || d.techs || d.atk || d.drop || d.coin || d.meal || b.def.plot || b.type === 'market' || b.type === 'nomads' || b.type === 'school'); };
export type Order =
  | { t: 'move'; x: number; z: number } | { t: 'amove'; x: number; z: number } | { t: 'attack'; id: number }
  | { t: 'gather'; id: number } | { t: 'build'; id: number; /** Починка: чинить ли потом соседние здания и к какому делу вернуться. */ fix?: { all: boolean; back: Order | null } } | { t: 'return' }
  /** Приручить зверя; отвести своего зверя жить на звериный двор. */ | { t: 'tame'; id: number } | { t: 'pen'; id: number } | /** Самому обходить неизведанное. */ { t: 'scout' } | /** Расчищать место: валить отмеченные деревья. id 0 выбрать дерево, skip к этим не подойти, back дело после расчистки. */ { t: 'clear'; id: number; skip: number[]; back: Order | null } | /** Крестьянину добыть животное и разделать тушу. */ { t: 'hunt'; id: number } | /** Зайти в пещеру, таверну или замок, выпить пива. */ { t: 'visit'; id: number }
  /** Сесть на транспорт, который подойдёт к точке берега (x, z). */ | { t: 'board'; id: number; x: number; z: number }
  /** Караван: ходить в вольный город и обратно. */ | { t: 'haul' }
  /** Транспорт: встать у берега и ждать пассажиров до времени until; подойти к берегу и высадить всех, а потом послать их к точке. */ | { t: 'pick'; x: number; z: number; until: number } | { t: 'land'; x: number; z: number; attack: boolean; out: Unit[]; /** Чем заняться после высадки. */ job?: Order };
export type Activity = 'idle' | 'walk' | 'chop' | 'mine' | 'farm' | 'build' | 'attack' | 'tame';

export interface Unit {
  kind: 'unit'; id: number; type: UnitId; def: UnitDef; owner: number; x: number; z: number; px: number; pz: number; dir: number; hp: number; maxHp: number;
  order: Order | null; queue: Order[]; path: number[] | null; pi: number; pathOk: boolean; pathKey: string; waiting: boolean; stuck: number; lastX: number; lastZ: number; cap: number;
  target: number; cd: number; swing: number; act: Activity; actT: number; hold: boolean; homeX: number; homeZ: number; scan: number;
  carry: number; carryRes: Res | null; lastNode: number; lastRes: Res | null; dead: boolean; hurtAt: number; camp: number;
  /** До какого времени горит и кто поджёг. */ burn: number; burnBy: number; /** До какого времени облит маслом. */ wet: number; /** Рядом воевода или Ярослава со своим навыком. */ bold: boolean; /** Рядом Влада: до какого времени она бережёт от смертельного удара, и спасала ли уже. */ kept: number; saved: boolean; /** Рядом Андрей: до какого времени броня крепче. */ guarded: number; /** До какого времени сбит с толку и не дерётся. */ stun: number; /** До какого времени пьян. */ drunk: number; /** Когда умение снова готово. */ ready: number;
  /** Дикий зверь: насколько приручён (0..1), до какого времени усмирён, до какого времени его приручают, когда снова пройдётся у логова. */ tamed: number; calm: number; wanted: number; roam: number; /** Клетка, куда бежит разведчик. */ goal: number; /** Насколько далеко разведчик обходит опасность: 1 широко, меньше только когда иначе не пройти. */ care: number; /** Стадо, на которое охотится крестьянин. */ prey: number; /** Несёт мясо, а не урожай. */ meat: boolean; /** Удар с разбега наготове. */ rush: boolean;
  /** Кто на борту. Пока бойцы плывут, на карте их нет. */ cargo: Unit[];
  /** Сколько клеток вокруг освещает сам, 0 не светит. */ light: number; /** До какого времени действует благословение церкви. */ blessed: number; /** Крестьянин в ополчении: ведёт себя как воин, пока его не вернут к работе. */ armed: boolean; /** Дело, к которому он вернётся. */ job: Order | null; /** Где его ударили: дальше нескольких клеток отсюда он не гонится. */ gx: number; gz: number;
}
export interface QueueItem { kind: 'unit' | 'tech' | 'skill'; id: UnitId | TechId | SkillId; t: number; total: number; /** Сколько заплатили: столько и вернётся при отмене. */ cost: Cost }
export interface Building {
  kind: 'building'; id: number; type: BuildingId; def: BuildingDef; owner: number; cx: number; cz: number; size: number; x: number; z: number; hp: number; maxHp: number;
  progress: number; done: boolean; queue: QueueItem[]; rally: { x: number; z: number; id: number } | null; cd: number; dead: boolean; seen: boolean; hurtAt: number; tax: number; open: number; v: number; born: number;
  /** Храм: его задевают камни катапульт, даже если целились рядом. */
  sacred?: boolean;
  /** Уровень от 1 до 3 и идущее улучшение. Пока оно идёт, здание работает как обычно. */
  lvl: number; up: { t: number; total: number; cost: Cost; /** Ставят не уровень, а особое улучшение из найденного знания. */ lore?: LoreId; /** Или ставят оружие. */ arm?: ArmId } | null;
  /** Особое улучшение, перезарядка пушки или котла и куда смотрит ствол. */ lore: LoreId | null; /** Оружие на башне или стене. */ arm: ArmId | null; /** Когда снова готова огненная стрела. */ flare: number; gun: number; aim: number;
  /** Во сколько раз лучше урожай поля рядом с амбаром, 1 без амбара. */ rich: number; /** Сколько соседей помогает хозяйству. */ aided: number; /** Насколько вырос сад, от 0 до 1. */ ripe: number; /** Водоём, на котором стоит порт. */ body: number; /** Звери, которые живут на дворе. */ pen: BeastId[]; /** Выбранные пути развития. */ paths: PathId[]; /** Пути, в которых здание стало мастером. */ mastery: PathId[]; /** До какого времени действует настройка Андрея. */ tuned: number; /** Дом: что есть рядом. */ cozy: Comfort | null; /** Облик, который выбрал игрок: форма и цвет стен. Только вид. */ face: { form?: number; wall?: number } | null;
}
export interface ResNode { kind: 'node'; id: number; type: NodeId; cx: number; cz: number; size: number; x: number; z: number; amount: number; max: number; v: number; dead: boolean; hitAt: number; seen: boolean; /** Сколько секунд место находки уже удерживают. */ held: number; /** Отмечено под расчистку: номер игрока плюс один. */ fell?: number; /** Сколько дерева уже срублено при расчистке. */ cut?: number; /** Чья это туша и как она лежит. */ game?: GameId; dir?: number; stag?: boolean }
export type Entity = Unit | Building | ResNode;
export interface Projectile { id: number; type: Shot; x0: number; y0: number; z0: number; x1: number; z1: number; t: number; dur: number; target: number; dmg: number; owner: number; src: number; splash: number; bonusB: number; siege: boolean; /** Сколько секунд горит тот, в кого попало. */ fire?: number; /** На сколько клеток огонь перекидывается на соседей. */ spread?: number; /** Броня не спасает. */ pierce?: boolean }
/** Чем стреляют: стрела, камень катапульты, пушечное ядро, камень из пращи. */
export type Shot = 'arrow' | 'bolt' | 'spear' | 'boulder' | 'ball' | 'stone' | 'light';
/** Дымовая завеса Антона. */
export interface Cloud { x: number; z: number; r: number; from: number; until: number; owner: number }
export interface Player {
  id: number; res: Record<Res, number>; pop: number; popCap: number; age: number; techs: Set<TechId>; defeated: boolean; ai: Ai | null; gatherMul: number; /** Настроение жителей от 0 до 100 и куда оно движется. */ mood: number; moodGoal: number; /** Ступень налога из TAXES и сколько золота уже собрано к следующей сдаче. */ tax: number; purse: number;
  /** Прибавки от памятников: к скорости стройки и обучения воинов. */ craft: number; drill: number;
  /** Сколько золота заработано за партию, без учёта трат. */
  earned: number;
  /** Прибавка к урону приручённых зверей. */ fang: number;
  /** Пути развития, которые сейчас действуют, и всё, что игрок хоть раз построил: от этого зависит, что ему открыто. */ paths: Set<PathId>; /** Пути, в которых есть мастера. */ mastery: Set<PathId>; built: Set<BuildingId>;
  /** Найденные артефакты и знания; герой, если он на вашей стороне. */
  finds: Set<FindId>; hero: HeroId | null;
  /** Герои, которых игрок выбрал сам, со всем их опытом. Первый главный: опыт копит он, его учит школа. */
  champs: ChampState[]; /** Кто из них сейчас жив: только их навыки действуют. */ alive: Set<ChampId>; /** Ходят ли за героями коты и пёс. */ pets: boolean;
  /** Сколько раз умение месяца уже применили и в каком месяце. */ spent: Map<ChampId, { month: number; n: number }>; /** До какого времени идёт щедрый дар Влады; на какой день Антон объявил субботу; когда он вернётся сам. */ giftUntil: number; dayOff: number; backAt: number;
  stats: { gathered: number; killed: number; lost: number; built: number; razed: number; trained: number };
}
export type GameEvent =
  | { t: 'shoot'; x: number; z: number; type: Shot } | { t: 'hit'; x: number; z: number; metal: boolean } | { t: 'impact'; x: number; z: number }
  | { t: 'death'; u: Unit } | { t: 'collapse'; b: Building } | { t: 'built'; b: Building } | { t: 'upgraded'; b: Building } | { t: 'path'; b: Building; id: PathId } | { t: 'opened'; owner: number; ids: BuildingId[] } | { t: 'work'; x: number; z: number; act: Activity } | { t: 'fell'; n: ResNode } | /** Всё отмеченное вырублено. */ { t: 'cleared'; owner: number; x: number; z: number }
  | { t: 'trained'; u: Unit } | { t: 'tech'; id: TechId; owner: number } | { t: 'attacked'; x: number; z: number; owner: number } | { t: 'loot'; x: number; z: number; owner: number; text: string }
  | { t: 'deposit'; x: number; z: number; owner: number; res: Res; n: number } | { t: 'defeat'; owner: number } | { t: 'end'; win: boolean } | { t: 'placed'; b: Building }
  | { t: 'spotted'; n: ResNode } | { t: 'find'; id: FindId; owner: number; x: number; z: number } | { t: 'lore'; b: Building } | { t: 'skill'; u: Unit }
  /** Боевой навык героя: бросок или взлёт, приземление, склянка, карта, молот. */ | { t: 'blow'; u: Unit; k: 'cast' | 'land' | 'splash' | 'card' | 'smash'; x: number; z: number; r: number }
  | { t: 'trial'; k: 'omen' | 'bad' | 'good' | 'raid' | 'won'; text: string; x?: number; z?: number } | { t: 'beasts'; u: Unit } | { t: 'growl'; u: Unit } | { t: 'herd'; u: Unit } | { t: 'scent'; x: number; z: number; what: 'chest' | 'camp' } | { t: 'rush'; x: number; z: number } | { t: 'tamed'; u: Unit; owner: number } | { t: 'penned'; b: Building; id: BeastId } | { t: 'note'; owner: number; text: string } | { t: 'blaze'; x: number; z: number } | { t: 'boarded'; u: Unit; ship: Unit } | { t: 'drowned'; ship: Unit; n: number }
  | { t: 'levelup'; owner: number; id: ChampId; lvl: number } | { t: 'learned'; owner: number; id: SkillId } | { t: 'month'; u: Unit } | { t: 'saved'; u: Unit } | { t: 'bite'; from: Unit; to: Unit } | { t: 'tuned'; b: Building }
  /** Поставили оружие; котёл опрокинулся на этих врагов. */ | { t: 'armed'; b: Building; id: ArmId } | { t: 'pour'; b: Building; at: { x: number; z: number }[] }
  /** Огненная стрела полетела освещать место. */ | { t: 'flare'; b: Building; f: Flare }
  /** Наступили новые сутки; month: вместе с ними новый месяц. */ | { t: 'day'; date: GameDate; month: boolean }
  /** Новости вольных городов в мирной игре. */ | { t: 'town'; id: number; k: 'met' | 'ask' | 'late' | 'thanks' | 'ready' | 'pact' | 'union' | 'fair' | 'dry' | 'done'; text: string } /** Дела своего города: мастерские, ярмарка, путешествия. */ | { t: 'craft'; k: 'feast' | 'end' | 'back' | 'full'; text: string; b?: Building }
  /** Пиво, пещеры, таверны и замки. */ | { t: 'place'; k: PlaceNews; text: string; x: number; z: number; q?: ResNode; us?: Unit[] }
  | { t: 'talk'; line: Line } | { t: 'goal'; text: string; ok: boolean };

export interface GameOptions { map: string; seed: number; opponents: number; difficulty: Difficulty; humanAi?: boolean; mission?: MissionStart; /** Размер карты; размер в миссии задаёт её описание (wide). */ size?: MapSize; /** Мирная игра с испытаниями: набеги, хищники, непогода. */ trials?: boolean; /** Мирная игра: сколько на карте вольных городов. Соперников, разбойников и сражений нет. */ peace?: number; /** Главный герой игрока. В миссии его выводит сам сценарий через addHero. */ champ?: ChampState }

export class World {
  readonly map: MapData; readonly n: number; rng: Rng; readonly pf: PathFinder;
  time = 0; tickNo = 0; private nextId = 1;
  /** Боевые навыки героев. */ readonly blows = new Blows(this);
  units: Unit[] = []; buildings: Building[] = []; nodes: ResNode[] = []; projectiles: Projectile[] = []; players: Player[] = [];
  byId = new Map<number, Entity>(); occ: Int32Array;
  /** 0 закрыто, 1 открыто всем, 2+p ворота игрока p. */
  pass: Uint8Array;
  /** 1 там, где могут плыть лодки. */
  sea: Uint8Array; readonly body: Uint16Array; readonly bodySize: number[];
  /** Номер острова или материка для каждой клетки суши. */ readonly land: Uint16Array;
  explored: Uint8Array; visible: Uint8Array; fogVersion = 0; reveal = false;
  /** Меняется, когда меняется набор объектов на земле. */
  groundVersion = 0;
  /** Дороги: номер владельца плюс один, 0 нет дороги. */ readonly roads: Uint8Array; roadCount = 0; roadVersion = 0;
  events: GameEvent[] = []; over: null | 'win' | 'lose' = null; mission: Mission | null = null; /** Вольные города мирной игры. */ peace: Peace | null = null; /** Испытания мирной игры: набеги, звери, непогода. */ trials: Trials | null = null; /** Пещеры, таверны и замки свободной игры. */ places: Places | null = null;
  /** Места находок и свитки, из которых игрок должен выбрать один. */
  sites: ResNode[] = []; offer: LoreId[] | null = null;
  /** Дым Антона, места, открытые картами Ярославы, и сами карты, пока игрок выбирает. */
  clouds: Cloud[] = []; glimpses: { x: number; z: number; r: number; until: number }[] = []; cards: Card[] | null = null; private month = 0;
  /** С какой даты и часа пошёл отсчёт. */ clock: ClockStart; private day!: GameDate;
  private pathQueue: { u: Unit; rect: Rect; reach: number }[] = []; private grid = new Map<number, Unit[]>(); private alertAt = -99;

  constructor(readonly opt: GameOptions) {
    this.map = generateMap(opt.map, opt.seed, opt.mission ? (missionDef(opt.mission.id).wide ? 'big' : 'small') : opt.size); this.n = this.map.n; this.rng = new Rng(opt.seed ^ 0x51ab); const m = this.n * this.n; this.lit = new Uint8Array(m); this.roads = new Uint8Array(m); this.clock = { ...clockStart(this.map.info.biome), nights: !opt.mission }; this.day = dateAt(0, this.clock);
    this.pf = new PathFinder(this.n); this.occ = new Int32Array(m); this.pass = new Uint8Array(m); this.explored = new Uint8Array(m); this.visible = new Uint8Array(m); this.sea = new Uint8Array(m); const wb = waterBodies(this.map.terrain, this.n); this.body = wb.id; this.bodySize = wb.size; this.land = regions(this.map.terrain, this.n, 0).id;
    for (let i = 0; i < m; i++) { this.pass[i] = this.map.terrain[i] ? 0 : 1; this.sea[i] = this.map.terrain[i] === 1 ? 1 : 0; }
    for (const q of this.map.nodes) this.addNode(q.type, q.x, q.z, q.v, q.amount);
    const count = opt.peace ? 1 : opt.mission ? 1 + opt.opponents : Math.min(this.map.info.maxPlayers, 1 + opt.opponents); const diff = DIFF[opt.difficulty];
    for (let p = 0; p < count; p++) {
      const isAi = p > 0 || !!opt.humanAi;
      this.players.push({ id: p, res: { ...START_RES }, pop: 0, popCap: 0, age: 1, techs: new Set(), defeated: false, ai: null, gatherMul: isAi && p > 0 ? diff.gather : 1, mood: CALM, moodGoal: CALM, tax: 0, purse: 0, craft: 0, drill: 0, earned: 0, fang: 0, paths: new Set(), mastery: new Set(), built: new Set(), finds: new Set(), hero: null, champs: [], alive: new Set(), pets: true, spent: new Map(), giftUntil: 0, dayOff: -1, backAt: 0, stats: { gathered: 0, killed: 0, lost: 0, built: 0, razed: 0, trained: 0 } });
      if (opt.mission && p > 0) continue; /* в кампании войска соперников выводит сценарий */ if (opt.mission && missionDef(opt.mission.id).camp) continue; const s = this.map.starts[p]; this.addBuilding('castle', p, s.x - 2, s.z - 2, true);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; this.addUnit('worker', p, s.x + 0.5 + Math.cos(a) * 4, s.z + 0.5 + Math.sin(a) * 4); }
      if (isAi) this.players[p].ai = new Ai(this, p, diff);
    }
    if (opt.peace && !opt.mission) { this.peace = new Peace(this, opt.peace); if (opt.trials) this.trials = new Trials(this); } else if (opt.mission) { this.mission = new Mission(this, opt.mission); /* пока порт закрыт, рыба и купцы только сбивали бы с толку */ if (this.locked(0, 'port')) for (const q of this.nodes.filter((k) => NODES[k.type].sea)) this.removeNode(q); } else for (const c of this.map.camps) { const b = this.addBuilding('camp', BANDIT, c.x, c.z, true); for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.7; const u = this.addUnit('bandit', BANDIT, c.x + 1.5 + Math.cos(a) * 2.6, c.z + 1.5 + Math.sin(a) * 2.6); u.camp = b.id; } }
    if (!opt.mission) { this.placeSites(); this.placeBeasts(); this.placeHerds(); if (!opt.humanAi) this.places = new Places(this); if (opt.champ) { const s = this.map.starts[0]; this.addHero(0, { ...opt.champ, skills: [...opt.champ.skills] }, s.x + 0.5, s.z + 5); } }
    this.recount(); this.updateFog();
  }

  // ---------- создание и удаление ----------
  addNode(type: NodeId, cx: number, cz: number, v: number, amount = NODES[type].amount): ResNode {
    const d = NODES[type]; const q: ResNode = { kind: 'node', id: this.nextId++, type, cx, cz, size: d.size, x: cx + d.size / 2, z: cz + d.size / 2, amount, max: amount, v, dead: false, hitAt: -9, seen: false, held: 0 };
    this.nodes.push(q); this.byId.set(q.id, q); this.mark(cx, cz, d.size, q.id, type === 'chest' || type === 'carcass' || type === 'keg' ? 1 : 0); return q;
  }
  addUnit(type: UnitId, owner: number, x: number, z: number, def = UNITS[type]): Unit {
    const u: Unit = {
      kind: 'unit', id: this.nextId++, type, def, owner, x, z, px: x, pz: z, dir: this.rng.range(0, 6.28), hp: def.hp, maxHp: def.hp, order: null, queue: [], path: null, pi: 0, pathOk: true, pathKey: '', waiting: false, stuck: 0, lastX: x, lastZ: z, cap: 0,
      target: 0, cd: 0, swing: -1, act: 'idle', actT: 0, hold: false, homeX: x, homeZ: z, scan: this.rng.next() * 0.5, carry: 0, carryRes: null, lastNode: 0, lastRes: null, dead: false, hurtAt: -9, camp: 0, burn: 0, burnBy: -1, wet: 0, bold: false, kept: 0, saved: false, guarded: 0, stun: 0, drunk: 0, ready: 0, tamed: 0, calm: 0, wanted: 0, roam: 0, goal: -1, care: 1, prey: 0, meat: false, rush: false, armed: false, light: 0, blessed: 0, cargo: [], job: null, gx: x, gz: z,
    };
    if (type === 'worker') u.hp = u.maxHp = def.hp + MILITIA.hp[this.militia(owner)]; else if (this.soldier(def) && this.players[owner]?.techs.has('elite')) u.hp = u.maxHp = Math.round(Math.round(def.hp * (1 + SCI.elite)) * (this.players[owner]!.techs.has('veterans') ? 1 + SCI.veterans : 1)); else if (def.naval && this.players[owner]?.techs.has('hulls')) u.hp = u.maxHp = Math.round(def.hp * (1 + FLEET.hulls));
    for (const [k, [t, n]] of Object.entries(CRAFT.hp) as [TechId, [UnitId, number]][]) if (t === type && this.studied(owner, k)) u.hp = u.maxHp = Math.round(u.maxHp * (1 + n));
    if (isChamp(type)) { const c = this.champ(owner, type); if (c) u.hp = u.maxHp = Math.round(u.maxHp * (1 + GROW.hp * (levelOf(c) - 1))); }
    this.units.push(u); this.byId.set(u.id, u); return u;
  }
  addBuilding(type: BuildingId, owner: number, cx: number, cz: number, done = false): Building {
    const def = BUILDINGS[type]; const p = this.players[owner]; const maxHp = Math.round(def.hp * (p?.techs.has('masonry') ? 1.25 : 1) * (p?.techs.has('eternal') ? SCI.eternal : 1));
    const b: Building = { kind: 'building', id: this.nextId++, type, def, owner, cx, cz, size: def.size, x: cx + def.size / 2, z: cz + def.size / 2, hp: done ? maxHp : Math.max(1, maxHp * 0.08), maxHp, progress: done ? 1 : 0, done, queue: [], rally: null, cd: 0, dead: false, seen: owner === 0, hurtAt: -9, tax: 0, open: 0, v: this.rng.next(), born: this.time, lvl: 1, up: null, lore: null, arm: null, gun: 0, aim: 0.8, rich: 1, flare: 0, body: isShore(type) ? this.shoreBody(cx, cz, def.size) : 0, pen: [], aided: 0, ripe: done ? 1 : 0, paths: [], mastery: [], tuned: 0, cozy: null, face: null };
    if (done) p?.built.add(type); this.buildings.push(b); this.byId.set(b.id, b); this.mark(cx, cz, def.size, b.id, this.passFor(b)); buryRoad(this, b); this.evict(b); return b;
  }
  private passFor(b: Building) { return isPlot(b.type) ? 1 : b.type === 'gate' && b.done ? 2 + b.owner : 0; }
  private mark(cx: number, cz: number, s: number, id: number, pass: number) {
    const e = this.byId.get(id), swim = !id || (e?.kind === 'node' && e.type === 'fish');
    for (let j = cz; j < cz + s; j++) for (let i = cx; i < cx + s; i++) { const c = j * this.n + i; this.occ[c] = id; this.pass[c] = this.map.terrain[c] ? 0 : pass; this.sea[c] = swim && this.map.terrain[c] === 1 ? 1 : 0; } this.groundVersion++;
  }
  private evict(b: Building) {
    if (this.passFor(b)) return;
    for (const u of this.units) if (u.x > b.cx - 0.1 && u.x < b.cx + b.size + 0.1 && u.z > b.cz - 0.1 && u.z < b.cz + b.size + 0.1) { const s = this.nearestFree(u.x, u.z, u.owner, undefined, u.def.naval); if (s) { u.x = s.x; u.z = s.z; } }
  }
  removeNode(q: ResNode) { q.dead = true; this.byId.delete(q.id); this.mark(q.cx, q.cz, q.size, 0, 1); this.nodes.splice(this.nodes.indexOf(q), 1); }
  removeBuilding(b: Building) { b.dead = true; this.byId.delete(b.id); this.mark(b.cx, b.cz, b.size, 0, 1); this.buildings.splice(this.buildings.indexOf(b), 1); this.recount(); }

  // ---------- календарь ----------
  /** Сегодняшняя дата и час. */
  get date(): GameDate { return this.day; }
  /** Суббота ли сегодня и тому подобное: 0 понедельник, 6 воскресенье. */
  get weekday() { return this.day.weekday; }
  /** Насколько сейчас темно, от 0 до 1. */
  get dark() { return this.clock.nights ? darkness(this.day.hour) : 0; }
  isNight() { return this.dark > 0.5; }
  /** Поставить дату и час прямо сейчас. Чего нет в c, остаётся как было. В миссиях ночи по умолчанию нет, её включает nights: true. */
  setClock(c: Partial<ClockStart>) {
    const d = this.day, k = { month: d.month, day: d.day, weekday: d.weekday, hour: d.hour, nights: this.clock.nights, hold: this.clock.hold, ...c }; this.clock = k; this.since = this.time; this.passed = { days: d.days, months: d.months }; this.day = this.today();
  }
  private since = 0; private passed = { days: 0, months: 0 };
  /** Во сколько раз ночь укорачивает взгляд. Освещённого видно как днём. */
  private get haze() { return 1 - this.dark * NIGHT_BLUR[this.opt.difficulty]; }
  /** Как далеко боец видит то, что не освещено. Звери видят в темноте, а стрелок различает цель на расстоянии выстрела. */
  dimSight(u: Unit, r = u.def.sight) { return u.def.cls === 'beast' ? r : Math.min(r, Math.max(r * this.haze, this.rangeOf(u) + 0.8)); }
  /** Источники света этой ночью; днём список пуст. */
  lamps: Lamp[] = []; flares: Flare[] = []; /** 1 там, где светло. */ readonly lit: Uint8Array;
  glow(b: Building) { const g = GLOW[b.type]; return !g || !b.done ? 0 : g + (b.lvl - 1) * (b.type === 'bonfire' ? FIRE_LEVEL : GLOW_LEVEL) + (this.players[b.owner]?.techs.has('lanterns') ? LANTERNS : 0); }
  private light() {
    this.flares = this.flares.filter((f) => f.until > this.time); if (!this.dark) { if (this.lamps.length) { this.lamps = []; this.lit.fill(0); } return; } const l: Lamp[] = [], n = this.n;
    for (const b of this.buildings) { const r = this.glow(b); if (r) l.push({ at: b, r, fire: b.type === 'bonfire' || b.type === 'camp' }); } for (const u of this.units) { const r = Math.max(u.light, u.type === 'yaroslava' && this.knows(u.owner, 'dawn') ? HERO.shine : 0); if (r) l.push({ at: u, r }); } for (const f of this.flares) if (f.from <= this.time) l.push({ at: f, r: f.r, fire: true }); if (this.places) l.push(...this.places.lamps());
    this.lamps = l; this.lit.fill(0); for (const { at: { x, z }, r } of l) for (let j = Math.max(0, (z - r) | 0); j <= Math.min(n - 1, z + r); j++) for (let i = Math.max(0, (x - r) | 0); i <= Math.min(n - 1, x + r); i++) if ((i + 0.5 - x) ** 2 + (j + 0.5 - z) ** 2 <= r * r) this.lit[j * n + i] = 1;
  }
  /** Почему здание сейчас не может пустить огненную стрелу. */
  whyNotFlare(b: Building): string | null { return !b.done || !FLARE.from.includes(b.type) ? 'Огненные стрелы пускают башни, вышки и замок' : this.dark < 0.3 ? 'Огненные стрелы нужны только ночью' : b.flare > this.time ? `Готово через ${Math.ceil(b.flare - this.time)} с` : null; }
  /** Осветить место огненной стрелой. @returns причину, если нельзя. */
  flareTo(b: Building, x: number, z: number): string | null {
    const why = this.whyNotFlare(b), d = Math.hypot(x - b.x, z - b.z); if (why) return why; if (d > FLARE.range + b.size / 2) return 'Слишком далеко: стрела не долетит'; if (b.owner === 0 && !this.isExplored(x, z)) return 'Осветить можно только разведанное место';
    const from = this.time + d / FLARE.speed, f = { x, z, x0: b.x, z0: b.z, r: FLARE.r, from, until: from + FLARE.time }; this.flares.push(f); b.flare = this.time + FLARE.wait / (this.players[b.owner]?.techs.has('lanterns') ? 2 : 1); if (b.owner === 0) this.spots.push(f); this.events.push({ t: 'flare', b, f }); return null;
  }
  /** Места, которые игрок видит благодаря своим стрелам. */
  private spots: Flare[] = [];
  /** Горит ли рядом костёр: звери держатся от него подальше. */
  private byFire(x: number, z: number) { return this.fires.some((b) => !b.dead && Math.hypot(b.x - x, b.z - z) < WARM.fear); }
  private fires: Building[] = [];
  private today() { const d = dateAt(this.clock.hold ? 0 : this.time - this.since, this.clock); d.days += this.passed.days; d.months += this.passed.months; return d; }
  private turnDay() { const was = this.day; this.day = this.today(); if (this.day.days !== was.days) this.events.push({ t: 'day', date: this.day, month: this.day.months !== was.months }); }

  // ---------- справки ----------
  get<T extends Entity = Entity>(id: number): T | undefined { return this.byId.get(id) as T | undefined; }
  unit(id: number) { const e = this.byId.get(id); return e?.kind === 'unit' ? e : undefined; }
  building(id: number) { const e = this.byId.get(id); return e?.kind === 'building' ? e : undefined; }
  canPass(c: number, owner: number, naval = false) { if (naval) return this.sea[c] === 1; const v = this.pass[c]; return v === 1 || v === 2 + owner; }
  cell(x: number, z: number) { return Math.max(0, Math.min(this.n - 1, z | 0)) * this.n + Math.max(0, Math.min(this.n - 1, x | 0)); }
  isVisible(x: number, z: number) { return this.reveal || this.visible[this.cell(x, z)] > 0; }
  isExplored(x: number, z: number) { return this.reveal || this.explored[this.cell(x, z)] > 0; }
  /** Союзы: у союзников одинаковый номер. */
  private team = [0, 1, 2, 3, 4, 5, 6, NEUTRAL, BANDIT, BANDIT];
  ally(a: number, b: number) { this.team[a] = this.team[b]; }
  friends(a: number, b: number) { return this.team[a] === this.team[b]; }
  /** Мир без испытаний: драться не с кем. */
  get quiet() { return !!this.peace && !this.trials; }
  hostile(a: number, b: number) { return !this.quiet && a !== NEUTRAL && b !== NEUTRAL && a !== HERD && b !== HERD && this.team[a] !== this.team[b]; }
  canAfford(p: number, c: Cost, k = 1) { const r = this.players[p].res; return RES.every((q) => r[q] >= (c[q] ?? 0) * k); }
  /** Заплатить из казны, если хватает. */
  spendOn(p: number, c: Cost): boolean { if (!this.canAfford(p, c)) return false; this.pay(p, c); return true; }
  private pay(p: number, c: Cost, k = 1) { for (const q of RES) this.players[p].res[q] -= (c[q] ?? 0) * k; }
  rectDist(x: number, z: number, e: { cx: number; cz: number; size: number }) { const dx = Math.max(e.cx - x, 0, x - e.cx - e.size), dz = Math.max(e.cz - z, 0, z - e.cz - e.size); return Math.hypot(dx, dz); }
  distTo(u: Unit, e: Entity) { return e.kind === 'unit' ? Math.max(0, Math.hypot(u.x - e.x, u.z - e.z) - e.def.radius - u.def.radius) : Math.max(0, this.rectDist(u.x, u.z, e) - u.def.radius); }
  castle(p: number) { return this.buildings.find((b) => b.owner === p && b.type === 'castle' && b.done) ?? this.buildings.find((b) => b.owner === p && b.type === 'castle'); }
  height(x: number, z: number) {
    const W = this.n + 1, h = this.map.height; x = Math.max(0, Math.min(this.n - 0.001, x)); z = Math.max(0, Math.min(this.n - 0.001, z)); const i = x | 0, j = z | 0, fx = x - i, fz = z - j, o = j * W + i;
    return (h[o] * (1 - fx) + h[o + 1] * fx) * (1 - fz) + (h[o + W] * (1 - fx) + h[o + W + 1] * fx) * fz;
  }
  nearestFree(x: number, z: number, owner: number, taken?: Set<number>, naval = false, region = 0): { x: number; z: number } | null {
    const own = naval ? this.body : this.land, X = x | 0, Z = z | 0; let best: { x: number; z: number } | null = null, bd = 1e9;
    for (let r = 0; r < 14; r++) { for (let j = Z - r; j <= Z + r; j++) for (let i = X - r; i <= X + r; i++) { if (Math.max(Math.abs(i - X), Math.abs(j - Z)) !== r || i < 0 || j < 0 || i >= this.n || j >= this.n) continue; const c = j * this.n + i; if (!this.canPass(c, owner, naval) || taken?.has(c) || (region && own[c] !== region)) continue; const d = (i + 0.5 - x) ** 2 + (j + 0.5 - z) ** 2; if (d < bd) { bd = d; best = { x: i + 0.5, z: j + 0.5 }; } } if (best) return best; }
    return null;
  }
  recount() {
    this.fires = this.buildings.filter((b) => b.type === 'bonfire' && b.done); for (const p of this.players) { p.pop = 0; p.popCap = 0; p.fang = 0; p.craft = 0; p.drill = 0; p.paths.clear(); p.mastery.clear(); p.alive.clear(); }
    for (const u of this.places ? [...this.units, ...this.places.inside()] : this.units) { const p = this.players[u.owner]; if (p?.champs.length) for (const c of [u, ...u.cargo]) if (isChamp(c.type)) p.alive.add(c.type); if (p) p.pop += u.def.pop + u.cargo.reduce((s, c) => s + c.def.pop, 0); }
    for (const b of this.buildings) { const p = this.players[b.owner]; if (!p) continue; if (b.done) { for (const id of b.paths) p.paths.add(id); for (const id of b.mastery) p.mastery.add(id); p.popCap += (b.def.pop ?? 0) + (HOMES.has(b.type) && p.techs.has('housing') ? SCI.housing : 0); p.craft = Math.max(p.craft, b.def.craft ?? 0); p.drill = Math.max(p.drill, b.def.drill ?? 0); } for (const id of b.pen) p.pop += UNITS[id].pop; if (b.done && b.def.fang) p.fang = Math.max(p.fang, b.def.fang); if (HOMES.has(b.type)) { b.cozy = b.done ? comfort(this, b) : null; if (b.cozy && cosy(b.cozy)) p.popCap += COZY.pop * (b.type === 'manor' ? 2 : 1); } if (b.def.aid) { const a = b.def.aid; b.aided = Math.min(a.max, this.buildings.reduce((k, g) => k + (g.done && g.owner === b.owner && a.from.includes(g.type) && Math.hypot(g.x - b.x, g.z - b.z) <= a.range ? 1 : 0), 0)); } if (isCrop(b.type)) b.rich = this.buildings.reduce((k, g) => (g.type === 'granary' && g.done && g.owner === b.owner && Math.hypot(g.x - b.x, g.z - b.z) <= GRANARY.range + (g.def.reach ?? 0) ? Math.max(k, g.def.yield ?? GRANARY.bonus) : k), 1); for (const q of b.queue) if (q.kind === 'unit' && q.t > 0) p.pop += UNITS[q.id as UnitId].pop; }
    for (const p of this.players) { p.popCap = Math.min(POP_MAX, p.popCap); p.moodGoal = clampMood(this.moodParts(p.id).reduce((s, q) => s + q.n, 0)); }
  }
  /** Из чего складывается настроение. Одинаковые здания не суммируются, в счёт идёт лучшее. */
  moodParts(owner: number): { name: string; n: number }[] {
    const best = new Map<BuildingId, BuildingDef>(); for (const b of this.buildings) if (b.owner === owner && b.done && b.def.mood && (best.get(b.type)?.mood ?? 0) < b.def.mood) best.set(b.type, b.def);
    const out = [{ name: 'Обычная жизнь', n: CALM }]; const era = this.players[owner].age; if (AGE_MOOD[era]) out.push({ name: `Эпоха «${AGE_NAME[era]}»`, n: AGE_MOOD[era] }); const snug = this.buildings.reduce((k, b) => k + (b.owner === owner && b.cozy && cosy(b.cozy) ? 1 : 0), 0); if (snug) out.push({ name: `Уютные дома: ${snug}`, n: Math.min(COZY.mood, snug) }); for (const t of ['tavern', ...MONUMENTS] as BuildingId[]) { const d = best.get(t); if (d) out.push({ name: d.name, n: Math.round(d.mood! * 100) }); } if (this.knows(owner, 'fame')) out.push({ name: 'Добрая слава Влады', n: HERO.fame }); if (this.players[owner].giftUntil > this.time) out.push({ name: 'Щедрый дар Влады', n: HERO.gift }); if (this.peace) out.push(...this.peace.cheer(owner)); const k = this.players[owner].tax; if (k) out.push({ name: `${TAXES[k].name} налог`, n: TAXES[k].mood }); return out;
  }
  /** Сколько золота даёт налог за один сбор. */
  taxYield(owner: number, k = this.players[owner].tax) { let n = 0; for (const u of this.units) if (u.owner === owner && u.type === 'worker') n++; return n * TAXES[k].gold; }
  whyNotTax(owner: number): string | null { return this.locked(owner, TAX) ? 'Откроются позже' : this.players[owner].age < TAX_AGE ? 'Налоги откроет эпоха «Город»' : null; }
  setTax(owner: number, k: number): boolean { if (!TAXES[k] || (k && this.whyNotTax(owner))) return false; this.players[owner].tax = k; this.recount(); return true; }
  /** Настроение меняется постепенно, а казна пополняется всё время, поэтому дёргать налог туда-сюда невыгодно. */
  private govern() {
    for (const p of this.players) {
      if (p.defeated) continue; const d = p.moodGoal - p.mood; p.mood += Math.sign(d) * Math.min(Math.abs(d), MOOD_STEP); if (p.tax) p.purse += this.taxYield(p.id) / TAX_EVERY;
      if ((this.tickNo / 20) % TAX_EVERY || p.purse < 1) continue; const c = this.castle(p.id); if (!c?.done) continue; const n = Math.floor(p.purse); p.purse -= n; p.res.gold += n; p.earned += n; this.events.push({ t: 'deposit', x: c.x, z: c.z, owner: p.id, res: 'gold', n });
    }
  }
  /** Скорость очереди здания: уровень и для воинов колонна победы. */
  pace(b: Building, q?: QueueItem['id']) { const d = q && q in UNITS ? UNITS[q as UnitId] : undefined; const p = this.players[b.owner]; return (b.def.work ?? 1) * this.brisk(b) * (p && d && !isCivil(d) ? (1 + p.drill) * (p.techs.has('drill') ? SCI.drill : 1) * this.pathPower(b.owner, 'bards', 'bards', 1) : 1); }
  /** Изучено ли это улучшение. */
  studied(owner: number, id: TechId) { return !!this.players[owner]?.techs.has(id); }
  /** Подковы и окованные колёса: во сколько раз быстрее ходит боец. */
  private gait(u: Unit) { let k = (u.drunk > this.time ? BEER.speed : 1) * this.blows.drag(u); for (const [t, [l, n]] of Object.entries(CRAFT.speed) as [TechId, [UnitId[], number]][]) if (l.includes(u.type) && this.studied(u.owner, t)) k *= n; return k; }
  /** Время между ударами или выстрелами. */
  reload(u: Unit) { const c = CRAFT.reload[u.type]; return u.def.cooldown * (c && this.studied(u.owner, c[0]) ? c[1] : 1); }
  /** Что улучшения мастеров добавляют к сданной ноше. */
  private yieldOf(owner: number, res: Res) { return (res === 'gold' && this.studied(owner, 'goldwash') ? CRAFT.goldwash : 1) * (res === 'stone' && this.studied(owner, 'quarry') ? CRAFT.quarry : 1) * (res === 'food' && this.studied(owner, 'millstones') ? CRAFT.millstones : 1); }
  /** Рудознатцы наносят на карту все залежи камня и золота. */
  private survey(owner: number) { if (owner !== 0) return; for (const q of this.nodes) if ((q.type === 'stone' || q.type === 'gold')) for (let j = q.cz - 1; j <= q.cz + q.size; j++) for (let i = q.cx - 1; i <= q.cx + q.size; i++) if (i >= 0 && j >= 0 && i < this.n && j < this.n) this.explored[j * this.n + i] = 1; this.fogVersion++; }
  /** Посадка леса: новое дерево у лесопилки, где оно не перекроет дорогу и не помешает стройке. */
  private plant(b: Building) {
    const R = CRAFT.planting.near; if (this.nodes.reduce((k, q) => k + (q.type === 'tree' && Math.hypot(q.x - b.x, q.z - b.z) < R + 1 ? 1 : 0), 0) >= CRAFT.planting.most) return;
    for (let k = 0; k < 24; k++) {
      const a = this.rng.range(0, 6.283), r = this.rng.range(3.5, R), x = (b.x + Math.cos(a) * r) | 0, z = (b.z + Math.sin(a) * r) | 0; if (x < 2 || z < 2 || x >= this.n - 2 || z >= this.n - 2) continue; let trees = 0, ok = true;
      for (let j = z - 1; j <= z + 1 && ok; j++) for (let i = x - 1; i <= x + 1; i++) { const c = j * this.n + i, e = this.byId.get(this.occ[c]); if (e?.kind === 'node' && e.type === 'tree' && (i !== x || j !== z)) trees++; else if (this.occ[c] || this.pass[c] !== 1) ok = false; }
      if (!ok || trees > 3 || this.buildings.some((q) => q.id !== b.id && this.rectDist(x + 0.5, z + 0.5, q) < 2.5)) continue; let busy = false; this.near(x + 0.5, z + 0.5, 1.5, () => { busy = true; }); if (busy) continue; this.addNode('tree', x, z, this.rng.next()); return;
    }
  }
  usersOf(id: number, except = 0) { let k = 0; for (const u of this.units) if (u.id !== except && u.order?.t === 'gather' && u.order.id === id) k++; return k; }

  // ---------- приказы ----------
  give(u: Unit, o: Order | null, queue = false) {
    if (u.dead) return; o = this.suit(u, o); if (queue && u.order) { if (o) u.queue.push(o); return; }
    u.queue = []; this.begin(u, o);
  }
  /** Лодки не воюют и не строят, а пешие не ловят рыбу в озере: такой приказ становится обычным переходом. */
  private suit(u: Unit, o: Order | null): Order | null {
    if (!o || o.t === 'move' || o.t === 'return' || o.t === 'scout' || o.t === 'haul' || o.t === 'clear') return o; if (o.t === 'pick' || o.t === 'land' || o.t === 'board') return o; const war = u.def.naval && u.def.atk > 0; if (o.t === 'amove') return u.def.naval && !war ? { t: 'move', x: o.x, z: o.z } : o; if (war && o.t === 'attack') return o; const e = this.byId.get(o.id); if (!e) return o;
    const sea = e.kind === 'node' && !!NODES[e.type].sea; if (u.def.naval ? o.t === 'gather' && sea && ((u.type === 'fishboat' && e.type === 'fish') || (u.type === 'tradeship' && e.type === 'merchant')) : !sea) return o;
    const s = this.nearestFree(e.x, e.z, u.owner, undefined, u.def.naval); return s && { t: 'move', x: s.x, z: s.z };
  }
  private begin(u: Unit, o: Order | null) {
    /* у каждого своя запись о расчистке */ if (o?.t === 'clear') o = { ...o, id: 0, skip: [] }; u.order = o; u.target = 0; u.path = null; u.pathKey = ''; u.waiting = false; u.stuck = 0; if (u.swing >= 0 && u.type !== 'catapult') u.swing = -1; if (o) { u.hold = false; u.prey = 0; } if (o && u.armed && (o.t === 'gather' || o.t === 'hunt' || o.t === 'build' || o.t === 'return' || o.t === 'clear')) { u.armed = false; u.job = null; }
    if (o && (o.t === 'move' || o.t === 'amove')) { u.homeX = o.x; u.homeZ = o.z; } else if (!o) { u.homeX = u.x; u.homeZ = u.z; }
  }
  private next(u: Unit) { this.begin(u, u.queue.shift() ?? null); if (!u.order) u.cap = 0; }
  orderMove(units: Unit[], x: number, z: number, attack = false, queue = false) {
    if (!units.length) return; let mx = 0, mz = 0; for (const u of units) { mx += u.x; mz += u.z; } mx /= units.length; mz /= units.length;
    const dir = Math.atan2(z - mz, x - mx), cap = units.length > 1 ? Math.min(...units.map((u) => u.def.speed)) : 0;
    const rank = (u: Unit) => (u.def.projectile === 'arrow' ? 2 : u.def.cls === 'cavalry' ? 0 : u.def.cls === 'infantry' || u.def.cls === 'spear' ? 1 : 3);
    const list = [...units].sort((a, b) => rank(a) - rank(b)); const wide = Math.max(1, Math.ceil(Math.sqrt(units.length * 1.8))), big = units.some((u) => u.def.radius > 0.5) ? (units.some((u) => u.def.naval) ? 1.9 : 1.45) : 1.05; const taken = new Set<number>();
    const slots = list.map((_, i) => { const row = (i / wide) | 0, inRow = Math.min(wide, list.length - row * wide), k = (i % wide) - (inRow - 1) / 2; return { x: x - Math.cos(dir) * row * big - Math.sin(dir) * k * big, z: z - Math.sin(dir) * row * big + Math.cos(dir) * k * big }; });
    list.forEach((u, i) => { const body = (u.def.naval ? this.body : this.land)[this.cell(u.x, u.z)], s = units.length === 1 && this.canPass(this.cell(x, z), u.owner, u.def.naval) && (!body || (u.def.naval ? this.body : this.land)[this.cell(x, z)] === body) ? { x, z } : this.nearestFree(slots[i].x, slots[i].z, u.owner, taken, u.def.naval, body); if (!s) return; taken.add(this.cell(s.x, s.z)); this.give(u, { t: attack && this.fights(u) ? 'amove' : 'move', x: s.x, z: s.z }, queue); u.cap = cap; });
  }
  canPlace(type: BuildingId, cx: number, cz: number, owner: number, pad = 0): boolean {
    if (isShore(type)) return this.canPlacePort(type, cx, cz, owner); const s = BUILDINGS[type].size; let lo = 1e9, hi = -1e9;
    for (let j = cz - pad; j < cz + s + pad; j++) for (let i = cx - pad; i < cx + s + pad; i++) {
      if (i < 2 || j < 2 || i >= this.n - 2 || j >= this.n - 2) return false; const c = j * this.n + i; if (this.map.terrain[c]) return false; if (owner === 0 && !this.players[0].ai && !this.explored[c] && !this.reveal) return false;
      if (this.occ[c]) { const b = this.building(this.occ[c]); if (!(type === 'gate' && b && b.type === 'wall' && b.owner === owner && b.cx === cx && b.cz === cz)) return false; }
      const h = this.map.height[j * (this.n + 1) + i]; lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    return hi - lo < 1.5 + s * 0.12;
  }
  /** Порт стоит одной стороной на берегу, другой в воде. */
  private canPlacePort(type: BuildingId, cx: number, cz: number, owner: number): boolean {
    const s = BUILDINGS.port.size, T = this.map.terrain; let land = 0, water = 0, road = 0;
    for (let j = cz - 1; j <= cz + s; j++) for (let i = cx - 1; i <= cx + s; i++) {
      if (i < 2 || j < 2 || i >= this.n - 2 || j >= this.n - 2) return false; const c = j * this.n + i; if (j < cz || i < cx || j === cz + s || i === cx + s) { if (this.pass[c] === 1) road++; continue; }
      if (T[c] === 2 || this.occ[c] || this.height(i + 0.5, j + 0.5) > 1.5) return false; if (owner === 0 && !this.players[0].ai && !this.explored[c] && !this.reveal) return false; if (T[c]) water++; else land++;
    }
    const b = land >= 4 && water >= 4 && road >= 2 ? this.shoreBody(cx, cz, s) : 0; return b > 0 && (type === 'port' || this.bodySize[b] >= VAST);
  }
  /** Самый большой судоходный водоём у стен участка, 0 если такого нет. */
  shoreBody(cx: number, cz: number, s: number): number {
    const cnt = new Map<number, number>(); for (let j = cz - 1; j <= cz + s; j++) for (let i = cx - 1; i <= cx + s; i++) { const c = j * this.n + i, b = this.body[c]; if ((j < cz || i < cx || j === cz + s || i === cx + s) && this.sea[c] && this.bodySize[b] >= SEA_MIN) cnt.set(b, (cnt.get(b) ?? 0) + 1); }
    let best = 0, k = 1; for (const [b, q] of cnt) if (q > k) { k = q; best = b; } return best;
  }
  /** В какую сторону от порта вода: 0 на +x, 1 на +z, 2 на −x, 3 на −z. */
  seaSide(cx: number, cz: number, s: number): number {
    let x = 0, z = 0; for (let j = cz - 2; j < cz + s + 2; j++) for (let i = cx - 2; i < cx + s + 2; i++) if (this.map.terrain[j * this.n + i] === 1) { x += i + 0.5 - cx - s / 2; z += j + 0.5 - cz - s / 2; } return Math.abs(x) > Math.abs(z) ? (x > 0 ? 0 : 2) : z > 0 ? 1 : 3;
  }
  /** Заложить здание и отправить строителей. */
  place(owner: number, type: BuildingId, cx: number, cz: number, builders: Unit[], queue = false): Building | null {
    const cost = this.buildCost(owner, type); if (this.whyNotBuild(owner, type) || !this.canAfford(owner, cost) || !this.canPlace(type, cx, cz, owner)) return null;
    this.pay(owner, cost); const old = this.building(this.occ[cz * this.n + cx]); if (old) this.removeBuilding(old);
    const b = this.addBuilding(type, owner, cx, cz); this.events.push({ t: 'placed', b }); builders.forEach((u) => this.give(u, { t: 'build', id: b.id }, queue)); return b;
  }
  /** Цена постройки с учётом меткого глаза Андрея. */
  buildCost(owner: number, id: BuildingId): Cost { return this.cut(BUILDINGS[id].cost, this.knows(owner, 'aim') ? HERO.aim : 1, this.studied(owner, 'carpentry') ? { wood: CRAFT.carpentry } : undefined); }
  /** Закрыто ли это игроку до следующих миссий кампании. Школа без героя не нужна. */
  locked(owner: number, id: string) { return (id === 'school' && !this.players[owner]?.champs.length) || (id === 'cart' && !this.peace) || (!this.peace && isPeaceful(id)) || !!this.peace?.closed(id) || !!this.mission && owner !== BANDIT && !this.mission.allowed(id); }
  /** Чего ещё не хватает городу, чтобы открылась эта постройка. Закрытое сюжетом кампании в счёт не идёт. */
  missing(owner: number, id: BuildingId): BuildingId[] { const p = this.players[owner]; return (BUILDINGS[id].needs ?? []).filter((k) => !p.built.has(k) && !this.locked(owner, k)); }
  /** Есть ли на карте большая вода, где развернётся флот. */
  get vast() { return this.bodySize.some((k) => k >= VAST); }
  /** Почему это здание пока нельзя заложить. Цена не в счёт. */
  whyNotBuild(owner: number, id: BuildingId): string | null {
    if (this.locked(owner, id)) return 'Откроется позже'; if (id === 'shipyard' && !this.vast) return 'На этой карте нет моря для боевых кораблей'; const d = BUILDINGS[id]; if (this.players[owner].age < d.age && !this.peace?.early(id)) return `Нужна эпоха «${AGE_NAME[d.age]}»`;
    const l = this.missing(owner, id); return l.length ? `Сначала постройте: ${l.map((k) => BUILDINGS[k].name).join(', ')}` : null;
  }
  /** Цена воина в этом здании и цена науки с учётом скидок. */
  unitCost(b: Building, id: UnitId): Cost { if (id === 'cart') return CARAVAN.cost; return this.cut(UNITS[id].cost, (id === 'worker' ? 1 : 1 - (b.def.cut ?? 0)) * (this.knows(b.owner, 'charm') && !UNITS[id].hero && !UNITS[id].naval ? HERO.charm : 1), !isCivil(UNITS[id]) && this.studied(b.owner, 'provisions') ? { food: CRAFT.provisions } : undefined); }
  techCost(owner: number, id: TechId): Cost { if (AGES.includes(id)) return this.cut(TECHS[id].cost, this.opt.difficulty === 'novice' ? AGE_SOFT : 1); const by = BUILDINGS.blacksmith.techs!.includes(id) ? 'forge' : BUILDINGS.academy.techs!.includes(id) ? 'library' : null; return this.cut(TECHS[id].cost, by ? this.pathPower(owner, by, 'cheap', 1) : 1); }
  private cut(c: Cost, k: number, only?: Cost): Cost { if (k === 1 && !only) return c; const r: Cost = {}; for (const q of RES) if (c[q]) r[q] = Math.round(c[q]! * k * (only?.[q] ?? 1)); return r; }
  whyNotTrain(b: Building, id: UnitId): string | null {
    if (this.locked(b.owner, id)) return 'Откроется позже'; const p = this.players[b.owner], d = UNITS[id]; if (id === 'cart') { const why = this.peace?.whyNotCart(); if (why) return why; } if (p.age < d.age && !(this.peace && id === 'tradeship')) return `Нужна эпоха «${AGE_NAME[d.age]}»`; if (!this.canAfford(b.owner, this.unitCost(b, id))) return 'Не хватает ресурсов'; if (b.queue.length >= 7) return 'Очередь заполнена'; return null;
  }
  train(b: Building, id: UnitId): boolean {
    if (!b.done || !(b.def.trains?.includes(id) || (b.type === 'castle' && this.fallenAll(b.owner).includes(id as HeroId))) || this.whyNotTrain(b, id)) return false; const cost = this.unitCost(b, id); this.pay(b.owner, cost); b.queue.push({ kind: 'unit', id, t: 0, total: id === 'cart' ? CARAVAN.time : UNITS[id].time, cost }); return true;
  }
  techBusy(owner: number, id: TechId) { return this.buildings.some((b) => b.owner === owner && b.queue.some((q) => q.id === id)); }
  whyNotTech(owner: number, id: TechId): string | null {
    if (this.locked(owner, id)) return 'Откроется позже'; const d = TECHS[id], p = this.players[owner]; if (p.techs.has(id)) return 'Уже изучено'; if (this.techBusy(owner, id)) return 'Уже изучается'; if (p.age < d.age) return `Нужна эпоха «${AGE_NAME[d.age]}»`;
    if (d.needs && !p.techs.has(d.needs)) return `Сначала: ${TECHS[d.needs].name}`; if (d.lvl && !this.buildings.some((b) => b.owner === owner && b.type === 'academy' && b.done && b.lvl >= d.lvl!)) return `Нужна академия уровня ${ROMAN[d.lvl]}`; if (!this.canAfford(owner, this.techCost(owner, id))) return 'Не хватает ресурсов'; return null;
  }
  research(b: Building, id: TechId): boolean {
    if (!b.done || !b.def.techs?.includes(id) || this.whyNotTech(b.owner, id) || b.queue.length >= 7) return false; const cost = this.techCost(b.owner, id); this.pay(b.owner, cost); b.queue.push({ kind: 'tech', id, t: 0, total: TECHS[id].time, cost }); return true;
  }
  cancel(b: Building, i: number) { const q = b.queue[i]; if (!q) return; b.queue.splice(i, 1); this.pay(b.owner, q.cost, -1); this.recount(); }
  /** Что даст следующий уровень и почему его нельзя начать сейчас. */
  upgradeOf(b: Building): LevelUp | undefined { const u = b.done && !this.locked(b.owner, UPGRADE) ? nextLevel(b.type, b.lvl) : undefined; if (!u || !this.attainable(b.owner, levelAge(b.type, b.lvl + 1))) return undefined; const cost = this.dear(b.owner, u.cost); return { ...u, cost: this.studied(b.owner, 'guilds') ? this.cut(cost, SCI.guilds) : cost }; }
  /** Дойдёт ли королевство до этой эпохи: в миссиях старшие эпохи могут быть закрыты. */
  private attainable(owner: number, age: number) { return this.players[owner].age >= age || AGES.slice(0, age - 1).every((id) => this.players[owner].techs.has(id) || !this.locked(owner, id)); }
  whyNotUpgrade(b: Building): string | null {
    const u = this.upgradeOf(b), p = this.players[b.owner]; if (!u || !p) return 'Лучше уже некуда'; if (b.up) return 'Уже улучшается'; const age = levelAge(b.type, b.lvl + 1);
    if (p.age < age) return `Нужна эпоха «${AGE_NAME[age]}»`; return this.canAfford(b.owner, u.cost) ? null : 'Не хватает ресурсов';
  }
  upgrade(b: Building): boolean { const u = this.upgradeOf(b); if (b.dead || !u || this.whyNotUpgrade(b)) return false; this.pay(b.owner, u.cost); b.up = { t: 0, total: u.time, cost: u.cost }; return true; }
  cancelUpgrade(b: Building) { const u = b.up; if (b.dead || !u) return; b.up = null; this.pay(b.owner, u.cost, -1); }
  /** Поднять уровень сразу: так заканчивается улучшение, так же его может выдать сценарий. */
  raise(b: Building, lvl = b.lvl + 1) {
    const max = b.maxHp * (toughness(b.type, lvl) / toughness(b.type, b.lvl)); b.hp = Math.min(max, b.hp + Math.max(0, max - b.maxHp)); b.maxHp = Math.round(max); b.hp = Math.min(b.hp, b.maxHp); b.lvl = lvl; b.up = null; if (lvl >= 3) for (const q of PATHS[b.type] ?? []) { if (!b.paths.includes(q.id)) b.paths.push(q.id); if (lvl >= 5 && !b.mastery.includes(q.id)) b.mastery.push(q.id); } b.def = pathDef(b.type, lvl, b.paths, b.mastery); this.recount(); if (b.type !== 'wall' && !isPlot(b.type)) this.gainXp(b.owner, XP.upgrade); this.events.push({ t: 'upgraded', b });
  }
  /** Между чем сейчас можно выбирать: на втором уровне путь, на четвёртом мастерство в одном из двух. */
  pathsOf(b: Building): Path[] { return b.done && ((b.lvl === 2 && !b.paths.length) || (b.lvl === 4 && !b.mastery.length)) ? PATHS[b.type] ?? [] : []; }
  /** Сила пути, который действует на всё королевство: у мастера больше, без пути обычная. */
  private pathPower(owner: number, id: PathId, k: keyof typeof PATH, none: number) { const p = this.players[owner]; return p?.mastery.has(id) ? MASTER[k] : p?.paths.has(id) ? PATH[k] : none; }
  /** Выбрать путь развития: сразу и бесплатно. */
  choose(b: Building, id: PathId): boolean { if (b.dead || !this.pathsOf(b).some((q) => q.id === id)) return false; if (b.lvl < 4) b.paths = [id]; else b.mastery = [id]; b.def = pathDef(b.type, b.lvl, b.paths, b.mastery); this.recount(); this.events.push({ t: 'path', b, id }); return true; }
  demolish(b: Building) { if (!b.done) { this.pay(b.owner, this.buildCost(b.owner, b.type), -0.75); this.removeBuilding(b); } else this.razed(b, -1); }
  /** Сколько золота стоит 100 единиц ресурса. Считается по лучшему рынку. */
  price(owner: number, buy: boolean) { let l = 1; for (const b of this.buildings) if (b.owner === owner && b.type === 'market' && b.done) l = Math.max(l, b.lvl); return (buy ? PRICE.buy : PRICE.sell)[l] + this.pathPower(owner, 'guild', 'guild', 0) * (buy ? -1 : 1) + (this.studied(owner, 'stores') ? (buy ? -CRAFT.stores : CRAFT.stores) : 0); }
  /** Во сколько золота обойдётся покупка n единиц или сколько дадут за их продажу. Доли золота остаются купцам, иначе мелкими сделками можно было бы наживаться. */
  bill(owner: number, buy: boolean, n: number) { const g = (this.price(owner, buy) * n) / 100; return buy ? Math.ceil(g) : Math.floor(g); }
  /** Сколько единиц можно купить на всё золото. */
  affordable(owner: number) { return Math.floor((Math.floor(this.players[owner].res.gold) * 100) / this.price(owner, true)); }
  trade(owner: number, res: Exclude<Res, 'gold'>, buy: boolean, n = 100): boolean {
    const p = this.players[owner]; if (!this.buildings.some((b) => b.owner === owner && b.type === 'market' && b.done)) return false;
    const g = this.bill(owner, buy, n); if (n < 1 || g < 1) return false; if (buy) { if (p.res.gold < g) return false; p.res.gold -= g; p.res[res] += n; p.earned = Math.max(0, p.earned - g); /* чтобы перепродажа не считалась заработком */ } else { if (p.res[res] < n) return false; p.res[res] -= n; p.res.gold += g; p.earned += g; } return true;
  }

  // ---------- основной шаг ----------
  tick() {
    this.tickNo++; this.time += DT; this.turnDay(); this.buildGrid(); this.runPaths();
    for (const u of [...this.units]) if (!u.dead) this.updateUnit(u);
    this.separate(); for (const b of [...this.buildings]) if (!b.dead) this.updateBuilding(b);
    if (this.tickNo % 20 === 0) this.govern();
    if (this.tickNo % 20 === 0) for (const q of this.nodes) if (q.type === 'fish' && q.amount < q.max) q.amount = Math.min(q.max, q.amount + FISH.regrow);
    this.updateProjectiles(); this.blows.step(DT); if (this.tickNo % 5 === 0) { this.updateFog(); this.updateSites(); } if (this.tickNo % 10 === 0) this.updateLore(); if (this.tickNo % 10 === 0) this.updateChamps(); if (this.tickNo % 10 === 0) this.recount();
    if (!this.over) for (const p of this.players) if (p.ai && !p.defeated) p.ai.update();
    this.places?.update(); if (this.mission && this.tickNo % 10 === 0) this.mission.update(); if (this.peace && this.tickNo % 20 === 0) { this.peace.update(); this.trials?.update(); }
  }
  private buildGrid() { this.grid.clear(); for (const u of this.units) { const k = ((u.z / 4) | 0) * 1000 + ((u.x / 4) | 0); const a = this.grid.get(k); if (a) a.push(u); else this.grid.set(k, [u]); } }
  near(x: number, z: number, r: number, fn: (u: Unit) => void) { const x0 = Math.max(0, ((x - r) / 4) | 0), x1 = ((x + r) / 4) | 0, z0 = Math.max(0, ((z - r) / 4) | 0), z1 = ((z + r) / 4) | 0; for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const a = this.grid.get(j * 1000 + i); if (a) for (const u of a) if (!u.dead) fn(u); } }
  private runPaths() {
    let budget = 12; while (budget-- > 0 && this.pathQueue.length) {
      const q = this.pathQueue.shift()!, u = q.u; if (u.dead || !u.waiting) { budget++; continue; } u.waiting = false;
      const sea = u.def.naval, risk = u.order?.t === 'scout' ? this.threats(u) : null, free = (c: number) => this.canPass(c, u.owner, sea) && !risk?.[c]; const s = free(this.cell(u.x, u.z)) ? { x: u.x, z: u.z } : this.nearestFree(u.x, u.z, u.owner, undefined, sea); if (!s) continue;
      const r = this.pf.find(s.x | 0, s.z | 0, q.rect, q.reach, free, !u.target && this.apart(u, q.rect) ? 5000 : Math.max(16000, this.n * this.n), this.roadCount && !u.def.naval ? (c) => this.roads[c] === u.owner + 1 : undefined); if (!r.ok && !sea && !u.target && u.owner < this.players.length && this.unpocket(u)) { u.path = null; u.pathKey = ''; continue; } u.path = r.pts; u.pi = 0; u.pathOk = r.ok; u.stuck = 0;
    }
  }
  /** Запросить путь, если цель изменилась. */
  private go(u: Unit, rect: Rect, reach: number, key: string) { if (u.pathKey === key && (u.path || u.waiting)) return; u.pathKey = key; u.path = null; u.waiting = true; this.pathQueue.push({ u, rect, reach }); }
  goEntity(u: Unit, e: Entity, reach: number) {
    if (e.kind === 'unit') { const x = e.x | 0, z = e.z | 0; const far = Math.hypot(e.x - u.x, e.z - u.z); const k = far > 8 ? 4 : far > 3 ? 2 : 1; this.go(u, { x0: x, z0: z, x1: x, z1: z }, Math.max(reach, 1), `u${e.id}:${(x / k) | 0}:${(z / k) | 0}`); }
    else this.go(u, { x0: e.cx, z0: e.cz, x1: e.cx + e.size - 1, z1: e.cz + e.size - 1 }, reach, `e${e.id}`);
  }
  private setAct(u: Unit, a: Activity) { if (u.act !== a) { u.act = a; u.actT = this.time; } }
  private face(u: Unit, x: number, z: number, k = 0.35) { const d = Math.atan2(x - u.x, z - u.z); let e = d - u.dir; while (e > Math.PI) e -= 6.28318; while (e < -Math.PI) e += 6.28318; u.dir += e * k; }
  /** Шаг по пути. @returns true, когда путь пройден. */
  follow(u: Unit): boolean {
    if (u.waiting) { return false; } const p = u.path; if (!p) return true; if (u.pi >= p.length) return true;
    const last = u.pi >= p.length - 2; let dx = p[u.pi] - u.x, dz = p[u.pi + 1] - u.z; const d = Math.hypot(dx, dz);
    if (d < (last ? 0.12 : 0.45)) { u.pi += 2; if (u.pi >= p.length) return true; dx = p[u.pi] - u.x; dz = p[u.pi + 1] - u.z; }
    const L = Math.hypot(dx, dz) || 1, sp = (u.cap ? Math.min(u.cap, u.def.speed) : u.def.speed) * (u.carry > 0 && !u.def.naval ? 0.9 : 1) * (u.def.naval ? (this.players[u.owner]?.techs.has('sails') ? FLEET.sails : 1) : this.fights(u) && this.players[u.owner]?.techs.has('march') ? 1.1 : 1), st = Math.min(L, sp * this.gait(u) * (this.roadCount && !u.def.naval && this.roads[this.cell(u.x, u.z)] === u.owner + 1 ? ROAD.speed : 1) * DT); this.setAct(u, 'walk'); this.face(u, u.x + dx, u.z + dz, 0.3); this.shift(u, (dx / L) * st, (dz / L) * st);
    if (this.tickNo % 10 === u.id % 10) { const mv = Math.hypot(u.x - u.lastX, u.z - u.lastZ); u.lastX = u.x; u.lastZ = u.z; if (mv < sp * 0.5 * 0.3) { u.stuck++; const ex = p[p.length - 2] - u.x, ez = p[p.length - 1] - u.z, end = Math.hypot(ex, ez); if (u.stuck >= 2 && end < 1.6) return true; if (u.stuck >= 4 && end < 4) return true; if (u.stuck % 3 === 0) { u.pathKey = ''; } } else u.stuck = Math.max(0, u.stuck - 1); }
    return false;
  }
  shift(u: Unit, dx: number, dz: number) {
    const ok = (x: number, z: number) => this.canPass(this.cell(x, z), u.owner, u.def.naval); if (!ok(u.x, u.z)) { const s = this.nearestFree(u.x, u.z, u.owner, undefined, u.def.naval); if (s) { const L = Math.hypot(s.x - u.x, s.z - u.z) || 1, k = Math.min(L, 0.15); u.x += ((s.x - u.x) / L) * k; u.z += ((s.z - u.z) / L) * k; } return; }
    if (ok(u.x + dx, u.z + dz)) { u.x += dx; u.z += dz; } else if (ok(u.x + dx, u.z)) u.x += dx; else if (ok(u.x, u.z + dz)) u.z += dz;
  }
  private separate() {
    for (const u of this.units) {
      if (u.dead) continue; const busy = u.act === 'chop' || u.act === 'mine' || u.act === 'farm' || u.act === 'build'; let ax = 0, az = 0;
      this.near(u.x, u.z, u.def.naval ? 2 : 1.6, (o) => { if (o === u || !o.def.naval !== !u.def.naval) return; const dx = u.x - o.x, dz = u.z - o.z, r = (u.def.radius + o.def.radius) * (busy ? 0.7 : u.type === 'worker' && o.type === 'worker' ? 0.75 : 1), d2 = dx * dx + dz * dz; if (d2 >= r * r) return; const d = Math.sqrt(d2) || 0.01; const w = u.act === 'attack' || u.hold ? 0.12 : o.act === 'attack' ? 0.6 : 0.38; const k = ((r - d) / d) * w; const a = d < 0.02 ? u.id : 0; ax += dx * k + (a ? Math.cos(a) * 0.05 : 0); az += dz * k + (a ? Math.sin(a) * 0.05 : 0); });
      if (ax || az) { const L = Math.hypot(ax, az), m = Math.min(L, 0.12); this.shift(u, (ax / L) * m, (az / L) * m); }
    }
  }

  private updateUnit(u: Unit) {
    if (this.blows.aloft(u)) return; u.px = u.x; u.pz = u.z; if (u.cd > 0) u.cd -= DT;
    if (u.swing >= 0) { const before = u.swing; u.swing += DT; const w = WINDUP[u.type]; if (before < w && u.swing >= w) this.strike(u); if (u.swing >= Math.max(w + 0.25, this.reload(u) * 0.9)) u.swing = -1; else { const t = this.byId.get(u.target); if (t) this.face(u, t.x, t.z); if (u.def.projectile || u.swing < w) return; } }
    if (u.stun > this.time) { u.swing = -1; this.setAct(u, 'idle'); return; }
    if (u.type === 'worker' && !u.armed && u.target && u.order?.t !== 'attack' && u.order?.t !== 'hunt' && this.rebuff(u)) return;
    const o = u.order; if (!o) { this.idle(u); return; }
    switch (o.t) {
      case 'move': this.go(u, { x0: o.x | 0, z0: o.z | 0, x1: o.x | 0, z1: o.z | 0 }, 0, `m${o.x.toFixed(1)}:${o.z.toFixed(1)}`); if (this.follow(u)) this.next(u); break;
      case 'amove': {
        if (this.engage(u)) break; this.go(u, { x0: o.x | 0, z0: o.z | 0, x1: o.x | 0, z1: o.z | 0 }, 0, `m${o.x.toFixed(1)}:${o.z.toFixed(1)}`);
        if (this.follow(u)) { if (!u.pathOk) { const b = this.nearestBuilding(u, 16); if (b) { u.target = b.id; break; } } this.next(u); } break;
      }
      case 'attack': { const t = this.byId.get(o.id); if (!t || t.kind === 'node') { this.next(u); break; } u.target = t.id; if (!this.fight(u, t)) this.next(u); break; }
      case 'gather': this.gather(u, o.id); break;
      case 'clear': this.clear(u, o); break;
      case 'haul': if (this.peace) this.peace.haul(u); else this.next(u); break;
      case 'tame': this.tame(u, o.id); break;
      case 'scout': this.scout(u); break; case 'hunt': this.hunt(u, o.id); break;
      case 'pen': this.enterPen(u, o.id); break; case 'visit': if (!this.places?.visit(u, o.id)) this.next(u); break;
      case 'return': this.deliver(u); break;
      case 'build': this.construct(u, o.id); break;
      case 'board': this.board(u, o); break;
      case 'pick': this.pickUp(u, o); break;
      case 'land': this.disembark(u, o); break;
    }
  }
  private idle(u: Unit) {
    this.setAct(u, 'idle'); if ((u.def.naval && !u.def.atk) || u.type === 'cart') return; if (u.type === 'worker' && !u.armed) { if (!u.hold && (this.tickNo + u.id) % 20 === 0 && this.players[u.owner] && !this.players[u.owner].ai) { const b = this.nextWorn(u); if (b) this.mendWith([u], b, true); } return; }
    if (u.owner === HERD) { this.graze(u); return; } if (u.owner === WILD) { this.wild(u); return; }
    if ((u.target || !this.players[u.owner] || !isScout(u.type)) && this.engage(u)) return; const d = Math.hypot(u.x - u.homeX, u.z - u.homeZ);
    if (!u.hold && d > 4) { this.go(u, { x0: u.homeX | 0, z0: u.homeZ | 0, x1: u.homeX | 0, z1: u.homeZ | 0 }, 1.5, `h${u.homeX | 0}:${u.homeZ | 0}`); if (this.follow(u)) { u.homeX = u.x; u.homeZ = u.z; } } else if (u.path) { u.path = null; u.pathKey = ''; }
  }
  /** Крестьянин без оружия отбивается от обидчика, но далеко за ним не гонится. @returns true, пока он занят дракой. */
  private rebuff(u: Unit): boolean {
    const t = this.unit(u.target); if (t && Math.hypot(t.x - u.gx, t.z - u.gz) <= MILITIA.leash + this.rangeOf(u) && this.fight(u, t)) return true;
    u.target = 0; u.path = null; u.pathKey = ''; u.waiting = false; u.stuck = 0; return false;
  }
  /** Поиск и бой с ближайшей целью. @returns true, если боец занят врагом. */
  private engage(u: Unit): boolean {
    u.scan -= DT; let t = u.target ? this.byId.get(u.target) : undefined;
    if (t && u.owner === WILD && this.time - u.hurtAt > 4 && this.byFire(t.x, t.z)) t = undefined; if (t && (t.kind === 'node' || !this.hostile(u.owner, t.owner) || (t.kind === 'unit' && this.spared(u, t)))) t = undefined;
    const leash = u.owner === WILD ? LEASH : u.owner === BANDIT ? 9 : u.order ? 14 : 12; if (t && !u.hold && !u.order && Math.hypot(t.x - u.homeX, t.z - u.homeZ) > leash + u.def.range) { t = undefined; u.scan = 0.8; }
    if (u.scan <= 0) { u.scan = 0.4; const better = this.findTarget(u, u.hold ? u.def.range + 0.4 : u.owner === BANDIT ? 6 : u.owner === WILD ? (u.target ? 7 : BEASTS[u.type as BeastId].aggro) : u.def.sight * 0.85); if (better && (!t || t.kind === 'building' || (t.id !== better.id && this.distTo(u, better) + 1.5 < this.distTo(u, t)))) { t = better; u.pathKey = ''; } }
    if (!t) { u.target = 0; return false; } u.target = t.id;
    if (u.hold && this.distTo(u, t) > u.def.range + 0.1) { u.target = 0; return false; }
    if (!this.fight(u, t)) { u.target = 0; u.pathKey = ''; return false; } return true;
  }
  private findTarget(u: Unit, r: number): Unit | Building | undefined {
    let best: Unit | Building | undefined, bs = 1e9; const human = u.owner === 0 && !this.players[0].ai, dim = u.owner >= BANDIT || !this.dark ? r : this.dimSight(u, r);
    if (u.type !== 'catapult') this.near(u.x, u.z, r, (o) => { if (!this.hostile(u.owner, o.owner) || (o.owner >= BANDIT && !human && u.order) || this.spared(u, o)) return; const d = Math.hypot(o.x - u.x, o.z - u.z); if (d > r || (d > dim && !this.lit[this.cell(o.x, o.z)]) || (u.owner === WILD && this.byFire(o.x, o.z)) || (o.def.naval && !u.def.naval && (!u.def.projectile || d > this.rangeOf(u) + 0.4)) || (u.type === 'bombard' && !o.def.naval) || (u.type === 'fireship' && (!o.def.naval || o.def.hp < 150))) return; let s = d - (u.def.bonus?.[o.def.cls] ? 1.5 : 0) + (o.type === 'worker' ? 1.5 : 0); if (o.target === u.id) s -= 1; if (s < bs && this.canReach(u, o)) { bs = s; best = o; } });
    if (best || u.owner === WILD || (u.owner === BANDIT && !u.order)) return best;
    if (u.type === 'fireship') return best; const siege = u.type === 'catapult' || u.type === 'bombard', active = !!u.order || siege;
    for (const b of this.buildings) { if (!this.hostile(u.owner, b.owner) || b.type === 'camp' && !human || (!active && !b.def.atk)) continue; if (isPlot(b.type) || (b.type === 'wall' && !siege)) continue; const d = this.rectDist(u.x, u.z, b); if (d > r + 1) continue; const s = d + (b.type === 'tower' ? -3 : b.type === 'castle' ? -1.5 : b.type === 'wall' ? 5 : 2); if (s < bs && this.canReach(u, b)) { bs = s; best = b; } }
    return best;
  }
  private nearestBuilding(u: Unit, r: number) { let best: Building | undefined, bd = r; for (const b of this.buildings) { if (!this.hostile(u.owner, b.owner) || b.type === 'camp') continue; const d = this.rectDist(u.x, u.z, b); if (d < bd) { bd = d; best = b; } } return best; }
  private fight(u: Unit, t: Unit | Building): boolean {
    if ((!this.hostile(u.owner, t.owner) && t.owner !== HERD) || !this.canReach(u, t)) return false; const range = this.rangeOf(u), d = this.distTo(u, t);
    if (d <= range + (t.kind === 'building' ? 0.45 : 0.05)) {
      if (u.def.minRange && d < u.def.minRange && !(u.def.naval && t.kind === 'building')) { return false; }
      u.path = null; u.pathKey = ''; u.waiting = false; this.face(u, t.x, t.z); if (u.type === 'boar' && u.act === 'walk' && this.players[u.owner]) u.rush = this.time - u.actT > GIFT.rush.run; this.setAct(u, 'attack'); if (u.cd <= 0 && u.swing < 0) { u.swing = 0; u.cd = this.reload(u); } return true;
    }
    this.goEntity(u, t, u.def.projectile ? Math.max(1.5, range - 0.6) : 1.5); if (this.follow(u)) { u.pathKey = ''; if (u.pathOk && t.kind === 'unit' && !u.def.projectile && d < 2.5) { /* путь кончается в клетке от цели: последний шаг делаем прямо к ней, иначе короткое оружие не достаёт */ const L = Math.hypot(t.x - u.x, t.z - u.z) || 1, st = u.def.speed * DT; this.setAct(u, 'walk'); this.face(u, t.x, t.z); this.shift(u, ((t.x - u.x) / L) * st, ((t.z - u.z) / L) * st); } if (!u.pathOk) { if (!u.def.naval && (t.kind === 'building' || u.def.projectile)) { const b = this.nearestBuilding(u, 5); if (b && b !== t) { u.target = b.id; if (u.order?.t === 'attack') u.queue.unshift({ ...u.order }), (u.order = { t: 'attack', id: b.id }); return true; } } return false; } } return true;
  }
  /** Воин, а не крестьянин, машина или зверь. */
  private soldier(d: UnitDef) { return !isCivil(d) && d.cls !== 'siege' && d.cls !== 'beast' && d.cls !== 'ship'; }
  rangeOf(u: Unit) { if (u.def.cls === 'ship') return u.def.range + (u.def.projectile && this.players[u.owner]?.techs.has('ballistas') ? FLEET.ballistas.range : 0); return u.def.range + (u.def.cls === 'siege' && this.players[u.owner]?.techs.has('siegecraft') ? SCI.siege.range : 0) + (u.def.projectile === 'arrow' && this.players[u.owner]?.techs.has('arrows2') ? 1 : 0); }
  atkOf(u: Unit) { if (u.def.cls === 'beast') return this.fangs(u); const t = this.players[u.owner]?.techs; if (!t) return u.def.atk; const r = u.def.cls; if (u.type === 'worker') return u.def.atk + MILITIA.atk[this.militia(u.owner)]; if (r === 'ship') return u.def.atk + (u.def.projectile === 'arrow' ? (t.has('arrows1') ? 1 : 0) + (t.has('arrows2') ? 1 : 0) + (t.has('ballistas') ? FLEET.ballistas.atk : 0) : 0); if (r === 'siege' || isCivil(u.def)) return u.def.atk; return u.def.atk + (isChamp(u.type) ? this.growth(u, GROW.atk) : 0) + (u.bold ? 3 : 0) + (u.type === 'cavalry' && t.has('lances') ? CRAFT.lances : 0) + this.pathPower(u.owner, 'edge', 'edge', 0) + (t.has('legend') ? SCI.legend : 0) + (this.has(u.owner, 'banner') ? 2 : 0) + (u.def.projectile === 'arrow' ? (t.has('arrows1') ? 2 : 0) + (t.has('arrows2') ? 3 : 0) + (t.has('arrows3') ? SCI.arrows3 : 0) : (t.has('blades1') ? 3 : 0) + (t.has('blades2') ? 4 : 0) + (t.has('blades3') ? SCI.blades3 : 0)); }
  armorOf(u: Unit, pierce: boolean) { const t = this.players[u.owner]?.techs; return (pierce ? u.def.pierce : u.def.armor) + (t && !isCivil(u.def) && u.def.cls !== 'siege' && u.def.cls !== 'beast' && u.def.cls !== 'ship' ? (t.has('armor1') ? 2 : 0) + (t.has('armor2') ? 2 : 0) + (t.has('armor3') ? SCI.armor3 : 0) : 0) + (this.shoulder(u) ? MILITIA.wall.armor : 0) + (pierce && (u.type === 'spearman' || u.type === 'swordsman') && t?.has('shields') ? CRAFT.shields : 0) + (u.blessed > this.time ? Math.max(PATH.bless, this.pathPower(u.owner, 'blessing', 'bless', 0)) : 0) + (u.guarded > this.time ? HERO.friend : 0); }
  private strike(u: Unit) {
    const t = this.byId.get(u.target); if (!t || t.kind === 'node') return; if (u.order?.t === 'hunt') { if (t.kind === 'unit') this.shoot('spear', u.x, 0.9, u.z, t, HUNT.dmg, u.owner, u.id); return; } const atk = this.atkOf(u) * tipsy(u, this.time); if (u.type === 'fireship') { this.blaze(u); return; } if (this.lost(u)) return;
    if (u.def.projectile) for (let i = 0; i < (u.def.volley ?? 1); i++) this.shoot(u.def.projectile, u.x + (i ? this.rng.range(-0.5, 0.5) : 0), u.def.projectile === 'boulder' ? 1.6 : u.type === 'cog' ? 1.7 : 0.8, u.z + (i ? this.rng.range(-0.5, 0.5) : 0), t, atk + (t.kind === 'unit' ? u.def.bonus?.[t.def.cls] ?? 0 : 0), u.owner, u.id, (u.def.splash ?? 0) + (u.type === 'catapult' && this.studied(u.owner, 'grapeshot') ? CRAFT.grapeshot : 0), (u.def.bonus?.building ?? 0) + (u.def.cls === 'siege' && this.players[u.owner]?.techs.has('siegecraft') ? SCI.siege.building : 0), u.def.projectile === 'boulder'); if (u.def.projectile) return;
    if (this.distTo(u, t) > u.def.range + 1.1) return;
    const rush = u.rush; u.rush = false; if (u.type === 'bear' && this.players[u.owner]) this.near(t.x, t.z, GIFT.sweep.r + 1, (o) => { if (o !== t && this.hostile(u.owner, o.owner) && !o.def.naval && !this.spared(u, o) && Math.hypot(o.x - t.x, o.z - t.z) < GIFT.sweep.r + o.def.radius) this.hurt(o, atk * GIFT.sweep.part - this.armorOf(o, false), u.owner, u.id); });
    if (t.kind === 'unit') { let d = atk + (u.def.bonus?.[t.def.cls] ?? 0) + (u.type === 'spearman' && (t.def.cls === 'cavalry' || t.def.cls === 'beast') && this.studied(u.owner, 'pikes') ? CRAFT.pikes : 0) - this.armorOf(t, false); if (rush) { d += GIFT.rush.atk; t.swing = -1; t.cd = Math.max(t.cd, GIFT.rush.stun); const L = Math.hypot(t.x - u.x, t.z - u.z) || 1; this.shift(t, ((t.x - u.x) / L) * 0.6, ((t.z - u.z) / L) * 0.6); this.events.push({ t: 'rush', x: t.x, z: t.z }); } if (u.order?.t === 'tame' && u.order.id === t.id) d = Math.min(d, t.hp - 1); /* ослабить, а не убить */ this.hurt(t, d, u.owner, u.id); this.events.push({ t: 'hit', x: t.x, z: t.z, metal: t.def.armor > 0 }); }
    else { this.damageB(t, atk * 0.4 + (u.def.bonus?.building ?? 0) - (BUILD_ARMOR[t.type] ?? 2), u.owner); this.events.push({ t: 'hit', x: u.x, z: u.z, metal: false }); const s = t.def.spikes; /* шипы ранят, но тревогу у хозяина воина не поднимают */ if (s && t.done && !t.dead) { if (u.hp > s) u.hp -= s; else this.hurt(u, s, t.owner, 0); } }
  }
  private shoot(type: Shot, x: number, y: number, z: number, t: Unit | Building, dmg: number, owner: number, src: number, splash = 0, bonusB = 0, siege = false): Projectile {
    const d = Math.hypot(t.x - x, t.z - z); const sp = type === 'arrow' ? 15 : type === 'light' || type === 'spear' ? 13 : type === 'stone' ? 12 : type === 'ball' ? 19 : type === 'bolt' ? 22 : 8.5; let tx = t.x, tz = t.z; if (t.kind === 'building') { tx = Math.max(t.cx + 0.3, Math.min(t.cx + t.size - 0.3, x)); tz = Math.max(t.cz + 0.3, Math.min(t.cz + t.size - 0.3, z)); }
    const p: Projectile = { id: this.nextId++, type, x0: x, y0: this.height(x, z) + y, z0: z, x1: tx, z1: tz, t: 0, dur: Math.max(0.15, d / sp), target: t.id, dmg, owner, src, splash, bonusB, siege }; this.projectiles.push(p); this.events.push({ t: 'shoot', x, z, type }); return p;
  }
  private updateProjectiles() {
    for (const p of this.projectiles) {
      p.t += DT; const t = this.byId.get(p.target); if ((p.type === 'arrow' || p.type === 'bolt' || p.type === 'spear' || p.type === 'stone' || p.type === 'light') && t?.kind === 'unit') { p.x1 = t.x; p.z1 = t.z; } if (p.t < p.dur) continue;
      if (p.splash) {
        this.events.push({ t: 'impact', x: p.x1, z: p.z1 }); this.near(p.x1, p.z1, p.splash, (u) => { if (this.hostile(u.owner, p.owner) && Math.hypot(u.x - p.x1, u.z - p.z1) < p.splash + u.def.radius) { this.hurt(u, p.dmg - this.armorOf(u, true) * 0.5, p.owner, p.src); if (p.fire) this.ignite(u, p.fire, p.owner); } });
        for (const b of [...this.buildings]) if ((this.hostile(b.owner, p.owner) && this.rectDist(p.x1, p.z1, b) < 0.4) || (b.sacred && this.rectDist(p.x1, p.z1, b) < p.splash)) this.damageB(b, p.dmg + p.bonusB, p.owner);
      } else if (t?.kind === 'unit' && p.type === 'arrow' && this.clouds.length && this.smoked(t.x, t.z, t.owner, true) && this.rng.next() < HERO.smoke.cover) { /* стрела ушла в дым */ } else if (t?.kind === 'unit') { this.hurt(t, p.dmg - (p.pierce ? 0 : this.armorOf(t, true)), p.owner, p.src); if (p.fire) { this.ignite(t, p.fire, p.owner); if (p.spread) this.near(t.x, t.z, p.spread, (u) => { if (u !== t && this.hostile(u.owner, p.owner) && !this.shy(u) && Math.hypot(u.x - t.x, u.z - t.z) <= p.spread!) this.ignite(u, FLAME.sec, p.owner); }); } if (t.owner !== HERD) this.events.push({ t: 'hit', x: t.x, z: t.z, metal: false }); } else if (t?.kind === 'building') this.damageB(t, p.dmg * 0.25 - 1 + (p.fire ? FLAME.building : 0), p.owner);
    }
    this.projectiles = this.projectiles.filter((p) => p.t < p.dur);
  }
  /** Зверь, которого сейчас приручают или уже усмирили: здания его не трогают. */
  private shy(u: Unit) { return u.owner === WILD && Math.max(u.calm, u.wanted) > this.time; }
  /** Поджечь бойца. Облитый маслом горит вдвое дольше. */
  ignite(u: Unit, sec: number, by: number) { if (u.dead) return; u.burn = Math.max(u.burn, this.time + sec * (u.wet > this.time ? 2 : 1)); u.burnBy = by; }
  private alert(x: number, z: number, owner: number) { if (owner === 0 && this.time - this.alertAt > 14) { this.alertAt = this.time; this.events.push({ t: 'attacked', x, z, owner }); } this.players[owner]?.ai?.onAttacked(x, z); }
  hurt(u: Unit, dmg: number, by: number, src: number) {
    if (u.dead || this.blows.aloft(u)) return; u.hp -= Math.max(1, dmg); u.hurtAt = this.time; if (u.owner === HERD) { const s = this.unit(src); this.scare(u.camp, s ?? u); if (u.hp <= 0) this.fell(u); return; } this.alert(u.x, u.z, u.owner);
    if (u.hp <= 0 && u.kept > this.time && !u.saved) { u.saved = true; u.hp = u.maxHp / 3; this.events.push({ t: 'saved', u }); }
    if (u.hp <= 0) { this.credit(by, u); this.kill(u); const k = this.players[by]; if (k) k.stats.killed++; if (k && u.owner === WILD) { const n = BEASTS[u.type as BeastId].meat; k.res.food += n; this.events.push({ t: 'deposit', x: u.x, z: u.z, owner: by, res: 'food', n }); } return; }
    const s = this.unit(src); if (s && !u.target && (!u.hold || !this.fights(u)) && !(u.def.naval && !u.def.projectile) && u.type !== 'cart' && this.answers(u) && this.canReach(u, s) && this.distTo(u, s) < (u.type === 'worker' && !u.armed ? MILITIA.leash : 14)) { u.target = s.id; if (!this.fights(u)) u.hold = false; u.gx = u.x; u.gz = u.z; u.pathKey = ''; }
    if (s && u.camp) for (const o of this.units) if (o.camp === u.camp && !o.target) o.target = s.id;
  }
  kill(u: Unit) { if (u.cargo.length) { const p = this.players[u.owner], n = u.cargo.length; if (p) { p.stats.lost += n; p.pop -= u.cargo.reduce((s, c) => s + c.def.pop, 0); } u.cargo = []; this.events.push({ t: 'drowned', ship: u, n }); } u.dead = true; u.hp = 0; this.byId.delete(u.id); this.units.splice(this.units.indexOf(u), 1); const p = this.players[u.owner]; if (p) { p.stats.lost++; p.pop -= u.def.pop; } this.events.push({ t: 'death', u }); }
  /** Убрать бойца с карты без боя: он дошёл, куда нужно. */
  leave(u: Unit) { u.dead = true; this.byId.delete(u.id); this.units.splice(this.units.indexOf(u), 1); this.recount(); }
  damageB(b: Building, dmg: number, by: number) { if (b.dead) return; b.hp -= Math.max(1, dmg); b.hurtAt = this.time; this.alert(b.x, b.z, b.owner); if (b.hp <= 0) this.razed(b, by); }
  private razed(b: Building, by: number) {
    this.removeBuilding(b); this.events.push({ t: 'collapse', b }); while (b.pen.length) this.unpen(b, 0); const k = this.players[by]; if (k) k.stats.razed++;
    if (b.type === 'camp' && k) { const gold = 150, r = this.rng.pick(['wood', 'food', 'stone'] as const); k.res.gold += gold; k.earned += gold; k.res[r] += 150; this.events.push({ t: 'loot', x: b.x, z: b.z, owner: by, text: `Добыча: +${gold} золота, +150 ${({ wood: 'дерева', food: 'еды', stone: 'камня' })[r]}` }); }
    if (b.type === 'castle' && this.players[b.owner] && !this.buildings.some((q) => q.owner === b.owner && q.type === 'castle')) this.defeat(b.owner);
  }
  private defeat(p: number) {
    const pl = this.players[p]; if (pl.defeated) return; pl.defeated = true; this.events.push({ t: 'defeat', owner: p }); for (const u of this.units.filter((q) => q.owner === p)) this.kill(u);
    for (const b of this.buildings.filter((q) => q.owner === p)) { this.removeBuilding(b); this.events.push({ t: 'collapse', b }); }
    if (p === 0) this.conclude(false); else if (!this.mission && this.players.every((q) => q.id === 0 || q.defeated)) this.conclude(true);
  }
  conclude(win: boolean) { if (this.over) return; this.over = win ? 'win' : 'lose'; this.events.push({ t: 'end', win }); }
  surrender() { const c = this.buildings.filter((b) => b.owner === 0 && b.type === 'castle'); c.forEach((b) => this.razed(b, -1)); if (!this.players[0].defeated) this.defeat(0); }

  // ---------- ополчение ----------
  /** Сражается ли боец сам: любой воин и крестьянин, взявший оружие. */
  fights(u: Unit) { return u.armed || !isCivil(u.def); }
  /** Уровень выучки крестьян королевства, от 1 до 3. */
  militia(owner: number) { const t = this.players[owner]?.techs; return t?.has('militia2') ? 3 : t?.has('militia1') ? 2 : 1; }
  /** Станет ли боец отвечать на удар. Работающий крестьянин бросает дело, только если знает «Отпор». */
  private answers(u: Unit) { const o = u.order; if (u.type !== 'worker' || u.armed) return !o || o.t === 'amove'; return !o || (this.militia(u.owner) > 1 && (o.t === 'gather' || o.t === 'return' || o.t === 'build' || o.t === 'clear')); }
  /** «Плечом к плечу»: рядом с ополченцем стоят товарищи. */
  shoulder(u: Unit) { if (!u.armed || this.militia(u.owner) < 3) return false; let k = 0; this.near(u.x, u.z, MILITIA.wall.near, (o) => { if (o !== u && o.armed && o.owner === u.owner && Math.hypot(o.x - u.x, o.z - u.z) <= MILITIA.wall.near) k++; }); return k >= MILITIA.wall.mates; }
  /** Дать крестьянам оружие. Своё дело они запоминают. */
  arm(us: Unit[]) { for (const u of us) if (u.type === 'worker' && !u.armed && !u.dead) { const o = u.order; u.job = o && (o.t === 'gather' || o.t === 'build' || o.t === 'clear') ? o : u.lastRes ? { t: 'gather', id: u.lastNode } : null; this.give(u, null); u.armed = true; u.hold = false; } }
  /** Вернуть ополченцев к прежней работе. Если её больше нет, они ищут такую же у замка. */
  disarm(us: Unit[]) {
    for (const u of us) {
      if (!u.armed || u.dead) continue; const j = u.job, c = this.castle(u.owner); u.armed = false; u.job = null; u.hold = false; let o: Order | null = null;
      if (j?.t === 'build') { const b = this.building(j.id); if (b && (!b.done || b.hp < b.maxHp)) o = j; } else if (j?.t === 'gather' && this.byId.has(j.id)) o = j; else if (j?.t === 'clear' && marked(this, u.owner).length) o = j;
      if (!o && u.lastRes) { const n = this.findNode(u.owner, u.x, u.z, u.lastRes, 14, u) ?? (c && this.findNode(u.owner, c.x, c.z, u.lastRes, 30, u)) ?? (c && u.lastRes === 'food' ? this.freeFarm(u.owner, c.x, c.z, u) : undefined); if (n) o = { t: 'gather', id: n.id }; }
      this.give(u, o);
    }
  }
  /** Набат: все крестьяне берутся за оружие и сбегаются к замку. */
  alarm(owner: number) { const c = this.castle(owner), us = this.units.filter((u) => u.owner === owner && u.type === 'worker' && !u.armed); this.arm(us); if (c && us.length) this.orderMove(us, c.x, c.z + c.size / 2 + 2.5, true); return us.length; }
  /** «Град камней»: каждый готовый ополченец мечет камень в ближайшего врага. @returns причину, если сейчас нельзя. */
  sling(us: Unit[]): string | null {
    const able = us.filter((u) => u.armed && !u.dead && this.players[u.owner]?.techs.has('slings')); if (!able.length) return 'Это умеет только ополчение, изучившее пращи';
    const ready = able.filter((u) => u.ready <= this.time); if (!ready.length) return `Готово через ${Math.ceil(Math.min(...able.map((u) => u.ready)) - this.time)} с`; let n = 0;
    for (const u of ready) {
      let t: Unit | null = null, bd: number = MILITIA.sling.range; this.near(u.x, u.z, bd + 1, (o) => { if (!this.hostile(u.owner, o.owner)) return; const d = this.distTo(u, o); if (d < bd) { bd = d; t = o; } });
      if (t) { this.shoot('stone', u.x, 1, u.z, t, MILITIA.sling.dmg, u.owner, u.id); u.ready = this.time + MILITIA.sling.wait; n++; }
    }
    return n ? null : 'Рядом нет врагов';
  }

  // ---------- труд ----------
  /** Сколько груза берёт работник или лодка. */
  capOf(u: Unit) { return u.type === 'fishboat' ? FISH.hold : u.type === 'worker' && this.players[u.owner]?.techs.has('barrows') ? CARRY_BARROW : CARRY; }
  /** Найти лодке ближайшее разведанное дело. */
  autoSail(u: Unit): boolean { const q = this.findNode(u.owner, u.x, u.z, u.type === 'fishboat' ? 'food' : 'gold', 999, u); if (q) this.give(u, { t: 'gather', id: q.id }); return !!q; }
  /** Рейс: рыбачить или грузиться у купца, потом домой в порт. */
  private sail(u: Unit, e: ResNode) {
    const fish = e.type === 'fish', cap = this.capOf(u); u.lastNode = e.id; u.lastRes = u.carryRes = fish ? 'food' : 'gold'; if (u.carry >= cap - 0.001) { if (!this.dropFor(u.owner, u.lastRes, u.x, u.z, u)) { this.setAct(u, 'idle'); return; } this.deliver(u); return; }
    if (this.rectDist(u.x, u.z, e) <= 1.0) {
      u.path = null; u.pathKey = ''; if (!fish) { this.work(u, e.x, e.z, 'farm'); u.carry = Math.min(cap, u.carry + (cap / TRADE.load) * DT); return; }
      const k = Math.min(e.amount, FISH.rate * (this.players[u.owner]?.gatherMul ?? 1) * this.pathPower(u.owner, 'nets', 'nets', 1) * (this.studied(u.owner, 'lures') ? CRAFT.lures : 1) * DT, cap - u.carry); if (k > 0.001) { this.work(u, e.x, e.z, 'farm'); u.carry += k; e.amount -= k; e.hitAt = this.time; } else this.setAct(u, 'idle');
      if (e.amount < 1 && this.tickNo % 40 === u.id % 40) { const alt = this.findNode(u.owner, u.x, u.z, 'food', 999, u, e.id); if (alt) { u.order = { t: 'gather', id: alt.id }; u.pathKey = ''; } } return;
    }
    // лишние у косяка или купца ищут другое место; старшие остаются
    if (this.tickNo % 20 === u.id % 20 && this.units.filter((o) => o.id < u.id && o.order?.t === 'gather' && o.order.id === e.id).length >= (fish ? 2 : TRADE.ships)) { const alt = this.findNode(u.owner, u.x, u.z, u.lastRes, 999, u, e.id); if (alt) { u.order = { t: 'gather', id: alt.id }; u.pathKey = ''; return; } if (!fish) { this.next(u); return; } }
    this.goEntity(u, e, 1.0); if (this.follow(u) && this.rectDist(u.x, u.z, e) > 1.0) { u.pathKey = ''; if (!u.pathOk || ++u.stuck > 12) this.next(u); }
  }
  private gather(u: Unit, id: number) {
    const e = this.byId.get(id); if (u.def.naval) { if (e?.kind === 'node') this.sail(u, e); else this.next(u); return; } if (e?.kind === 'node') {
      if (!isOre(e.type)) { this.goEntity(u, e, 1); if (this.follow(u)) this.next(u); return; }
      const res = NODES[e.type].res; u.lastRes = res; u.lastNode = id; if (u.carry > 0 && u.carryRes !== res) { u.carry = 0; }
      const meat = e.type === 'carcass', cap = this.capOf(u) * (meat ? HUNT.load : 1); u.meat = meat; if (u.carry >= cap) { this.deliver(u); return; }
      const max = e.type === 'tree' ? 3 : e.type === 'berries' ? 3 : 7;
      if (this.rectDist(u.x, u.z, e) <= 1.0) { u.path = null; u.pathKey = ''; this.work(u, e.x, e.z, res === 'wood' ? 'chop' : res === 'food' ? 'farm' : 'mine'); u.carryRes = res; const k = Math.min(e.amount, this.rate(u, GATHER[res], res) * (meat ? HUNT.carve : 1) * DT, cap - u.carry); u.carry += k; e.amount -= k * this.wear(u.owner, e, res); e.hitAt = this.time; if (e.amount <= 0.001) { this.events.push({ t: 'fell', n: e }); this.removeNode(e); if (u.carry < 4) this.retask(u, res, e.x, e.z); } return; }
      if (this.tickNo % 20 === u.id % 20 && this.usersOf(id, u.id) >= max) { const alt = this.findNode(u.owner, e.x, e.z, res, 10, u); if (alt && alt.id !== id) { u.order = { t: 'gather', id: alt.id }; u.pathKey = ''; } }
      this.goEntity(u, e, 1.0); if (this.follow(u) && this.rectDist(u.x, u.z, e) > 1.0) { if (u.stuck > 1 || !u.pathOk) { const alt = this.findNode(u.owner, u.x, u.z, res, 14, u, id); if (alt) { u.order = { t: 'gather', id: alt.id }; u.pathKey = ''; u.stuck = 0; } else this.next(u); } else { u.pathKey = ''; u.stuck++; } } return;
    }
    if (e?.kind === 'building' && e.def.plot && e.owner === u.owner) {
      const { res, rate } = e.def.plot, cap = this.capOf(u); u.meat = false; if (!e.done) { this.construct(u, id); return; } u.lastRes = res; u.lastNode = id; if (u.carry > 0 && u.carryRes !== res) u.carry = 0; if (u.carry >= cap) { this.deliver(u); return; }
      if (this.tickNo % 20 === u.id % 20 && this.units.some((o) => o !== u && o.owner === u.owner && o.order?.t === 'gather' && o.order.id === id && o.id < u.id)) { const f = this.freeFarm(u.owner, e.x, e.z, u, res); if (f) { u.order = { t: 'gather', id: f.id }; u.pathKey = ''; } else this.retask(u, res, e.x, e.z); return; }
      if (this.rectDist(u.x, u.z, e) <= 0.02 && (!u.path || u.pi >= u.path.length)) { this.work(u, e.x, e.z, 'farm'); u.carryRes = res; u.carry = Math.min(cap, u.carry + this.rate(u, rate, res, res === 'food') * (1 + (e.def.aid?.per ?? 0) * e.aided) * e.rich * (e.rich > 1 && this.studied(u.owner, 'manure') ? CRAFT.manure : 1) * (res === 'food' && this.has(u.owner, 'chalice') ? CHALICE : 1) * (e.def.yield ?? 1) * this.tuning(e, 'work') * (isCrop(e.type) && this.players[u.owner].techs.has('rotation') ? SCI.rotation : 1) * DT); return; }
      const k = ((this.time / 20) | 0) + u.id, s = e.size, pen = !isCrop(e.type) /* у загона сзади хлев, работают перед ним */, sx = e.cx + (k % s), sz = e.cz + (pen ? s - 1 - (((k * 7) / 3 | 0) % 2) : ((k * 7) / 3 | 0) % s); if (!u.path && !u.waiting) this.go(u, { x0: sx, z0: sz, x1: sx, z1: sz }, 0, `f${id}:${sx}:${sz}`); if (this.follow(u)) u.path = null; return;
    }
    if (u.lastRes) this.retask(u, u.lastRes, u.x, u.z); else this.next(u);
  }
  /** Валит отмеченные деревья одно за другим. Почти всё идёт в щепу и пни, поэтому выходит быстрее, чем рубка на склад, но дерева с неё меньше. */
  private clear(u: Unit, o: Clearing) {
    const e = this.byId.get(o.id); if (e?.kind !== 'node' || !isMarked(e, u.owner)) {
      if (o.id) { o.id = 0; u.path = null; u.pathKey = ''; u.stuck = 0; } else if (u.act === 'idle' && (this.tickNo + u.id) % 20) return; const free = marked(this, u.owner).filter((q) => crewOf(this, q, u) < CLEAR.crew), land = this.land[this.cell(u.x, u.z)]; let best: ResNode | undefined, bd = 1e9;
      for (const q of free) { if (o.skip.includes(q.id)) continue; const d = Math.hypot(q.x - u.x, q.z - u.z) + crewOf(this, q, u) * 2; if (d < bd && this.reachable(q, u.owner, land)) { bd = d; best = q; } } if (best) { o.id = best.id; return; }
      // до середины чащи доберутся, когда соседи свалят край
      if (free.length && this.units.some((q) => q !== u && q.owner === u.owner && q.order?.t === 'clear' && q.order.id)) { this.setAct(u, 'idle'); return; }
      if (free.length) this.events.push({ t: 'note', owner: u.owner, text: 'К отмеченным деревьям не подойти. Отметьте лес и вокруг них' }); if (u.queue.length) this.next(u); else this.begin(u, o.back); return;
    }
    if (this.rectDist(u.x, u.z, e) <= 1.0) {
      u.path = null; u.pathKey = ''; this.work(u, e.x, e.z, 'chop'); const k = Math.min(e.amount, this.rate(u, GATHER.wood, 'wood') * CLEAR.speed * DT); e.amount -= k; e.cut = (e.cut ?? 0) + k; e.hitAt = this.time; if (e.amount > 0.001) return;
      const p = this.players[u.owner], n = Math.round(e.cut * CLEAR.keep); p.res.wood += n; p.stats.gathered += n; if (n) this.events.push({ t: 'deposit', x: e.x, z: e.z, owner: u.owner, res: 'wood', n }); this.events.push({ t: 'fell', n: e }); this.removeNode(e);
      for (const q of this.units) if (q.owner === u.owner && q.order?.t === 'clear') q.order.skip.length = 0; if (!marked(this, u.owner).length) this.events.push({ t: 'cleared', owner: u.owner, x: e.x, z: e.z }); return;
    }
    this.goEntity(u, e, 1.0); if (this.follow(u) && this.rectDist(u.x, u.z, e) > 1.0) { if (u.stuck > 1 || !u.pathOk) { o.skip.push(e.id); o.id = 0; u.path = null; u.pathKey = ''; u.stuck = 0; } else { u.pathKey = ''; u.stuck++; } }
  }
  /** Лесничий и глубокие жилы берегут то, что растёт и лежит рядом. */
  private wear(owner: number, e: ResNode, res: Res) {
    const id: PathId | null = res === 'wood' ? 'forester' : res === 'food' ? null : 'deep'; if (!id || !this.players[owner].paths.has(id)) return 1;
    let k = 1; for (const b of this.buildings) if (b.owner === owner && b.paths.includes(id) && Math.hypot(b.x - e.x, b.z - e.z) <= PATH.near) k = Math.min(k, (b.mastery.includes(id) ? MASTER : PATH).wear); return k;
  }
  private rate(u: Unit, base: number, res: Res, tools = true) { const p = this.players[u.owner]; const t = p.techs; return base * p.gatherMul * this.holiday(u.owner) * (res === 'food' && this.knows(u.owner, 'bread') ? HERO.bread : 1) * (1 + labour(p.mood)) * (this.peace?.help(u.owner, res) ?? 1) * (t.has('colleges') ? SCI.colleges : 1) * (t.has('plenty') ? SCI.plenty : 1) * (!tools ? 1 : ((res === 'wood' && t.has('saws')) || (res === 'food' && t.has('plough')) || ((res === 'stone' || res === 'gold') && t.has('picks')) ? 1.25 : 1) * (t.has(res === 'wood' ? 'saws2' : res === 'food' ? 'plough2' : 'picks2') ? CRAFT.gather : 1)); }
  private work(u: Unit, x: number, z: number, a: Activity) { this.setAct(u, a); this.face(u, x, z, 0.25); if ((this.tickNo + u.id * 7) % 26 === 0) this.events.push({ t: 'work', x: u.x, z: u.z, act: a }); }
  findNode(owner: number, x: number, z: number, res: Res, r: number, u?: Unit, not = 0): ResNode | undefined {
    let best: ResNode | undefined, bs = 1e9; const human = owner === 0 && !this.players[0].ai, shore = u?.def.naval ? 0 : u ? this.land[this.cell(u.x, u.z)] : this.landAt(x, z);
    for (const q of this.nodes) { if (!isOre(q.type) || NODES[q.type].res !== res || q.id === not || !NODES[q.type].sea !== !u?.def.naval) continue; if (u?.def.naval && (this.body[q.cz * this.n + q.cx] !== this.body[this.cell(u.x, u.z)] || (q.type === 'fish' && q.amount < 40))) continue; const d = Math.hypot(q.x - x, q.z - z); if (d > r) continue; if (human && !this.isExplored(q.x, q.z)) continue; const s = d + (u ? Math.hypot(q.x - u.x, q.z - u.z) * 0.3 : 0); if (s < bs && (u?.def.naval || this.reachable(q, owner, shore)) && this.usersOf(q.id, u?.id) < (q.type === 'merchant' ? TRADE.ships : q.size > 1 ? 7 : 2)) { bs = s; best = q; } } return best;
  }
  private reachable(q: { cx: number; cz: number; size: number }, owner: number, land = 0) { for (let j = q.cz - 1; j <= q.cz + q.size; j++) for (let i = q.cx - 1; i <= q.cx + q.size; i++) if (this.canPass(j * this.n + i, owner) && (!land || this.land[j * this.n + i] === land)) return true; return false; }
  private freeFarm(owner: number, x: number, z: number, u: Unit, res: Res = 'food') { let best: Building | undefined, bd = 16; for (const b of this.buildings) if (b.owner === owner && b.def.plot?.res === res) { const d = Math.hypot(b.x - x, b.z - z); if (d < bd && this.usersOf(b.id, u.id) === 0) { bd = d; best = b; } } return best; }
  private retask(u: Unit, res: Res, x: number, z: number) {
    if (res === 'food' && u.prey && this.chase(u)) return;
    const n = this.findNode(u.owner, x, z, res, 13, u) ?? (res === 'food' || res === 'gold' ? this.freeFarm(u.owner, x, z, u, res) : undefined); if (n) { u.order = { t: 'gather', id: n.id }; u.pathKey = ''; u.path = null; u.stuck = 0; } else if (u.carry > 0.5) { u.order = { t: 'return' }; u.pathKey = ''; } else this.next(u);
  }
  dropFor(owner: number, res: Res, x: number, z: number, u?: Unit) { const sea = u?.def.naval ? this.body[this.cell(u.x, u.z)] : 0; let best: Building | undefined, bd = 1e9; for (const b of this.buildings) if (b.owner === owner && b.done && b.def.drop?.includes(res === 'gold' && sea ? 'food' : res) && (!sea || b.body === sea)) { const d = this.rectDist(x, z, b); if (d < bd) { bd = d; best = b; } } return best; }
  private deliver(u: Unit) {
    if (!u.carryRes || u.carry <= 0) { this.next(u); return; } const b = this.dropFor(u.owner, u.carryRes, u.x, u.z, u); if (!b) { this.next(u); return; }
    if (this.rectDist(u.x, u.z, b) <= 1.0) { const p = this.players[u.owner], n = u.type === 'tradeship' ? this.profit(u, b) : Math.round(u.carry * (b.def.yield ?? 1) * (b.lore === 'gears' ? LORE_YIELD : 1) * (u.def.naval ? 1 : this.yieldOf(u.owner, u.carryRes)) * this.tuning(b, 'yield')); p.res[u.carryRes] += n; p.stats.gathered += n; if (u.carryRes === 'gold') p.earned += n; this.events.push({ t: 'deposit', x: u.x, z: u.z, owner: u.owner, res: u.carryRes, n }); /* за жалкую горсть золота не платят */ if (b.def.load && !u.def.naval && u.carry >= CARRY * 0.8) { p.res.gold += b.def.load; p.earned += b.def.load; this.events.push({ t: 'deposit', x: b.x, z: b.z, owner: u.owner, res: 'gold', n: b.def.load }); } u.carry = 0; u.path = null; u.pathKey = ''; if (u.order?.t === 'return') { if (u.queue.length) this.next(u); else { const back = this.byId.get(u.lastNode); if (back) u.order = { t: 'gather', id: back.id }; else if (u.lastRes) this.retask(u, u.lastRes, u.x, u.z); else this.next(u); } } return; }
    this.goEntity(u, b, 1.0); if (this.follow(u) && this.rectDist(u.x, u.z, b) > 1.0) { u.pathKey = ''; if (++u.stuck > 12) this.next(u); }
  }
  /** Золото за рейс: чем дальше купец, тем больше. */
  profit(u: Unit, port: Building) { const m = this.byId.get(u.lastNode); return Math.round((TRADE.base + TRADE.perCell * (m ? Math.hypot(m.x - port.x, m.z - port.z) : 0)) * (u.carry / this.capOf(u)) * (this.players[u.owner].techs.has('treasury') ? 1.5 : 1) * (port.def.yield ?? 1) * (port.mastery.includes('tradehouse') ? MASTER.trade : port.paths.includes('tradehouse') ? PATH.trade : 1) * (this.studied(u.owner, 'holds') ? CRAFT.holds : 1)); }
  private construct(u: Unit, id: number) {
    const b = this.building(id); if (!b || b.owner !== u.owner || (b.done && b.hp >= b.maxHp)) { this.afterBuild(u, b); return; }
    const near = isPlot(b.type) ? this.rectDist(u.x, u.z, b) <= 0.8 : this.rectDist(u.x, u.z, b) <= 1.0;
    if (near) { u.path = null; u.pathKey = ''; this.work(u, b.x, b.z, 'build'); const k = (DT / b.def.time) * this.holiday(u.owner) * (!b.done && this.players[u.owner]?.techs.has('architect') ? 1.3 : 1) * (1 + (b.done ? 0 : this.players[u.owner]?.craft ?? 0)) * (b.done && this.players[u.owner]?.techs.has('menders') ? SCI.mend : 1); if (!b.done) { const n = Math.max(1, this.units.reduce((s, o) => s + (o.act === 'build' && o.order?.t === 'build' && o.order.id === id ? 1 : 0), 0)); const g = k * Math.pow(n, -0.3); b.progress += g; b.hp = Math.min(b.maxHp, b.hp + g * b.maxHp * 0.92); if (b.progress >= 1) this.finish(b); } else b.hp = Math.min(b.maxHp, b.hp + k * b.maxHp * 0.6); return; }
    this.goEntity(u, b, 1.0); if (this.follow(u) && !(this.rectDist(u.x, u.z, b) <= 1.0)) { u.pathKey = ''; if (++u.stuck > 5) { const fix = u.order?.t === 'build' ? u.order.fix : undefined; if (!fix || u.queue.length) this.next(u); else { this.begin(u, fix.back); /* к зданию не подойти: не ходить туда снова и снова */ if (!fix.back) u.hold = true; } } }
  }
  private finish(b: Building) { b.progress = 1; b.done = true; this.mark(b.cx, b.cz, b.size, b.id, this.passFor(b)); this.recount(); const p = this.players[b.owner]; p.stats.built++; if (b.type !== 'wall' && !isPlot(b.type)) this.gainXp(b.owner, XP.built); this.events.push({ t: 'built', b }); if (p.built.has(b.type)) return;
    const all = Object.keys(BUILDINGS) as BuildingId[], shut = all.filter((k) => this.missing(p.id, k).length); p.built.add(b.type); const ids = shut.filter((k) => !this.whyNotBuild(p.id, k)); if (ids.length) this.events.push({ t: 'opened', owner: p.id, ids });
  }
  private afterBuild(u: Unit, b?: Building) {
    if (u.queue.length) { this.next(u); return; } const fix = u.order?.t === 'build' ? u.order.fix : undefined; if (fix) { const n = fix.all ? this.nextWorn(u) : undefined; this.begin(u, n ? { t: 'build', id: n.id, fix } : fix.back); return; } if (b?.def.plot && b.done && !this.usersOf(b.id, u.id)) { this.begin(u, { t: 'gather', id: b.id }); return; }
    let next: Building | undefined, bd = 14; for (const q of this.buildings) if (q.owner === u.owner && !q.done) { const d = this.rectDist(u.x, u.z, q); if (d < bd) { bd = d; next = q; } } if (next) { this.begin(u, { t: 'build', id: next.id }); return; }
    const res = b?.type === 'lumbermill' ? 'wood' : b?.type === 'windmill' ? 'food' : b?.type === 'mine' ? (this.findNode(u.owner, b.x, b.z, 'gold', 9) ? 'gold' : 'stone') : u.lastRes; if (res) { const n = this.findNode(u.owner, u.x, u.z, res, 14, u); if (n) { this.begin(u, { t: 'gather', id: n.id }); return; } const back = this.byId.get(u.lastNode); if (back && b && !['lumbermill', 'windmill', 'mine'].includes(b.type)) { this.begin(u, { t: 'gather', id: back.id }); return; } } this.next(u);
  }

  // ---------- починка ----------
  /** Нужна ли зданию починка. Доли единицы остаются после стройки, это не повреждение. */
  worn(b: Building) { return b.done && !b.dead && b.hp < b.maxHp - 1; }
  /** Сколько крестьян чинит здание или идёт к нему. */
  menders(b: Building) { let k = 0; for (const u of this.units) if (u.order?.t === 'build' && u.order.id === b.id) k++; return k; }
  /** Бой у здания закончился, и рядом нет врагов. */
  private calm(b: Building) { if (this.time - b.hurtAt < MEND.calm) return false; let foe = false; this.near(b.x, b.z, MEND.foe, (u) => { if (this.hostile(b.owner, u.owner) && this.fights(u)) foe = true; }); return !foe; }
  private crew(b: Building) { return b.type === 'wall' || b.type === 'gate' ? 1 : Math.max(1, Math.min(MEND.crew, Math.ceil((1 - b.hp / b.maxHp) * 4))); }
  /** Ближайшее повреждённое здание, которому не хватает рук. */
  private nextWorn(u: Unit) { let best: Building | undefined, bd = MEND.near; for (const b of this.buildings) { if (b.owner !== u.owner || !this.worn(b)) continue; const d = this.rectDist(u.x, u.z, b); if (d < bd && this.calm(b) && this.menders(b) < this.crew(b) && !this.overseas([u], b.x, b.z)) { bd = d; best = b; } } return best; }
  /** Послать этих крестьян чинить здание. Прежнее дело они запоминают. @param all после него чинить и соседние */
  mendWith(us: Unit[], b: Building, all = false) { for (const u of us) { const o = u.armed ? u.job : u.order; const back: Order | null = o?.t === 'build' ? (o.fix ? o.fix.back : o.id === b.id ? null : o) : o?.t === 'gather' || o?.t === 'clear' ? o : o?.t === 'return' && this.byId.has(u.lastNode) ? { t: 'gather', id: u.lastNode } : null; this.give(u, { t: 'build', id: b.id, fix: { all, back } }); } }
  /** Кого можно позвать чинить: свободных и тех, кто добывает. Строители и ополченцы заняты. */
  private hands(owner: number, b: Building) { return this.units.filter((u) => u.owner === owner && u.type === 'worker' && !u.dead && !u.armed && !u.queue.length && (!u.order || u.order.t === 'gather' || u.order.t === 'return') && !this.overseas([u], b.x, b.z)); }
  whyNotMend(owner: number, bs: Building[]): string | null { const l = bs.filter((b) => b.owner === owner && this.worn(b)); return !l.length ? 'Здание цело' : l.some((b) => this.hands(owner, b).length) ? null : 'Нет свободных крестьян: все строят, сражаются или уже чинят'; }
  /** Позвать к зданиям ближайших крестьян, сначала свободных. Если рук уже хватает, придёт ещё один. @returns сколько пошло */
  mend(owner: number, bs: Building[]): number {
    const l = bs.filter((b) => b.owner === owner && this.worn(b)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp), all = l.length > 1; let n = 0;
    const call = (b: Building) => { const far = (u: Unit) => this.rectDist(u.x, u.z, b) - (u.order ? 0 : MEND.idle), u = this.hands(owner, b).sort((p, q) => far(p) - far(q))[0]; if (!u) return false; this.mendWith([u], b, all); n++; return true; };
    for (const b of l) for (let k = this.crew(b) - this.menders(b); k > 0 && n < MEND.most; k--) if (!call(b)) break;
    if (!n) for (const b of l) if (call(b)) break; return n;
  }
  /** Эти крестьяне чинят всё повреждённое, начиная с ближайшего. @returns сколько пошло */
  mendAll(us: Unit[]): number {
    let n = 0; for (const u of us) { if (u.type !== 'worker' || u.dead) continue; const far = (b: Building) => this.rectDist(u.x, u.z, b) + this.menders(b) * MEND.share; const b = this.buildings.filter((q) => q.owner === u.owner && this.worn(q) && !this.overseas([u], q.x, q.z)).sort((p, q) => far(p) - far(q))[0]; if (b) { this.mendWith([u], b, true); n++; } } return n;
  }

  // ---------- здания ----------
  private updateBuilding(b: Building) {
    if (!b.done) return; const p = this.players[b.owner]; if (b.up && (b.up.t += DT * this.brisk(b) * (p?.techs.has('architect') ? 1.3 : 1) * (1 + (p?.craft ?? 0)) * (p?.techs.has('menders') ? SCI.menders : 1)) >= b.up.total) { if (b.up.lore) this.equip(b, b.up.lore); else if (b.up.arm) this.mount(b, b.up.arm); else this.raise(b); }
    if (b.lore === 'cannon') this.fireCannon(b); if (b.arm === 'oil') this.scald(b);
    if (b.def.ripen && b.ripe < 1) { b.ripe = Math.min(1, b.ripe + (DT / b.def.ripen) * this.brisk(b)); return; }
    if (b.type === 'gate') { let near = false; this.near(b.x, b.z, 2.6, (u) => { if (u.owner === b.owner && Math.hypot(u.x - b.x, u.z - b.z) < 2.4) near = true; }); b.open += ((near ? 1 : 0) - b.open) * 0.15; }
    if (b.type === 'lumbermill' && p?.techs.has('planting') && (this.tickNo + b.id * 20) % (CRAFT.planting.every * 20) === 0) this.plant(b);
    if (p && (b.type === 'market' || b.type === 'nomads' || b.def.coin || b.def.meal || (b.type === 'granary' && p.techs.has('cellars'))) && (b.tax += DT * this.brisk(b)) >= INCOME) {
      b.tax = 0; const gold = Math.round(((b.def.coin ?? 0) + (b.type === 'shop' ? shopCoin(this, b) : 0) + (b.type === 'market' ? Math.round((b.def.tax ?? 12) * (p.techs.has('treasury') ? 1.5 : 1)) + (p.techs.has('scales') ? CRAFT.scales : 0) : 0)) * (p.techs.has('fairs') ? SCI.fairs : 1) * this.tuning(b, 'yield')), food = Math.round(((b.def.meal ?? 0) * (b.type === 'orchard' ? b.rich : 1) + (b.type === 'nomads' ? (b.def.tax ?? 8) * (p.techs.has('herds') ? CRAFT.herds : 1) : 0) + (b.type === 'granary' && p.techs.has('cellars') ? CRAFT.cellars : 0)) * (p.techs.has('fairs') ? SCI.fairs : 1) * this.tuning(b, 'yield')); p.res.gold += gold; p.earned += gold; p.res.food += food;
      if (gold) this.events.push({ t: 'deposit', x: b.x, z: b.z, owner: b.owner, res: 'gold', n: gold }); if (food) this.events.push({ t: 'deposit', x: b.x, z: b.z, owner: b.owner, res: 'food', n: food });
    }
    if (this.tickNo % 20 === 0 && b.paths.includes('oil')) { const R = b.size / 2 + OIL.range + 2; const l: Unit[] = []; this.near(b.x, b.z, R, (u) => { if (this.hostile(b.owner, u.owner) && !u.def.naval && this.rectDist(u.x, u.z, b) <= OIL.range) l.push(u); }); for (const u of l) this.hurt(u, OIL.dmg * (b.mastery.includes('oil') ? 2 : 1) - this.armorOf(u, false), b.owner, 0); }
    if (isShore(b.type) && this.tickNo % 10 === 0) this.near(b.x, b.z, FLEET.mend.near, (u) => { if (u.def.naval && u.owner === b.owner && u.hp < u.maxHp && this.time - u.hurtAt > 5 && Math.hypot(u.x - b.x, u.z - b.z) <= FLEET.mend.near) u.hp = Math.min(u.maxHp, u.hp + FLEET.mend.hp); });
    if (b.type === 'kennel' && p) this.runKennel(b, p);
    if (b.type === 'bonfire' && this.tickNo % 20 === 0) this.near(b.x, b.z, WARM.near, (u) => { if (u.hp < u.maxHp && this.friends(u.owner, b.owner) && !u.def.naval && this.time - u.hurtAt > WARM.rest && Math.hypot(u.x - b.x, u.z - b.z) <= WARM.near) u.hp = Math.min(u.maxHp, u.hp + (b.def.heal ?? WARM.hp)); });
    if (b.type === 'church' && this.tickNo % 10 === 0) this.near(b.x, b.z, b.def.aura ?? 9, (u) => { if (u.owner === b.owner && u.hp < u.maxHp && this.time - u.hurtAt > 3) u.hp = Math.min(u.maxHp, u.hp + (b.def.heal ?? 2)); if (u.owner === b.owner && b.paths.includes('blessing') && Math.hypot(u.x - b.x, u.z - b.z) <= (b.def.aura ?? 9)) u.blessed = this.time + 1; });
    if (b.def.atk && (b.cd -= DT) <= 0) this.volley(b);
    const q = b.queue[0]; if (!q || !p) return;
    if (q.kind === 'unit' && q.t === 0) { const pop = UNITS[q.id as UnitId].pop; if (p.pop + pop > p.popCap) return; p.pop += pop; }
    q.t += DT * this.pace(b, q.id); if (q.t < q.total) return; b.queue.shift();
    if (q.kind === 'unit') this.spawn(b, q.id as UnitId); else if (q.kind === 'skill') this.finishLesson(p, q.id as SkillId); else this.learn(p, q.id as TechId);
  }
  /** Спустить лодку на воду у причала. */
  private launch(b: Building, id: UnitId) {
    let s = { x: b.x, z: b.z }, bd = 1e9; const R = 4, k = this.seaSide(b.cx, b.cz, b.size), px = b.x + [3, 0, -3, 0][k], pz = b.z + [0, 3, 0, -3][k];
    for (let j = b.cz - R; j < b.cz + b.size + R; j++) for (let i = b.cx - R; i < b.cx + b.size + R; i++) { if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue; const c = j * this.n + i; if (!this.sea[c] || this.body[c] !== b.body) continue; const d = Math.hypot(i + 0.5 - px, j + 0.5 - pz); if (d < bd) { bd = d; s = { x: i + 0.5, z: j + 0.5 }; } }
    const u = this.addUnit(id, b.owner, s.x, s.z, recruitDef(id, b.paths, b.mastery)); this.players[b.owner].stats.trained++; this.recount(); this.events.push({ t: 'trained', u }); const r = b.rally, e = r?.id ? this.byId.get(r.id) : undefined;
    const job = id === 'fishboat' || id === 'tradeship'; if (job && e?.kind === 'node' && e.type === (id === 'fishboat' ? 'fish' : 'merchant')) this.give(u, { t: 'gather', id: e.id }); else if (!(job && this.autoSail(u)) && r) this.orderMove([u], r.x, r.z);
  }
  private spawn(b: Building, id: UnitId) {
    if (UNITS[id].naval) { this.launch(b, id); return; }
    const r = b.rally, a = r ? Math.atan2(r.z - b.z, r.x - b.x) : Math.PI / 2 + this.rng.range(-0.5, 0.5), R = b.size / 2 + 0.7; const s = this.nearestFree(b.x + Math.cos(a) * R, b.z + Math.sin(a) * R, b.owner) ?? { x: b.x, z: b.z }; const u = this.addUnit(id, b.owner, s.x, s.z, recruitDef(id, b.paths, b.mastery)); this.players[b.owner].stats.trained++; this.recount();
    this.events.push({ t: 'trained', u }); if (r) { const e = r.id ? this.byId.get(r.id) : undefined; if (e && id === 'worker' && (e.kind === 'node' || (e.kind === 'building' && !!e.def.plot))) this.give(u, { t: 'gather', id: e.id }); else if (id === 'worker' && r.id) { this.give(u, { t: 'move', x: r.x, z: r.z }); } else { const f = this.nearestFree(r.x + this.rng.range(-1.5, 1.5), r.z + this.rng.range(-1.5, 1.5), b.owner); if (f) this.give(u, { t: 'move', x: f.x, z: f.z }); } }
  }
  learn(p: Player, id: TechId) {
    this.gainXp(p.id, XP.tech); const was = this.militia(p.id); p.techs.add(id); const up = MILITIA.hp[this.militia(p.id)] - MILITIA.hp[was]; if (up) for (const u of this.everyone()) if (u.owner === p.id && u.type === 'worker') { u.maxHp += up; u.hp += up; } if (id === 'hulls') for (const u of this.units) if (u.owner === p.id && u.def.naval) { const k = Math.round(u.maxHp * FLEET.hulls); u.maxHp += k; u.hp += k; } if (id === 'prospect') this.survey(p.id); const vigor = CRAFT.hp[id]; if (vigor) for (const u of this.everyone()) if (u.owner === p.id && u.type === vigor[0]) { const k = Math.round(u.maxHp * vigor[1]); u.maxHp += k; u.hp += k; } const tough = id === 'elite' ? SCI.elite : id === 'veterans' ? SCI.veterans : 0; if (tough) for (const u of this.everyone()) if (u.owner === p.id && this.soldier(u.def)) { const k = Math.round(u.maxHp * tough); u.maxHp += k; u.hp += k; } if (AGES.includes(id)) { p.age = AGES.indexOf(id) + 2; this.recount(); } if (id === 'masonry' || id === 'eternal') for (const b of this.buildings) if (b.owner === p.id) { b.maxHp = Math.round(b.maxHp * 1.25); b.hp = Math.min(b.maxHp, b.hp * 1.25); } this.events.push({ t: 'tech', id, owner: p.id });
  }

  // ---------- флот ----------
  /** Все бойцы, включая тех, кто сейчас на борту. */
  everyone(): Unit[] { const l = this.units.flatMap((u) => (u.cargo.length ? [u, ...u.cargo] : [u])); return this.places ? [...l, ...this.places.inside()] : l; }
  /** Номер острова в этой точке или вплотную к ней, 0 посреди воды. */
  landAt(x: number, z: number, r = 3): number {
    const X = x | 0, Z = z | 0; let best = 0, bd = 1e9; for (let j = Z - r; j <= Z + r; j++) for (let i = X - r; i <= X + r; i++) { if (i < 0 || j < 0 || i >= this.n || j >= this.n) continue; const l = this.land[j * this.n + i], d = (i - X) ** 2 + (j - Z) ** 2; if (l && d < bd) { bd = d; best = l; } } return best;
  }
  /** Лежит ли цель пути заведомо за водой: тогда нет смысла обшаривать всю карту. */
  /** Толпа может вдавить бойца в закуток между деревьями и водой, откуда нет выхода. Такого выводим на ближайшее открытое место. Закуток, закрытый зданием или стеной, не трогаем. */
  private unpocket(u: Unit): boolean {
    const c0 = this.cell(u.x, u.z), q = this.canPass(c0, u.owner) ? this.pocket(c0, u.owner) : null; if (!q || q.some((c) => this.beside(c).some((e) => !this.canPass(e, u.owner) && this.byId.get(this.occ[e])?.kind === 'building'))) return false;
    const n = this.n, out: { c: number; d: number }[] = []; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const X = (u.x | 0) + i, Z = (u.z | 0) + j; if (X < 0 || Z < 0 || X >= n || Z >= n) continue; const c = Z * n + X; if (this.land[c] === this.land[c0] && this.canPass(c, u.owner)) out.push({ c, d: Math.hypot(X + 0.5 - u.x, Z + 0.5 - u.z) }); }
    const to = out.sort((a, b) => a.d - b.d).find((o) => !this.pocket(o.c, u.owner)); if (!to) return false; u.x = (to.c % n) + 0.5; u.z = ((to.c / n) | 0) + 0.5; return true;
  }
  private beside(c: number) { const n = this.n, x = c % n; return [x < n - 1 ? c + 1 : -1, x > 0 ? c - 1 : -1, c + n < n * n ? c + n : -1, c - n].filter((e) => e >= 0); }
  /** Клетки закутка вокруг c, если он не больше дюжины клеток; иначе место открытое. */
  private pocket(c: number, owner: number): number[] | null { const q = [c]; for (let i = 0; i < q.length; i++) for (const e of this.beside(q[i])) if (!q.includes(e) && this.canPass(e, owner) && q.push(e) > 12) return null; return q; }
  private apart(u: Unit, r: Rect) {
    const reg = u.def.naval ? this.body : this.land, my = reg[this.cell(u.x, u.z)]; if (!my) return false; for (let j = r.z0 - 1; j <= r.z1 + 1; j++) for (let i = r.x0 - 1; i <= r.x1 + 1; i++) if (i >= 0 && j >= 0 && i < this.n && j < this.n && reg[j * this.n + i] === my) return false; return true;
  }
  /** Может ли боец достать цель: дойти до неё или доплыть, а если между ними берег, то дострелить. */
  canReach(u: Unit, t: Unit | Building): boolean {
    const reg = u.def.naval ? this.body : this.land, my = reg[this.cell(u.x, u.z)], n = this.n; if (!my) return true; if (this.distTo(u, t) <= this.rangeOf(u)) return true;
    if (t.kind === 'unit') { if (!!t.def.naval === !!u.def.naval) { if (reg[this.cell(t.x, t.z)] === my) return true; } } else if (!u.def.naval && (this.land[t.cz * n + t.cx] === my || this.landAt(t.x, t.z) === my)) return true;
    const R = u.def.projectile ? this.rangeOf(u) - 0.4 : 1.2, h = t.kind === 'building' ? t.size / 2 : 0, x0 = Math.max(0, (t.x - h - R) | 0), x1 = Math.min(n - 1, (t.x + h + R) | 0), z0 = Math.max(0, (t.z - h - R) | 0), z1 = Math.min(n - 1, (t.z + h + R) | 0);
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) if (reg[j * n + i] === my && Math.hypot(Math.max(Math.abs(i + 0.5 - t.x) - h, 0), Math.max(Math.abs(j + 0.5 - t.z) - h, 0)) <= R) return true; return false;
  }
  /** Связные куски проходимой земли: полянка за сплошным лесом или скалами получает свой номер. Обновляется раз в секунду. */
  private pockets(owner: number): { at: Int32Array; size: number[]; tick: number } {
    const old = this.pocketOf[owner]; if (old && this.tickNo - old.tick < 20 && this.tickNo >= old.tick) return old; const n = this.n, at = new Int32Array(n * n), size = [0], q: number[] = [];
    for (let c = 0; c < n * n; c++) { if (at[c] || !this.land[c] || !this.canPass(c, owner)) continue; const id = size.length; let k = 0; at[c] = id; q.push(c); while (q.length) { const i = q.pop()!, x = i % n; k++; for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < n * n && !at[j] && this.land[j] && this.canPass(j, owner)) { at[j] = id; q.push(j); } } size.push(k); }
    return (this.pocketOf[owner] = { at, size, tick: this.tickNo });
  }
  private pocketOf: { at: Int32Array; size: number[]; tick: number }[] = [];
  /**
   * Причал: ближайшая к точке клетка воды, рядом с которой можно сойти на берег. Берег, запертый лесом или скалами, берём, только если другого рядом нет.
   * @param walk откуда к причалу пойдут пешком: предпочтём берег, куда оттуда есть дорога.
   */
  dock(body: number, land: number, x: number, z: number, owner: number, taken: { x: number; z: number }[] = [], walk?: { x: number; z: number }): { x: number; z: number; lx: number; lz: number } | null {
    const n = this.n, P = this.pockets(owner), from = walk ? P.at[this.cell(walk.x, walk.z)] : 0; let best = null, bd = 1e9; for (let c = 0; c < n * n; c++) {
      if (this.body[c] !== body || !this.sea[c]) continue; const i = c % n, j = (c / n) | 0, d = Math.hypot(i + 0.5 - x, j + 0.5 - z); if (d >= bd || taken.some((q) => Math.hypot(q.x - i - 0.5, q.z - j - 0.5) < 2.2)) continue;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const X = i + a, Z = j + b; if (X < 0 || Z < 0 || X >= n || Z >= n || this.land[Z * n + X] !== land || !this.canPass(Z * n + X, owner)) continue; const p = P.at[Z * n + X], w = d + (P.size[p] < 80 ? 40 : 0) + (from && p !== from ? 80 : 0); if (w >= bd) continue; bd = w; best = { x: i + 0.5, z: j + 0.5, lx: X + 0.5, lz: Z + 0.5 }; }
    } return best;
  }
  /** Сколько мест занято и сколько ещё обещано тем, кто идёт к причалу. */
  load(ship: Unit, promised = false) { let k = 0; for (const u of ship.cargo) k += this.seat(u); if (promised) for (const u of this.units) if (u.order?.t === 'board' && u.order.id === ship.id) k += this.seat(u); return k; }
  seat(u: Unit) { return Math.max(1, u.def.pop); }
  /** Посадить бойцов на этот транспорт: он подойдёт к берегу. @returns сколько поместилось. */
  embark(us: Unit[], ship: Unit, near?: { x: number; z: number }, taken: { x: number; z: number }[] = []): number {
    us = us.filter((u) => !u.def.naval && !u.dead); if (!us.length || !ship.def.seats) return 0; const mx = near?.x ?? us.reduce((s, u) => s + u.x, 0) / us.length, mz = near?.z ?? us.reduce((s, u) => s + u.z, 0) / us.length, land = this.land[this.cell(us[0].x, us[0].z)];
    const d = this.dock(this.body[this.cell(ship.x, ship.z)], land, mx, mz, ship.owner, taken, us[0]); if (!d) return 0; taken.push(d); let room = ship.def.seats - this.load(ship, true), k = 0;
    for (const u of us) { if (this.land[this.cell(u.x, u.z)] !== land || this.seat(u) > room) continue; room -= this.seat(u); this.give(u, { t: 'board', id: ship.id, x: d.lx, z: d.lz }); k++; }
    if (k) this.give(ship, { t: 'pick', x: d.x, z: d.z, until: this.time + 90 }); return k;
  }
  /** Переправить отряд за воду: погрузить на свободные транспорты, высадить у точки и повести к ней. @returns сколько бойцов взяли, 0 если кораблей нет. */
  ferry(us: Unit[], x: number, z: number, attack: boolean, shore?: { x: number; z: number }, job?: Order): number {
    if (!us.length) return 0; const owner = us[0].owner, to = this.landAt(x, z), from = this.land[this.cell(us[0].x, us[0].z)]; if (!to || !from) return 0; const mx = us.reduce((s, u) => s + u.x, 0) / us.length, mz = us.reduce((s, u) => s + u.z, 0) / us.length, goal = shore ?? { x, z };
    const ships = this.units.filter((u) => u.owner === owner && u.def.seats && (!u.order || u.order.t === 'move') && this.load(u) < u.def.seats).sort((a, b) => Math.hypot(a.x - mx, a.z - mz) - Math.hypot(b.x - mx, b.z - mz)), here: { x: number; z: number }[] = [], there: { x: number; z: number }[] = []; let left = us.filter((u) => this.land[this.cell(u.x, u.z)] === from), k = 0;
    for (const s of ships) {
      if (!left.length) break; const out = this.dock(this.body[this.cell(s.x, s.z)], to, goal.x, goal.z, owner, there, { x, z }); if (!out) continue; const n = this.embark(left, s, { x: mx, z: mz }, here); if (!n) continue; there.push(out); k += n;
      this.give(s, { t: 'land', x, z, attack, out: [], job }, true); this.shores.set(s.id, out); left = left.filter((u) => u.order?.t !== 'board' || u.order.id !== s.id);
    } return k;
  }
  /** Куда именно пристанет транспорт, если место выбрано заранее. */
  private shores = new Map<number, { x: number; z: number; lx: number; lz: number }>();
  /** Отделены ли эти бойцы от точки водой. */
  overseas(us: Unit[], x: number, z: number) { const to = this.landAt(x, z); return this.vast && to > 0 && us.some((u) => !u.def.naval && this.land[this.cell(u.x, u.z)] !== to && this.land[this.cell(u.x, u.z)] > 0); }
  /** Высадить всех у этой точки. @returns false, если к ней не пристать. */
  unload(ship: Unit, x: number, z: number, attack = false, queue = false): boolean {
    const land = this.landAt(x, z, 6), d = land ? this.dock(this.body[this.cell(ship.x, ship.z)], land, x, z, ship.owner, [], { x, z }) : null; if (!d || !ship.cargo.length) return false; if (!queue) this.shores.set(ship.id, d); this.give(ship, { t: 'land', x, z, attack, out: [] }, queue); return true;
  }
  private board(u: Unit, o: { id: number; x: number; z: number }) {
    const s = this.unit(o.id); if (!s || s.owner !== u.owner || s.order?.t !== 'pick' || this.load(s) + this.seat(u) > (s.def.seats ?? 0)) { this.next(u); return; }
    if (Math.hypot(s.x - u.x, s.z - u.z) < 3.4 && Math.hypot(s.x - s.order.x, s.z - s.order.z) < 1.6) { this.stow(u, s); return; }
    this.go(u, { x0: o.x | 0, z0: o.z | 0, x1: o.x | 0, z1: o.z | 0 }, 1.5, `b${o.id}:${o.x}:${o.z}`); if (this.follow(u)) { this.setAct(u, 'idle'); if (!u.pathOk && Math.hypot(o.x - u.x, o.z - u.z) > 5) this.next(u); }
  }
  private stow(u: Unit, s: Unit) { u.dead = true; u.order = null; u.queue = []; u.path = null; u.pathKey = ''; u.waiting = false; u.target = 0; u.swing = -1; this.byId.delete(u.id); this.units.splice(this.units.indexOf(u), 1); s.cargo.push(u); this.events.push({ t: 'boarded', u, ship: s }); this.recount(); }
  private pickUp(s: Unit, o: { x: number; z: number; until: number }) {
    if (Math.hypot(s.x - o.x, s.z - o.z) > 1.2) { this.go(s, { x0: o.x | 0, z0: o.z | 0, x1: o.x | 0, z1: o.z | 0 }, 0, `p${o.x}:${o.z}`); if (!this.follow(s)) return; if (Math.hypot(s.x - o.x, s.z - o.z) > 1.5) { o.x = s.x; o.z = s.z; } } this.setAct(s, 'idle');
    if (this.tickNo % 10 === s.id % 10 && (this.time > o.until || !this.units.some((u) => u.order?.t === 'board' && u.order.id === s.id))) { if (!s.cargo.length) s.queue = []; this.next(s); }
  }
  private disembark(s: Unit, o: { x: number; z: number; attack: boolean; out: Unit[]; job?: Order }) {
    if (!s.cargo.length) { const l = o.out.filter((u) => !u.dead); if (l.length) this.orderMove(l, o.x, o.z, o.attack); if (o.job) for (const u of l) if (u.type === 'worker' || o.job.t === 'attack' || o.job.t === 'visit') this.give(u, o.job); this.shores.delete(s.id); this.next(s); return; }
    let d = this.shores.get(s.id); if (!d) { const land = this.landAt(o.x, o.z, 6), q = land ? this.dock(this.body[this.cell(s.x, s.z)], land, o.x, o.z, s.owner, [], o) : null; if (!q) { this.next(s); return; } this.shores.set(s.id, (d = q)); }
    if (!o.out.length && Math.hypot(s.x - d.x, s.z - d.z) > 1.2) { this.go(s, { x0: d.x | 0, z0: d.z | 0, x1: d.x | 0, z1: d.z | 0 }, 0, `l${d.x}:${d.z}`); if (!this.follow(s)) return; if (Math.hypot(s.x - d.x, s.z - d.z) > 5) { this.shores.delete(s.id); this.next(s); return; } }
    this.setAct(s, 'idle'); if (this.tickNo % 4) return; const u = s.cargo.shift()!, land = this.land[this.cell(d.lx, d.lz)], k = o.out.length, p = this.nearestFree(d.lx + Math.cos(k * 2.4) * Math.sqrt(k) * 0.5, d.lz + Math.sin(k * 2.4) * Math.sqrt(k) * 0.5, u.owner, undefined, false, land); if (!p) { s.cargo.unshift(u); this.shores.delete(s.id); this.next(s); return; }
    u.dead = false; u.x = u.px = u.lastX = p.x; u.z = u.pz = u.lastZ = p.z; u.homeX = p.x; u.homeZ = p.z; u.stuck = 0; this.units.push(u); this.byId.set(u.id, u); o.out.push(u); this.recount();
  }
  /** Брандер взрывается: горят все вражеские корабли вокруг. */
  private blaze(u: Unit) {
    const R = u.def.splash!, atk = this.atkOf(u); this.events.push({ t: 'blaze', x: u.x, z: u.z }); const l: Unit[] = []; this.near(u.x, u.z, R + 1, (o) => { if (o.def.naval && this.hostile(u.owner, o.owner) && Math.hypot(o.x - u.x, o.z - u.z) < R + o.def.radius) l.push(o); });
    for (const o of l) { o.burn = this.time + 4; o.burnBy = u.owner; this.hurt(o, (o.id === u.target ? atk : atk * 0.5) * (o.def.hp < FLEET.nimble.hp ? FLEET.nimble.part : 1), u.owner, 0); } for (const b of [...this.buildings]) if (this.hostile(u.owner, b.owner) && this.rectDist(u.x, u.z, b) < R) this.damageB(b, atk, u.owner); if (!u.dead) this.kill(u);
  }

  // ---------- артефакты, знания и герои ----------
  private placeSites() {
    const taken = [...this.buildings.filter((b) => b.type === 'camp')], open = this.wilds(), order = new Rng(this.opt.seed ^ 0x517e), kinds = [...SITES];
    for (let i = kinds.length - 1; i > 0; i--) { const j = order.int(0, i); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    const spots = siteSpots(this.n, open, this.map.starts.slice(0, this.players.length), taken, kinds.map((k) => NODES[k].size), this.opt.seed, !!this.map.info.isles); const easy = this.opt.difficulty === 'novice' || this.opt.difficulty === 'easy';
    spots.forEach((p, i) => this.addSite(kinds[i], p.x, p.z, kinds[i] === 'altar' || this.quiet ? 0 : easy ? 3 : 4));
  }
  /** Клетки, где может ждать что-то интересное. На архипелаге это и свой остров, и ничьи, но не чужие. */
  wilds() { const foe = new Set(this.map.info.isles ? this.map.starts.slice(1, this.players.length).map((s) => this.landAt(s.x, s.z)) : []); return (c: number) => this.pass[c] === 1 && !this.occ[c] && !foe.has(this.land[c]); }
  /** Поставить место находки со стражей. Сценарий миссии может вызвать это сам. */
  addSite(type: SiteId, cx: number, cz: number, guards = 0): ResNode {
    const q = this.addNode(type, cx, cz, this.rng.next()); this.sites.push(q);
    for (let i = 0; i < guards; i++) { const a = (i / guards) * 6.283 + 0.9, s = this.nearestFree(q.x + Math.cos(a) * 2.7, q.z + Math.sin(a) * 2.7, BANDIT); if (s) this.addUnit('bandit', BANDIT, s.x, s.z).camp = q.id; } return q;
  }
  has(owner: number, id: FindId) { return !!this.players[owner]?.finds.has(id); }
  /** Находки ищет только человек: соперникам хватает и своего. */
  private updateSites() {
    const p = this.players[0]; if (!p || p.ai || p.defeated) return;
    for (const q of this.sites) {
      if (q.amount < 1) continue; let any = false, own = false, foe = false; const R = CAPTURE.clear + q.size / 2;
      this.near(q.x, q.z, R, (u) => { const d = this.rectDist(u.x, u.z, q); if (u.def.naval) return; if (u.owner !== 0) { foe ||= this.hostile(0, u.owner) && Math.hypot(u.x - q.x, u.z - q.z) < R; return; } if (d < 1.6) any = true; if (d < CAPTURE.near && (this.quiet || this.fights(u))) own = true; });
      if (q.type === 'altar') { if (any) this.open(q); continue; }
      if (own && !foe) { q.held += DT * 5; if (q.held >= CAPTURE.time) this.open(q); } else q.held = Math.max(0, q.held - DT * 5);
    }
  }
  private open(q: ResNode) {
    if (q.type !== 'library' || !this.offer) this.gainXp(0, XP.site);
    if (q.type === 'library') { const left = (Object.keys(LORE) as LoreId[]).filter((k) => !this.has(0, k)); if (this.offer) return; q.amount = 0; if (left.length) this.offer = left; return; }
    q.amount = 0; if (q.type === 'altar') { const left = (Object.keys(RELICS) as RelicId[]).filter((k) => !this.has(0, k)); if (left.length) this.grant(0, this.rng.pick(left), q.x, q.z); } else this.grant(0, this.rng.pick(Object.keys(HEROES) as HeroId[]), q.x, q.z);
  }
  /** Выбрать свиток из найденной библиотеки. */
  study(id: LoreId) { if (!this.offer?.includes(id)) return; this.offer = null; const q = this.sites.find((s) => s.type === 'library'); this.grant(0, id, q?.x, q?.z); }
  /** Отдать находку игроку. Герой появляется в точке (x, z), а без неё у замка. */
  grant(owner: number, id: FindId, x = this.castle(owner)?.x ?? 0, z = this.castle(owner)?.z ?? 0) {
    const p = this.players[owner]; if (isHero(id)) { if (p.hero) return; p.hero = id; const s = this.nearestFree(x, z, owner); if (s) this.addUnit(id, owner, s.x, s.z); } else p.finds.add(id); this.events.push({ t: 'find', id, owner, x, z });
  }
  /** Погибший герой, которого можно вернуть в замке. */
  fallen(owner: number): HeroId | null { const h = this.players[owner]?.hero; return h && !this.everyone().some((u) => u.owner === owner && u.type === h) && !this.buildings.some((b) => b.owner === owner && b.queue.some((q) => q.id === h)) ? h : null; }
  /** Все павшие герои, которых можно вернуть в замке: и из темницы, и выбранные игроком. */
  fallenAll(owner: number): (HeroId | ChampId)[] {
    const h = this.fallen(owner), out: (HeroId | ChampId)[] = h ? [h] : []; const p = this.players[owner]; if (!p?.champs.length) return out; const men = this.everyone();
    for (const c of p.champs) if (!men.some((u) => u.owner === owner && u.type === c.id) && !this.buildings.some((b) => b.owner === owner && b.queue.some((q) => q.id === c.id))) out.push(c.id); return out;
  }
  private dear(owner: number, c: Cost): Cost { return this.cut(c, (this.has(owner, 'seal') ? SEAL : 1) * (this.players[owner]?.techs.has('cranes') ? SCI.cranes : 1)); }
  /** Особое улучшение, доступное этому зданию благодаря найденному знанию. */
  loreOf(b: Building): (Lore & { id: LoreId }) | undefined { const id = loreFor(b.type); return id && b.done && !b.lore && this.has(b.owner, id) ? { ...LORE[id], id, cost: this.dear(b.owner, LORE[id].cost) } : undefined; }
  whyNotLore(b: Building): string | null { const l = this.loreOf(b); if (!l) return 'Нужно особое знание'; if (b.up) return 'Здание уже улучшают'; return this.canAfford(b.owner, l.cost) ? null : 'Не хватает ресурсов'; }
  addLore(b: Building): boolean { const l = this.loreOf(b); if (b.dead || !l || this.whyNotLore(b)) return false; this.pay(b.owner, l.cost); b.up = { t: 0, total: l.time, cost: l.cost, lore: l.id }; return true; }
  private equip(b: Building, id: LoreId) { b.up = null; b.lore = id; this.events.push({ t: 'lore', b }); }
  /** В кого целит пушка: где врагов гуще, машина считается за троих. */
  private crowd(list: Unit[], splash: number): Unit | null { let best: Unit | null = null, bs = 0; for (const u of list) { let k = u.def.cls === 'siege' ? 3 : 1; for (const o of list) if (o !== u && Math.hypot(o.x - u.x, o.z - u.z) < splash) k++; if (k > bs) { bs = k; best = u; } } return best; }

  // ---------- вооружение башен и стен ----------
  /** Какое оружие можно поставить на это укрепление. Открывается вместе с улучшениями зданий; в миссиях, где нужная эпоха закрыта, его нет. */
  armsOf(b: Building): ArmId[] { return b.done && !this.quiet && !this.locked(b.owner, UPGRADE) ? armsFor(b.type).filter((id) => this.attainable(b.owner, ARMS[id].age)) : []; }
  armCost(owner: number, id: ArmId): Cost { return this.dear(owner, ARMS[id].cost); }
  whyNotArm(b: Building, id: ArmId): string | null {
    if (!this.armsOf(b).includes(id)) return 'Сюда это не поставить'; if (b.arm === id) return 'Уже стоит'; if (b.up) return 'Здание уже улучшают';
    return this.players[b.owner].age < ARMS[id].age ? `Нужна эпоха «${AGE_NAME[ARMS[id].age]}»` : this.canAfford(b.owner, this.armCost(b.owner, id)) ? null : 'Не хватает ресурсов';
  }
  /** Начать ставить оружие. Пока его ставят, башня стреляет по-прежнему. */
  fit(b: Building, id: ArmId): boolean { if (b.dead || this.whyNotArm(b, id)) return false; const cost = this.armCost(b.owner, id); this.pay(b.owner, cost); b.up = { t: 0, total: ARMS[id].time, cost, arm: id }; return true; }
  private mount(b: Building, id: ArmId) { b.up = null; b.arm = id; b.cd = 0; b.gun = 0; this.events.push({ t: 'armed', b, id }); }
  /** Залп здания: стрелы, а у вооружённой башни огонь, баллиста или пушка. */
  private volley(b: Building) {
    const p = this.players[b.owner], d = b.def, far = p?.techs.has('bastions'), half = b.size / 2, r = d.range! + half + (far ? SCI.bastions.range : 0) + (b.arm === 'ballista' ? BOLT.range : b.arm === 'gun' ? GUN.range : 0), blind = b.arm === 'gun' ? GUN.blind + half : 0; const t: { u: Unit; d: number }[] = [];
    this.near(b.x, b.z, r, (u) => { if (!this.hostile(b.owner, u.owner) || this.unseen(u, b.x, b.z) || this.shy(u)) return; const q = Math.hypot(u.x - b.x, u.z - b.z); if (q <= r && q >= blind) t.push({ u, d: q }); }); t.sort((x, y) => x.d - y.d); b.cd = 0.25;
    const goal = t[0]?.u ?? (b.arm === 'flame' ? this.tinder(b, r) : null); if (!goal) return;
    const atk = d.atk! + (p?.techs.has('arrows1') ? 2 : 0) + (p?.techs.has('arrows2') ? 3 : 0) + (p?.techs.has('arrows3') ? SCI.arrows3 : 0) + (far ? SCI.bastions.atk : 0), wait = d.cooldown! / this.tuning(b, 'work'), y = b.type === 'castle' ? 5 : 3.6, greek = b.lore === 'fire' ? FIRE.sec : 0;
    if (b.arm === 'gun') {
      const u = this.crowd(t.map((q) => q.u), GUN.splash)!; b.aim = Math.atan2(u.x - b.x, u.z - b.z); this.shoot('ball', b.x, 3.2, b.z, u, GUN.base + atk * d.arrows! * GUN.per, b.owner, 0, GUN.splash).fire = greek; b.cd = (wait * GUN.wait) / d.cooldown!; return;
    }
    if (b.arm === 'ballista') {
      // сначала те, против кого она сильна
      const l = t.map((q) => q.u), strong = (u: Unit) => BOLT.on.includes(u.def.cls); l.sort((x, z) => +strong(z) - +strong(x)); b.aim = Math.atan2(l[0].x - b.x, l[0].z - b.z);
      for (let i = 0; i < d.arrows!; i++) { const u = l[i % l.length], q = this.shoot('bolt', b.x + this.rng.range(-0.25, 0.25), 3.1, b.z + this.rng.range(-0.25, 0.25), u, atk * BOLT.atk * (strong(u) ? BOLT.bonus : 1), b.owner, 0); q.pierce = true; q.fire = greek; } b.cd = wait * BOLT.wait; return;
    }
    const hot = b.arm === 'flame'; for (let i = 0; i < d.arrows!; i++) { const q = this.shoot('arrow', b.x + this.rng.range(-0.6, 0.6), y, b.z + this.rng.range(-0.6, 0.6), t.length ? t[i % t.length].u : goal, atk * (hot ? FLAME.atk : 1), b.owner, 0); q.fire = (hot ? FIRE.sec : 0) + greek; if (hot) q.spread = FLAME.spread; } b.cd = wait;
  }
  /** Ближайшее вражеское здание, до которого достанут огненные стрелы. Лагеря, логова и храмы башня не трогает. */
  private tinder(b: Building, r: number): Building | null { let best: Building | null = null, bd = r; for (const o of this.buildings) { if (!this.players[o.owner] || o.sacred || o.type === 'camp' || !this.hostile(b.owner, o.owner)) continue; const d = this.rectDist(b.x, b.z, o); if (d < bd) { bd = d; best = o; } } return best; }
  /** Котёл на стене: ждёт врага у самой стены, выливается на всех, до кого достаёт, и греется снова. */
  private scald(b: Building) {
    if ((b.gun -= DT) > 0) return; b.gun = 0.4; const l: Unit[] = []; this.near(b.x, b.z, b.size / 2 + POT.range + 1, (u) => { if (this.hostile(b.owner, u.owner) && !u.def.naval && !this.shy(u) && !this.unseen(u, b.x, b.z) && this.rectDist(u.x, u.z, b) <= POT.range) l.push(u); });
    if (!l.length) return; b.gun = POT.wait; this.events.push({ t: 'pour', b, at: l.map((u) => ({ x: u.x, z: u.z })) }); for (const u of l) { u.wet = this.time + POT.wet; this.hurt(u, POT.dmg - this.armorOf(u, false) * 0.5, b.owner, 0); }
  }
  private fireCannon(b: Building) {
    b.gun -= DT; if (b.gun > 0) return; b.gun = 0.3; const r = CANNON.range + b.size / 2; const list: Unit[] = []; this.near(b.x, b.z, r, (u) => { if (this.hostile(b.owner, u.owner) && (!u.def.naval || u.def.atk) && Math.hypot(u.x - b.x, u.z - b.z) <= r) list.push(u); });
    const best = this.crowd(list, CANNON.splash); if (!best) return;
    b.aim = Math.atan2(best.x - b.x, best.z - b.z); b.gun = CANNON.cooldown; this.shoot('ball', b.x, 3.2, b.z, best, CANNON.dmg, b.owner, 0, CANNON.splash);
  }
  /** Дважды в секунду: горящие стрелы, помощь героев, починка от краеугольного камня. */
  private updateLore() {
    for (const u of [...this.units]) { if (u.dead) continue; u.bold = false; if (u.burn > this.time) this.hurt(u, FIRE.dmg * (u.def.cls === 'siege' ? FLAME.siege : 1), u.burnBy, 0); }
    for (const u of this.units) if (u.hp < u.maxHp && !u.dead && this.time - u.hurtAt > SCI.medics.rest && this.soldier(u.def) && this.players[u.owner]?.techs.has('medics')) u.hp = Math.min(u.maxHp, u.hp + SCI.medics.hp);
    for (const p of this.players) {
      if (p.hero) { const h = this.units.find((u) => u.owner === p.id && u.type === p.hero); if (h && h.type !== 'arina') this.near(h.x, h.z, SKILL.aura, (u) => { if (u.owner !== p.id || Math.hypot(u.x - h.x, u.z - h.z) > SKILL.aura) return; if (h.type === 'ratibor') u.bold = !isCivil(u.def); else if (u.hp < u.maxHp && this.time - u.hurtAt > 2) u.hp = Math.min(u.maxHp, u.hp + 2); }); }
      if (p.finds.has('keystone')) for (const b of this.buildings) if (b.owner === p.id && b.done && b.hp < b.maxHp && this.time - b.hurtAt > 8) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.003);
    }
  }
  /** Применить умение героя. @returns причину, если сейчас нельзя. */
  skill(u: Unit): string | null {
    if (u.dead || !(isHero(u.type) || isChamp(u.type))) return 'Это умеют только герои'; if (u.ready > this.time) return `Готово через ${Math.ceil(u.ready - this.time)} с`; if (!isHero(u.type)) return this.champSkill(u); const list: { o: Unit; d: number }[] = [], heal = u.type === 'lada', R = heal ? SKILL.heal : u.type === 'arina' ? SKILL.shots : SKILL.blow;
    for (const o of this.units) { const d = Math.hypot(o.x - u.x, o.z - u.z); if (d <= R + o.def.radius && (heal ? o.owner === u.owner && o.hp < o.maxHp : this.hostile(u.owner, o.owner) && (u.type !== 'ratibor' || !o.def.naval))) list.push({ o, d }); }
    if (!list.length) return HEROES[u.type].none; list.sort((a, b) => a.d - b.d); u.ready = this.time + SKILL.wait; this.events.push({ t: 'skill', u });
    if (heal) for (const { o } of list) o.hp = Math.min(o.maxHp, o.hp + 90); else if (u.type === 'ratibor') for (const { o } of list) this.hurt(o, 70, u.owner, u.id); else for (let i = 0; i < 12; i++) this.shoot('arrow', u.x + this.rng.range(-0.5, 0.5), 1.4 + this.rng.next(), u.z + this.rng.range(-0.5, 0.5), list[i % list.length].o, 22, u.owner, u.id); return null;
  }

  // ---------- герои, которых выбирает игрок ----------
  /** Вывести героя на карту. Состояние остаётся живым: опыт и навыки за партию попадают прямо в него. */
  addHero(owner: number, state: ChampState = newChamp('vlada'), x: number, z: number, opt: { pets?: boolean } = {}): Unit | null {
    const p = this.players[owner]; if (!p || p.champs.some((c) => c.id === state.id)) return null; p.champs.push(state); if (opt.pets !== undefined) p.pets = opt.pets;
    const s = this.nearestFree(x, z, owner) ?? { x, z }, u = this.addUnit(state.id, owner, s.x, s.z); u.dir = 0; p.alive.add(state.id); return u;
  }
  /** Убрать или вернуть котов и пса, например когда по сюжету они потерялись. */
  setPets(owner: number, on: boolean) { this.players[owner].pets = on; }
  champ(owner: number, id?: ChampId): ChampState | undefined { const l = this.players[owner]?.champs; return id ? l?.find((c) => c.id === id) : l?.[0]; }
  champUnit(owner: number, id: ChampId) { return this.players[owner]?.alive.has(id) ? this.units.find((u) => u.owner === owner && u.type === id) : undefined; }
  /** Действует ли навык: он изучен, и герой жив. */
  knows(owner: number, id: SkillId): boolean { const p = this.players[owner]; if (!p?.alive.size) return false; const h = skillInfo(id).champ; return p.alive.has(h) && !!this.champ(owner, h)?.skills.includes(id); }
  private growth(u: Unit, k: number) { const c = this.champ(u.owner, u.type as ChampId); return c ? k * (levelOf(c) - 1) : 0; }
  /** Субботняя работа Антона: во сколько раз быстрее идёт любое дело. */
  holiday(owner: number): number {
    const p = this.players[owner]; if (!p?.alive.has('anton')) return 1; const d = this.date;
    return d.weekday === SATURDAY || (d.weekday === FRIDAY && this.knows(owner, 'friday')) || p.dayOff === d.days ? 1 + (this.knows(owner, 'bath') ? HERO.bath : HERO.saturday) : 1;
  }
  /** Настройка Андрея у здания. */
  tuning(b: Building, k: 'work' | 'yield') { return b.tuned > this.time ? (this.knows(b.owner, 'gem') ? HERO.gem : HERO.tune)[k] : 1; }
  brisk(b: Building) { return this.holiday(b.owner) * this.tuning(b, 'work'); }
  /** Стоит ли точка в дыму: в чужом бьют мимо, в своём прячутся от стрел. */
  private smoked(x: number, z: number, owner: number, own: boolean) { return this.clouds.some((c) => (own ? this.friends(c.owner, owner) : this.hostile(c.owner, owner)) && Math.hypot(c.x - x, c.z - z) < c.r); }
  private lost(u: Unit) { return (u.drunk > this.time && this.rng.next() < BEER.miss) || this.clouds.length > 0 && this.smoked(u.x, u.z, u.owner, false) && this.rng.next() < HERO.smoke.miss; }

  /** Опыт получает главный герой, пока он жив. */
  gainXp(owner: number, n: number) {
    const p = this.players[owner], c = p?.champs[0]; if (!c || !p.alive.has(c.id)) return; const up = addXp(c, n); if (!up) return;
    const u = this.champUnit(owner, c.id); if (u) { const was = u.maxHp, l = levelOf(c); u.maxHp = Math.round(was * ((1 + GROW.hp * (l - 1)) / (1 + GROW.hp * (l - 1 - up)))); u.hp += u.maxHp - was; } this.events.push({ t: 'levelup', owner, id: c.id, lvl: levelOf(c) });
  }
  /** Враг пал: опыт идёт, если герой рядом. */
  private credit(by: number, foe: Unit) { const c = this.players[by]?.champs[0]; if (!c || !this.hostile(by, foe.owner)) return; const h = this.champUnit(by, c.id); if (h && Math.hypot(h.x - foe.x, h.z - foe.z) < XP.near) this.gainXp(by, XP.foe * Math.max(1, foe.def.pop)); }

  /** Школа: почему урок нельзя начать сейчас. */
  whyNotLesson(b: Building, id: SkillId): string | null {
    const c = this.champ(b.owner); if (!c || skillInfo(id).champ !== c.id) return 'Это навык другого героя'; if (c.skills.includes(id)) return 'Уже изучено'; if (this.lessons(b.owner).includes(id)) return 'Уже изучается'; const why = whyNotLearn(c, id), t = skillInfo(id).tier; if (why) return why;
    if (b.lvl <= t) return `Нужна школа уровня ${ROMAN[t + 1]}`; if (this.lessons(b.owner).length) return 'Герой уже учится: дождитесь конца урока'; return this.canAfford(b.owner, LESSON[t].cost) ? null : 'Не хватает ресурсов';
  }
  /** Все условия урока по порядку: по ним окно навыков объясняет, чего не хватает. */
  lessonNeeds(owner: number, id: SkillId): Need[] {
    const c = this.champ(owner); if (!c) return []; const out = needsOf(c, id), t = skillInfo(id).tier, l = LESSON[t], lvl = this.school(owner)?.lvl ?? 0; if (!out.length) return out;
    if (!lvl && this.locked(owner, 'school')) return [...out, { ok: false, text: 'Навыкам учат на карте кампании, между миссиями', short: 'Между миссиями' }];
    out.push({ ok: lvl > t, text: t ? `Школа уровня ${ROMAN[t + 1]}` : 'Построенная школа', short: lvl ? `Нужна школа ${ROMAN[t + 1]}` : 'Нужна школа' }, { ok: this.canAfford(owner, l.cost), text: `${l.cost.food} еды и ${l.cost.gold} золота`, short: 'Мало ресурсов' });
    if (this.lessons(owner).length) out.push({ ok: false, text: 'Герой закончил прошлый урок', short: 'Идёт другой урок' }); return out;
  }
  /** Лучшая из построенных школ. */
  school(owner: number): Building | undefined { return this.buildings.filter((b) => b.owner === owner && b.type === 'school' && b.done).sort((a, b) => b.lvl - a.lvl)[0]; }
  lessons(owner: number) { return this.buildings.flatMap((b) => (b.owner === owner ? b.queue.filter((q) => q.kind === 'skill').map((q) => q.id as SkillId) : [])); }
  teach(b: Building, id: SkillId): boolean { if (!b.done || b.type !== 'school' || this.whyNotLesson(b, id)) return false; const l = LESSON[skillInfo(id).tier]; this.pay(b.owner, l.cost); b.queue.push({ kind: 'skill', id, t: 0, total: l.time, cost: l.cost }); return true; }
  private finishLesson(p: Player, id: SkillId) { if (p.champs[0] && learnSkill(p.champs[0], id)) this.events.push({ t: 'learned', owner: p.id, id }); }

  /** Главное умение героя, клавиша Q. @returns причину, если сейчас нельзя. */
  private champSkill(u: Unit): string | null {
    const o = u.owner, all = o in this.players && u.type === 'vlada' && this.knows(o, 'heart');
    if (u.type === 'vlada') { const l = (all ? this.everyone() : this.units).filter((q) => q.owner === o && q.hp < q.maxHp && !q.def.naval && (all || Math.hypot(q.x - u.x, q.z - u.z) <= HERO.handsR)); if (!l.length) return all ? 'Все здоровы' : 'Рядом нет раненых'; for (const q of l) q.hp = Math.min(q.maxHp, q.hp + HERO.hands); }
    else if (u.type === 'anton') { const far = this.knows(o, 'rings'); this.clouds.push({ x: u.x, z: u.z, r: far ? HERO.smoke.far : HERO.smoke.r, from: this.time, until: this.time + (far ? HERO.smoke.long : HERO.smoke.sec), owner: o }); }
    else {
      const dog = u.type === 'andrey'; if (dog && !this.players[o].pets) return 'Торта нет рядом'; const far = this.knows(o, 'noon'), hard = this.knows(o, 'storm'), R = dog ? HERO.bite.r : far ? HERO.flash.far : HERO.flash.r;
      const l = this.units.filter((q) => this.hostile(o, q.owner) && !(dog && q.def.naval) && !this.spared(u, q)).map((q) => ({ q, d: Math.hypot(q.x - u.x, q.z - u.z) })).filter((e) => e.d <= R + e.q.def.radius).sort((a, b) => a.d - b.d); if (!l.length) return 'Рядом нет врагов';
      for (const { q } of dog ? l.slice(0, hard ? HERO.bite.more : HERO.bite.n) : l) { if (dog) { q.stun = this.time + HERO.bite.stun; this.events.push({ t: 'bite', from: u, to: q }); } this.hurt(q, dog ? (hard ? HERO.bite.hard : HERO.bite.dmg) : HERO.flash.dmg * (far ? 2 : 1) * (this.isNight() ? 2 : 1), o, u.id); }
    }
    u.ready = this.time + HERO.wait; this.events.push({ t: 'skill', u }); return null;
  }

  /** Сколько раз умение месяца ещё можно применить. Для Андрея это число зданий. */
  chargesOf(owner: number, id: ChampId): number { const s = this.players[owner].spent.get(id), max = id === 'andrey' ? (this.knows(owner, 'mates') ? HERO.mates : HERO.tuned) : id === 'yaroslava' && this.knows(owner, 'extra') ? 2 : 1; return Math.max(0, max - (s && s.month === this.date.months ? s.n : 0)); }
  private spend(owner: number, id: ChampId) { const m = this.date.months, s = this.players[owner].spent.get(id); this.players[owner].spent.set(id, { month: m, n: (s?.month === m ? s.n : 0) + 1 }); }
  private newMonth() { const n = MONTH_DAYS + 1 - this.date.day; return n < 2 ? 'завтра' : `через ${n} ${n < 5 ? 'дня' : 'дней'}`; }
  whyNotMonth(u: Unit): string | null { if (u.dead || !isChamp(u.type) || !this.champ(u.owner, u.type)) return 'Это умеют только герои'; return this.chargesOf(u.owner, u.type) ? null : `Снова можно в новом месяце, ${this.newMonth()}`; }
  /** Умение месяца, клавиша E. Андрей выбирает здания через tune. @returns причину, если сейчас нельзя. */
  monthly(u: Unit): string | null {
    const why = this.whyNotMonth(u); if (why) return why; const p = this.players[u.owner];
    if (u.type === 'andrey') return 'Выберите здание, которое он настроит';
    if (u.type === 'anton') { if (this.holiday(u.owner) > 1) return 'Сегодня и так суббота'; p.dayOff = this.date.days; }
    if (u.type === 'vlada') { p.giftUntil = this.time + HERO.giftFor; }
    if (u.type === 'yaroslava') { if (this.cards) return 'Карты уже на столе'; const l = this.deal(u); if (!l.length) return 'Тумана почти не осталось: картам нечего показать'; this.cards = l; }
    this.spend(u.owner, u.type as ChampId); this.recount(); this.events.push({ t: 'month', u }); return null;
  }
  whyNotTune(b: Building): string | null { if (!this.players[b.owner]?.alive.has('andrey')) return 'Нужен Андрей'; if (!b.done || !TUNABLE(b)) return 'Это здание настраивать незачем'; if (b.tuned > this.time) return 'Уже настроено'; return this.chargesOf(b.owner, 'andrey') ? null : `В этом месяце он уже всё настроил. Новый месяц ${this.newMonth()}`; }
  /** Андрей настраивает здание на месяц. @returns причину, если нельзя. */
  tune(b: Building): string | null { const why = this.whyNotTune(b); if (why) return why; b.tuned = this.time + MONTH; this.spend(b.owner, 'andrey'); this.events.push({ t: 'tuned', b }); return null; }

  /** Расклад Ярославы: до трёх мест под туманом, самые полезные первыми. */
  private deal(u: Unit): Card[] {
    const fog = (x: number, z: number) => !this.explored[this.cell(x, z)], out: Card[] = []; const add = (c: Card) => { if (out.length < 3 && fog(c.x, c.z) && out.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 6)) out.push(c); };
    const by = <T extends { x: number; z: number }>(l: T[]) => l.filter((e) => fog(e.x, e.z)).sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z));
    const site = by(this.sites.filter((q) => q.amount > 0))[0]; if (site) add({ name: 'Тайна', desc: 'Место, где древние что-то спрятали.', img: 'f:' + site.type, x: site.x, z: site.z });
    const foe = by(this.buildings.filter((b) => b.type === 'castle' && this.hostile(u.owner, b.owner)))[0]; if (foe) add({ name: 'Корона', desc: 'Замок ближайшего соперника.', img: 'b:castle', x: foe.x, z: foe.z });
    const gold = by(this.nodes.filter((q) => q.type === 'gold'))[0]; if (gold) add({ name: 'Монеты', desc: 'Золотая жила, до которой ближе всего.', img: 'n:gold', x: gold.x, z: gold.z });
    const chest = by(this.nodes.filter((q) => q.type === 'chest'))[0]; if (chest) add({ name: 'Удача', desc: 'Сундук с сокровищами.', img: 'n:chest', x: chest.x, z: chest.z }); const camp = by(this.buildings.filter((b) => b.type === 'camp'))[0]; if (camp) add({ name: 'Кинжал', desc: 'Лагерь разбойников и их добыча.', img: 'b:camp', x: camp.x, z: camp.z });
    const beast = by(this.units.filter((q) => q.owner === WILD))[0]; if (beast) add({ name: 'Зверь', desc: 'Логово диких зверей.', img: 'u:' + beast.type, x: beast.x, z: beast.z });
    for (let i = 0; i < 60 && out.length < 3; i++) { const x = this.rng.int(6, this.n - 7), z = this.rng.int(6, this.n - 7); if (!this.map.terrain[this.cell(x, z)]) add({ name: 'Дорога', desc: 'Далёкий край, где вы ещё не были.', img: 'b:outpost', x, z }); } return out;
  }
  /** Выбрать карту из расклада. */
  draw(i: number) {
    const c = this.cards?.[i]; if (!c) return; this.cards = null; const far = this.knows(0, 'far'); this.glimpses.push({ x: c.x, z: c.z, r: far ? HERO.cards.far : HERO.cards.r, until: this.time + (far ? HERO.cards.long : HERO.cards.sec) });
    if (this.knows(0, 'luck')) { const p = this.players[0]; p.res.gold += HERO.cards.gold; p.earned += HERO.cards.gold; p.res.food += HERO.cards.food; this.events.push({ t: 'loot', x: c.x, z: c.z, owner: 0, text: `Счастливая карта: +${HERO.cards.gold} золота, +${HERO.cards.food} еды` }); } this.updateFog();
  }
  /** Дважды в секунду: помощь героев тем, кто рядом, новый месяц, возвращение Антона. */
  private updateChamps() {
    this.clouds = this.clouds.filter((c) => c.until > this.time); this.glimpses = this.glimpses.filter((g) => g.until > this.time); const m = this.date.months, fresh = m !== this.month; this.month = m;
    for (const p of this.players) {
      if (!p.champs.length || p.defeated) continue; const o = p.id;
      for (const id of p.alive) {
        const h = this.champUnit(o, id); if (!h) continue; const herbs = this.knows(o, 'herbs'), R = id === 'vlada' && herbs ? HERO.herbsAura : HERO.aura, hope = this.knows(o, 'hope'), friend = this.knows(o, 'friend'), sunny = this.knows(o, 'sunny');
        if (id === 'vlada' || (id === 'andrey' && friend) || (id === 'yaroslava' && sunny)) this.near(h.x, h.z, R, (u) => {
          if (u.owner !== o || Math.hypot(u.x - h.x, u.z - h.z) > R) return;
          if (id === 'vlada') { if (u.hp < u.maxHp && this.time - u.hurtAt > 2 && !u.def.naval) u.hp = Math.min(u.maxHp, u.hp + (herbs ? HERO.herbs : HERO.heal)); if (hope && this.fights(u)) u.kept = this.time + 1; } else if (id === 'andrey') u.guarded = this.time + 1; else if (this.fights(u)) u.bold = true;
        });
        if (id === 'andrey') for (const b of this.buildings) if (b.owner === o && b.done && b.hp < b.maxHp && this.time - b.hurtAt > 4 && this.rectDist(h.x, h.z, b) < HERO.aura) b.hp = Math.min(b.maxHp, b.hp + b.maxHp * HERO.mend);
      }
      if (fresh) { this.gainXp(o, XP.month); const c = this.castle(o); if (this.knows(o, 'faith') && c?.done) for (let i = 0; i < HERO.faith; i++) { if (p.pop + 1 > p.popCap) break; const s = this.nearestFree(c.x + i, c.z + c.size / 2 + 1, o); if (s) { this.events.push({ t: 'trained', u: this.addUnit('worker', o, s.x, s.z) }); this.recount(); } } }
      const an = this.champ(o, 'anton'), c = this.castle(o); if (an?.skills.includes('lives') && !p.alive.has('anton') && c?.done && this.fallenAll(o).includes('anton')) { if (!p.backAt) p.backAt = this.time + HERO.lives; else if (this.time >= p.backAt) { p.backAt = 0; const s = this.nearestFree(c.x, c.z + c.size / 2 + 1, o); if (s) { this.events.push({ t: 'trained', u: this.addUnit('anton', o, s.x, s.z) }); this.recount(); } } } else p.backAt = 0;
    }
  }

  // ---------- стада и охота ----------
  private placeHerds() {
    const open = this.wilds(), dens = new Map<number, { x: number; z: number }>(); for (const u of this.units) if (u.owner === WILD) dens.set(u.camp, { x: u.homeX, z: u.homeZ });
    const away = [...this.sites, ...this.buildings.filter((b) => b.type === 'camp'), ...dens.values()], rng = this.rng; this.rng = new Rng(this.opt.seed ^ 0x6a3e); /* свой генератор: расклад остальной партии не меняется */
    for (const h of herds(this.n, open, this.map.starts.slice(0, this.players.length), away, this.map.info.biome, this.opt.seed)) this.addHerd(h.type, h.x, h.z, h.n); this.rng = rng;
  }
  /** Выпустить стадо. Сценарий миссии может вызвать это сам. */
  addHerd(type: GameId, x: number, z: number, n = HERDS[type].n): Unit[] {
    const herd = this.nextId++, out: Unit[] = []; for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.5 + Math.sqrt(i) * 1.1, s = this.nearestFree(x + Math.cos(a) * r, z + Math.sin(a) * r, HERD); if (!s) continue; const u = this.addUnit(type, HERD, s.x, s.z); u.camp = herd; u.homeX = x; u.homeZ = z; u.gx = x; u.gz = z; u.roam = this.time + 1 + i * 1.7; out.push(u); } return out;
  }
  /** Прямая дорога от животного в сторону a, не длиннее r. */
  private dash(u: Unit, a: number, r: number) { let x = u.x, z = u.z, k = 0.5; for (; k <= r; k += 0.5) { const X = u.x + Math.cos(a) * k, Z = u.z + Math.sin(a) * k; if (!this.canPass(this.cell(X, Z), HERD)) break; x = X; z = Z; } return { x, z, r: k - 0.5 }; }
  /** Пасётся: щиплет траву, понемногу переходит и следит, не подошёл ли кто слишком близко. */
  private graze(u: Unit) {
    const type = u.type as GameId; if (this.tickNo % 8 === u.id % 8) {
      if (!this.met.has(type) && this.players[0] && !this.players[0].ai && this.isVisible(u.x, u.z)) { this.met.add(type); this.events.push({ t: 'herd', u }); }
      if (u.calm < this.time) { let by: Unit | null = null, bd = HERDS[type].shy; this.near(u.x, u.z, bd, (o) => { if (o.owner === HERD || o.def.naval) return; const d = Math.hypot(o.x - u.x, o.z - u.z); if (d < bd) { bd = d; by = o; } }); if (by) this.scare(u.camp, by); }
    }
    if (u.path) { u.cap = u.calm > this.time ? (u.hp < u.maxHp ? u.def.speed * HUNT.limp : 0) : HUNT.graze; if (this.follow(u) || u.stuck > 2) { u.path = null; u.stuck = 0; } return; }
    if (this.time < u.roam) return; u.roam = this.time + 5 + ((u.id * 7 + this.tickNo) % 90) / 10; const back = Math.hypot(u.x - u.homeX, u.z - u.homeZ) > 3.5, a = back ? Math.atan2(u.homeZ - u.z, u.homeX - u.x) : ((u.id * 137 + this.tickNo) % 628) / 100, d = this.dash(u, a, back ? 4 : 2.2); if (d.r > 0.6) { u.path = [d.x, d.z]; u.pi = 0; }
  }
  /** Стадо срывается с места и бежит прочь, но родных мест совсем не покидает. */
  private scare(herd: number, by: { x: number; z: number }) {
    const l = this.units.filter((o) => o.owner === HERD && o.camp === herd && !o.dead); if (!l.length || l[0].calm > this.time + 1.5) return; const mx = l.reduce((s, o) => s + o.x, 0) / l.length, mz = l.reduce((s, o) => s + o.z, 0) / l.length; let to = { x: mx, z: mz }, best = -1e9;
    for (let i = 0; i < 16; i++) { const a = i * 0.3927, lead = this.dash(l[0], a, HUNT.run), out = Math.max(0, Math.hypot(lead.x - l[0].gx, lead.z - l[0].gz) - HUNT.far), s = Math.hypot(lead.x - by.x, lead.z - by.z) - out * 1.5; if (s > best) { best = s; to = lead; } }
    for (const o of l) { const x = to.x + (o.x - mx) * 0.6, z = to.z + (o.z - mz) * 0.6, L = Math.hypot(x - o.x, z - o.z), d = this.dash(o, Math.atan2(z - o.z, x - o.x), L); o.homeX = to.x; o.homeZ = to.z; o.calm = this.time + 3.5; o.roam = this.time + 5; o.stuck = 0; if (d.r > 0.4) { o.path = [d.x, d.z]; o.pi = 0; } }
  }
  /** Животное добыто: на его месте остаётся туша, мясо с неё носят крестьяне. */
  private fell(u: Unit) {
    this.kill(u); let c = -1, bd = 1e9; const n = this.n, X = u.x | 0, Z = u.z | 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const x = X + i, z = Z + j, d = Math.hypot(x + 0.5 - u.x, z + 0.5 - u.z), k = z * n + x; if (x > 0 && z > 0 && x < n && z < n && d < bd && !this.occ[k] && this.canPass(k, HERD)) { bd = d; c = k; } } if (c < 0) return;
    const q = this.addNode('carcass', c % n, (c / n) | 0, 0.5, HERDS[u.type as GameId].meat); q.game = u.type as GameId; q.dir = u.dir; q.stag = u.id % 5 < 2; if (bd < 0.75) { q.x = u.x; q.z = u.z; } q.seen = !!this.explored[c];
  }
  /** Следующее животное того же стада. @returns true, если охота продолжается. */
  private chase(u: Unit): boolean {
    let best: Entity | undefined, bd = 45; for (const q of this.nodes) if (q.type === 'carcass' && !q.dead && this.usersOf(q.id, u.id) < HUNT.crew) { const d = Math.hypot(q.x - u.x, q.z - u.z); if (d < Math.min(bd, 14)) { bd = d; best = q; } }
    if (!best) for (const o of this.units) if (o.owner === HERD && o.camp === u.prey) { const d = Math.hypot(o.x - u.x, o.z - u.z) - (o.hp < o.maxHp ? 6 : 0); if (d < bd) { bd = d; best = o; } } if (!best) { u.prey = 0; return false; }
    if (best.kind === 'unit' && u.carry >= this.capOf(u) * 0.7 && u.carryRes === 'food') u.order = { t: 'return' }; else u.order = best.kind === 'unit' ? { t: 'hunt', id: best.id } : { t: 'gather', id: best.id }; u.pathKey = ''; u.path = null; u.waiting = false; u.stuck = 0; u.target = 0; return true;
  }
  private hunt(u: Unit, id: number) {
    const e = this.unit(id); if (!e || e.owner !== HERD) { if (!u.prey || !this.chase(u)) this.next(u); return; } if (u.type !== 'worker' || !this.canReach(u, e)) { this.next(u); return; }
    u.prey = e.camp; u.lastRes = 'food'; if (u.carry > 0 && u.carryRes !== 'food') u.carry = 0; if (this.distTo(u, e) <= HUNT.range) { u.path = null; u.pathKey = ''; u.waiting = false; u.target = e.id; this.face(u, e.x, e.z); this.setAct(u, 'attack'); if (u.cd <= 0 && u.swing < 0) { u.swing = 0; u.cd = HUNT.wait; } return; }
    if (u.swing >= 0) return; this.goEntity(u, e, 3); if (this.follow(u)) { u.pathKey = ''; if (!u.pathOk || ++u.stuck > 40) this.next(u); }
  }

  // ---------- дикие звери ----------
  private placeBeasts() {
    const open = this.wilds(), away = [...this.sites, ...this.buildings.filter((b) => b.type === 'camp')];
    for (const d of dens(this.n, open, this.map.starts.slice(0, this.players.length), away, this.map.info.biome, this.opt.difficulty, this.opt.seed, !!this.map.info.isles)) this.addDen(d.type, d.x, d.z, d.n);
  }
  /** Поселить стаю. Сценарий миссии может вызвать это сам. */
  addDen(type: BeastId, x: number, z: number, n = BEASTS[type].pack): Unit[] {
    const den = this.nextId++, out: Unit[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + x, r = n > 1 ? 1.4 : 0, s = this.nearestFree(x + Math.cos(a) * r, z + Math.sin(a) * r, WILD); if (!s) continue; const u = this.addUnit(type, WILD, s.x, s.z); u.camp = den; u.roam = this.time + 2 + i * 3; out.push(u); } return out;
  }
  private met = new Set<string>();
  /** Зверь у логова: бродит, зализывает раны, усмирённый стоит смирно. */
  private wild(u: Unit) {
    if (this.tickNo % 10 === u.id % 10) {
      if (u.calm < this.time) u.tamed = Math.max(0, u.tamed - 0.05); if (u.hp < u.maxHp && this.time - u.hurtAt > 6) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.02);
      if (!this.met.has(u.type) && this.players[0] && !this.players[0].ai && this.isVisible(u.x, u.z)) { this.met.add(u.type); this.events.push({ t: 'beasts', u }); }
    }
    if (u.calm > this.time) { u.target = 0; u.path = null; u.pathKey = ''; return; } const had = u.target; if (this.engage(u)) { if (!had) this.events.push({ t: 'growl', u }); return; }
    if (had) { u.path = null; u.pathKey = ''; u.waiting = false; u.roam = 0; } /* погоня окончена: домой */
    if (u.path) { if (this.follow(u)) { u.path = null; u.pathKey = ''; } return; } if (u.waiting) return;
    const far = Math.hypot(u.x - u.homeX, u.z - u.homeZ) > 4; if (!far && this.time < u.roam) return; u.roam = this.time + 5 + ((u.id * 7 + this.tickNo) % 80) / 10;
    // гуляем только туда, куда есть прямая дорога, чтобы не обходить полкарты; издалека возвращаемся в само логово
    const a = ((u.id * 137 + this.tickNo) % 628) / 100; let x = u.homeX, z = u.homeZ; if (!far) for (let k = 1; k <= 8; k++) { const X = u.homeX + Math.cos(a) * k * 0.3, Z = u.homeZ + Math.sin(a) * k * 0.3; if (!this.canPass(this.cell(X, Z), WILD)) break; x = X; z = Z; }
    this.go(u, { x0: x | 0, z0: z | 0, x1: x | 0, z1: z | 0 }, 0, `r${x | 0}:${z | 0}`);
  }
  /** Кого не бьют без приказа: зверя, которого приручают; дикие звери не трогают крестьян компьютерных соперников. */
  spared(u: Unit, t: Unit) { if ((t.type === 'cat' || t.type === 'fox') && this.unseen(t, u.x, u.z)) return true; return t.owner === WILD ? u.owner === 0 && Math.max(t.calm, t.wanted) > this.time : u.owner === WILD && isCivil(t.def) && !!this.players[t.owner]?.ai; }
  /** Кота не замечают, пока он сам не дерётся и пока в него не попали. */
  hidden(u: Unit) { return u.type === 'cat' && !!this.players[u.owner] && u.act !== 'attack' && this.time - u.hurtAt > 3; }
  /** Не видно ли его отсюда: кот скрыт почти вплотную, осторожную лису замечают вблизи. */
  private unseen(u: Unit, x: number, z: number) { const d = Math.hypot(u.x - x, u.z - z); return u.type === 'fox' ? !!this.players[u.owner] && u.act !== 'attack' && d > GIFT.wary : this.hidden(u) && d > GIFT.sneak; }
  /** Прибавка к урону от сильной стороны: стая волков, ярость росомахи. */
  gift(u: Unit) {
    if (u.type === 'wolverine') return u.hp < u.maxHp * GIFT.rage.below ? GIFT.rage.atk : 0; if (u.type !== 'wolf') return 0;
    let n = 0; this.near(u.x, u.z, GIFT.pack.r, (o) => { if (o !== u && o.type === 'wolf' && o.owner === u.owner && Math.hypot(o.x - u.x, o.z - u.z) < GIFT.pack.r) n++; }); return Math.min(n, GIFT.pack.max) * GIFT.pack.atk;
  }
  /** Разведка: бежать к ближайшей неизведанной клетке, до которой можно дойти, пока такие есть. Разведчики делят карту между собой. */
  private scout(u: Unit) {
    if (u.goal >= 0 && !this.explored[u.goal] && !(this.follow(u) && u.path)) return;
    let g = -1; for (const k of u.type === 'cat' ? [1, 0.65, 0.38] : [1, 0.8]) { u.care = k; g = this.unknown(u); if (g >= 0) break; } if (g < 0) { u.goal = -1; this.events.push({ t: 'note', owner: u.owner, text: 'Разведка окончена: всё, куда можно пробраться, осмотрено' }); this.next(u); return; }
    if (g === u.goal) this.explored[g] = 1; /* дошли, но клетку не видно: больше сюда не бежим */ u.goal = g; const x = g % this.n, z = (g / this.n) | 0; this.go(u, { x0: x, z0: z, x1: x, z1: z }, 1, `s${g}`);
  }
  /** Опасные места, о которых разведчик уже знает: логова, стража, чужие башни и замки. */
  private threats(u: Unit): Uint8Array {
    const n = this.n, m = new Uint8Array(n * n), ban = (x: number, z: number, R: number) => { const r = R * u.care; if (Math.hypot(x - u.x, z - u.z) < r + 1) return; for (let j = Math.max(0, (z - r) | 0); j <= Math.min(n - 1, z + r); j++) for (let i = Math.max(0, (x - r) | 0); i <= Math.min(n - 1, x + r); i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - z) < r) m[j * n + i] = 1; };
    for (const o of this.units) if (o.owner >= BANDIT && this.hostile(u.owner, o.owner) && this.explored[this.cell(o.homeX, o.homeZ)]) ban(o.homeX, o.homeZ, 6.5); for (const b of this.buildings) if (b.def.atk && b.seen && this.hostile(u.owner, b.owner)) ban(b.x, b.z, b.size / 2 + 5.5); return m;
  }
  private unknown(u: Unit): number {
    const n = this.n, s = this.nearestFree(u.x, u.z, u.owner); if (!s) return -1; const seen = this.threats(u), q = [this.cell(s.x, s.z)]; seen[q[0]] = 1; let spare = -1; const mates = this.units.filter((o) => o !== u && o.owner === u.owner && o.order?.t === 'scout' && o.goal >= 0);
    for (let i = 0; i < q.length; i++) { const c = q[i], x = c % n, z = (c / n) | 0; if (!this.explored[c]) { if (mates.every((o) => Math.hypot((o.goal % n) - x, ((o.goal / n) | 0) - z) > 24)) return c; if (spare < 0) spare = c; } for (const d of [1, -1, n, -n]) { const e = c + d; if (e >= 0 && e < n * n && !seen[e] && Math.abs((e % n) - x) < 2 && this.canPass(e, u.owner)) { seen[e] = 1; q.push(e); } } }
    return spare;
  }
  /** Лиса чует сундуки, находки и лагеря сквозь туман: место открывается на карте. */
  private smell(u: Unit) {
    const open = (x: number, z: number) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) this.explored[this.cell(x + i, z + j)] = 1; };
    for (const q of this.nodes) if (!q.seen && (q.type === 'chest' || isSite(q.type)) && Math.hypot(q.x - u.x, q.z - u.z) < GIFT.scent) { open(q.x, q.z); q.seen = true; this.events.push(q.type === 'chest' ? { t: 'scent', x: q.x, z: q.z, what: 'chest' } : { t: 'spotted', n: q }); }
    for (const b of this.buildings) if (!b.seen && b.type === 'camp' && Math.hypot(b.x - u.x, b.z - u.z) < GIFT.scent) { open(b.x, b.z); b.seen = true; this.events.push({ t: 'scent', x: b.x, z: b.z, what: 'camp' }); }
  }
  private fangs(u: Unit) { const p = this.players[u.owner]; return p ? u.def.atk + this.gift(u) + p.fang + (u.bold ? 3 : 0) + (this.has(u.owner, 'banner') ? 2 : 0) : u.owner === WILD ? Math.round(u.def.atk * WILD_ATK[this.opt.difficulty]) : u.def.atk; }
  hasYard(owner: number) { return this.buildings.some((b) => b.owner === owner && b.type === 'kennel' && b.done); }
  /** Кто умеет приручать: укротитель всегда, остальные воины, пока стоит звериный двор. */
  canTame(u: Unit) { return u.type === 'tamer' || (!isCivil(u.def) && u.def.cls !== 'siege' && u.def.cls !== 'beast' && this.hasYard(u.owner)); }
  /** Почему этого зверя сейчас нельзя приручить. */
  whyNotTame(owner: number, e: Unit): string | null { const p = this.players[owner]; return e.owner !== WILD ? 'Приручить можно только дикого зверя' : p.pop + e.def.pop > p.popCap ? 'Нет места для зверя: стройте дома' : null; }
  private tame(u: Unit, id: number) {
    const e = this.unit(id); if (!e || e.owner !== WILD || !this.canTame(u)) { this.nextInDen(u, e); return; } const why = this.whyNotTame(u.owner, e); if (why) { this.events.push({ t: 'note', owner: u.owner, text: why }); this.next(u); return; }
    const master = u.type === 'tamer', d = this.distTo(u, e); u.target = e.id;
    if (!master && e.hp > e.maxHp * TAME.weak) { if (!this.fight(u, e)) this.next(u); return; }
    // укротителю отдают всё логово: охрана его не трогает, а вблизи оно смирнеет
    e.wanted = this.time + 0.6; if (master && d < TAME.calm * 2) for (const o of this.units) if (o.owner === WILD && o.camp === e.camp) { o.wanted = this.time + 0.6; if (Math.hypot(o.x - u.x, o.z - u.z) < TAME.calm + 3 && d < TAME.calm) o.calm = this.time + 0.6; }
    if (d > TAME.near) { this.goEntity(u, e, 1.5); if (this.follow(u)) { u.pathKey = ''; if (!u.pathOk || ++u.stuck > 12) this.next(u); } return; }
    u.path = null; u.pathKey = ''; u.waiting = false; this.face(u, e.x, e.z); this.face(e, u.x, u.z, 0.2); this.setAct(u, master ? 'tame' : 'idle'); e.calm = this.time + 0.6;
    // приручает один, остальные только удерживают
    if (this.units.some((o) => o.id !== u.id && o.order?.t === 'tame' && o.order.id === id && (o.type === 'tamer' ? !master || o.id < u.id : !master && o.id < u.id) && this.distTo(o, e) <= TAME.near)) return;
    e.tamed += (DT / BEASTS[e.type as BeastId].tame) * (master ? 1 : TAME.slow); if (e.tamed >= 1) { const den = e.camp; this.join(e, u.owner); this.nextInDen(u, e, den); }
  }
  /** Зверь переходит к игроку. */
  join(e: Unit, owner: number) { e.owner = owner; e.tamed = 0; e.calm = e.wanted = 0; e.camp = 0; e.hp = Math.max(e.hp, e.maxHp * TAME.heal); this.begin(e, null); this.recount(); this.events.push({ t: 'tamed', u: e, owner }); }
  /** После одного зверя берёмся за следующего из того же логова. */
  private nextInDen(u: Unit, e?: Unit, den = e?.camp ?? 0) {
    if (u.queue.length || !e) { this.next(u); return; } let best: Unit | undefined, bd = 14; for (const o of this.units) if (o.owner === WILD && (den ? o.camp === den : o.type === e.type)) { const d = Math.hypot(o.x - u.x, o.z - u.z); if (d < bd) { bd = d; best = o; } }
    if (best && !this.whyNotTame(u.owner, best)) this.begin(u, { t: 'tame', id: best.id }); else this.next(u);
  }
  private enterPen(u: Unit, id: number) {
    const b = this.building(id); if (!b || b.owner !== u.owner || !b.done || !isBeast(u.type)) { this.next(u); return; } if (b.pen.length >= (b.def.beds ?? 0)) { this.events.push({ t: 'note', owner: u.owner, text: 'На дворе нет мест: улучшите его или постройте второй' }); this.next(u); return; }
    if (this.rectDist(u.x, u.z, b) <= 1.2) { b.pen.push(u.type); this.leave(u); this.events.push({ t: 'penned', b, id: u.type }); return; } this.goEntity(u, b, 1); if (this.follow(u) && this.rectDist(u.x, u.z, b) > 1.2) { u.pathKey = ''; if (++u.stuck > 8) this.next(u); }
  }
  /** Вывести зверя со двора. */
  unpen(b: Building, i: number): Unit | undefined {
    const id = b.pen.splice(i, 1)[0]; if (!id) return; const s = this.nearestFree(b.x, b.z + b.size / 2 + 0.8, b.owner); if (!s) return; const u = this.addUnit(id, b.owner, s.x, s.z); this.recount(); return u;
  }
  private runKennel(b: Building, p: Player) {
    if (this.tickNo % 10 === 0) this.near(b.x, b.z, YARD.range, (u) => { if (u.owner === b.owner && u.def.cls === 'beast' && u.hp < u.maxHp && this.time - u.hurtAt > 3) u.hp = Math.min(u.maxHp, u.hp + YARD.heal); });
    if (!b.pen.length) { b.tax = 0; return; } b.tax += DT; if (b.tax < YARD.every) return; b.tax = 0; const sum: Partial<Record<Res, number>> = {}; for (const id of b.pen) { const k = BEASTS[id].keep; sum[k.res] = (sum[k.res] ?? 0) + k.n; }
    for (const r of RES) { const n = sum[r]; if (!n) continue; p.res[r] += n; if (r === 'gold') p.earned += n; this.events.push({ t: 'deposit', x: b.x, z: b.z + (r === 'gold' ? 1.4 : 0), owner: b.owner, res: r, n }); }
  }

  // ---------- туман войны и находки ----------
  private updateFog() {
    this.light(); this.visible.fill(0); const n = this.n, far = this.players[0].techs.has('maps') ? 3 : 0, night = this.dark > 0; const lit = this.lit; /* r: докуда видно освещённое, dim: докуда видно в темноте */ const see = (x: number, z: number, r: number, dim = r) => { const r2 = r * r, d2 = dim * dim, x0 = Math.max(0, (x - r) | 0), x1 = Math.min(n - 1, (x + r) | 0), z0 = Math.max(0, (z - r) | 0), z1 = Math.min(n - 1, (z + r) | 0); for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const d = (i + 0.5 - x) ** 2 + (j + 0.5 - z) ** 2, c = j * n + i; if (d > r2 || (d > d2 && !lit[c])) continue; this.visible[c] = 1; this.explored[c] = 1; } };
    for (const u of this.units) if (this.friends(u.owner, 0)) { const r = u.def.sight + (isCivil(u.def) ? 0 : far) + (u.type === 'anton' && this.knows(u.owner, 'eyes') ? HERO.eyes : u.type === 'yaroslava' && this.knows(u.owner, 'dawn') ? HERO.dawn : 0); see(u.x, u.z, r, night ? this.dimSight(u, r) : r); } for (const g of this.glimpses) see(g.x, g.z, g.r); if (this.places) for (const c of this.places.caves) if (c.in.length) see(c.q.x, c.q.z, 6);
    for (const b of this.buildings) if (this.friends(b.owner, 0)) { const r = (b.done ? b.def.sight + (b.type === 'outpost' || b.type === 'tower' ? far : 0) : 3) + b.size / 2; see(b.x, b.z, r, night ? Math.min(r, Math.max(r * this.haze, b.done && b.def.range ? b.def.range + b.size / 2 + (this.players[b.owner]?.techs.has('bastions') ? SCI.bastions.range : 0) + 0.8 : 0)) : r); }
    if (this.spots.length) { this.spots = this.spots.filter((f) => f.until > this.time); for (const f of this.spots) if (f.from <= this.time) see(f.x, f.z, f.r); }
    if (!this.players[0].ai) for (const u of this.units) if (u.owner === 0 && (u.type === 'fox' || (u.type === 'andrey' && this.players[0].pets && this.knows(0, 'nose')))) this.smell(u);
    for (const b of this.buildings) if (!b.seen && this.isVisible(b.x, b.z)) b.seen = true; for (const q of this.nodes) if (!q.seen && (this.explored[q.cz * n + q.cx] || (q.size > 2 && this.explored[(q.cz + 1) * n + q.cx + 1]))) { q.seen = true; if ((isSite(q.type) || isPlace(q.type)) && this.players[0] && !this.players[0].ai) this.events.push({ t: 'spotted', n: q }); } this.fogVersion++;
    for (const q of [...this.nodes]) if (q.type === 'chest') { let f: Unit | null = null; this.near(q.x, q.z, 1.4, (u) => { if (this.players[u.owner] && Math.hypot(u.x - q.x, u.z - q.z) < 1.4) f = u; }); const u = f as Unit | null; if (u) { const p = this.players[u.owner], r = this.rng.pick(RES), k = r === 'gold' ? 120 : 160; p.res[r] += k; if (r === 'gold') p.earned += k; this.removeNode(q); this.events.push({ t: 'fell', n: q }, { t: 'loot', x: q.x, z: q.z, owner: u.owner, text: `Сундук: +${k} ${({ wood: 'дерева', food: 'еды', stone: 'камня', gold: 'золота' })[r]}` }); } }
  }
}
