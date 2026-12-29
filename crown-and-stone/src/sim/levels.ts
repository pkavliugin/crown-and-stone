// Уровни построек: цена, время и польза каждого улучшения. Здания в игре получают готовое описание своего уровня через levelDef.
import { BUILDINGS, BuildingDef, BuildingId, Cost } from './defs';

export const MAX_LEVEL = 3;
export const ROMAN = ['', 'I', 'II', 'III'];
/** Под этим именем улучшения открываются в миссиях кампании (список allow). */
export const UPGRADE = 'upgrade';
/** Рынок по уровням: сколько золота дают и просят за 100 единиц. */
export const PRICE = { sell: [0, 60, 65, 70], buy: [0, 130, 120, 110] };

export interface LevelUp { cost: Cost; time: number; gain: string; set: Partial<BuildingDef> }
type Pair = [LevelUp, LevelUp];
const L = (cost: Cost, time: number, gain: string, set: Partial<BuildingDef> = {}): LevelUp => ({ cost, time, gain, set });
const drop = (what: string): Pair => [L({ wood: 100, stone: 50 }, 18, `Сданные сюда ${what} дают на 10% больше.`, { yield: 1.1 }), L({ wood: 150, stone: 100, gold: 50 }, 24, `Сданные сюда ${what} дают на 20% больше.`, { yield: 1.2 })];
const school = (cost: Pair[0]['cost'], cost2: Cost, what = 'Воины обучаются'): Pair => [L(cost, 24, `${what} на 25% быстрее.`, { work: 1.25 }), L(cost2, 32, `${what} на 50% быстрее, чем на первом уровне.`, { work: 1.5 })];

export const LEVELS: Partial<Record<BuildingId, Pair>> = {
  castle: [L({ wood: 300, stone: 300 }, 45, 'Мест для населения 15, четыре стрелы за залп, крестьяне обучаются на 15% быстрее.', { pop: 15, arrows: 4, atk: 14, work: 1.15 }), L({ wood: 500, stone: 500, gold: 200 }, 60, 'Мест для населения 20, пять стрел за залп, крестьяне обучаются на 30% быстрее, чем на первом уровне.', { pop: 20, arrows: 5, atk: 16, work: 1.3 })],
  house: [L({ wood: 40, stone: 20 }, 12, 'Мест для населения 12.', { pop: 12 }), L({ wood: 50, stone: 40 }, 16, 'Мест для населения 16.', { pop: 16 })],
  manor: [L({ wood: 80, stone: 50 }, 20, 'Мест для населения 28.', { pop: 28 }), L({ wood: 110, stone: 90, gold: 40 }, 26, 'Мест для населения 36.', { pop: 36 })],
  shop: [L({ wood: 60, stone: 30 }, 14, 'Приносит на 2 золота больше.', { coin: 3 }), L({ wood: 90, stone: 60 }, 18, 'Приносит на 4 золота больше, чем на первом уровне.', { coin: 5 })],
  park: [L({ wood: 40, stone: 30 }, 10, 'Беседка: зелень достаёт до домов на 2 клетки дальше.', { reach: 2 }), L({ wood: 60, stone: 60, gold: 20 }, 14, 'Статуя: зелень достаёт на 4 клетки дальше.', { reach: 4 })],
  well: [L({ stone: 30 }, 8, 'Служит домам на 2 клетки дальше.', { reach: 2 }), L({ stone: 50, gold: 15 }, 10, 'Служит домам на 4 клетки дальше.', { reach: 4 })],
  lumbermill: drop('брёвна'), mine: drop('камень и золото'), windmill: drop('припасы'),
  farm: [L({ wood: 50 }, 10, 'Урожай растёт на 15% быстрее.', { yield: 1.15 }), L({ wood: 60, gold: 30 }, 12, 'Урожай растёт на 30% быстрее, чем на первом уровне.', { yield: 1.3 })],
  market: [L({ wood: 120, stone: 60 }, 24, 'Пошлина 18 золота, обмен выгоднее.', { tax: 18 }), L({ wood: 180, stone: 120 }, 30, 'Пошлина 25 золота, обмен ещё выгоднее.', { tax: 25 })],
  tavern: [L({ wood: 100, stone: 80 }, 22, 'Настроение +20 вместо +15.', { mood: 0.2 }), L({ wood: 150, stone: 100, gold: 60 }, 28, 'Настроение +25.', { mood: 0.25 })],
  church: [L({ wood: 80, stone: 120 }, 24, 'Лечит в полтора раза быстрее и дальше.', { heal: 3, aura: 10.5 }), L({ wood: 120, stone: 180, gold: 80 }, 32, 'Лечит вдвое быстрее, чем на первом уровне, и ещё дальше.', { heal: 4, aura: 12 })],
  barracks: school({ wood: 120, stone: 80 }, { wood: 180, stone: 120, gold: 80 }), archery: school({ wood: 120, stone: 80 }, { wood: 180, stone: 120, gold: 80 }),
  stables: school({ wood: 140, stone: 90 }, { wood: 200, stone: 140, gold: 100 }), workshop: school({ wood: 180, stone: 120 }, { wood: 240, stone: 180, gold: 120 }, 'Машины строятся'),
  blacksmith: school({ wood: 100, stone: 80 }, { wood: 150, stone: 120, gold: 80 }, 'Улучшения изучаются'),
  granary: [L({ wood: 80, stone: 40 }, 16, 'Поля рядом дают на 30% больше еды.', { yield: 1.3 }), L({ wood: 120, stone: 80, gold: 40 }, 22, 'Поля рядом дают на 40% больше еды.', { yield: 1.4 })],
  port: [L({ wood: 150, stone: 80 }, 26, 'Улов и прибыль на 10% больше, суда строятся на 25% быстрее.', { yield: 1.1, work: 1.25 }), L({ wood: 220, stone: 120, gold: 80 }, 34, 'Улов и прибыль на 20% больше, суда строятся на 50% быстрее, чем на первом уровне.', { yield: 1.2, work: 1.5 })],
  shipyard: school({ wood: 160, stone: 80 }, { wood: 230, stone: 130, gold: 80 }, 'Корабли строятся'),
  townhall: [L({ wood: 200, stone: 150 }, 36, 'Мест для населения 10, крестьяне обучаются на 15% быстрее.', { pop: 10, work: 1.15 }), L({ wood: 300, stone: 250, gold: 100 }, 46, 'Мест для населения 15, крестьяне обучаются на 30% быстрее, чем на первом уровне.', { pop: 15, work: 1.3 })],
  academy: school({ wood: 120, stone: 100, gold: 50 }, { wood: 180, stone: 150, gold: 100 }, 'Науки изучаются'),
  school: [L({ wood: 120, stone: 100 }, 24, 'Открывает вторую ступень навыков, учёба идёт на 25% быстрее.', { work: 1.25 }), L({ wood: 180, stone: 150, gold: 100 }, 32, 'Открывает третью ступень навыков, учёба идёт на 50% быстрее, чем на первом уровне.', { work: 1.5 })],
  outpost: [L({ wood: 40, stone: 20 }, 10, 'Видит на 3 клетки дальше, наверху встаёт лучник и обстреливает врагов.', { sight: 22, atk: 8, range: 9, arrows: 1, cooldown: 1.6 }), L({ wood: 60, stone: 40 }, 14, 'Видит на 6 клеток дальше, чем на первом уровне, лучников двое.', { sight: 25, arrows: 2 })],
  nomads: [L({ wood: 130, gold: 50 }, 24, 'Конные лучники обучаются на 25% быстрее, табун приносит 12 еды.', { work: 1.25, tax: 12 }), L({ wood: 190, gold: 100 }, 32, 'Конные лучники обучаются на 50% быстрее, чем на первом уровне, табун приносит 16 еды.', { work: 1.5, tax: 16 })],
  kennel: [L({ wood: 100, food: 100 }, 22, 'Приручённые звери бьют сильнее: +3 к урону. Мест на дворе 6.', { fang: 3, beds: 6 }), L({ wood: 160, food: 180, gold: 80 }, 30, 'Приручённые звери бьют ещё сильнее: +6 к урону вместо +3. Мест на дворе 8.', { fang: 6, beds: 8 })],
  fountain: [L({ wood: 40, stone: 100 }, 18, 'Настроение +10 вместо +8.', { mood: 0.1 }), L({ stone: 160, gold: 80 }, 24, 'Настроение +12.', { mood: 0.12 })],
  masters: [L({ stone: 140, gold: 80 }, 22, 'Стройка быстрее на 20%, настроение +5.', { craft: 0.2, mood: 0.05 }), L({ stone: 200, gold: 140 }, 28, 'Стройка быстрее на 25%, настроение +6.', { craft: 0.25, mood: 0.06 })],
  column: [L({ stone: 200, gold: 120 }, 28, 'Воины обучаются быстрее на 20%, настроение +10.', { drill: 0.2, mood: 0.1 }), L({ stone: 280, gold: 200 }, 36, 'Воины обучаются быстрее на 25%, настроение +12.', { drill: 0.25, mood: 0.12 })],
  bonfire: [L({ wood: 40, stone: 20 }, 8, 'Светит на полторы клетки дальше, раненые поправляются вдвое быстрее.', { heal: 2 }), L({ wood: 60, stone: 40 }, 10, 'Светит на три клетки дальше, раненые поправляются втрое быстрее, чем на первом уровне.', { heal: 3 })],
  tower: [L({ wood: 40, stone: 90 }, 20, 'Урон 14, стреляет дальше.', { atk: 14, range: 10.25 }), L({ wood: 60, stone: 140, gold: 60 }, 26, 'Две стрелы за залп, стреляет ещё дальше.', { atk: 14, range: 11, arrows: 2 })],
  wall: [L({ stone: 10 }, 6, 'Стена выше и толще.'), L({ stone: 18 }, 8, 'Самая крепкая стена, шипы ранят тех, кто бьёт её вблизи.', { spikes: 4 })],
  gate: [L({ wood: 20, stone: 30 }, 10, 'Створки окованы железом.'), L({ wood: 30, stone: 50 }, 14, 'Самые крепкие ворота, шипы ранят тех, кто бьёт их вблизи.', { spikes: 4 })],
};
/** Во сколько раз здание прочнее, чем на первом уровне. */
export const toughness = (t: BuildingId, lvl: number) => (t === 'wall' || t === 'gate' ? [0, 1, 1.5, 2] : [0, 1, 1.3, 1.6])[lvl];
/** Эпоха, с которой доступен уровень. */
export const levelAge = (t: BuildingId, lvl: number) => Math.max(lvl, BUILDINGS[t].age);
export const nextLevel = (t: BuildingId, lvl: number): LevelUp | undefined => LEVELS[t]?.[lvl - 1];

const cache = new Map<string, BuildingDef>();
/** Описание здания на своём уровне: те же поля, что в BUILDINGS, но с новыми числами. */
export function levelDef(t: BuildingId, lvl: number): BuildingDef {
  if (lvl <= 1) return BUILDINGS[t];
  const k = t + lvl; let d = cache.get(k); if (!d) { d = { ...levelDef(t, lvl - 1), ...LEVELS[t]?.[lvl - 2]?.set, hp: Math.round(BUILDINGS[t].hp * toughness(t, lvl)) }; cache.set(k, d); } return d;
}
