import type { YPlayer } from '../platform';
import { store } from '../store';

/** Пройденные миссии и развитие героев хранятся ещё и у Яндекса: там игроку отведено 200 КБ. Начатые партии весят мегабайты и остаются в браузере. */
const STARS = 'cs-campaign', CHAMPS = 'cs-champs', KEYS = [STARS, CHAMPS];
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {}), read = (s: unknown): Obj => { try { return obj(JSON.parse(typeof s === 'string' ? s : '{}')); } catch { return {}; } };
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Сложить прогресс с двух устройств так, чтобы ничего не пропало: у миссии остаётся лучший результат, у героя тот вариант, где он вырос сильнее. */
export function merge(key: string, here: unknown, there: unknown): string {
  const a = read(here), b = read(there);
  if (key === STARS) { const stars: Obj = { ...obj(b.stars) }; for (const [k, v] of Object.entries(obj(a.stars))) stars[k] = Math.max(num(stars[k]), num(v)); return JSON.stringify({ stars, flags: { ...obj(b.flags), ...obj(a.flags) } }); }
  const out: Obj = { ...b }, grown = (c: unknown) => num(obj(c).xp) + num(obj(c).bonus) * 1000; for (const [k, v] of Object.entries(a)) if (!(k in out) || grown(v) >= grown(out[k])) out[k] = v; return JSON.stringify(out);
}

/** Забрать прогресс из облака, сложить с тем, что в браузере, и дальше отправлять туда каждое изменение. */
export async function sync(p: YPlayer) {
  const far = await p.getData(KEYS); let old = false;
  for (const k of KEYS) { const here = store.get(k); if (here === null && far[k] === undefined) continue; const sum = merge(k, here, far[k]); if (sum !== here) store.set(k, sum); if (sum !== far[k]) old = true; }
  let t = 0; const send = () => { t = 0; const d: Obj = {}; for (const k of KEYS) { const v = store.get(k); if (v !== null) d[k] = v; } void p.setData(d, true).catch((e) => console.warn(e)); };
  store.watch = (k) => { if (KEYS.includes(k) && !t) t = window.setTimeout(send, 300); }; if (old) send();
}
