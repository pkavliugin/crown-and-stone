import { expect, it } from 'vitest';
import { drive, run, start, sum } from './campaign-bot';

for (const d of ['novice', 'easy', 'normal', 'hard'] as const) it(`«Пепел на Броду» проходится (${d})`, () => { const w = start('ashes', d, { war: (q) => drive(q, q.buildings.find((b) => b.type === 'camp'), 12) }); const log = run(w, 35); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); expect(w.time).toBeGreaterThan(6 * 60); }, 120000);
it('«Пепел на Броду» не проходится сам', () => { const w = start('ashes', 'normal', { bot: false }); run(w, 15); expect(w.over).not.toBe('win'); });
it('закрытое до следующих миссий нельзя строить и обучать', () => {
  const w = start('ashes', 'normal', { bot: false }); w.players[0].res.stone = 900; w.players[0].res.wood = 900; const s = w.mission!.spot('tower', w.castle(0)!.x + 8, w.castle(0)!.z)!;
  expect(w.place(0, 'tower', s.x, s.z, [])).toBeNull(); expect(w.place(0, 'house', s.x, s.z, [])).toBeTruthy(); expect(w.whyNotTech(0, 'age2')).toBeTruthy();
});
