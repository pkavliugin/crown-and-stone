// Ночь и огни: кто как видит в темноте, что светится и как далеко. Числа правятся здесь.
import type { BuildingId, Difficulty } from './defs';

/** Какую часть обзора отнимает глубокая ночь. На лёгких уровнях меньше. */
export const NIGHT_BLUR: Record<Difficulty, number> = { novice: 0.15, easy: 0.25, normal: 0.35, hard: 0.4 };
/** Радиус света от середины здания, в клетках. Поля, стены и памятники не светятся. */
export const GLOW: Partial<Record<BuildingId, number>> = {
  bonfire: 8, castle: 9, townhall: 7, tower: 7, outpost: 7, gate: 5, port: 6, shipyard: 6, church: 5.5, shop: 4, manor: 4.5, tavern: 5.5, academy: 5, market: 5, blacksmith: 5, barracks: 5, camp: 5, archery: 4.5, stables: 4.5, workshop: 4.5, nomads: 4.5, kennel: 4.5, windmill: 4, lumbermill: 4, mine: 4, granary: 3.5, house: 3.5,
};
/** Прибавка за каждый уровень здания и за науку «Фонари». */
export const GLOW_LEVEL = 0.5, /** Прибавка за уровень у костра. */ FIRE_LEVEL = 1.5, LANTERNS = 2.5;
/** Огненная стрела: из каких зданий, как далеко, на сколько клеток и секунд светит, сколько ждать до следующей. */
export const FLARE = { from: ['tower', 'outpost', 'castle'] as BuildingId[], range: 22, /** Клеток в секунду. */ speed: 15, r: 7, time: 18, wait: 40 };
/** Костёр: у огня раны затягиваются (сколько клеток, здоровья в секунду на первом уровне и секунд без боя), а звери к нему не подходят. */
export const WARM = { near: 4.5, hp: 1, rest: 5, fear: 6 };
/** Источник света. Середина берётся у at, поэтому свет идёт вместе с бойцом. */
export interface Lamp { at: { x: number; z: number }; r: number; /** Живой огонь: колышется. */ fire?: boolean }
export interface Flare { x: number; z: number; x0: number; z0: number; r: number; /** Когда долетит и когда погаснет. */ from: number; until: number }
