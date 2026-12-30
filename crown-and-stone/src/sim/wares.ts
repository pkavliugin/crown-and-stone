// Изделия мирной игры: что делают мастерские, из чего, кто это любит, ярмарки и путешествия. Числа правятся здесь.
import type { BuildingId, Cost, Res } from './defs';

export type Ware = 'sweets' | 'furniture' | 'pots' | 'cloth' | 'ham' | 'cider' | 'jewels';
export const WARES: Record<Ware, { name: string; /** Чего; что. */ of: string; what: string; /** Сколько золота даёт город за одну штуку. */ price: number; from: BuildingId }> = {
  sweets: { name: 'Пряники', of: 'пряников', what: 'пряники', price: 6, from: 'gingerbread' },
  furniture: { name: 'Мебель', of: 'мебели', what: 'мебель', price: 7, from: 'joiner' },
  pots: { name: 'Посуда', of: 'посуды', what: 'посуду', price: 7, from: 'pottery' },
  cloth: { name: 'Сукно', of: 'сукна', what: 'сукно', price: 8, from: 'weavery' },
  ham: { name: 'Окорока', of: 'окороков', what: 'окорока', price: 10, from: 'smokehouse' },
  cider: { name: 'Сидр', of: 'сидра', what: 'сидр', price: 7, from: 'cidery' },
  jewels: { name: 'Украшения', of: 'украшений', what: 'украшения', price: 20, from: 'jeweller' },
};
export const WARE_IDS = Object.keys(WARES) as Ware[];

export interface Recipe {
  ware: Ware; /** Сырьё на одну штуку. */ use: Cost;
  /** Соседи, от которых мастерская работает быстрее: прибавка за каждого и сколько их идёт в счёт. must: без соседа работы нет. */
  near: { from: BuildingId; word: string; per: number; max: number; must?: boolean };
}
export const RECIPES: Partial<Record<BuildingId, Recipe>> = {
  gingerbread: { ware: 'sweets', use: { food: 3 }, near: { from: 'windmill', word: 'мельница', per: 0.25, max: 1 } },
  joiner: { ware: 'furniture', use: { wood: 4 }, near: { from: 'lumbermill', word: 'лесопилка', per: 0.25, max: 1 } },
  pottery: { ware: 'pots', use: { stone: 3 }, near: { from: 'mine', word: 'рудник', per: 0.25, max: 1 } },
  weavery: { ware: 'cloth', use: {}, near: { from: 'sheepfold', word: 'овчарня', per: 0.5, max: 3, must: true } },
  smokehouse: { ware: 'ham', use: { food: 3 }, near: { from: 'pigsty', word: 'свиноферма', per: 0.5, max: 3, must: true } },
  cidery: { ware: 'cider', use: {}, near: { from: 'orchard', word: 'сад', per: 0.5, max: 3, must: true } },
  jeweller: { ware: 'jewels', use: { gold: 6, stone: 2 }, near: { from: 'guestyard', word: 'гостиный двор', per: 0.25, max: 1 } },
};
/** За сколько секунд мастерская делает batch штук, где ищет соседей, сколько сырья не трогает и сколько изделий вмещает склад. */
export const CRAFTING = { time: 20, batch: 5, range: 12, keep: 60, room: 60, more: 40 };
/** Жители сами покупают изделия раз в every секунд: по одной штуке на homes домов, за долю цены. За каждый вид настроение растёт на joy. */
export const LOCALS = { every: 20, homes: 5, pay: 0.6, joy: 2 };
/** Рынок берёт изделия сразу и любые, но платит меньше вольных городов: караванам и дружбе есть ради чего ездить. */
export const STALL = { pay: 0.7 };
/** Сколько изделий караван берёт вдобавок к товару и насколько лучше платят за просьбу. */
export const CRATE = { load: 20, ask: 1.4 };
/** Ярмарка: нужно kinds видов изделий по n штук. Продают их за premium цены. */
export const FEAST = { kinds: 3, n: 10, cost: { food: 100 } as Cost, time: 60, wait: 240, premium: 1.5, mood: 15, bond: 4, pay: 10 };

/** Диковины из дальних стран. Каждая остаётся с вами навсегда. */
export interface Boon { /** Настроение, пункты. */ mood?: number; /** Доли: скорость караванов, мастерских, сбора еды, цена изделий, рост отношений. */ pace?: number; craft?: number; field?: number; price?: number; bond?: number }
export const CURIOS: { name: string; tale: string; gain: string; add: Boon }[] = [
  { name: 'Заморские семена', tale: 'Пшеница высотой с крестьянина.', gain: 'еда добывается на 5% быстрее', add: { field: 0.05 } },
  { name: 'Белый павлин', tale: 'Гуляет по улицам и ни на кого не смотрит.', gain: 'настроение +4', add: { mood: 4 } },
  { name: 'Карта ветров', tale: 'На ней отмечены все удобные дороги.', gain: 'караваны ходят на 10% быстрее', add: { pace: 0.1 } },
  { name: 'Синяя краска', tale: 'Такого цвета здесь ещё не видели.', gain: 'изделия продаются на 10% дороже', add: { price: 0.1 } },
  { name: 'Механическая птица', tale: 'Поёт на рассвете и помогает мастерам не проспать.', gain: 'мастерские работают на 10% быстрее', add: { craft: 0.1 } },
  { name: 'Книга ста обычаев', tale: 'Теперь ваши послы знают, как где здороваются.', gain: 'отношения растут на 15% быстрее', add: { bond: 0.15 } },
];
export type TripKind = 'goods' | 'curio';
/** Путешествия из посольского двора: цена, срок и добыча. Каждая следующая диковина дороже. */
export const TRIP = { time: 100, goods: { food: 100, gold: 60 } as Cost, gold: [160, 260], wares: 15, curio: { food: 150, gold: 120 } as Cost, more: 80 };

const list = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} и ${l[l.length - 1]}`);
const OF: Record<Res, string> = { wood: 'дерева', food: 'еды', stone: 'камня', gold: 'золота' };
/** «3 еды», «6 золота и 2 камня»; пустая строка, если сырьё не нужно. */
export const useText = (r: Recipe, k = 1) => list((Object.entries(r.use) as [Res, number][]).map(([q, n]) => `${n * k} ${OF[q]}`));
