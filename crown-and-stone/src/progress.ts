import type { Flags, MissionStart } from './sim/campaign';
import { MISSIONS } from './sim/campaign';
import { store } from './store';

/** Пройденные миссии и принятые решения. Хранятся в браузере игрока. */
interface Progress { stars: Record<string, number>; flags: Flags }
const KEY = 'cs-campaign';
export function progress(): Progress { try { const p = JSON.parse(store.get(KEY) ?? '{}') as Partial<Progress>; return { stars: p.stars ?? {}, flags: p.flags ?? {} }; } catch { return { stars: {}, flags: {} }; } }
export function saveWin(id: string, stars: number, flags: Flags) { const p = progress(); p.stars[id] = Math.max(p.stars[id] ?? 0, stars); p.flags = { ...p.flags, ...flags }; store.set(KEY, JSON.stringify(p)); }
export function isOpen(i: number) { return i === 0 || (!!MISSIONS[i] && !!progress().stars[MISSIONS[i - 1].id]); }
export function missionStart(i: number): MissionStart { const p = progress(); return { id: MISSIONS[i].id, stars: i ? p.stars[MISSIONS[i - 1].id] ?? 0 : 0, flags: p.flags }; }
