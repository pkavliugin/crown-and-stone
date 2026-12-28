import { expect, it } from 'vitest';
import { hunt, run, start, sum } from './campaign-bot';

for (const d of ['novice', 'easy', 'normal', 'hard'] as const) it(`«Лесное братство» проходится, выбор запоминается (${d})`, () => {
  const w = start('brotherhood', d, { war: hunt }); const log = run(w, 40); expect(w.mission!.choice).toBeTruthy(); expect(w.over).toBeNull(); w.mission!.choose(0); sum(w, log); expect(w.over).toBe('win'); expect(w.mission!.flags.spared).toBe(true); expect(w.mission!.stars).toBeGreaterThan(0);
}, 120000);
