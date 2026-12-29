// Стада свободной игры: мирные животные, на которых охотятся. Сами ни на кого не нападают, при опасности убегают.
import type { UnitId } from './defs';
import type { Biome } from './maps';
import { Rng } from './rng';

export type GameId = 'deer' | 'goat' | 'hare';
export interface Game { many: string; /** Сколько голов в стаде. */ n: number; /** Сколько еды даёт одна туша. */ meat: number; /** Ближе этого стадо пугается. */ shy: number }
export const HERDS: Record<GameId, Game> = {
  deer: { many: 'олени', n: 5, meat: 140, shy: 3.6 },
  goat: { many: 'горные козлы', n: 4, meat: 110, shy: 3.6 },
  hare: { many: 'зайцы', n: 4, meat: 45, shy: 3 },
};
export const isGame = (t: UnitId | string): t is GameId => t in HERDS;
/**
 * Охота крестьян: range откуда бросают дротик, dmg его урон, wait перерыв между бросками, crew сколько человек разделывают тушу,
 * carve во сколько раз это быстрее сбора ягод, load во сколько раз больше обычного мяса берут за раз, limp с какой скоростью уходит раненый, far как далеко стадо отходит от своих мест.
 */
export const HUNT = { range: 5, dmg: 18, wait: 1.7, crew: 3, carve: 1.7, load: 2, limp: 0.5, far: 13, run: 9, graze: 0.9 };

const LOCAL: Record<Biome, GameId[]> = { summer: ['deer', 'hare', 'deer'], autumn: ['deer', 'hare', 'deer'], winter: ['deer', 'goat', 'hare'], desert: ['goat', 'hare', 'goat'] };
export interface Herd { x: number; z: number; type: GameId; n: number }
interface Pt { x: number; z: number }
/** Места стад: по одному недалеко от каждого замка, остальные по всей карте, в стороне от логов и лагерей. */
export function herds(n: number, open: (c: number) => boolean, starts: Pt[], away: Pt[], biome: Biome, seed: number): Herd[] {
  const rng = new Rng(seed ^ 0x4e2d5), out: Pt[] = [], dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
  const clear = (p: Pt) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (!open((p.z + j) * n + p.x + i)) return false; return true; };
  const fits = (p: Pt, gap: number) => p.x > 4 && p.z > 4 && p.x < n - 5 && p.z < n - 5 && clear(p) && away.every((e) => dist(p, e) > 10) && out.every((e) => dist(p, e) > gap);
  for (const s of starts) for (let t = 0; t < 400; t++) { const a = rng.range(0, 6.283), r = rng.range(14, 20 + t * 0.02), p = { x: Math.round(s.x + Math.cos(a) * r), z: Math.round(s.z + Math.sin(a) * r) }; if (fits(p, 8)) { out.push(p); break; } }
  const want = out.length + Math.round(n / 24); for (let t = 0; t < 900 && out.length < want; t++) { const p = { x: rng.int(5, n - 6), z: rng.int(5, n - 6) }; if (starts.every((s) => dist(p, s) > 20) && fits(p, n * 0.14 * (1 - t / 1500))) out.push(p); }
  const L = LOCAL[biome]; return out.map((p, i) => { const type = i < starts.length ? L[0] : L[(i - starts.length + 1) % L.length]; return { x: p.x + 0.5, z: p.z + 0.5, type, n: HERDS[type].n }; });
}
