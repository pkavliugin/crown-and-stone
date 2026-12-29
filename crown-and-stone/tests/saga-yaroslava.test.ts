import { expect, it } from 'vitest';
import { D, begin, guard, play, raid, squad } from './saga-bot';
import { army } from './campaign-bot';

const L = ['novice', 'easy', 'normal'] as const;
it.each(L)('«Четыре карты» (%s)', (d) => { const w = begin('y-cards', d), m = w.mission!; play(w, 25, () => squad(w, m.marks[m.get('cards')!.have ?? 0] ?? m.lead(), { near: 2 })); expect(w.over).toBe('win'); }, 200000);
it.each(L)('«Дорога солнца» (%s)', (d) => { const w = begin('y-sun', d), m = w.mission!; let i = 1, rest = 0; play(w, 30, () => { const t = m.marks[i < 5 ? i : 0], us = army(w); if (us.some((u) => D(u, t) < 6) && !m.danger(t, 10) && w.units.filter((u) => u.type === 'cart').every((c) => D(c, t) < 12)) { if (++rest > 45) { i = Math.min(5, i + 1); rest = 0; } } squad(w, t, { near: 2 }); }); expect(w.over).toBe('win'); }, 200000);
it.each(L)('«Дорога луны» (%s)', (d) => { const w = begin('y-moon', d), m = w.mission!; play(w, 30, () => { const b = w.buildings.find((q) => /вышка/.test(q.def.name)) ?? w.buildings.find((q) => /Ставка/.test(q.def.name)), g = w.units.find((u) => u.def.name === 'Гонец'); for (const u of army(w)) if (g && u.type === 'cavalry') w.give(u, { t: 'attack', id: g.id }); squad(w, b ?? (m.get('mail') ? m.marks[0] : undefined), { near: 2 }); }); expect(w.over).toBe('win'); }, 200000);
it.each(L)('«Город миражей» (%s)', (d) => { const w = begin('y-mirage', d); play(w, 40, () => raid(w, w.time > 420 ? w.buildings.find((b) => /Шатёр/.test(b.def.name)) : undefined, 24), d === 'normal' ? 1 : 0); expect(w.over).toBe('win'); }, 300000);
for (const [d, mirror] of [['novice', true], ['easy', false], ['normal', true], ['normal', false]] as const) it(`«Рассвет» (${d}, ${mirror ? 'взгляд' : 'осколки'})`, () => { const w = begin('y-dawn', d, { mirror, 'won:y-sun': true }), t = w.buildings.find((b) => /Солнечный/.test(b.def.name))!; play(w, 20, () => guard(w, { x: t.x, z: t.z + 3 }, 7)); expect(w.over).toBe('win'); }, 300000);
