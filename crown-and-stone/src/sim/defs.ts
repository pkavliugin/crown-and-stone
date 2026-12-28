// Все игровые данные: ресурсы, юниты, здания, улучшения. Баланс правится здесь.
export type Res = 'wood' | 'food' | 'stone' | 'gold';
export const RES: Res[] = ['wood', 'food', 'stone', 'gold'];
export const RES_NAME: Record<Res, string> = { wood: 'Дерево', food: 'Еда', stone: 'Камень', gold: 'Золото' };
export type Cost = Partial<Record<Res, number>>;

export type UnitId = 'worker' | 'spearman' | 'swordsman' | 'archer' | 'cavalry' | 'catapult' | 'bandit' | 'cart';
export type BuildingId =
  | 'castle' | 'house' | 'lumbermill' | 'mine' | 'windmill' | 'farm' | 'barracks' | 'archery' | 'stables'
  | 'workshop' | 'blacksmith' | 'market' | 'church' | 'tavern' | 'tower' | 'wall' | 'gate' | 'camp';
export type TechId =
  | 'age2' | 'age3' | 'saws' | 'picks' | 'plough' | 'blades1' | 'blades2' | 'armor1' | 'armor2' | 'arrows1' | 'arrows2' | 'masonry';
export type UnitClass = 'worker' | 'infantry' | 'spear' | 'ranged' | 'cavalry' | 'siege';

export interface UnitDef {
  id: UnitId; name: string; desc: string; cls: UnitClass; hp: number; atk: number; armor: number; pierce: number; range: number;
  minRange?: number; speed: number; cooldown: number; sight: number; pop: number; cost: Cost; time: number; age: number; key: string;
  radius: number; bonus?: Partial<Record<UnitClass | 'building', number>>; splash?: number; projectile?: 'arrow' | 'boulder';
}
const U = (d: UnitDef) => d;
export const UNITS: Record<UnitId, UnitDef> = {
  worker: U({ id: 'worker', name: 'Крестьянин', desc: 'Добывает ресурсы, строит и чинит здания.', cls: 'worker', hp: 45, atk: 4, armor: 0, pierce: 0, range: 0.5, speed: 2.7, cooldown: 1.1, sight: 8, pop: 1, cost: { food: 50 }, time: 11, age: 1, key: 'Q', radius: 0.3 }),
  spearman: U({ id: 'spearman', name: 'Копейщик', desc: 'Дешёвая пехота. Силён против конницы.', cls: 'spear', hp: 85, atk: 9, armor: 1, pierce: 1, range: 0.9, speed: 2.7, cooldown: 1.5, sight: 9, pop: 1, cost: { food: 50, wood: 30 }, time: 14, age: 1, key: 'Q', radius: 0.32, bonus: { cavalry: 20, building: 3 } }),
  swordsman: U({ id: 'swordsman', name: 'Рыцарь-мечник', desc: 'Тяжёлая пехота в латах. Силён против копейщиков и зданий.', cls: 'infantry', hp: 135, atk: 14, armor: 4, pierce: 3, range: 0.55, speed: 2.5, cooldown: 1.3, sight: 9, pop: 1, cost: { food: 60, gold: 45 }, time: 18, age: 2, key: 'W', radius: 0.34, bonus: { spear: 6, building: 10 } }),
  archer: U({ id: 'archer', name: 'Лучник', desc: 'Стреляет издалека. Силён против пехоты, уязвим для конницы.', cls: 'ranged', hp: 55, atk: 9, armor: 0, pierce: 0, range: 7.5, speed: 2.8, cooldown: 1.8, sight: 11, pop: 1, cost: { wood: 45, gold: 25 }, time: 15, age: 1, key: 'Q', radius: 0.3, bonus: { spear: 4 }, projectile: 'arrow' }),
  cavalry: U({ id: 'cavalry', name: 'Конный рыцарь', desc: 'Быстрый и живучий. Силён против лучников и осадных машин, боится копий.', cls: 'cavalry', hp: 170, atk: 15, armor: 3, pierce: 3, range: 0.8, speed: 4.6, cooldown: 1.4, sight: 11, pop: 2, cost: { food: 90, gold: 70 }, time: 24, age: 2, key: 'Q', radius: 0.55, bonus: { ranged: 9, siege: 14, worker: 6, building: 6 } }),
  catapult: U({ id: 'catapult', name: 'Катапульта', desc: 'Рушит стены, башни и замки издалека. Беззащитна вблизи.', cls: 'siege', hp: 160, atk: 42, armor: 0, pierce: 8, range: 11, minRange: 3, speed: 1.6, cooldown: 4.2, sight: 11, pop: 3, cost: { wood: 180, gold: 120 }, time: 34, age: 3, key: 'Q', radius: 0.75, bonus: { building: 110 }, splash: 1.6, projectile: 'boulder' }),
  cart: U({ id: 'cart', name: 'Повозка', desc: 'Не умеет сражаться. Ведите её под охраной.', cls: 'worker', hp: 280, atk: 0, armor: 2, pierce: 3, range: 0.5, speed: 1.3, cooldown: 2, sight: 7, pop: 0, cost: {}, time: 1, age: 1, key: '', radius: 0.55 }),
  bandit: U({ id: 'bandit', name: 'Разбойник', desc: 'Охраняет награбленное.', cls: 'infantry', hp: 90, atk: 9, armor: 1, pierce: 0, range: 0.7, speed: 2.7, cooldown: 1.7, sight: 7, pop: 0, cost: {}, time: 1, age: 1, key: '', radius: 0.34 }),
};

export interface BuildingDef {
  id: BuildingId; name: string; desc: string; size: number; hp: number; cost: Cost; time: number; age: number; key: string; sight: number;
  pop?: number; drop?: Res[]; trains?: UnitId[]; techs?: TechId[]; atk?: number; range?: number; arrows?: number; cooldown?: number; group: 'eco' | 'war';
}
const B = (d: BuildingDef) => d;
export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  castle: B({ id: 'castle', name: 'Замок', desc: 'Сердце королевства. Потеряете его и проиграете.', size: 5, hp: 3600, cost: { wood: 600, stone: 600 }, time: 150, age: 3, key: '', sight: 14, pop: 10, drop: ['wood', 'food', 'stone', 'gold'], trains: ['worker'], techs: ['age2', 'age3'], atk: 12, range: 9, arrows: 3, cooldown: 1.6, group: 'war' }),
  house: B({ id: 'house', name: 'Дом', desc: 'Даёт жильё: +8 к пределу населения.', size: 2, hp: 450, cost: { wood: 50 }, time: 14, age: 1, key: 'Q', sight: 6, pop: 8, group: 'eco' }),
  lumbermill: B({ id: 'lumbermill', name: 'Лесопилка', desc: 'Сюда сдают дерево. Ставьте у леса.', size: 3, hp: 600, cost: { wood: 80 }, time: 18, age: 1, key: 'W', sight: 7, drop: ['wood'], techs: ['saws'], group: 'eco' }),
  mine: B({ id: 'mine', name: 'Рудник', desc: 'Сюда сдают камень и золото. Ставьте у залежей.', size: 3, hp: 650, cost: { wood: 80 }, time: 18, age: 1, key: 'E', sight: 7, drop: ['stone', 'gold'], techs: ['picks'], group: 'eco' }),
  windmill: B({ id: 'windmill', name: 'Мельница', desc: 'Сюда сдают еду. Ставьте у ягод и полей.', size: 3, hp: 600, cost: { wood: 80 }, time: 18, age: 1, key: 'A', sight: 7, drop: ['food'], techs: ['plough'], group: 'eco' }),
  farm: B({ id: 'farm', name: 'Поле', desc: 'Бесконечный источник еды. На поле работает один крестьянин.', size: 3, hp: 200, cost: { wood: 60 }, time: 10, age: 1, key: 'S', sight: 4, group: 'eco' }),
  market: B({ id: 'market', name: 'Рынок', desc: 'Обмен ресурсов. Раз в 10 секунд приносит 12 золота налогов.', size: 4, hp: 800, cost: { wood: 150, gold: 50 }, time: 28, age: 2, key: 'D', sight: 8, group: 'eco' }),
  tavern: B({ id: 'tavern', name: 'Таверна', desc: 'Поднимает настроение: крестьяне работают на 15% быстрее. Нужна одна.', size: 3, hp: 700, cost: { wood: 120, stone: 80 }, time: 26, age: 2, key: 'Z', sight: 7, group: 'eco' }),
  church: B({ id: 'church', name: 'Церковь', desc: 'Лечит ваших воинов поблизости.', size: 3, hp: 900, cost: { wood: 100, stone: 150 }, time: 32, age: 2, key: 'X', sight: 9, group: 'eco' }),
  barracks: B({ id: 'barracks', name: 'Казарма', desc: 'Обучает копейщиков и мечников.', size: 4, hp: 1200, cost: { wood: 150 }, time: 28, age: 1, key: 'Q', sight: 8, trains: ['spearman', 'swordsman'], group: 'war' }),
  archery: B({ id: 'archery', name: 'Стрельбище', desc: 'Обучает лучников.', size: 4, hp: 1000, cost: { wood: 150, stone: 30 }, time: 28, age: 1, key: 'W', sight: 8, trains: ['archer'], group: 'war' }),
  stables: B({ id: 'stables', name: 'Конюшня', desc: 'Обучает конных рыцарей.', size: 4, hp: 1000, cost: { wood: 180, stone: 60 }, time: 32, age: 2, key: 'E', sight: 8, trains: ['cavalry'], group: 'war' }),
  blacksmith: B({ id: 'blacksmith', name: 'Кузница', desc: 'Улучшает оружие и доспехи.', size: 3, hp: 900, cost: { wood: 120, stone: 60 }, time: 28, age: 2, key: 'A', sight: 7, techs: ['blades1', 'blades2', 'arrows1', 'arrows2', 'armor1', 'armor2', 'masonry'], group: 'war' }),
  workshop: B({ id: 'workshop', name: 'Осадная мастерская', desc: 'Строит катапульты.', size: 4, hp: 1000, cost: { wood: 220, stone: 120 }, time: 36, age: 3, key: 'S', sight: 8, trains: ['catapult'], group: 'war' }),
  tower: B({ id: 'tower', name: 'Сторожевая башня', desc: 'Далеко видит и обстреливает врагов.', size: 2, hp: 1100, cost: { stone: 130, wood: 30 }, time: 26, age: 1, key: 'D', sight: 13, atk: 11, range: 9.5, arrows: 1, cooldown: 1.2, group: 'war' }),
  wall: B({ id: 'wall', name: 'Каменная стена', desc: 'Тяните мышью, чтобы построить линию.', size: 2, hp: 1300, cost: { stone: 12 }, time: 7, age: 1, key: 'Z', sight: 3, group: 'war' }),
  gate: B({ id: 'gate', name: 'Ворота', desc: 'Пропускают только своих. Можно ставить поверх стены.', size: 2, hp: 1100, cost: { stone: 40, wood: 30 }, time: 12, age: 1, key: 'X', sight: 5, group: 'war' }),
  camp: B({ id: 'camp', name: 'Лагерь разбойников', desc: 'Разрушьте его, чтобы забрать награбленное.', size: 3, hp: 500, cost: {}, time: 1, age: 1, key: '', sight: 7, group: 'war' }),
};

export interface TechDef { id: TechId; name: string; desc: string; cost: Cost; time: number; age: number; key: string; needs?: TechId }
const T = (d: TechDef) => d;
export const TECHS: Record<TechId, TechDef> = {
  age2: T({ id: 'age2', name: 'Эпоха: Город', desc: 'Открывает мечников, конницу, рынок, церковь, кузницу и таверну.', cost: { food: 400, gold: 150 }, time: 45, age: 1, key: 'R' }),
  age3: T({ id: 'age3', name: 'Эпоха: Королевство', desc: 'Открывает катапульты, новый замок и лучшие улучшения.', cost: { food: 700, gold: 450 }, time: 60, age: 2, key: 'R', needs: 'age2' }),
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
};
export const AGE_NAME = ['', 'Деревня', 'Город', 'Королевство'];

export type NodeId = 'tree' | 'berries' | 'stone' | 'gold' | 'chest';
export const NODES: Record<NodeId, { name: string; res: Res; amount: number; size: number }> = {
  tree: { name: 'Дерево', res: 'wood', amount: 90, size: 1 },
  berries: { name: 'Ягодный куст', res: 'food', amount: 220, size: 1 },
  stone: { name: 'Залежи камня', res: 'stone', amount: 900, size: 2 },
  gold: { name: 'Золотая жила', res: 'gold', amount: 900, size: 2 },
  chest: { name: 'Сундук с сокровищами', res: 'gold', amount: 1, size: 1 },
};
/** Скорость добычи, единиц в секунду. */
export const GATHER: Record<Res, number> = { wood: 0.85, food: 0.8, stone: 0.7, gold: 0.7 };
export const FARM_RATE = 0.72;
export const CARRY = 10;
export const POP_MAX = 120;
export const START_RES: Record<Res, number> = { wood: 300, food: 300, stone: 150, gold: 100 };

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFF: Record<Difficulty, { name: string; desc: string; gather: number; workers: number; firstAttack: number; wave: number; waveGrow: number; think: number; pause: number }> = {
  easy: { name: 'Оруженосец', desc: 'Враг развивается медленно и нападает поздно.', gather: 0.7, workers: 16, firstAttack: 540, wave: 5, waveGrow: 2, think: 2.2, pause: 170 },
  normal: { name: 'Рыцарь', desc: 'Честный противник: играет по тем же правилам.', gather: 1, workers: 28, firstAttack: 360, wave: 8, waveGrow: 5, think: 1.2, pause: 120 },
  hard: { name: 'Король', desc: 'Быстрая экономика и частые атаки. Враг добывает на 30% больше.', gather: 1.3, workers: 38, firstAttack: 270, wave: 10, waveGrow: 7, think: 0.7, pause: 90 },
};
export const PLAYER_COLORS = [
  { name: 'Синие', css: '#3d8fe0', hex: 0x2f7fd6 }, { name: 'Красные', css: '#d8433b', hex: 0xc92f2b },
  { name: 'Жёлтые', css: '#eeb52f', hex: 0xe8a31e }, { name: 'Зелёные', css: '#38a85a', hex: 0x1f9850 },
];
