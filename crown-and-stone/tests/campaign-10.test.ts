import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { post, run, start, sum } from './campaign-bot';

const temple = (w: World) => post(w, { x: w.map.starts[2].x + 5, z: w.map.starts[2].z + 1 }, 20);
for (const [d, spared, union] of [['novice', false, false], ['easy', true, false], ['normal', true, true], ['normal', false, false], ['hard', true, true]] as const) it(`«Корона и Камень» (${d}, ${spared ? 'пощада' : 'казнь'}, ${union ? 'союз' : 'отказ'})`, () => { const w = start('crown', d, { spared, union, war: temple }); const log = run(w, 60); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); }, 300000);
it('замок Остромира тоже приносит победу', () => { const w = start('crown', 'normal', { bot: false }); run(w, 0.1); w.removeBuilding(w.castle(3)!); run(w, 0.1); expect(w.over).toBe('win'); });
it('храм сам себя не удержит', () => { const w = start('crown', 'normal', { bot: false }); run(w, 25); expect(w.over).not.toBe('win'); }, 200000);
