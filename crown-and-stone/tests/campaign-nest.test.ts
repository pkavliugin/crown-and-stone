import { expect, it } from 'vitest';
import { run, start, sum } from './campaign-bot';

// Компьютерный правитель сам строит транспорты и высаживается.
for (const d of ['novice', 'easy', 'normal', 'hard'] as const) it(`«Гнездо корсаров» (${d})`, () => { const w = start('nest', d); const log = run(w, 60); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); }, 500000);
it('гнездо само не сгорит', () => { const w = start('nest', 'normal', { bot: false }); const log = run(w, 20); sum(w, log); expect(w.over).not.toBe('win'); }, 200000);
