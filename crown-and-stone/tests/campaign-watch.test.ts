import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { army, raise, run, start, sum } from './campaign-bot';

/** Днём ставить костры и чинить дома, ночью встречать факелы. */
const guard = (w: World) => {
  const homes = w.buildings.filter((b) => b.owner === 0 && b.type === 'house' && Math.hypot(b.x - w.castle(0)!.x, b.z - w.castle(0)!.z) > 14); for (const [x, z] of [[36, 27], [43, 53], [40, 92]]) { const h = homes.filter((b) => Math.hypot(b.x - x, b.z - z) < 13); if (h.length) raise(w, 'bonfire', { x: h.reduce((s, b) => s + b.x, 0) / h.length, z: h.reduce((s, b) => s + b.z, 0) / h.length }, 7); }
  const foes = w.units.filter((u) => w.hostile(0, u.owner)); for (const u of army(w)) if (!u.target) { const e = foes.sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0]; if (e && (!u.order || w.tickNo % 100 < 20)) w.orderMove([u], e.x, e.z, true); else if (!e && !u.order && homes.length) { const h = homes[u.id % homes.length]; if (Math.hypot(h.x - u.x, h.z - u.z) > 9) w.orderMove([u], h.x + 3, h.z + 3, true); } }
};
for (const d of ['novice', 'easy', 'normal', 'hard'] as const) it(`«Ночной дозор» (${d})`, () => { const w = start('watch', d, { war: guard }); const log = run(w, 30); sum(w, log); expect(w.over).toBe('win'); }, 200000);
it('без защиты хутора сгорят', () => { const w = start('watch', 'normal', { bot: false }); run(w, 0.1); for (const u of army(w)) w.leave(u); const log = run(w, 30); sum(w, log); expect(w.over).toBe('lose'); }, 200000);
