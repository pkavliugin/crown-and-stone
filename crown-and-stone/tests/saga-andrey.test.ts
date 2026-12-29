import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { begin, guard, play, raid, squad } from './saga-bot';

const L = ['novice', 'easy', 'normal'] as const;
const home = (w: World) => ({ x: w.castle(0)!.x, z: w.castle(0)!.z + 6 });
/** Поставить здание у замка, если его ещё нет. */
const need = (w: World, t: 'column' | 'tower', n: number, at?: { x: number; z: number }) => { if (w.tickNo % 200) return; const have = w.buildings.filter((b) => b.owner === 0 && b.type === t).length; if (have >= n || w.whyNotBuild(0, t)) return; const p = at ?? home(w), s = w.mission!.spot(t, p.x, p.z); if (s) w.place(0, t, s.x, s.z, w.units.filter((u) => u.owner === 0 && u.type === 'worker').slice(0, 4)); };
const better = (w: World) => { if (w.tickNo % 200) return; const b = w.buildings.find((q) => q.owner === 0 && q.done && q.lvl < 2 && !q.up && !['wall', 'gate', 'farm'].includes(q.type) && !w.whyNotUpgrade(q)); if (b) w.upgrade(b); };
it.each(L)('«Мастерская на пепелище» (%s)', (d) => { const w = begin('r-forge', d); play(w, 40, () => { guard(w, home(w), 10); better(w); }); expect(w.over).toBe('win'); }, 200000);
it.each(L)('«Башенные часы» (%s)', (d) => { const w = begin('r-clock', d); const c = w.buildings.find((b) => /часы/.test(b.def.name))!; play(w, 40, () => guard(w, { x: c.x, z: c.z + 3 }, 7)); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Где Торт?» (%s)', (d) => { const w = begin('r-tort', d), m = w.mission!; play(w, 30, () => { const n = m.get('trail')!.have ?? 0; squad(w, m.marks[n], { near: 2 }); }); expect(w.over).toBe('win'); }, 200000);
it.each(L)('«Стена за одну ночь» (%s)', (d) => { const w = begin('r-wall', d); play(w, 30, () => { guard(w, home(w), 10); need(w, 'tower', 5); }, d === 'normal' ? 1 : 0); expect(w.over).toBe('win'); }, 300000);
for (const [d, wedge] of [['novice', false], ['easy', true], ['normal', true], ['normal', false]] as const) it(`«Спор мастеров» (${d}, ${wedge ? 'Клин' : 'без Клина'})`, () => { const w = begin('r-contest', d, { wedge, 'won:r-tort': true }); play(w, 45, () => { raid(w, w.buildings.find((b) => /Каменоломня/.test(b.def.name)), 26); better(w); need(w, 'column', 1); }); expect(w.over).toBe('win'); }, 400000);
