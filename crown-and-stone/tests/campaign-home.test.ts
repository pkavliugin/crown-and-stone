import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { drive, run, start, sum } from './campaign-bot';

const back = (w: World) => {
  const h = w.castle(0)!, D = (b: { x: number; z: number }) => Math.hypot(b.x - h.x, b.z - h.z), open = w.mission!.isDone('fords'), foes = w.buildings.filter((b) => b.owner === 3), t = open ? undefined : foes.filter((b) => b.type === 'tower' && b.x > 40).sort((a, b) => D(a) - D(b))[0], gate = foes.filter((b) => b.type === 'gate').sort((a, b) => D(a) - D(b))[0], count = w.units.find((u) => u.def.name === 'Граф Остромир');
  drive(w, count ? { x: count.x, z: count.z } : t ?? (foes.filter((b) => b.type === 'gate').length > 1 ? gate : w.castle(3) ?? gate), 26, 7);
};
for (const [d, spared, union, truth] of [['novice', false, false, false], ['easy', true, false, true], ['normal', true, true, true], ['normal', false, false, false], ['hard', true, true, false]] as const) it(`«Домой» (${d}, ${[spared, union, truth].map(Number).join('')})`, () => {
  const w = start('home', d, { flags: { spared, union, truth }, war: back }); const log = run(w, 60); sum(w, log); if (d !== 'hard') expect(w.mission!.choice).toBeTruthy(); if (!w.mission!.choice) return; w.mission!.choose(0); expect(w.over).toBe('win'); expect(w.mission!.def.epilogue!(w.mission!.flags)).toContain('монах');
}, 400000);
it('старый дом сам не вернётся', () => { const w = start('home', 'normal', { bot: false }); run(w, 15); expect(w.over).not.toBe('win'); }, 200000);
