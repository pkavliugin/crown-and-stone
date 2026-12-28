// Пути развития: на втором уровне зданию выбирают одно из двух направлений, на третьем к нему само добавляется второе.
import { BuildingDef, BuildingId, UNITS, UnitDef, UnitId } from './defs';
import { levelDef } from './levels';

export type PathId =
  | 'vault' | 'oil' | 'forester' | 'joinery' | 'deep' | 'smelter' | 'bakery' | 'apiary' | 'caravans' | 'guild' | 'inn' | 'bards' | 'pilgrims' | 'blessing'
  | 'temper' | 'levy' | 'keeneye' | 'longbow' | 'trotters' | 'barding' | 'steppe' | 'hotiron' | 'heavyshot' | 'farsight' | 'forge' | 'edge' | 'library' | 'council'
  | 'garden' | 'stalls' | 'masons' | 'hostel' | 'parade' | 'trophies' | 'nets' | 'tradehouse' | 'taxes' | 'watch' | 'slits' | 'reachfar' | 'pens' | 'alpha' | 'saltmeat' | 'farfields' | 'oaken' | 'drydock';

/** Прибавки к числам воина, которого обучили в этом здании. hp считается долей, building это прибавка к урону по зданиям. */
export interface Trait { hp?: number; atk?: number; range?: number; speed?: number; armor?: number; building?: number }
type Num = 'pop' | 'atk' | 'range' | 'arrows' | 'cooldown' | 'sight' | 'work' | 'tax' | 'beds' | 'fang' | 'coin' | 'meal' | 'load' | 'spikes' | 'cut' | 'reach' | 'mood' | 'craft' | 'drill';
export interface Path { id: PathId; name: string; desc: string; /** Картинка кнопки. */ img: string; /** Прибавляется к описанию самого здания. */ add?: Partial<Record<Num, number>>; unit?: Trait }

const P = (id: PathId, name: string, img: string, desc: string, more: Pick<Path, 'add' | 'unit'> = {}): Path => ({ id, name, img, desc, ...more });
/** Числа для тех путей, которые действуют на всё королевство или на округу. */
export const PATH = { wear: 0.5, near: 12, guild: 10, bards: 1.15, cheap: 0.8, edge: 1, nets: 1.25, trade: 1.25, bless: 2 };
/** Кипящая смола: на сколько клеток от стен достаёт. Урон и доход указаны за один раз. */
export const OIL = { range: 2.2, dmg: 10 };
/** Раз во сколько секунд здания приносят доход. */
export const INCOME = 10;

export const PATHS: Partial<Record<BuildingId, [Path, Path]>> = {
  castle: [P('vault', 'Казна', 'r:gold', 'Замок сам приносит 10 золота каждые 10 секунд.', { add: { coin: 10 } }), P('oil', 'Кипящая смола', 'b:castle', 'Враги у самых стен замка каждую секунду получают урон.')],
  lumbermill: [P('forester', 'Лесничий', 'n:tree', 'Деревья вокруг лесопилки вырубаются вдвое медленнее.'), P('joinery', 'Столярня', 'r:wood', 'За каждую принесённую ношу дерева вы получаете ещё 1 золото.', { add: { load: 1 } })],
  mine: [P('deep', 'Глубокие жилы', 'n:gold', 'Залежи вокруг рудника истощаются вдвое медленнее.'), P('smelter', 'Плавильня', 'r:gold', 'За каждую принесённую ношу вы получаете ещё 2 золота.', { add: { load: 2 } })],
  windmill: [P('bakery', 'Пекарня', 'r:gold', 'За каждую принесённую ношу еды вы получаете ещё 1 золото.', { add: { load: 1 } }), P('apiary', 'Пасека', 'r:food', 'Мельница сама приносит 8 еды каждые 10 секунд.', { add: { meal: 8 } })],
  market: [P('caravans', 'Караваны', 'r:gold', 'Налог рынка вырастает ещё на 8 золота.', { add: { tax: 8 } }), P('guild', 'Торговая гильдия', 'b:market', 'Обмен выгоднее: каждые 100 единиц покупаются на 10 золота дешевле и продаются на 10 дороже.')],
  tavern: [P('inn', 'Постоялый двор', 'b:house', 'Таверна даёт 8 мест для населения.', { add: { pop: 8 } }), P('bards', 'Менестрели', 'u:spearman', 'Песни о подвигах: воины во всех зданиях обучаются на 15% быстрее.')],
  church: [P('pilgrims', 'Паломники', 'r:gold', 'Церковь приносит 8 золота каждые 10 секунд.', { add: { coin: 8 } }), P('blessing', 'Благословение', 'u:swordsman', 'Ваши бойцы рядом с церковью получают +2 к броне.')],
  barracks: [P('temper', 'Закалка', 'u:swordsman', 'Новые воины этой казармы на 20% живучее.', { unit: { hp: 0.2 } }), P('levy', 'Призыв', 'r:food', 'Воины этой казармы стоят на 20% дешевле.', { add: { cut: 0.2 } })],
  archery: [P('keeneye', 'Меткий глаз', 'u:archer', 'Новые лучники бьют сильнее: +2 к урону.', { unit: { atk: 2 } }), P('longbow', 'Длинный лук', 'b:archery', 'Новые лучники стреляют на клетку дальше.', { unit: { range: 1 } })],
  stables: [P('trotters', 'Рысаки', 'b:stables', 'Новые всадники скачут на 12% быстрее.', { unit: { speed: 0.12 } }), P('barding', 'Конские латы', 'u:cavalry', 'Новые всадники получают +2 к броне.', { unit: { armor: 2 } })],
  nomads: [P('steppe', 'Степной ветер', 'b:nomads', 'Новые конные лучники скачут на 10% быстрее.', { unit: { speed: 0.1 } }), P('hotiron', 'Калёные наконечники', 'u:horsearcher', 'Новые конные лучники бьют сильнее: +2 к урону.', { unit: { atk: 2 } })],
  workshop: [P('heavyshot', 'Тяжёлые ядра', 'u:catapult', 'Новые катапульты сильнее рушат здания: +40 к урону.', { unit: { building: 40 } }), P('farsight', 'Дальний прицел', 'b:tower', 'Новые катапульты стреляют на полторы клетки дальше.', { unit: { range: 1.5 } })],
  blacksmith: [P('forge', 'Большой горн', 'b:blacksmith', 'Все улучшения кузницы на 20% дешевле.'), P('edge', 'Заточка', 'u:swordsman', 'Все ваши воины бьют сильнее: +1 к урону.')],
  academy: [P('library', 'Библиотека', 'b:academy', 'Все науки академии на 20% дешевле.'), P('council', 'Учёный совет', 'f:gears', 'Науки изучаются ещё заметно быстрее.', { add: { work: 0.5 } })],
  port: [P('nets', 'Частые сети', 'n:fish', 'Лодки ловят рыбу на 25% быстрее.'), P('tradehouse', 'Торговый дом', 'u:tradeship', 'Корабли привозят в этот порт на 25% больше золота.')],
  shipyard: [P('oaken', 'Морёный дуб', 'u:cog', 'Новые корабли этой верфи на 20% прочнее.', { unit: { hp: 0.2 } }), P('drydock', 'Сухой док', 'r:wood', 'Корабли этой верфи стоят на 15% дешевле.', { add: { cut: 0.15 } })],
  townhall: [P('taxes', 'Сбор податей', 'r:gold', 'Ратуша приносит 8 золота каждые 10 секунд.', { add: { coin: 8 } }), P('watch', 'Городская стража', 'u:archer', 'Лучники на балконе обстреливают врагов, по две стрелы за залп.', { add: { atk: 12, range: 9, arrows: 2, cooldown: 1.6 } })],
  tower: [P('slits', 'Бойницы', 'u:archer', 'На одну стрелу больше в каждом залпе.', { add: { arrows: 1 } }), P('reachfar', 'Дальнобойные луки', 'b:outpost', 'Башня стреляет на полторы клетки дальше и видит на 3 клетки дальше.', { add: { range: 1.5, sight: 3 } })],
  kennel: [P('pens', 'Просторные вольеры', 'b:kennel', 'На дворе живут ещё два зверя.', { add: { beds: 2 } }), P('alpha', 'Вожак стаи', 'u:wolf', 'Все приручённые звери бьют сильнее: ещё +2 к урону.', { add: { fang: 2 } })],
  fountain: [P('garden', 'Цветник', 'n:berries', 'Вокруг фонтана разбивают сад: настроение ещё +4.', { add: { mood: 0.04 } }), P('stalls', 'Лавки у фонтана', 'r:gold', 'Торговцы у фонтана приносят 6 золота каждые 10 секунд.', { add: { coin: 6 } })],
  masters: [P('masons', 'Артель каменщиков', 'r:stone', 'Стройка и улучшение зданий идут ещё на 10% быстрее.', { add: { craft: 0.1 } }), P('hostel', 'Дом подмастерьев', 'b:house', 'Ещё 6 мест для населения.', { add: { pop: 6 } })],
  column: [P('parade', 'Парады', 'u:swordsman', 'Воины обучаются ещё на 10% быстрее.', { add: { drill: 0.1 } }), P('trophies', 'Трофеи', 'r:gold', 'Колонна приносит 10 золота каждые 10 секунд.', { add: { coin: 10 } })],
  granary: [P('saltmeat', 'Солонина', 'r:food', 'Амбар сам приносит 8 еды каждые 10 секунд.', { add: { meal: 8 } }), P('farfields', 'Дальние поля', 'b:farm', 'Амбар помогает полям, до которых на 3 клетки дальше.', { add: { reach: 3 } })],
};
const byId = new Map(Object.values(PATHS).flat().map((p) => [p!.id, p!]));
export const pathOf = (id: PathId): Path => byId.get(id)!;

const defs = new Map<string, BuildingDef>(), recruits = new Map<string, UnitDef>();
/** Описание здания с учётом уровня и выбранных путей. */
export function pathDef(t: BuildingId, lvl: number, ids: PathId[]): BuildingDef {
  const base = levelDef(t, lvl); if (!ids.length) return base; const k = `${t}${lvl}:${ids}`; let d = defs.get(k);
  if (!d) { d = { ...base }; for (const id of ids) { const add = pathOf(id).add; for (const q in add) d[q as Num] = (d[q as Num] ?? 0) + add[q as Num]!; } defs.set(k, d); } return d;
}
/** Каким выйдет воин из здания, у которого выбраны эти пути. */
export function recruitDef(id: UnitId, ids: PathId[]): UnitDef {
  const own = ids.filter((p) => pathOf(p).unit); if (!own.length || id === 'worker') return UNITS[id]; const k = `${id}:${own}`; let d = recruits.get(k);
  if (!d) { d = { ...UNITS[id] }; for (const p of own) { const t = pathOf(p).unit!; d.hp = Math.round(d.hp * (1 + (t.hp ?? 0))); d.atk += t.atk ?? 0; d.range += t.range ?? 0; d.speed *= 1 + (t.speed ?? 0); d.armor += t.armor ?? 0; d.pierce += t.armor ?? 0; if (t.building) d.bonus = { ...d.bonus, building: (d.bonus?.building ?? 0) + t.building }; } recruits.set(k, d); } return d;
}
