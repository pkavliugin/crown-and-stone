import { expect, it } from 'vitest';
import { drive, run, start, sum } from './campaign-bot';

for (const d of ['novice', 'easy', 'normal', 'hard'] as const) it(`«Три брода» (${d})`, () => { const w = start('fords', d, { spared: true, war: (q) => drive(q, q.mission!.get('camp') && q.buildings.find((b) => b.owner === 1), 22) }); const log = run(w, 45); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); }, 240000);
it('«Три брода» нельзя пройти, ничего не делая', () => { const w = start('fords', 'normal', { bot: false }); const log = run(w, 25); sum(w, log); expect(w.over).toBe('lose'); }, 240000);
it('пощада и казнь меняют третью миссию', () => { const a = start('fords', 'normal', { spared: false, bot: false }), b = start('fords', 'normal', { spared: true, bot: false }); expect(a.players[0].res.gold - b.players[0].res.gold).toBe(300); });
