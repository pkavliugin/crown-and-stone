// Дикие звери свободной игры: где живут, когда нападают и как их приручить. Здоровье и урон лежат в defs.ts, как у всех юнитов.
import type { Difficulty, Res, UnitId } from './defs';
import type { Biome } from './maps';
import { Rng } from './rng';

export type BeastId = 'cat' | 'fox' | 'wolf' | 'boar' | 'wolverine' | 'bear' | 'buffalo';
export interface Beast {
  /** Как зовут стаю в сообщении «Замечены …». */ many: string;
  /** Ближе этого зверь нападает сам. */ aggro: number;
  /** Сколько зверей в логове. */ pack: number;
  /** Сколько секунд укротитель приручает одного. */ tame: number;
  /** Еда, которую получает охотник. */ meat: number;
  /** Что зверь приносит раз в 10 секунд, если живёт на зверином дворе. */ keep: { res: Res; n: number; how: string };
  /** Сильная сторона, которая появляется после приручения. */ gift: { name: string; text: string };
}
export const BEASTS: Record<BeastId, Beast> = {
  cat: { many: 'дикие коты', aggro: 4, pack: 2, tame: 4, meat: 25, keep: { res: 'food', n: 3, how: 'ловит мышей' }, gift: { name: 'Невидимка', text: 'крадётся мимо врагов и зверей, башни его не замечают. Видит дальше всех и сам разведывает карту.' } },
  fox: { many: 'лисы', aggro: 3.2, pack: 2, tame: 4, meat: 20, keep: { res: 'food', n: 3, how: 'ловит куропаток' }, gift: { name: 'Нюх', text: 'чует сквозь туман сундуки, находки и лагеря разбойников. Быстрая и осторожная: замечают её только вблизи. Сама разведывает карту.' } },
  wolf: { many: 'волки', aggro: 6, pack: 3, tame: 5, meat: 35, keep: { res: 'food', n: 4, how: 'гонит дичь' }, gift: { name: 'Стая', text: '+2 к урону за каждого вашего волка рядом, до +6.' } },
  boar: { many: 'кабаны', aggro: 4, pack: 2, tame: 5, meat: 70, keep: { res: 'gold', n: 3, how: 'ищет трюфели' }, gift: { name: 'Натиск', text: 'первый удар с разбега сильнее на 20 и сбивает с ног.' } },
  wolverine: { many: 'росомаха', aggro: 5, pack: 1, tame: 6, meat: 40, keep: { res: 'gold', n: 3, how: 'добывает пушнину' }, gift: { name: 'Ярость', text: 'раненная до половины, бьёт сильнее на 10.' } },
  bear: { many: 'медведь', aggro: 5, pack: 1, tame: 8, meat: 120, keep: { res: 'food', n: 7, how: 'находит мёд и ягоды' }, gift: { name: 'Размах', text: 'удар задевает всех врагов вокруг цели.' } },
  buffalo: { many: 'буйволы', aggro: 2.6, pack: 2, tame: 7, meat: 140, keep: { res: 'food', n: 9, how: 'даёт молоко' }, gift: { name: 'Таран', text: 'ломает здания и стены почти как катапульта.' } },
};
/** Числа сильных сторон: радиусы в клетках, прибавки к урону. */
export const GIFT = { sneak: 2.2, wary: 4.5, scent: 24, pack: { r: 6, atk: 2, max: 3 }, rush: { atk: 20, run: 0.6, stun: 1.2 }, rage: { below: 0.5, atk: 10 }, sweep: { r: 1.5, part: 0.6 } };
/** Разведчики сами в драку не лезут и умеют обходить неизведанное. */
export const isScout = (t: UnitId | string) => t === 'cat' || t === 'fox';
export const isBeast = (t: UnitId | string): t is BeastId => t in BEASTS;

/**
 * Приручение: near с какого расстояния, calm на каком расстоянии укротитель усмиряет всё логово,
 * weak до какой доли здоровья ослабить зверя, если укротителя нет, slow во сколько раз воины медленнее укротителя.
 */
export const TAME = { near: 2.4, calm: 9, weak: 0.5, slow: 0.6, heal: 0.7 };
/** Дальше этого от логова звери не гонятся; раненые возвращаются и зализывают раны. */
export const LEASH = 10;
/** Звериный двор лечит приручённых зверей на этом расстоянии. */
export const YARD = { range: 9, heal: 3, every: 10 };
/** Во сколько раз слабее бьют дикие звери. */
export const WILD_ATK: Record<Difficulty, number> = { novice: 0.6, easy: 0.75, normal: 0.9, hard: 1 };

/** Кто живёт в этих краях: от ближних к игроку логов к дальним, от слабых зверей к сильным. */
const LOCAL: Record<Biome, BeastId[]> = {
  summer: ['cat', 'fox', 'boar', 'wolf', 'buffalo', 'wolverine', 'bear'],
  autumn: ['fox', 'cat', 'boar', 'wolf', 'buffalo', 'wolverine', 'bear'],
  winter: ['fox', 'cat', 'wolf', 'boar', 'wolverine', 'buffalo', 'bear'],
  desert: ['cat', 'fox', 'boar', 'wolf', 'buffalo', 'wolverine', 'bear'],
};
export interface Den { x: number; z: number; type: BeastId; n: number }
interface Pt { x: number; z: number }
/** Логова: до каждого можно дойти от первого старта, все вдали от замков, лагерей, мест находок и друг от друга. */
export function dens(n: number, open: (c: number) => boolean, starts: Pt[], away: Pt[], biome: Biome, level: Difficulty, seed: number, over = false): Den[] {
  const rng = new Rng(seed ^ 0xbea57), S = starts[0], seen = new Uint8Array(n * n), q = [S.z * n + S.x + 4], want = Math.round(n / 15), out: Pt[] = []; seen[q[0]] = 1;
  if (over) for (let c = 0; c < n * n; c++) if (open(c)) seen[c] = 1; while (q.length) { const c = q.pop()!; for (const d of [1, -1, n, -n]) { const e = c + d; if (e >= 0 && e < n * n && !seen[e] && open(e)) { seen[e] = 1; q.push(e); } } }
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z), safe = level === 'novice' ? 29 : 25;
  for (let soft = 0; soft < (over ? 7 : 4) && out.length < want; soft++) for (let t = 0; t < 500 && out.length < want; t++) {
    const p = { x: rng.int(5, n - 6), z: rng.int(5, n - 6) }, k = 1 - soft * 0.13; if (starts.some((s) => dist(p, s) < safe) || away.some((e) => dist(p, e) < 12 * k) || out.some((e) => dist(p, e) < n * 0.17 * k)) continue;
    let ok = true; for (let j = -1; ok && j <= 1; j++) for (let i = -1; i <= 1; i++) if (!seen[(p.z + j) * n + p.x + i]) { ok = false; break; } if (ok) out.push(p);
  }
  const L = LOCAL[biome]; out.sort((a, b) => dist(a, S) - dist(b, S));
  return out.map((p, i) => { const type = L[Math.min(L.length - 1, Math.floor((i * L.length) / Math.max(L.length, out.length)))], k = BEASTS[type].pack; return { x: p.x + 0.5, z: p.z + 0.5, type, n: level === 'novice' ? Math.max(1, k - 1) : k }; });
}
