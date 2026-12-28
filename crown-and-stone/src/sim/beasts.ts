// Дикие звери свободной игры: где живут, когда нападают и как их приручить. Здоровье и урон лежат в defs.ts, как у всех юнитов.
import type { Difficulty, Res, UnitId } from './defs';
import type { Biome } from './maps';
import { Rng } from './rng';

export type BeastId = 'cat' | 'wolf' | 'boar' | 'wolverine' | 'bear' | 'buffalo';
export interface Beast {
  /** Как зовут стаю в сообщении «Замечены …». */ many: string;
  /** Ближе этого зверь нападает сам. */ aggro: number;
  /** Сколько зверей в логове. */ pack: number;
  /** Сколько секунд укротитель приручает одного. */ tame: number;
  /** Еда, которую получает охотник. */ meat: number;
  /** Что зверь приносит раз в 10 секунд, если живёт на зверином дворе. */ keep: { res: Res; n: number; how: string };
}
export const BEASTS: Record<BeastId, Beast> = {
  cat: { many: 'дикие коты', aggro: 4, pack: 2, tame: 4, meat: 25, keep: { res: 'food', n: 3, how: 'ловит мышей' } },
  wolf: { many: 'волки', aggro: 6, pack: 3, tame: 5, meat: 35, keep: { res: 'food', n: 4, how: 'гонит дичь' } },
  boar: { many: 'кабаны', aggro: 4, pack: 2, tame: 5, meat: 70, keep: { res: 'gold', n: 3, how: 'ищет трюфели' } },
  wolverine: { many: 'росомаха', aggro: 5, pack: 1, tame: 6, meat: 40, keep: { res: 'gold', n: 3, how: 'добывает пушнину' } },
  bear: { many: 'медведь', aggro: 5, pack: 1, tame: 8, meat: 120, keep: { res: 'food', n: 7, how: 'находит мёд и ягоды' } },
  buffalo: { many: 'буйволы', aggro: 2.6, pack: 2, tame: 7, meat: 140, keep: { res: 'food', n: 9, how: 'даёт молоко' } },
};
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
  summer: ['cat', 'boar', 'wolf', 'wolf', 'buffalo', 'wolverine', 'bear'],
  autumn: ['cat', 'boar', 'wolf', 'buffalo', 'wolverine', 'wolf', 'bear'],
  winter: ['cat', 'wolf', 'boar', 'wolverine', 'wolf', 'buffalo', 'bear'],
  desert: ['cat', 'boar', 'wolf', 'buffalo', 'cat', 'wolverine', 'bear'],
};
export interface Den { x: number; z: number; type: BeastId; n: number }
interface Pt { x: number; z: number }
/** Логова: до каждого можно дойти от первого старта, все вдали от замков, лагерей, мест находок и друг от друга. */
export function dens(n: number, open: (c: number) => boolean, starts: Pt[], away: Pt[], biome: Biome, level: Difficulty, seed: number): Den[] {
  const rng = new Rng(seed ^ 0xbea57), S = starts[0], seen = new Uint8Array(n * n), q = [S.z * n + S.x + 4], want = Math.round(n / 15), out: Pt[] = []; seen[q[0]] = 1;
  while (q.length) { const c = q.pop()!; for (const d of [1, -1, n, -n]) { const e = c + d; if (e >= 0 && e < n * n && !seen[e] && open(e)) { seen[e] = 1; q.push(e); } } }
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z), safe = level === 'novice' ? 29 : 25;
  for (let soft = 0; soft < 4 && out.length < want; soft++) for (let t = 0; t < 500 && out.length < want; t++) {
    const p = { x: rng.int(5, n - 6), z: rng.int(5, n - 6) }, k = 1 - soft * 0.13; if (starts.some((s) => dist(p, s) < safe) || away.some((e) => dist(p, e) < 12 * k) || out.some((e) => dist(p, e) < n * 0.17 * k)) continue;
    let ok = true; for (let j = -1; ok && j <= 1; j++) for (let i = -1; i <= 1; i++) if (!seen[(p.z + j) * n + p.x + i]) { ok = false; break; } if (ok) out.push(p);
  }
  const L = LOCAL[biome]; out.sort((a, b) => dist(a, S) - dist(b, S));
  return out.map((p, i) => { const type = L[Math.min(L.length - 1, Math.floor((i * L.length) / Math.max(L.length, out.length)))], k = BEASTS[type].pack; return { x: p.x + 0.5, z: p.z + 0.5, type, n: level === 'novice' ? Math.max(1, k - 1) : k }; });
}
