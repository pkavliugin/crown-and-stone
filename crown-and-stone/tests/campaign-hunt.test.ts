import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { drive, run, start, sum } from './campaign-bot';

const chase = (w: World) => { const h = w.castle(0)!, D = (b: { x: number; z: number }) => Math.hypot(b.x - h.x, b.z - h.z), den = w.buildings.filter((b) => b.type === 'camp').sort((a, b) => D(a) - D(b))[0], z = w.units.find((u) => u.def.name === 'Барон Рогволд'); drive(w, den ?? (z && { x: z.x, z: z.z }), 18); };
for (const [d, union, pick] of [['novice', false, 0], ['easy', true, 1], ['normal', false, 0], ['normal', true, 1], ['hard', true, 0]] as const) it(`«Охота на барона» (${d}, ${union ? 'союз' : 'без союза'})`, () => {
  const w = start('hunt', d, { union, war: chase }); const log = run(w, 60); sum(w, log); if (d !== 'hard') expect(w.mission!.choice).toBeTruthy(); if (!w.mission!.choice) return; w.mission!.choose(pick); expect(w.over).toBe('win'); expect(w.mission!.flags.truth).toBe(!pick);
}, 400000);
it('правда о графе и казна барона меняют исход', () => { const a = start('exodus', 'normal', { bot: false, flags: { truth: true } }), b = start('exodus', 'normal', { bot: false, flags: { truth: false } }); expect(a.units.filter((u) => u.type === 'swordsman').length).toBe(4); expect(b.players[0].res.gold - a.players[0].res.gold).toBe(500); });
