// Общее для всех кампаний: что открыто игроку и мелкие помощники сценариев.
import type { UnitId } from './defs';
import { BUILDINGS, CRAFTS, TECHS, UNITS } from './defs';

export const BASE = ['castle', 'house', 'lumbermill', 'mine', 'windmill', 'farm', 'barracks', 'worker', 'spearman'];
export const HUNT = [...BASE, 'archery', 'archer', 'saws', 'picks', 'plough'];
export const WAR = [...HUNT, 'tower', 'wall', 'gate'];
export const TOWN = [...WAR, 'age2', 'swordsman', 'stables', 'cavalry', 'blacksmith', 'blades1', 'armor1', 'arrows1', 'masonry', ...CRAFTS, 'upgrade', 'patch', 'orchard', 'pigsty', 'road', 'park', 'well', 'shop', 'manor'];
export const TRADE = [...TOWN, 'market', 'sheepfold', 'port', 'fishboat', 'tradeship'];
export const SANDS = [...TRADE, 'church', 'tavern', 'nomads', 'horsearcher', 'granary', 'outpost'];
export const REALM = [...Object.keys(BUILDINGS), ...Object.keys(UNITS), ...Object.keys(TECHS), 'upgrade', 'tax', 'road'];
export const many = (id: UnitId, k: number): UnitId[] => Array(Math.max(0, Math.round(k))).fill(id);
