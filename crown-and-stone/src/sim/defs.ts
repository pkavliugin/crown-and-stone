// Все игровые данные: ресурсы, юниты, здания, улучшения. Баланс правится здесь.
export type Res = 'wood' | 'food' | 'stone' | 'gold';
export const RES: Res[] = ['wood', 'food', 'stone', 'gold'];
export const RES_NAME: Record<Res, string> = { wood: 'Дерево', food: 'Еда', stone: 'Камень', gold: 'Золото' };
export type Cost = Partial<Record<Res, number>>;

export type UnitId = 'worker' | 'spearman' | 'swordsman' | 'archer' | 'cavalry' | 'catapult' | 'bandit' | 'horsearcher' | 'fishboat' | 'tradeship' | 'transport' | 'longship' | 'fireship' | 'cog' | 'bombard' | 'cart' | 'ratibor' | 'lada' | 'arina'
  | 'vlada' | 'anton' | 'andrey' | 'yaroslava' | 'blackcat' | 'tort'
  | 'deer' | 'goat' | 'hare' | 'tamer' | 'cat' | 'fox' | 'wolf' | 'boar' | 'wolverine' | 'bear' | 'buffalo';
export type BuildingId =
  | 'castle' | 'house' | 'lumbermill' | 'mine' | 'windmill' | 'farm' | 'barracks' | 'archery' | 'stables'
  | 'workshop' | 'blacksmith' | 'market' | 'church' | 'tavern' | 'tower' | 'wall' | 'gate' | 'camp'
  | 'granary' | 'port' | 'shipyard' | 'townhall' | 'academy' | 'outpost' | 'nomads' | 'kennel'
  | 'fountain' | 'masters' | 'column' | 'school' | 'bonfire'
  | 'patch' | 'orchard' | 'pigsty' | 'sheepfold'
  | 'manor' | 'shop' | 'park' | 'well' | PeaceId;
/** Здания, которые есть только в мирной игре. */
export const PEACE_IDS = ['gingerbread', 'joiner', 'pottery', 'weavery', 'smokehouse', 'cidery', 'jeweller', 'guestyard', 'fairground', 'embassy', 'bathhouse', 'theatre', 'ploughman', 'wayfarer', 'obelisk', 'clocktower', 'glasshouse'] as const;
export type PeaceId = (typeof PEACE_IDS)[number];
const peaceful = new Set<string>(PEACE_IDS);
export const isPeaceful = (id: string): id is PeaceId => peaceful.has(id);
export type TechId =
  | 'age2' | 'age3' | 'age4' | 'age5' | 'blades3' | 'armor3' | 'arrows3' | 'fairs' | 'guilds' | 'veterans' | 'plenty' | 'eternal' | 'legend' | 'saws' | 'picks' | 'plough' | 'blades1' | 'blades2' | 'armor1' | 'armor2' | 'arrows1' | 'arrows2' | 'masonry'
  | 'barrows' | 'maps' | 'march' | 'architect' | 'treasury' | 'militia1' | 'militia2' | 'slings'
  | 'lanterns' | 'rotation' | 'colleges' | 'cranes' | 'housing' | 'bastions' | 'menders' | 'drill' | 'medics' | 'siegecraft' | 'elite' | 'hulls' | 'sails' | 'ballistas'
  | 'saws2' | 'planting' | 'carpentry' | 'picks2' | 'prospect' | 'goldwash' | 'quarry' | 'plough2' | 'millstones' | 'provisions' | 'cellars' | 'manure' | 'scales' | 'stores' | 'lures' | 'holds' | 'pikes' | 'shields' | 'quivers' | 'gambeson' | 'horseshoes' | 'lances' | 'saddles' | 'herds' | 'windlass' | 'wheels' | 'frames' | 'grapeshot';
export type UnitClass = 'worker' | 'infantry' | 'spear' | 'ranged' | 'cavalry' | 'siege' | 'ship' | 'beast';

export interface UnitDef {
  id: UnitId; name: string; desc: string; cls: UnitClass; hp: number; atk: number; armor: number; pierce: number; range: number;
  minRange?: number; speed: number; cooldown: number; sight: number; pop: number; cost: Cost; time: number; age: number; key: string;
  radius: number; bonus?: Partial<Record<UnitClass | 'building', number>>; splash?: number; projectile?: 'arrow' | 'boulder' | 'light';
  /** Ходит по воде, а не по суше. */
  naval?: boolean;
  /** Сколько мест для войска на борту. */
  seats?: number;
  /** Сколько стрел за один залп. */
  volley?: number;
  /** Единственный в своём роде: погибшего возвращают в замке. */
  hero?: boolean;
  /** Герой, которого игрок выбрал сам: растёт в уровнях и учится навыкам. */
  champ?: boolean;
}
const U = (d: UnitDef) => d;
export const UNITS: Record<UnitId, UnitDef> = {
  worker: U({ id: 'worker', name: 'Крестьянин', desc: 'Добывает ресурсы, строит и чинит здания. Может взять топор и сражаться, но слаб, пока его не обучит академия.', cls: 'worker', hp: 45, atk: 4, armor: 0, pierce: 0, range: 0.5, speed: 2.7, cooldown: 1.1, sight: 8, pop: 1, cost: { food: 50 }, time: 11, age: 1, key: 'Q', radius: 0.3 }),
  spearman: U({ id: 'spearman', name: 'Копейщик', desc: 'Дешёвая пехота. Силён против конницы и зверей.', cls: 'spear', hp: 85, atk: 9, armor: 1, pierce: 1, range: 0.9, speed: 2.7, cooldown: 1.5, sight: 9, pop: 1, cost: { food: 50, wood: 30 }, time: 14, age: 1, key: 'Q', radius: 0.32, bonus: { cavalry: 20, beast: 8, building: 3 } }),
  swordsman: U({ id: 'swordsman', name: 'Рыцарь-мечник', desc: 'Тяжёлая пехота в латах. Силён против копейщиков и зданий.', cls: 'infantry', hp: 135, atk: 14, armor: 4, pierce: 3, range: 0.55, speed: 2.5, cooldown: 1.3, sight: 9, pop: 1, cost: { food: 60, gold: 45 }, time: 18, age: 2, key: 'W', radius: 0.34, bonus: { spear: 6, building: 10 } }),
  archer: U({ id: 'archer', name: 'Лучник', desc: 'Стреляет издалека. Силён против пехоты, уязвим для конницы.', cls: 'ranged', hp: 55, atk: 9, armor: 0, pierce: 0, range: 7.5, speed: 2.8, cooldown: 1.8, sight: 11, pop: 1, cost: { wood: 45, gold: 25 }, time: 15, age: 1, key: 'Q', radius: 0.3, bonus: { spear: 4 }, projectile: 'arrow' }),
  cavalry: U({ id: 'cavalry', name: 'Конный рыцарь', desc: 'Быстрый и живучий. Силён против лучников и осадных машин, боится копий.', cls: 'cavalry', hp: 170, atk: 15, armor: 3, pierce: 3, range: 0.8, speed: 4.6, cooldown: 1.4, sight: 11, pop: 2, cost: { food: 90, gold: 70 }, time: 24, age: 2, key: 'Q', radius: 0.55, bonus: { ranged: 9, siege: 14, worker: 6, building: 6 } }),
  catapult: U({ id: 'catapult', name: 'Катапульта', desc: 'Рушит стены, башни и замки издалека. Беззащитна вблизи.', cls: 'siege', hp: 160, atk: 42, armor: 0, pierce: 8, range: 11, minRange: 3, speed: 1.6, cooldown: 4.2, sight: 11, pop: 3, cost: { wood: 180, gold: 120 }, time: 34, age: 3, key: 'Q', radius: 0.75, bonus: { building: 110 }, splash: 1.6, projectile: 'boulder' }),
  horsearcher: U({ id: 'horsearcher', name: 'Конный лучник', desc: 'Кочевник: быстро налетает, стреляет и уходит. Боится копий и пеших лучников.', cls: 'cavalry', hp: 95, atk: 8, armor: 0, pierce: 1, range: 5.5, speed: 4.4, cooldown: 1.9, sight: 12, pop: 2, cost: { food: 80, wood: 40, gold: 30 }, time: 20, age: 2, key: 'Q', radius: 0.52, projectile: 'arrow' }),
  cart: U({ id: 'cart', name: 'Повозка', desc: 'Не умеет сражаться. Ведите её под охраной.', cls: 'worker', hp: 280, atk: 0, armor: 2, pierce: 3, range: 0.5, speed: 1.3, cooldown: 2, sight: 7, pop: 0, cost: {}, time: 1, age: 1, key: '', radius: 0.55 }),
  fishboat: U({ id: 'fishboat', name: 'Рыбацкая лодка', desc: 'Сама ищет разведанные косяки и возит рыбу в порт. Рыба со временем восполняется.', cls: 'ship', hp: 90, atk: 0, armor: 0, pierce: 2, range: 0, speed: 2.9, cooldown: 1, sight: 9, pop: 1, cost: { wood: 75 }, time: 16, age: 2, key: 'Q', radius: 0.5, naval: true }),
  tradeship: U({ id: 'tradeship', name: 'Торговый корабль', desc: 'Ходит к заморскому купцу и привозит золото. Чем дальше купец от порта, тем больше прибыль.', cls: 'ship', hp: 180, atk: 0, armor: 0, pierce: 3, range: 0, speed: 3.2, cooldown: 1, sight: 10, pop: 2, cost: { wood: 130, gold: 50 }, time: 26, age: 2, key: 'W', radius: 0.7, naval: true }),
  transport: U({ id: 'transport', name: 'Транспорт', desc: 'Возит войско и крестьян через воду, 14 мест. Прикажите отряду идти на другой берег, и он сам погрузится. Сражаться не умеет, берегите его.', cls: 'ship', hp: 260, atk: 0, armor: 0, pierce: 3, range: 0, speed: 3.1, cooldown: 1, sight: 10, pop: 1, cost: { wood: 110 }, time: 20, age: 2, key: 'E', radius: 0.75, naval: true, seats: 14 }),
  longship: U({ id: 'longship', name: 'Сторожевая ладья', desc: 'Быстрая и дешёвая. Топит лодки, транспорты и брандеры, но боится когов.', cls: 'ship', hp: 190, atk: 8, armor: 0, pierce: 2, range: 6.5, speed: 4, cooldown: 1.7, sight: 13, pop: 1, cost: { wood: 90, gold: 30 }, time: 18, age: 2, key: 'Q', radius: 0.65, projectile: 'arrow', naval: true, volley: 2 }),
  fireship: U({ id: 'fireship', name: 'Брандер', desc: 'Лодка со смолой: подходит вплотную, взрывается и жжёт все вражеские корабли рядом. Гроза когов, но юркие ладьи успевают отвернуть.', cls: 'ship', hp: 110, atk: 160, armor: 0, pierce: 0, range: 0.8, speed: 3.6, cooldown: 1, sight: 10, pop: 1, cost: { wood: 80, gold: 40 }, time: 16, age: 2, key: 'W', radius: 0.55, naval: true, splash: 2.6 }),
  cog: U({ id: 'cog', name: 'Боевой ког', desc: 'Плавучая крепость с лучниками на башнях: четыре стрелы за залп. Бьёт корабли и войско на берегу.', cls: 'ship', hp: 430, atk: 9, armor: 2, pierce: 4, range: 7.5, speed: 2.9, cooldown: 1.9, sight: 12, pop: 3, cost: { wood: 180, gold: 90 }, time: 32, age: 2, key: 'E', radius: 0.9, projectile: 'arrow', naval: true, volley: 4 }),
  bombard: U({ id: 'bombard', name: 'Осадный корабль', desc: 'Катапульта на палубе: рушит порты, башни и замки у воды. Вблизи беззащитен, ведите его с охраной.', cls: 'ship', hp: 280, atk: 36, armor: 0, pierce: 4, range: 11.5, minRange: 3, speed: 2.2, cooldown: 4.4, sight: 12, pop: 3, cost: { wood: 240, gold: 150 }, time: 38, age: 3, key: 'R', radius: 0.9, bonus: { building: 95 }, splash: 1.5, projectile: 'boulder', naval: true }),
  ratibor: U({ id: 'ratibor', name: 'Воевода Ратибор', desc: 'Герой. Воины рядом с ним бьют сильнее: +3 к урону.', cls: 'infantry', hp: 420, atk: 24, armor: 5, pierce: 5, range: 0.6, speed: 2.8, cooldown: 1.2, sight: 11, pop: 0, cost: { food: 100, gold: 150 }, time: 45, age: 1, key: 'E', radius: 0.4, bonus: { building: 14 }, hero: true }),
  lada: U({ id: 'lada', name: 'Знахарка Лада', desc: 'Герой. Лечит всех ваших бойцов рядом с собой.', cls: 'ranged', hp: 260, atk: 14, armor: 2, pierce: 3, range: 8, speed: 2.9, cooldown: 1.6, sight: 12, pop: 0, cost: { food: 100, gold: 150 }, time: 45, age: 1, key: 'E', radius: 0.36, projectile: 'arrow', hero: true }),
  arina: U({ id: 'arina', name: 'Соколица Арина', desc: 'Герой. Видит дальше всех и быстро ездит.', cls: 'cavalry', hp: 300, atk: 16, armor: 2, pierce: 3, range: 6.5, speed: 4.9, cooldown: 1.5, sight: 17, pop: 0, cost: { food: 100, gold: 150 }, time: 45, age: 1, key: 'E', radius: 0.58, projectile: 'arrow', hero: true }),
  vlada: U({ id: 'vlada', name: 'Влада Великодушная', desc: 'Лечит своих бойцов рядом с собой.', cls: 'ranged', hp: 260, atk: 12, armor: 2, pierce: 3, range: 6.5, speed: 2.9, cooldown: 1.6, sight: 12, pop: 0, cost: { food: 100, gold: 100 }, time: 40, age: 1, key: 'E', radius: 0.36, projectile: 'light', hero: true, champ: true }),
  anton: U({ id: 'anton', name: 'Антон Красивый', desc: 'По субботам все работы и предприятия идут на 15% быстрее.', cls: 'infantry', hp: 340, atk: 18, armor: 3, pierce: 4, range: 0.6, speed: 3.1, cooldown: 1.1, sight: 12, pop: 0, cost: { food: 100, gold: 100 }, time: 40, age: 1, key: 'E', radius: 0.36, hero: true, champ: true }),
  andrey: U({ id: 'andrey', name: 'Андрей Пряморукий', desc: 'Здания рядом с ним понемногу чинятся сами.', cls: 'infantry', hp: 380, atk: 20, armor: 4, pierce: 4, range: 0.6, speed: 2.8, cooldown: 1.3, sight: 11, pop: 0, cost: { food: 100, gold: 100 }, time: 40, age: 1, key: 'E', radius: 0.38, bonus: { building: 12 }, hero: true, champ: true }),
  yaroslava: U({ id: 'yaroslava', name: 'Ярослава Солнцеликая', desc: 'Видит дальше всех героев.', cls: 'ranged', hp: 250, atk: 14, armor: 1, pierce: 3, range: 7.5, speed: 2.9, cooldown: 1.7, sight: 16, pop: 0, cost: { food: 100, gold: 100 }, time: 40, age: 1, key: 'E', radius: 0.36, projectile: 'light', hero: true, champ: true }),
  blackcat: U({ id: 'blackcat', name: 'Чёрный кот', desc: 'Уголёк или Сажа. Кого из них вы видите, знает только Антон.', cls: 'beast', hp: 80, atk: 5, armor: 0, pierce: 1, range: 0.45, speed: 4.4, cooldown: 1.1, sight: 14, pop: 0, cost: {}, time: 1, age: 1, key: '', radius: 0.3 }),
  tort: U({ id: 'tort', name: 'Торт', desc: 'Белый лохматый пёс Андрея. Очень добрый, пока не скомандуют «взять».', cls: 'beast', hp: 220, atk: 12, armor: 1, pierce: 2, range: 0.5, speed: 4.2, cooldown: 1.2, sight: 11, pop: 0, cost: {}, time: 1, age: 1, key: '', radius: 0.4 }),
  bandit: U({ id: 'bandit', name: 'Разбойник', desc: 'Охраняет награбленное.', cls: 'infantry', hp: 90, atk: 9, armor: 1, pierce: 0, range: 0.7, speed: 2.7, cooldown: 1.7, sight: 7, pop: 0, cost: {}, time: 1, age: 1, key: '', radius: 0.34 }),
  deer: U({ id: 'deer', name: 'Олень', desc: 'Пасётся стадом и убегает при первой опасности.', cls: 'beast', hp: 50, atk: 0, armor: 0, pierce: 0, range: 0.4, speed: 4.4, cooldown: 1, sight: 6, pop: 0, cost: {}, time: 1, age: 1, key: '', radius: 0.44 }),
  goat: U({ id: 'goat', name: 'Горный козёл', desc: 'Живёт небольшим стадом, осторожный и быстрый.', cls: 'beast', hp: 42, atk: 0, armor: 0, pierce: 0, range: 0.4, speed: 4.3, cooldown: 1, sight: 6, pop: 0, cost: {}, time: 1, age: 1, key: '', radius: 0.4 }),
  hare: U({ id: 'hare', name: 'Заяц', desc: 'Мяса в нём немного, зато его легко добыть.', cls: 'beast', hp: 16, atk: 0, armor: 0, pierce: 0, range: 0.4, speed: 4.6, cooldown: 1, sight: 6, pop: 0, cost: {}, time: 1, age: 1, key: '', radius: 0.24 }),
  tamer: U({ id: 'tamer', name: 'Укротитель', desc: 'Приручает диких зверей: усмиряет всё логово и переманивает его к вам. Сам дерётся слабо, берегите его.', cls: 'infantry', hp: 90, atk: 7, armor: 1, pierce: 1, range: 0.7, speed: 3, cooldown: 1.4, sight: 11, pop: 1, cost: { food: 60, wood: 30 }, time: 16, age: 1, key: 'Q', radius: 0.32 }),
  cat: U({ id: 'cat', name: 'Дикий кот', desc: 'Быстрый и глазастый разведчик.', cls: 'beast', hp: 65, atk: 8, armor: 0, pierce: 1, range: 0.45, speed: 4.4, cooldown: 1.1, sight: 16, pop: 1, cost: {}, time: 1, age: 1, key: '', radius: 0.34, bonus: { ranged: 5 } }),
  fox: U({ id: 'fox', name: 'Лиса', desc: 'Самая быстрая на карте. В бою слаба.', cls: 'beast', hp: 60, atk: 7, armor: 0, pierce: 1, range: 0.45, speed: 5, cooldown: 1.1, sight: 12, pop: 1, cost: {}, time: 1, age: 1, key: '', radius: 0.34 }),
  wolf: U({ id: 'wolf', name: 'Волк', desc: 'Быстрый боец. Стаей легко догоняет лучников и крестьян.', cls: 'beast', hp: 85, atk: 10, armor: 0, pierce: 1, range: 0.5, speed: 4.2, cooldown: 1.2, sight: 11, pop: 1, cost: {}, time: 1, age: 1, key: '', radius: 0.4, bonus: { ranged: 6, worker: 3 } }),
  boar: U({ id: 'boar', name: 'Кабан', desc: 'Крепкий и упрямый. Клыками сбивает пехоту.', cls: 'beast', hp: 140, atk: 13, armor: 2, pierce: 1, range: 0.5, speed: 3.4, cooldown: 1.5, sight: 9, pop: 1, cost: {}, time: 1, age: 1, key: '', radius: 0.44, bonus: { infantry: 5 } }),
  wolverine: U({ id: 'wolverine', name: 'Росомаха', desc: 'Маленькая и свирепая: толстая шкура, не боится конницы.', cls: 'beast', hp: 130, atk: 16, armor: 3, pierce: 3, range: 0.45, speed: 3.3, cooldown: 1.2, sight: 9, pop: 1, cost: {}, time: 1, age: 1, key: '', radius: 0.38, bonus: { cavalry: 8 } }),
  bear: U({ id: 'bear', name: 'Медведь', desc: 'Самый сильный зверь: держит удар и ломает строй.', cls: 'beast', hp: 330, atk: 25, armor: 2, pierce: 3, range: 0.65, speed: 3.1, cooldown: 1.8, sight: 9, pop: 2, cost: {}, time: 1, age: 1, key: '', radius: 0.62, bonus: { infantry: 6 } }),
  buffalo: U({ id: 'buffalo', name: 'Буйвол', desc: 'Живой таран: ломает стены и здания, но боится копий.', cls: 'beast', hp: 340, atk: 17, armor: 3, pierce: 2, range: 0.6, speed: 3.2, cooldown: 1.9, sight: 9, pop: 2, cost: {}, time: 1, age: 1, key: '', radius: 0.66, bonus: { building: 24 } }),
};

/** Вкладки стройки. */
export type Group = 'eco' | 'city' | 'home' | 'craft' | 'art' | 'war';
export const GROUPS: [Group, string][] = [['eco', 'Хозяйство'], ['city', 'Город'], ['home', 'Улицы'], ['craft', 'Мастерские'], ['art', 'Памятники'], ['war', 'Война']];
export interface BuildingDef {
  id: BuildingId; name: string; desc: string; size: number; hp: number; cost: Cost; time: number; age: number; key: string; sight: number;
  pop?: number; drop?: Res[]; trains?: UnitId[]; techs?: TechId[]; atk?: number; range?: number; arrows?: number; cooldown?: number; group: Group;
  /** Меняются с уровнем здания: скорость обучения и наук, доля сданного, налог, лечение и его радиус, прибавка к труду. */
  work?: number; yield?: number; tax?: number; heal?: number; aura?: number; mood?: number; /** Памятники: прибавка к скорости стройки и к скорости обучения воинов. */ craft?: number; drill?: number; /** Звериный двор: сколько зверей живёт и прибавка к урону всех приручённых. */ beds?: number; fang?: number;
  /** Золото и еда раз в 10 секунд, золото за каждую ношу, урон шипов нападающему, скидка на обучение, насколько дальше помогает амбар. */ coin?: number; meal?: number; load?: number; spikes?: number; cut?: number; reach?: number;
  /** Мирная игра: сила памятника или двора, у каждого своя (см. Peace). */ boost?: number;
  /** Что нужно построить раньше. */ needs?: BuildingId[];
  /** Хозяйство с одним работником: что он собирает и сколько в секунду. */ plot?: { res: Res; rate: number };
  /** Соседи, от которых хозяйство даёт больше: прибавка за каждого и сколько их идёт в счёт. */ aid?: { from: BuildingId[]; range: number; per: number; max: number; word: string };
  /** Сад растёт столько секунд, прежде чем начнёт кормить. */ ripen?: number;
}
const B = (d: BuildingDef) => d;
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  castle: B({ id: 'castle', name: 'Замок', desc: 'Сердце королевства. Потеряете его и проиграете.', size: 5, hp: 3600, cost: { wood: 600, stone: 600 }, time: 150, age: 3, key: '', sight: 14, pop: 10, drop: ['wood', 'food', 'stone', 'gold'], trains: ['worker'], techs: ['age2', 'age3', 'age4', 'age5'], atk: 12, range: 9, arrows: 3, cooldown: 1.6, group: 'war' }),
  house: B({ id: 'house', name: 'Дом', desc: 'Даёт жильё: +8 к пределу населения.', size: 2, hp: 450, cost: { wood: 50 }, time: 14, age: 1, key: 'Q', sight: 6, pop: 8, group: 'eco' }),
  lumbermill: B({ id: 'lumbermill', name: 'Лесопилка', desc: 'Сюда сдают дерево. Ставьте у леса.', size: 3, hp: 600, cost: { wood: 80 }, time: 18, age: 1, key: 'W', sight: 7, drop: ['wood'], techs: ['saws', 'saws2', 'planting', 'carpentry'], group: 'eco' }),
  mine: B({ id: 'mine', name: 'Рудник', desc: 'Сюда сдают камень и золото. Ставьте у залежей.', size: 3, hp: 650, cost: { wood: 80 }, time: 18, age: 1, key: 'E', sight: 7, drop: ['stone', 'gold'], techs: ['picks', 'picks2', 'prospect', 'goldwash', 'quarry'], group: 'eco' }),
  windmill: B({ id: 'windmill', name: 'Мельница', desc: 'Сюда сдают еду. Ставьте у ягод и полей.', size: 3, hp: 600, cost: { wood: 80 }, time: 18, age: 1, key: 'A', sight: 7, drop: ['food'], techs: ['plough', 'plough2', 'millstones', 'provisions'], group: 'eco' }),
  farm: B({ id: 'farm', name: 'Поле', desc: 'Бесконечный источник еды. На поле работает один крестьянин.', size: 3, hp: 200, cost: { wood: 60 }, time: 10, age: 1, key: 'S', sight: 4, group: 'eco', plot: { res: 'food', rate: 0.72 } }),
  patch: B({ id: 'patch', name: 'Огород', desc: 'Маленький и дешёвый, помещается между домами. Работает один крестьянин. Если в 5 клетках есть жилой дом, грядки дают на 35% больше еды.', size: 2, hp: 150, cost: { wood: 35 }, time: 7, age: 1, key: 'R', sight: 4, needs: ['windmill'], group: 'eco', plot: { res: 'food', rate: 0.55 }, aid: { from: ['house', 'manor'], range: 5, per: 0.35, max: 1, word: 'Жилой дом рядом' } }),
  orchard: B({ id: 'orchard', name: 'Сад', desc: 'Кормит без работников: 4 еды каждые 10 секунд. Сначала деревья растут две минуты. Амбар рядом помогает и саду, а соседним домам сад даёт зелень для уюта.', size: 3, hp: 250, cost: { wood: 110 }, time: 14, age: 1, key: 'C', sight: 4, needs: ['granary'], group: 'eco', meal: 4, ripen: 120 }),
  pigsty: B({ id: 'pigsty', name: 'Свиноферма', desc: 'Самая сытная ферма, работает один крестьянин. Свиней кормят урожаем: каждое поле, огород или сад в 7 клетках прибавляет 20% еды, в счёт идут три.', size: 3, hp: 400, cost: { wood: 120, food: 60 }, time: 22, age: 2, key: 'V', sight: 5, needs: ['granary'], group: 'eco', plot: { res: 'food', rate: 0.8 }, aid: { from: ['farm', 'patch', 'orchard'], range: 7, per: 0.2, max: 3, word: 'Корм с соседних полей' } }),
  sheepfold: B({ id: 'sheepfold', name: 'Овчарня', desc: 'Бесконечный источник золота: крестьянин стрижёт овец и несёт шерсть на рынок, в замок или на рудник. Медленнее золотой жилы, зато не кончается.', size: 3, hp: 400, cost: { wood: 130, food: 80 }, time: 22, age: 2, key: 'G', sight: 5, needs: ['market'], group: 'eco', plot: { res: 'gold', rate: 0.42 } }),
  market: B({ id: 'market', name: 'Рынок', desc: 'Обмен ресурсов. Раз в 10 секунд приносит 12 золота пошлин.', size: 4, hp: 800, cost: { wood: 150, gold: 50 }, time: 40, age: 2, key: 'D', sight: 8, needs: ['windmill'], drop: ['gold'], techs: ['scales', 'stores'], group: 'eco' }),
  granary: B({ id: 'granary', name: 'Амбар', desc: 'Поля, огороды и сады рядом дают на 20% больше еды. Стройте их вокруг него.', size: 3, hp: 650, cost: { wood: 100 }, time: 24, age: 1, key: 'Z', sight: 6, needs: ['windmill'], techs: ['cellars', 'manure'], group: 'eco' }),
  port: B({ id: 'port', name: 'Порт', desc: 'Ставьте на берегу. Рыбацкие лодки ловят рыбу, торговые корабли привозят золото, транспорты возят войско за море. Чинит корабли рядом.', size: 4, hp: 1000, cost: { wood: 180, stone: 40 }, time: 46, age: 2, key: 'X', sight: 10, drop: ['food'], trains: ['fishboat', 'tradeship', 'transport'], needs: ['market'], techs: ['lures', 'holds'], group: 'eco' }),
  townhall: B({ id: 'townhall', name: 'Ратуша', desc: 'Второй город у дальних залежей: принимает все ресурсы, обучает крестьян, +5 к населению. Замок не заменяет.', size: 4, hp: 1800, cost: { wood: 300, stone: 200 }, time: 80, age: 2, key: 'Q', sight: 10, pop: 5, drop: ['wood', 'food', 'stone', 'gold'], trains: ['worker'], needs: ['academy'], group: 'city' }),
  academy: B({ id: 'academy', name: 'Академия', desc: 'Науки для всего королевства: хозяйство, строительство, военное дело. Здесь же обучают ополчение.', size: 4, hp: 1000, cost: { wood: 150, stone: 120, gold: 80 }, time: 55, age: 2, key: 'W', sight: 8, techs: ['barrows', 'treasury', 'rotation', 'colleges', 'architect', 'cranes', 'menders', 'lanterns', 'housing', 'bastions', 'march', 'maps', 'drill', 'militia1', 'militia2', 'slings', 'medics', 'siegecraft', 'elite', 'veterans', 'legend', 'fairs', 'plenty', 'guilds', 'eternal'], needs: ['market'], group: 'city' }),
  tavern: B({ id: 'tavern', name: 'Таверна', desc: 'Настроение +15: крестьяне работают быстрее или легче терпят налоги. Нужна одна.', size: 3, hp: 700, cost: { wood: 120, stone: 80 }, time: 36, age: 2, key: 'E', sight: 7, needs: ['market'], group: 'city', mood: 0.15 }),
  church: B({ id: 'church', name: 'Церковь', desc: 'Лечит ваших воинов поблизости.', size: 3, hp: 900, cost: { wood: 100, stone: 150 }, time: 45, age: 2, key: 'A', sight: 9, needs: ['tavern'], group: 'city' }),
  outpost: B({ id: 'outpost', name: 'Дозорная вышка', desc: 'Далеко открывает карту и помогает искать залежи. Стрелки появятся на втором уровне.', size: 2, hp: 350, cost: { wood: 60 }, time: 12, age: 1, key: 'S', sight: 19, needs: ['lumbermill'], group: 'city' }),
  kennel: B({ id: 'kennel', name: 'Звериный двор', desc: 'Пункт дрессировки. Обучает укротителей, а ваши воины смогут приручать ослабленных зверей и сами. Лечит приручённых зверей рядом; те, кто живёт на дворе, приносят еду и золото.', size: 4, hp: 800, cost: { wood: 120, food: 50 }, time: 38, age: 2, key: 'D', sight: 9, trains: ['tamer'], needs: ['archery'], group: 'city', beds: 4, fang: 0 }),
  fountain: B({ id: 'fountain', name: 'Фонтан', desc: 'Памятник на радость людям: настроение +8, крестьяне работают быстрее. Нужен один.', size: 2, hp: 500, cost: { wood: 40, stone: 80 }, time: 20, age: 1, key: 'R', sight: 5, needs: ['house'], group: 'city', mood: 0.08 }),
  masters: B({ id: 'masters', name: 'Памятник мастерам', desc: 'Стройка и улучшение зданий идут на 15% быстрее, настроение +4. Нужен один.', size: 2, hp: 600, cost: { stone: 140, gold: 60 }, time: 28, age: 2, key: 'Z', sight: 5, needs: ['blacksmith'], group: 'city', mood: 0.04, craft: 0.15 }),
  column: B({ id: 'column', name: 'Колонна победы', desc: 'Воины обучаются на 15% быстрее, настроение +8. Нужна одна.', size: 2, hp: 800, cost: { stone: 260, gold: 150 }, time: 40, age: 3, key: 'X', sight: 7, needs: ['barracks'], group: 'city', mood: 0.08, drill: 0.15 }),
  school: B({ id: 'school', name: 'Школа героя', desc: 'Здесь ваш герой учится навыкам своих веток. Очки навыков даёт опыт: герой получает его в боях рядом с собой, за стройку, науки и находки.', size: 3, hp: 900, cost: { wood: 120, stone: 60 }, time: 30, age: 1, key: 'C', sight: 7, needs: ['house'], group: 'city' }),
  bonfire: B({ id: 'bonfire', name: 'Костёр', desc: 'Ночью освещает всё вокруг: врага на свету видно издалека. Раненые у огня понемногу поправляются, дикие звери обходят его стороной.', size: 1, hp: 150, cost: { wood: 25 }, time: 5, age: 1, key: 'V', sight: 6, group: 'city' }),
  shop: B({ id: 'shop', name: 'Лавка', desc: 'Дом с лавкой внизу. Раз в 10 секунд приносит 1 золота и ещё по 1 с каждых двух домов, для которых она ближайшая, всего до 5.', size: 2, hp: 500, cost: { wood: 80, stone: 30 }, time: 18, age: 2, key: 'E', sight: 6, needs: ['house'], group: 'home', coin: 1 }),
  manor: B({ id: 'manor', name: 'Особняк', desc: 'Большой дом с садом: +20 к пределу населения. Уютный особняк даёт ещё 4 места.', size: 3, hp: 900, cost: { wood: 110, stone: 60 }, time: 30, age: 2, key: 'A', sight: 7, pop: 20, needs: ['market'], group: 'home' }),
  park: B({ id: 'park', name: 'Сквер', desc: 'Деревья, клумбы и скамейки. Дома в 9 клетках вокруг получают зелень, это часть уюта.', size: 2, hp: 200, cost: { wood: 40 }, time: 10, age: 1, key: 'S', sight: 4, needs: ['house'], group: 'home' }),
  well: B({ id: 'well', name: 'Колодец', desc: 'Вода рядом с домом. Для уюта нужен колодец, лавка, рынок, таверна или церковь в 9 клетках.', size: 1, hp: 200, cost: { stone: 25 }, time: 8, age: 1, key: 'D', sight: 4, needs: ['house'], group: 'home' }),
  barracks: B({ id: 'barracks', name: 'Казарма', desc: 'Обучает копейщиков и мечников.', size: 4, hp: 1200, cost: { wood: 150 }, time: 34, age: 1, key: 'Q', sight: 8, trains: ['spearman', 'swordsman'], needs: ['house'], techs: ['pikes', 'shields'], group: 'war' }),
  archery: B({ id: 'archery', name: 'Стрельбище', desc: 'Обучает лучников.', size: 4, hp: 1000, cost: { wood: 150, stone: 30 }, time: 36, age: 1, key: 'W', sight: 8, trains: ['archer'], needs: ['barracks'], techs: ['quivers', 'gambeson'], group: 'war' }),
  stables: B({ id: 'stables', name: 'Конюшня', desc: 'Обучает конных рыцарей.', size: 4, hp: 1000, cost: { wood: 180, stone: 60 }, time: 44, age: 2, key: 'E', sight: 8, trains: ['cavalry'], needs: ['barracks'], techs: ['horseshoes', 'lances'], group: 'war' }),
  nomads: B({ id: 'nomads', name: 'Стойбище', desc: 'Обучает конных лучников. Табун раз в 10 секунд приносит 8 еды.', size: 4, hp: 800, cost: { wood: 160, gold: 40 }, time: 40, age: 2, key: 'R', sight: 9, trains: ['horsearcher'], needs: ['stables'], techs: ['saddles', 'herds'], group: 'war' }),
  blacksmith: B({ id: 'blacksmith', name: 'Кузница', desc: 'Улучшает оружие и доспехи.', size: 3, hp: 900, cost: { wood: 120, stone: 60 }, time: 40, age: 2, key: 'A', sight: 7, techs: ['blades1', 'blades2', 'blades3', 'arrows1', 'arrows2', 'arrows3', 'armor1', 'armor2', 'armor3', 'masonry'], needs: ['barracks', 'mine'], group: 'war' }),
  workshop: B({ id: 'workshop', name: 'Осадная мастерская', desc: 'Строит катапульты.', size: 4, hp: 1000, cost: { wood: 220, stone: 120 }, time: 50, age: 3, key: 'S', sight: 8, trains: ['catapult'], needs: ['blacksmith'], techs: ['windlass', 'wheels', 'frames', 'grapeshot'], group: 'war' }),
  shipyard: B({ id: 'shipyard', name: 'Верфь', desc: 'Ставьте на берегу. Строит боевые корабли и улучшает флот. Чинит корабли рядом.', size: 4, hp: 1200, cost: { wood: 200, stone: 80 }, time: 48, age: 2, key: 'C', sight: 10, trains: ['longship', 'fireship', 'cog', 'bombard'], techs: ['hulls', 'sails', 'ballistas'], needs: ['port'], group: 'war' }),
  tower: B({ id: 'tower', name: 'Сторожевая башня', desc: 'Далеко видит и обстреливает врагов.', size: 2, hp: 1100, cost: { stone: 130, wood: 30 }, time: 26, age: 1, key: 'D', sight: 13, atk: 11, range: 9.5, arrows: 1, cooldown: 1.2, needs: ['barracks'], group: 'war' }),
  wall: B({ id: 'wall', name: 'Каменная стена', desc: 'Тяните мышью, чтобы построить линию.', size: 2, hp: 1300, cost: { stone: 12 }, time: 7, age: 1, key: 'Z', sight: 3, needs: ['barracks'], group: 'war' }),
  gate: B({ id: 'gate', name: 'Ворота', desc: 'Пропускают только своих. Можно ставить поверх стены.', size: 2, hp: 1100, cost: { stone: 40, wood: 30 }, time: 12, age: 1, key: 'X', sight: 5, needs: ['barracks'], group: 'war' }),
  camp: B({ id: 'camp', name: 'Лагерь разбойников', desc: 'Разрушьте его, чтобы забрать награбленное.', size: 3, hp: 500, cost: {}, time: 1, age: 1, key: '', sight: 7, group: 'war' }),
  // ---------- мирная игра: мастерские, гости и памятники ----------
  gingerbread: B({ id: 'gingerbread', name: 'Пряничная', desc: 'Печёт пряники: 3 еды на штуку. Рядом с мельницей работает на 25% быстрее. Изделия покупают жители и вольные города.', size: 3, hp: 600, cost: { wood: 90, stone: 40 }, time: 24, age: 1, key: 'Q', sight: 6, needs: ['market'], group: 'craft' }),
  joiner: B({ id: 'joiner', name: 'Столярная мастерская', desc: 'Делает мебель: 4 дерева на штуку. Рядом с лесопилкой работает на 25% быстрее.', size: 3, hp: 600, cost: { wood: 120 }, time: 24, age: 1, key: 'W', sight: 6, needs: ['market', 'lumbermill'], group: 'craft' }),
  pottery: B({ id: 'pottery', name: 'Гончарная', desc: 'Лепит и обжигает посуду: 3 камня на штуку. Рядом с рудником работает на 25% быстрее.', size: 3, hp: 600, cost: { wood: 80, stone: 60 }, time: 26, age: 2, key: 'E', sight: 6, needs: ['market', 'mine'], group: 'craft' }),
  weavery: B({ id: 'weavery', name: 'Ткацкая', desc: 'Ткёт сукно из шерсти. Нужна овчарня в 12 клетках, каждая следующая до трёх ускоряет работу. Другого сырья не просит.', size: 3, hp: 600, cost: { wood: 130, stone: 40 }, time: 28, age: 2, key: 'A', sight: 6, needs: ['sheepfold'], group: 'craft' }),
  smokehouse: B({ id: 'smokehouse', name: 'Коптильня', desc: 'Коптит окорока: 3 еды на штуку. Нужна свиноферма в 12 клетках, каждая следующая до трёх ускоряет работу.', size: 3, hp: 650, cost: { wood: 100, stone: 80 }, time: 28, age: 2, key: 'S', sight: 6, needs: ['pigsty'], group: 'craft' }),
  cidery: B({ id: 'cidery', name: 'Сидроварня', desc: 'Давит яблоки на сидр. Нужен выросший сад в 12 клетках, каждый следующий до трёх ускоряет работу. Другого сырья не просит.', size: 3, hp: 600, cost: { wood: 140, stone: 30 }, time: 26, age: 2, key: 'D', sight: 6, needs: ['orchard'], group: 'craft' }),
  jeweller: B({ id: 'jeweller', name: 'Ювелирная', desc: 'Самые дорогие изделия: украшения. На штуку идут 6 золота и 2 камня. Рядом с гостиным двором работает на 25% быстрее.', size: 3, hp: 700, cost: { wood: 120, stone: 150, gold: 120 }, time: 36, age: 3, key: 'Z', sight: 6, needs: ['guestyard'], group: 'craft' }),
  guestyard: B({ id: 'guestyard', name: 'Гостиный двор', desc: 'Место ещё для двух караванов, склад изделий больше на 40, а проезжие гости платят 6 золота каждые 10 секунд.', size: 4, hp: 900, cost: { wood: 180, stone: 90 }, time: 36, age: 2, key: 'R', sight: 8, needs: ['market'], group: 'craft', coin: 6, boost: 2 }),
  fairground: B({ id: 'fairground', name: 'Ярмарочная площадь', desc: 'Здесь устраивают ярмарки. Нужны три вида изделий по 10 штук: их продадут в полтора раза дороже, настроение вырастет на 15, а соседи станут дружелюбнее.', size: 4, hp: 500, cost: { wood: 140, stone: 60 }, time: 28, age: 2, key: 'F', sight: 8, needs: ['gingerbread'], group: 'craft', boost: 0 }),
  embassy: B({ id: 'embassy', name: 'Посольский двор', desc: 'Послы улучшают отношения со всеми найденными городами: +1 в минуту, до 70. Отсюда уходят путешественники за товарами и диковинами.', size: 4, hp: 1000, cost: { wood: 160, stone: 160, gold: 80 }, time: 44, age: 2, key: 'X', sight: 9, needs: ['guestyard'], group: 'craft', boost: 1 }),
  bathhouse: B({ id: 'bathhouse', name: 'Баня', desc: 'Чистые и довольные жители: настроение +5. Нужна одна.', size: 3, hp: 600, cost: { wood: 90, stone: 50 }, time: 24, age: 1, key: 'R', sight: 5, needs: ['well'], group: 'home', mood: 0.05 }),
  theatre: B({ id: 'theatre', name: 'Театр', desc: 'Представления под открытым небом: настроение +10, а зрители платят 8 золота каждые 10 секунд. Настроение поднимает один театр.', size: 4, hp: 900, cost: { wood: 220, stone: 160, gold: 80 }, time: 46, age: 3, key: 'Z', sight: 7, needs: ['tavern'], group: 'home', mood: 0.1, coin: 8 }),
  ploughman: B({ id: 'ploughman', name: 'Памятник пахарю', desc: 'Еда добывается на 10% быстрее, настроение +3. Нужен один.', size: 2, hp: 600, cost: { stone: 110, food: 100 }, time: 24, age: 1, key: 'Q', sight: 5, needs: ['granary'], group: 'art', mood: 0.03, boost: 0.1 }),
  wayfarer: B({ id: 'wayfarer', name: 'Памятник путнику', desc: 'Караваны ходят на 15% быстрее, настроение +3. Нужен один.', size: 2, hp: 600, cost: { stone: 150, gold: 60 }, time: 28, age: 2, key: 'W', sight: 5, needs: ['guestyard'], group: 'art', mood: 0.03, boost: 0.15 }),
  obelisk: B({ id: 'obelisk', name: 'Обелиск дружбы', desc: 'Отношения с городами растут на 25% быстрее, настроение +4. Нужен один.', size: 2, hp: 800, cost: { stone: 220, gold: 120 }, time: 34, age: 2, key: 'E', sight: 6, needs: ['embassy'], group: 'art', mood: 0.04, boost: 0.25 }),
  clocktower: B({ id: 'clocktower', name: 'Часовая башня', desc: 'Мастерские работают на 20% быстрее, настроение +5. Нужна одна.', size: 2, hp: 900, cost: { wood: 100, stone: 260, gold: 140 }, time: 44, age: 3, key: 'R', sight: 11, needs: ['joiner', 'academy'], group: 'art', mood: 0.05, boost: 0.2 }),
  glasshouse: B({ id: 'glasshouse', name: 'Хрустальный сад', desc: 'Чудо света: пальмы и цветы под стеклянным куполом. Изделия продаются на 20% дороже, настроение +15. Нужен один.', size: 4, hp: 1200, cost: { wood: 500, stone: 700, gold: 700 }, time: 110, age: 4, key: 'A', sight: 9, needs: ['clocktower', 'jeweller'], group: 'art', mood: 0.15, boost: 0.2 }),
};

/** Разделы академии. */
export type Branch = 'eco' | 'build' | 'army';
export const BRANCHES: [Branch, string][] = [['eco', 'Хозяйство'], ['build', 'Стройка'], ['army', 'Армия']];
export interface TechDef { id: TechId; name: string; desc: string; cost: Cost; time: number; age: number; key: string; needs?: TechId; branch?: Branch; /** Нужный уровень академии. */ lvl?: number }
const T = (d: TechDef) => d;
export const TECHS: Record<TechId, TechDef> = {
  age2: T({ id: 'age2', name: 'Эпоха: Город', desc: 'Открывает мечников, налоги, второй уровень зданий и новые постройки: сначала рынок, кузницу, конюшню и звериный двор, а за ними памятник мастерам, порт, академию, таверну и остальные.', cost: { food: 500, gold: 200 }, time: 45, age: 1, key: 'R' }),
  age3: T({ id: 'age3', name: 'Эпоха: Королевство', desc: 'Открывает катапульты, новый замок, колонну победы, лучшие улучшения и третий уровень зданий.', cost: { food: 900, gold: 600, stone: 200 }, time: 60, age: 2, key: 'R', needs: 'age2' }),
  age4: T({ id: 'age4', name: 'Эпоха: Держава', desc: 'Открывает четвёртый уровень зданий: каждое станет мастером в одном из своих путей. Новые улучшения кузницы и академии. Настроение +5.', cost: { food: 1400, gold: 1100, stone: 600 }, time: 75, age: 3, key: 'R', needs: 'age3' }),
  age5: T({ id: 'age5', name: 'Эпоха: Империя', desc: 'Открывает пятый, высший уровень зданий и великие науки академии. Настроение +12 вместо +5.', cost: { food: 2200, gold: 1800, stone: 1000 }, time: 90, age: 4, key: 'R', needs: 'age4' }),
  blades3: T({ id: 'blades3', name: 'Булат', desc: 'Ещё +5 к атаке ближнего боя.', cost: { food: 450, gold: 400 }, time: 55, age: 4, key: 'Q', needs: 'blades2' }),
  arrows3: T({ id: 'arrows3', name: 'Бронебойные стрелы', desc: 'Ещё +4 к урону стрел.', cost: { wood: 450, gold: 400 }, time: 55, age: 4, key: 'W', needs: 'arrows2' }),
  armor3: T({ id: 'armor3', name: 'Кованые латы', desc: 'Ещё +2 к броне всех воинов.', cost: { food: 450, gold: 420 }, time: 55, age: 4, key: 'E', needs: 'armor2' }),
  fairs: T({ id: 'fairs', name: 'Большие ярмарки', desc: 'Все здания, которые сами приносят золото и еду, приносят на 25% больше.', cost: { wood: 400, gold: 350 }, time: 55, age: 4, key: 'A', branch: 'eco', lvl: 4 }),
  guilds: T({ id: 'guilds', name: 'Цеховой устав', desc: 'Улучшение зданий на 20% дешевле.', cost: { wood: 400, stone: 350 }, time: 50, age: 4, key: 'F', branch: 'build', lvl: 4 }),
  veterans: T({ id: 'veterans', name: 'Ветераны', desc: 'Все воины ещё на 10% живучее: и нынешние, и будущие.', cost: { food: 600, gold: 450 }, time: 60, age: 4, key: 'F', branch: 'army', lvl: 4, needs: 'elite' }),
  plenty: T({ id: 'plenty', name: 'Рог изобилия', desc: 'Крестьяне добывают всё на 20% быстрее.', cost: { food: 700, gold: 600 }, time: 70, age: 5, key: 'S', branch: 'eco', lvl: 5 }),
  eternal: T({ id: 'eternal', name: 'Вечный камень', desc: 'Все здания на 25% прочнее, стены и башни тоже.', cost: { stone: 700, gold: 500 }, time: 70, age: 5, key: 'R', branch: 'build', lvl: 5 }),
  legend: T({ id: 'legend', name: 'Слава в веках', desc: 'Все воины бьют сильнее: +3 к урону.', cost: { food: 800, gold: 700 }, time: 75, age: 5, key: 'F', branch: 'army', lvl: 5, needs: 'veterans' }),
  saws: T({ id: 'saws', name: 'Двуручные пилы', desc: 'Дерево добывается на 25% быстрее.', cost: { food: 100, wood: 100 }, time: 25, age: 1, key: 'Q' }),
  picks: T({ id: 'picks', name: 'Стальные кирки', desc: 'Камень и золото добываются на 25% быстрее.', cost: { food: 100, wood: 120 }, time: 25, age: 1, key: 'Q' }),
  plough: T({ id: 'plough', name: 'Тяжёлый плуг', desc: 'Еда добывается на 25% быстрее.', cost: { wood: 150 }, time: 25, age: 1, key: 'Q' }),
  blades1: T({ id: 'blades1', name: 'Калёная сталь', desc: '+3 к атаке ближнего боя.', cost: { food: 150, gold: 80 }, time: 30, age: 2, key: 'Q' }),
  blades2: T({ id: 'blades2', name: 'Дамасская сталь', desc: 'Ещё +4 к атаке ближнего боя.', cost: { food: 250, gold: 200 }, time: 40, age: 3, key: 'Q', needs: 'blades1' }),
  arrows1: T({ id: 'arrows1', name: 'Гранёные стрелы', desc: '+2 к урону лучников, башен и замка.', cost: { wood: 150, gold: 80 }, time: 30, age: 2, key: 'W' }),
  arrows2: T({ id: 'arrows2', name: 'Тисовые луки', desc: 'Ещё +3 к урону стрел и +1 к дальности лучников.', cost: { wood: 250, gold: 200 }, time: 40, age: 3, key: 'W', needs: 'arrows1' }),
  armor1: T({ id: 'armor1', name: 'Кольчуга', desc: '+2 к броне всех воинов.', cost: { food: 150, gold: 100 }, time: 30, age: 2, key: 'E' }),
  armor2: T({ id: 'armor2', name: 'Латы', desc: 'Ещё +2 к броне всех воинов.', cost: { food: 250, gold: 220 }, time: 40, age: 3, key: 'E', needs: 'armor1' }),
  masonry: T({ id: 'masonry', name: 'Каменная кладка', desc: 'Здания на 25% прочнее.', cost: { wood: 150, stone: 200 }, time: 35, age: 2, key: 'A' }),
  hulls: T({ id: 'hulls', name: 'Дубовая обшивка', desc: 'Все ваши корабли на 25% прочнее: и нынешние, и будущие.', cost: { wood: 250, gold: 100 }, time: 35, age: 2, key: 'A' }),
  sails: T({ id: 'sails', name: 'Косые паруса', desc: 'Все ваши корабли ходят на 15% быстрее.', cost: { wood: 200, food: 100 }, time: 30, age: 2, key: 'S' }),
  ballistas: T({ id: 'ballistas', name: 'Корабельные баллисты', desc: 'Ладьи, коги и осадные корабли стреляют на клетку дальше, каждая стрела бьёт сильнее на 3.', cost: { wood: 250, gold: 200 }, time: 45, age: 3, key: 'D' }),
  barrows: T({ id: 'barrows', name: 'Тачки', desc: 'Крестьяне носят по 15 единиц груза вместо 10.', cost: { food: 150, wood: 150 }, time: 30, age: 2, key: 'Q', branch: 'eco' }),
  maps: T({ id: 'maps', name: 'Картография', desc: 'Воины, башни и вышки видят дальше на 3 клетки.', cost: { food: 100, gold: 80 }, time: 25, age: 2, key: 'W', branch: 'army' }),
  march: T({ id: 'march', name: 'Строевой шаг', desc: 'Войско ходит на 10% быстрее.', cost: { food: 200, gold: 100 }, time: 35, age: 2, key: 'Q', branch: 'army' }),
  architect: T({ id: 'architect', name: 'Зодчество', desc: 'Здания строятся на 30% быстрее.', cost: { wood: 200, stone: 150 }, time: 35, age: 3, key: 'Q', branch: 'build' }),
  treasury: T({ id: 'treasury', name: 'Казначейство', desc: 'Рынок и порт приносят в полтора раза больше золота.', cost: { food: 250, gold: 200 }, time: 40, age: 3, key: 'W', branch: 'eco' }),
  militia1: T({ id: 'militia1', name: 'Народное ополчение', desc: 'Крестьяне второго уровня: +3 к урону, +20 к здоровью. Умение «Отпор»: если ударить работающего крестьянина, он даст сдачи и вернётся к делу.', cost: { food: 150, wood: 100 }, time: 30, age: 2, key: 'R', branch: 'army' }),
  militia2: T({ id: 'militia2', name: 'Ратная выучка', desc: 'Крестьяне третьего уровня: ещё +3 к урону и +25 к здоровью. Умение «Плечом к плечу»: трое ополченцев рядом получают +2 к броне.', cost: { food: 250, gold: 150 }, time: 40, age: 3, key: 'R', branch: 'army', needs: 'militia1' }),
  slings: T({ id: 'slings', name: 'Пращи', desc: 'Умение ополчения «Град камней»: каждый мечет камень во врага издалека, 14 урона. Перезарядка 15 секунд.', cost: { wood: 100, stone: 100 }, time: 25, age: 2, key: 'D', branch: 'army' }),
  rotation: T({ id: 'rotation', name: 'Трёхполье', desc: 'Поля дают на 20% больше еды.', cost: { food: 100, wood: 200 }, time: 35, age: 2, key: 'E', branch: 'eco', lvl: 2 }),
  colleges: T({ id: 'colleges', name: 'Ремесленные цехи', desc: 'Крестьяне добывают всё на 10% быстрее.', cost: { food: 350, gold: 250 }, time: 45, age: 3, key: 'R', branch: 'eco', lvl: 3 }),
  cranes: T({ id: 'cranes', name: 'Подъёмные краны', desc: 'Улучшать здания на 20% дешевле.', cost: { wood: 200, stone: 100 }, time: 35, age: 2, key: 'W', branch: 'build' }),
  lanterns: T({ id: 'lanterns', name: 'Фонари', desc: 'Ночью все здания светят на 2,5 клетки дальше, а огненные стрелы готовы вдвое чаще.', cost: { wood: 120, gold: 60 }, time: 25, age: 2, key: 'D', branch: 'build' }),
  menders: T({ id: 'menders', name: 'Каменщики', desc: 'Здания чинятся вдвое быстрее, а улучшаются на 30% быстрее.', cost: { wood: 150, stone: 100 }, time: 30, age: 2, key: 'S', branch: 'build' }),
  housing: T({ id: 'housing', name: 'Каменные дома', desc: 'Каждый дом вмещает на 2 жителя больше.', cost: { wood: 200, stone: 200 }, time: 40, age: 2, key: 'E', branch: 'build', lvl: 2 }),
  bastions: T({ id: 'bastions', name: 'Бастионы', desc: 'Башни, замок и все стреляющие здания бьют сильнее (+3 к урону) и на клетку дальше.', cost: { wood: 150, stone: 250 }, time: 45, age: 2, key: 'A', branch: 'build', lvl: 2 }),
  drill: T({ id: 'drill', name: 'Муштра', desc: 'Воины во всех зданиях обучаются на 20% быстрее.', cost: { food: 200, gold: 120 }, time: 35, age: 2, key: 'E', branch: 'army' }),
  medics: T({ id: 'medics', name: 'Полевые лекари', desc: 'Воины сами залечивают раны, если 6 секунд не были в бою.', cost: { food: 250, gold: 150 }, time: 40, age: 2, key: 'A', branch: 'army', lvl: 2 }),
  siegecraft: T({ id: 'siegecraft', name: 'Осадное дело', desc: 'Катапульты стреляют на клетку дальше и сильнее рушат здания: +40 к урону.', cost: { wood: 250, gold: 200 }, time: 45, age: 3, key: 'S', branch: 'army' }),
  elite: T({ id: 'elite', name: 'Гвардия', desc: 'Все воины на 15% живучее: и нынешние, и будущие.', cost: { food: 400, gold: 300 }, time: 55, age: 3, key: 'F', branch: 'army', lvl: 3 }),
  saws2: T({ id: 'saws2', name: 'Водяная пила', desc: 'Дерево добывается ещё на 20% быстрее.', cost: { food: 200, wood: 200, gold: 80 }, time: 35, age: 2, key: 'Q', needs: 'saws' }),
  planting: T({ id: 'planting', name: 'Посадка леса', desc: 'Лес больше не кончается: раз в 25 секунд у каждой лесопилки вырастает новое дерево.', cost: { food: 150, wood: 100 }, time: 30, age: 2, key: 'W' }),
  carpentry: T({ id: 'carpentry', name: 'Плотницкая артель', desc: 'На любую постройку уходит на 15% меньше дерева.', cost: { food: 150, wood: 200 }, time: 30, age: 2, key: 'E' }),
  picks2: T({ id: 'picks2', name: 'Подъёмники и крепи', desc: 'Камень и золото добываются ещё на 20% быстрее.', cost: { food: 200, wood: 250 }, time: 35, age: 2, key: 'Q', needs: 'picks' }),
  prospect: T({ id: 'prospect', name: 'Рудознатцы', desc: 'Открывают на карте все залежи камня и золота.', cost: { food: 100, gold: 60 }, time: 20, age: 1, key: 'W' }),
  goldwash: T({ id: 'goldwash', name: 'Промывка золота', desc: 'С каждой ноши золота в казну попадает на 15% больше.', cost: { food: 200, wood: 150 }, time: 35, age: 2, key: 'E' }),
  quarry: T({ id: 'quarry', name: 'Каменоломы', desc: 'С каждой ноши камня остаётся на 20% больше.', cost: { food: 150, wood: 150 }, time: 30, age: 2, key: 'R' }),
  plough2: T({ id: 'plough2', name: 'Железный лемех', desc: 'Еда добывается ещё на 20% быстрее.', cost: { wood: 250, gold: 80 }, time: 35, age: 2, key: 'Q', needs: 'plough' }),
  millstones: T({ id: 'millstones', name: 'Тяжёлые жернова', desc: 'С каждой ноши еды получается на 10% больше припасов.', cost: { wood: 150, stone: 120 }, time: 30, age: 2, key: 'W' }),
  provisions: T({ id: 'provisions', name: 'Хлебные обозы', desc: 'На обучение любого воина уходит на 10% меньше еды.', cost: { wood: 200, food: 150 }, time: 35, age: 2, key: 'E' }),
  cellars: T({ id: 'cellars', name: 'Погреба', desc: 'Каждый амбар сам приносит 5 еды каждые 10 секунд.', cost: { wood: 120, stone: 80 }, time: 25, age: 2, key: 'Q' }),
  manure: T({ id: 'manure', name: 'Удобрения', desc: 'Поля рядом с амбаром дают ещё на 10% больше еды.', cost: { food: 150, wood: 100 }, time: 30, age: 2, key: 'W' }),
  scales: T({ id: 'scales', name: 'Честные весы', desc: 'Каждый рынок приносит ещё 6 золота каждые 10 секунд.', cost: { wood: 150, gold: 80 }, time: 30, age: 2, key: 'R' }),
  stores: T({ id: 'stores', name: 'Оптовые склады', desc: 'Обмен выгоднее: 100 единиц покупаются на 5 золота дешевле и продаются на 5 дороже.', cost: { wood: 200, stone: 100 }, time: 30, age: 2, key: 'F' }),
  lures: T({ id: 'lures', name: 'Рыбацкие снасти', desc: 'Лодки ловят рыбу на 20% быстрее.', cost: { wood: 150, food: 100 }, time: 30, age: 2, key: 'A' }),
  holds: T({ id: 'holds', name: 'Просторные трюмы', desc: 'Торговые корабли привозят на 20% больше золота.', cost: { wood: 200, gold: 80 }, time: 35, age: 2, key: 'S' }),
  pikes: T({ id: 'pikes', name: 'Длинные копья', desc: 'Копейщики бьют конницу и зверей ещё сильнее: +8 к урону.', cost: { wood: 150, gold: 80 }, time: 30, age: 2, key: 'A' }),
  shields: T({ id: 'shields', name: 'Большие щиты', desc: 'Копейщики и мечники лучше держат стрелы: +2 к броне от выстрелов.', cost: { wood: 200, food: 100 }, time: 35, age: 2, key: 'S' }),
  quivers: T({ id: 'quivers', name: 'Полные колчаны', desc: 'Лучники стреляют на 15% чаще.', cost: { wood: 200, gold: 100 }, time: 35, age: 2, key: 'A' }),
  gambeson: T({ id: 'gambeson', name: 'Стёганки', desc: 'Лучники на 20% живучее: и нынешние, и будущие.', cost: { food: 200, wood: 100 }, time: 30, age: 2, key: 'S' }),
  horseshoes: T({ id: 'horseshoes', name: 'Подковы', desc: 'Конные рыцари и конные лучники скачут на 8% быстрее.', cost: { food: 150, gold: 100 }, time: 30, age: 2, key: 'A' }),
  lances: T({ id: 'lances', name: 'Рыцарские копья', desc: 'Конные рыцари бьют сильнее: +3 к урону.', cost: { wood: 200, gold: 150 }, time: 35, age: 2, key: 'S' }),
  saddles: T({ id: 'saddles', name: 'Высокие сёдла', desc: 'Конные лучники стреляют на 15% чаще.', cost: { food: 150, gold: 80 }, time: 30, age: 2, key: 'A' }),
  herds: T({ id: 'herds', name: 'Большие табуны', desc: 'Стойбища приносят в полтора раза больше еды.', cost: { food: 200, wood: 100 }, time: 30, age: 2, key: 'S' }),
  windlass: T({ id: 'windlass', name: 'Усиленный ворот', desc: 'Катапульты стреляют на 20% чаще.', cost: { wood: 250, gold: 150 }, time: 40, age: 3, key: 'A' }),
  wheels: T({ id: 'wheels', name: 'Окованные колёса', desc: 'Катапульты ездят на 20% быстрее.', cost: { wood: 200, gold: 100 }, time: 30, age: 3, key: 'S' }),
  frames: T({ id: 'frames', name: 'Дубовые станины', desc: 'Катапульты на 30% прочнее: и нынешние, и будущие.', cost: { wood: 300, stone: 100 }, time: 35, age: 3, key: 'D' }),
  grapeshot: T({ id: 'grapeshot', name: 'Каменная картечь', desc: 'Камни катапульт разлетаются шире: бьют на полклетки дальше вокруг.', cost: { stone: 250, gold: 120 }, time: 35, age: 3, key: 'F' }),
};
/** Улучшения, которые изучают в самих мастерских, мельницах, рудниках и казармах. */
export const CRAFTS: TechId[] = ['saws2', 'planting', 'carpentry', 'picks2', 'prospect', 'goldwash', 'quarry', 'plough2', 'millstones', 'provisions', 'cellars', 'manure', 'scales', 'stores', 'lures', 'holds', 'pikes', 'shields', 'quivers', 'gambeson', 'horseshoes', 'lances', 'saddles', 'herds', 'windlass', 'wheels', 'frames', 'grapeshot'];
/** Их сила. hp, speed и reload: прибавка к здоровью и скорости и во сколько раз короче перезарядка. */
export const CRAFT = {
  gather: 1.2, planting: { every: 25, near: 9, most: 40 }, carpentry: 0.85, goldwash: 1.15, quarry: 1.2, millstones: 1.1, provisions: 0.9, cellars: 5, manure: 1.1, scales: 6, stores: 5, lures: 1.2, holds: 1.2, herds: 1.5, pikes: 8, shields: 2, lances: 3, grapeshot: 0.5,
  hp: { gambeson: ['archer', 0.2], frames: ['catapult', 0.3] } as Partial<Record<TechId, [UnitId, number]>>,
  speed: { horseshoes: [['cavalry', 'horsearcher'], 1.08], wheels: [['catapult'], 1.2] } as Partial<Record<TechId, [UnitId[], number]>>,
  reload: { archer: ['quivers', 0.85], horsearcher: ['saddles', 0.85], catapult: ['windlass', 0.8] } as Partial<Record<UnitId, [TechId, number]>>,
};
/** Сила наук академии. */
export const SCI = { rotation: 1.2, colleges: 1.1, cranes: 0.8, housing: 2, bastions: { atk: 3, range: 1 }, mend: 2, menders: 1.3, drill: 1.2, medics: { rest: 6, hp: 1.5 }, siege: { building: 40, range: 1 }, elite: 0.15, veterans: 0.1, legend: 3, fairs: 1.25, guilds: 0.8, plenty: 1.2, eternal: 1.25, blades3: 5, arrows3: 4, armor3: 2 };
/** Починка: сколько секунд без ударов считать концом боя, на каком расстоянии мешают враги и как далеко видят повреждения свободные крестьяне; сколько рук нужно зданию и сколько зовут за раз; на сколько клеток свободный ближе занятого и на сколько каждый помощник «отдаляет» здание. */
export const MEND = { calm: 10, foe: 10, near: 14, crew: 3, most: 6, idle: 12, share: 8 };
/** Флот: науки верфи, починка у причала (на каком расстоянии и сколько прочности раз в полсекунды). */
export const FLEET = { hulls: 0.25, sails: 1.15, ballistas: { atk: 3, range: 1 }, mend: { near: 7, hp: 3 }, /** Маленькие юркие корабли успевают отвернуть от брандера и получают только часть урона. */ nimble: { hp: 200, part: 0.35 } };
/** Здания, которые ставят на берегу. */
export const isShore = (t: BuildingId) => t === 'port' || t === 'shipyard';
/** Ополчение: прибавки за каждый уровень выучки, «Плечом к плечу», «Град камней» и на сколько клеток крестьянин отходит, давая сдачи. */
export const MILITIA = { atk: [0, 0, 3, 6], hp: [0, 0, 20, 45], wall: { near: 2.5, mates: 2, armor: 2 }, sling: { range: 6.5, dmg: 14, wait: 15 }, leash: 6 };
/** Во сколько раз дешевле новая эпоха на уровне «Паж». */
export const AGE_SOFT = 0.8;
export const AGE_NAME = ['', 'Деревня', 'Город', 'Королевство', 'Держава', 'Империя'];
export const AGES: TechId[] = ['age2', 'age3', 'age4', 'age5'];
/** Старшие эпохи сами радуют людей: прибавка к настроению по номеру эпохи. */
export const AGE_MOOD = [0, 0, 0, 0, 5, 12];

export type NodeId = 'tree' | 'berries' | 'stone' | 'gold' | 'chest' | 'fish' | 'merchant' | 'carcass' | 'altar' | 'library' | 'prison' | 'keg' | 'cave' | 'inn' | 'keep';
/** Обычный запас. На картах он у каждого места свой, см. stock.ts. */
export const NODES: Record<NodeId, { name: string; res: Res; amount: number; size: number; sea?: boolean }> = {
  tree: { name: 'Дерево', res: 'wood', amount: 130, size: 1 },
  berries: { name: 'Ягодный куст', res: 'food', amount: 300, size: 1 },
  stone: { name: 'Залежи камня', res: 'stone', amount: 1500, size: 2 },
  gold: { name: 'Золотая жила', res: 'gold', amount: 1500, size: 2 },
  chest: { name: 'Сундук с сокровищами', res: 'gold', amount: 1, size: 1 },
  fish: { name: 'Косяк рыбы', res: 'food', amount: 400, size: 1, sea: true },
  merchant: { name: 'Заморский купец', res: 'gold', amount: 1, size: 2, sea: true },
  carcass: { name: 'Добыча охотников', res: 'food', amount: 100, size: 1 },
  altar: { name: 'Забытый алтарь', res: 'gold', amount: 1, size: 1 },
  library: { name: 'Древняя библиотека', res: 'gold', amount: 1, size: 3 },
  prison: { name: 'Лесная темница', res: 'gold', amount: 1, size: 3 },
  keg: { name: 'Бочонок пива', res: 'food', amount: 1, size: 1 },
  cave: { name: 'Пещера', res: 'gold', amount: 1, size: 3 },
  inn: { name: 'Придорожная таверна', res: 'gold', amount: 1, size: 3 },
  keep: { name: 'Вольный замок', res: 'gold', amount: 1, size: 3 },
};
/** Отсюда крестьяне носят ресурсы: сундуки и места находок не в счёт. */
export const isOre = (t: NodeId) => !(['chest', 'altar', 'library', 'prison', 'keg', 'cave', 'inn', 'keep'] as NodeId[]).includes(t);
/** Скорость добычи, единиц в секунду. */
export const GATHER: Record<Res, number> = { wood: 0.85, food: 0.8, stone: 0.7, gold: 0.7 };
export const CARRY = 10;
export const CARRY_BARROW = 15;
/** Лодки: улов за рейс, скорость лова и восполнение косяка, единиц в секунду. */
export const FISH = { hold: 20, rate: 1.15, regrow: 0.35 };
/** Прибыль рейса: постоянная часть и доплата за клетку пути; сколько кораблей принимает один купец. */
export const TRADE = { base: 6, perCell: 0.4, load: 4, ships: 4 };
/** Амбар помогает полям на этом расстоянии. */
export const GRANARY = { range: 7.5, bonus: 1.2 };
/** Хозяйства на земле: плоские, по ним можно ходить, враги не тратят на них силы. */
export const isPlot = (t: BuildingId) => t === 'farm' || t === 'patch' || t === 'orchard' || t === 'pigsty' || t === 'sheepfold';
/** Растёт на грядках и ветках: этому помогает амбар. */
export const isCrop = (t: BuildingId) => t === 'farm' || t === 'patch' || t === 'orchard';
/** Порт и лодки нужны только водоёмам не меньше этого числа клеток. */
export const SEA_MIN = 60;
/** С такого размера водоём считается морем: здесь есть смысл держать военный флот. */
export const VAST = 600;
/** Не воины: крестьяне, повозки, лодки и мирные корабли. */
export const isCivil = (d: UnitDef) => d.cls === 'worker' || (d.cls === 'ship' && !d.atk);
export const POP_MAX = 120;
export const START_RES: Record<Res, number> = { wood: 300, food: 300, stone: 150, gold: 100 };

export type Difficulty = 'novice' | 'easy' | 'normal' | 'hard';
export const DIFF: Record<Difficulty, { name: string; desc: string; gather: number; workers: number; firstAttack: number; wave: number; waveGrow: number; think: number; pause: number; army: number; /** Сколько боевых кораблей он готов держать. */ navy: number }> = { // army: за сколько секунд предел войска растёт на одного бойца
  novice: { name: 'Паж', desc: 'Для первого знакомства: враг слаб, приходит редко и малым отрядом.', gather: 0.5, workers: 14, firstAttack: 780, wave: 3, waveGrow: 1, think: 3.2, pause: 300, army: 200, navy: 2 },
  easy: { name: 'Оруженосец', desc: 'Враг развивается медленно и нападает поздно.', gather: 0.7, workers: 16, firstAttack: 540, wave: 5, waveGrow: 2, think: 2.2, pause: 170, army: 24, navy: 4 },
  normal: { name: 'Рыцарь', desc: 'Честный противник: играет по тем же правилам.', gather: 1, workers: 28, firstAttack: 360, wave: 8, waveGrow: 5, think: 1.2, pause: 120, army: 11, navy: 8 },
  hard: { name: 'Король', desc: 'Быстрая экономика и частые атаки. Враг добывает на 30% больше.', gather: 1.3, workers: 38, firstAttack: 270, wave: 10, waveGrow: 7, think: 0.7, pause: 90, army: 11, navy: 12 },
};
export const PLAYER_COLORS = [
  { name: 'Синие', css: '#3d8fe0', hex: 0x2f7fd6 }, { name: 'Красные', css: '#d8433b', hex: 0xc92f2b },
  { name: 'Жёлтые', css: '#eeb52f', hex: 0xe8a31e }, { name: 'Зелёные', css: '#38a85a', hex: 0x1f9850 },
];
