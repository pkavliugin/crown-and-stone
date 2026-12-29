import { addHeroPoints, loadChamp, saveChamp } from './champs';
import type { Flags, Mission, MissionDef, MissionStart } from './sim/campaign';
import { MISSIONS, SAGAS, missionDef } from './sim/campaign';
import { CHAMP_IDS } from './sim/heroes';
import { Saga, sagaOf } from './sim/sagas';
import { store } from './store';

/** Пройденные миссии и принятые решения. Хранятся в браузере игрока. */
interface Progress { stars: Record<string, number>; flags: Flags }
const KEY = 'cs-campaign';
export function progress(): Progress { try { const p = JSON.parse(store.get(KEY) ?? '{}') as Partial<Progress>; return { stars: p.stars ?? {}, flags: p.flags ?? {} }; } catch { return { stars: {}, flags: {} }; } }
/** Записать победу. @returns сколько очков навыков получил герой: по одному за каждую новую звезду. */
export function saveWin(m: Mission): number {
  const id = m.def.id, p = progress(), was = p.stars[id] ?? 0; p.stars[id] = Math.max(was, m.stars); p.flags = { ...p.flags, ...own(m.flags) }; store.set(KEY, JSON.stringify(p));
  const saga = sagaOf(id); if (!saga) return 0; for (const c of m.w.players[0].champs) saveChamp(c); const n = Math.max(0, m.stars - was); if (saga.hero && n) addHeroPoints(saga.hero, n); return saga.hero ? n : 0;
}
const own = (f: Flags) => Object.fromEntries(Object.entries(f).filter(([k]) => !k.startsWith('won:')));

/** Вся кампания героя пройдена: дорога доведена до последней миссии. */
export const sagaDone = (s: Saga, p = progress()) => !!p.stars[s.missions[s.missions.length - 1].id];
/** Общий финал ждёт, пока четыре героя пройдут свои дороги. */
export const sagaOpen = (s: Saga, p = progress()) => s.id !== 'night' || SAGAS.every((q) => q.id === 'night' || sagaDone(q, p));
/** open: можно играть, shut: ещё рано, other: игрок выбрал соседнюю дорогу (откроется, когда кампания будет пройдена). */
export type Gate = 'open' | 'shut' | 'other';
export function gate(id: string, p = progress()): Gate {
  const s = sagaOf(id), m = missionDef(id); if (!s) { const i = MISSIONS.indexOf(m); return i === 0 || !!p.stars[id] || !!p.stars[MISSIONS[i - 1].id] ? 'open' : 'shut'; }
  if (p.stars[id]) return 'open'; if (!sagaOpen(s, p) || (m.after && !m.after.some((q) => p.stars[q]))) return 'shut'; return m.twin && p.stars[m.twin] && !sagaDone(s, p) ? 'other' : 'open';
}
/** Что играть дальше: на развилке это обе дороги. */
export function ahead(list: MissionDef[], p = progress()): MissionDef[] { const l = list.filter((m) => !p.stars[m.id] && !(m.twin && p.stars[m.twin]) && gate(m.id, p) === 'open'); return l; }
export function missionStart(id: string): MissionStart {
  const p = progress(), m = missionDef(id), i = MISSIONS.indexOf(m), before = m.after ?? (i > 0 ? [MISSIONS[i - 1].id] : []), flags: Flags = { ...p.flags }; for (const k in p.stars) flags['won:' + k] = true;
  return { id, stars: Math.max(0, ...before.map((k) => p.stars[k] ?? 0)), flags, ...(sagaOf(id) ? { champs: Object.fromEntries(CHAMP_IDS.map((c) => [c, loadChamp(c)])) } : {}) };
}
