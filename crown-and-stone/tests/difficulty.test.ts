import { expect, it } from 'vitest';
import type { Difficulty } from '../src/sim/defs';
import { World } from '../src/sim/world';

/** Войско врага на заданной минуте и время первого удара по игроку, который ничего не делает. */
function foe(difficulty: Difficulty, min: number) {
  const w = new World({ map: 'valley', seed: 9, opponents: 1, difficulty }); let first = Infinity;
  for (let i = 0; i < min * 1200 && !w.over; i++) { w.tick(); for (const e of w.events) if (e.t === 'attacked') first = Math.min(first, w.time); w.events.length = 0; }
  return { first, army: w.units.filter((u) => u.owner === 1 && u.type !== 'worker').length };
}
it('«Паж» легче «Оруженосца», но враг всё же нападает', () => {
  const a = foe('novice', 12), b = foe('easy', 12); expect(a.army).toBeGreaterThan(0); expect(a.army).toBeLessThan(b.army); expect(b.first).toBeLessThan(720); expect(a.first).toBe(Infinity);
  expect(foe('novice', 16).first).toBeLessThan(960);
}, 120000);
