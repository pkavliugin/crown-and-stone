import { ChampId, ChampState, readChamp } from './sim/heroes';
import { store } from './store';

/** Развитие героев между миссиями кампании. Хранится в браузере игрока. */
const KEY = 'cs-champs';
function all(): Record<string, unknown> { try { const v = JSON.parse(store.get(KEY) ?? '{}') as unknown; return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}; } catch { return {}; } }
export function loadChamp(id: ChampId): ChampState { return readChamp(id, all()[id]); }
export function saveChamp(s: ChampState) { store.set(KEY, JSON.stringify({ ...all(), [s.id]: { id: s.id, xp: s.xp, bonus: s.bonus, skills: s.skills } })); }
/** Подарить герою очки навыков, например за звёзды миссии. */
export function addHeroPoints(id: ChampId, n: number): ChampState { const s = loadChamp(id); s.bonus += n; saveChamp(s); return s; }
