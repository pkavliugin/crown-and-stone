import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { post, run, start, sum } from './campaign-bot';

const oasis = (w: World) => post(w, { x: w.n / 2, z: w.n / 2 - 13 }, 12);
/** Сделать выбор и доиграть. */
const play = (w: World, i: number, min: number) => { run(w, 1); expect(w.mission!.choice).toBeTruthy(); w.mission!.choose(i); return run(w, min); };
// На «Паже» отказ от союза занимает у компьютерного игрока от 35 до 52 минут в зависимости от случая (десять проб, все выиграны), поэтому запас до 60.
for (const d of ['novice', 'easy', 'normal', 'hard'] as const) for (const i of [0, 1]) it(`«Жажда» (${d}, ${i ? 'отказ' : 'союз'})`, () => { const w = start('thirst', d, { war: oasis }); const log = play(w, i, 60); sum(w, log); expect(w.mission!.flags.union).toBe(!i); if (d !== 'hard') expect(w.over).toBe('win'); }, 200000);
it('союзники не воюют друг с другом', () => { const w = start('thirst', 'normal', { bot: false }); play(w, 0, 0); expect(w.hostile(0, 2)).toBe(false); expect(w.hostile(1, 2)).toBe(true); expect(w.players[0].res.gold).toBeLessThan(300); });
it('оазис не достаётся тому, кто ничего не делает', () => { const w = start('thirst', 'normal', { bot: false }); play(w, 1, 25); expect(w.over).not.toBe('win'); }, 200000);
