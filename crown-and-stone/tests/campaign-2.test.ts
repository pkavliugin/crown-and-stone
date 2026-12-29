import type { World } from '../src/sim/world';
import { expect, it } from 'vitest';
import { drive, run, start, sum } from './campaign-bot';

/** Логова по очереди, потом сам атаман. */
const war = (w: World) => { const h = w.castle(0)!, D = (b: { x: number; z: number }) => Math.hypot(b.x - h.x, b.z - h.z), den = w.buildings.filter((b) => b.type === 'camp').sort((a, b) => D(a) - D(b))[0], z = w.units.find((u) => u.def.name === 'Атаман Ждан'); drive(w, den ?? (z && { x: z.x, z: z.z }), 14); };
for (const d of ['novice', 'easy', 'normal', 'hard'] as const) it(`«Лесное братство» проходится, выбор запоминается (${d})`, () => {
  const w = start('brotherhood', d, { war: war }); const log = run(w, 40); expect(w.mission!.choice).toBeTruthy(); expect(w.over).toBeNull(); w.mission!.choose(0); sum(w, log); expect(w.over).toBe('win'); expect(w.mission!.flags.spared).toBe(true); expect(w.mission!.stars).toBeGreaterThan(0);
}, 120000);
