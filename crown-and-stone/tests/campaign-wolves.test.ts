import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { army, drive, raise, run, start, sum } from './campaign-bot';

/** Дойти до зимовья, зажечь костёр, вернуться; ночью беречь замок. */
const keeper = (w: World) => {
  const cold = w.buildings.filter((b) => b.owner === 7 && b.type === 'house' && !w.buildings.some((f) => f.owner === 0 && f.type === 'bonfire' && f.done && Math.hypot(f.x - b.x, f.z - b.z) < 10)), h = w.castle(0)!, D = (b: { x: number; z: number }) => Math.hypot(b.x - h.x, b.z - h.z), t = cold.sort((a, b) => D(a) - D(b))[0], boss = w.units.find((u) => u.def.name === 'Белый вожак');
  if (t && !boss) { const p = { x: t.x + 2, z: t.z + 5 }; if (army(w).filter((u) => Math.hypot(u.x - p.x, u.z - p.z) < 10).length > 4 && !w.units.some((u) => w.hostile(0, u.owner) && Math.hypot(u.x - p.x, u.z - p.z) < 10)) raise(w, 'bonfire', p, 6); drive(w, p, 12); } else drive(w, undefined, 99);
};
for (const d of ['novice', 'easy', 'normal', 'hard'] as const) it(`«Волчья зима» (${d})`, () => { const w = start('wolves', d, { spared: true, war: keeper }); const log = run(w, 40); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); }, 400000);
it('без огня зиму не пережить', () => { const w = start('wolves', 'normal', { bot: false }); run(w, 20); expect(w.over).not.toBe('win'); }, 200000);
