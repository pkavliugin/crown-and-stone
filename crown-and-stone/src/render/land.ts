// Облик края: у каждой карты своя архитектура, свои скалы и свои деревья. Правила игры от него не зависят.
import type { MapInfo } from '../sim/maps';

/** Долина, озёра, перевалы, пески, Срединное море, Архипелаг: облик назван по карте. */
export type LandId = 'valley' | 'lakes' | 'passes' | 'dunes' | 'sea' | 'isles';
export const LANDS: LandId[] = ['valley', 'lakes', 'passes', 'dunes', 'sea', 'isles'];
/** Край, для которого сейчас собираются постройки. Ставится перед сборкой модели. */
export const LAND: { id: LandId } = { id: 'valley' };
export const landOf = (m: Pick<MapInfo, 'id'>): LandId => (LANDS.includes(m.id as LandId) ? (m.id as LandId) : 'valley');

type C3 = [number, number, number];
/** Из чего строят: множители цвета камня, штукатурки и дерева. Рисунок кладки и досок остаётся. */
export const STUFF: Record<LandId, { stone: C3; plaster: C3; wood: C3 }> = {
  valley: { stone: [1, 1, 1], plaster: [1, 1, 1], wood: [1, 1, 1] },
  lakes: { stone: [1.12, 1.02, 0.86], plaster: [0.72, 0.5, 0.31], wood: [1.12, 1.04, 0.9] },
  passes: { stone: [0.5, 0.56, 0.68], plaster: [0.5, 0.52, 0.56], wood: [0.62, 0.52, 0.46] },
  dunes: { stone: [2.0, 1.42, 0.8], plaster: [0.98, 0.84, 0.62], wood: [1.1, 0.95, 0.8] },
  sea: { stone: [2.0, 1.92, 1.74], plaster: [1.08, 1.16, 1.34], wood: [0.95, 0.9, 0.88] },
  isles: { stone: [1.7, 1.55, 1.24], plaster: [0.98, 0.92, 0.8], wood: [1.5, 1.35, 1.1] },
};
