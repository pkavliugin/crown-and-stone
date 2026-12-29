import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { D, begin, guard, hero, play, raid, squad } from './saga-bot';
import { army } from './campaign-bot';

const L = ['novice', 'easy', 'normal'] as const;
const home = (w: World) => ({ x: w.castle(0)!.x, z: w.castle(0)!.z + 6 });
it.each(L)('«Два чёрных кота» (%s)', (d) => {
  const w = begin('a-cats', d), m = w.mission!, s = w.map.starts[0]; let i = 0, stay = 0;
  play(w, 35, () => { const t = m.isDone('cats') ? s : m.marks[Math.min(4, i)]; if (i < 5 && m.heroNear(t, 6) && !m.danger(t, 9) && ++stay > 14) { i++; stay = 0; } squad(w, t, { near: 2 }); if (m.isDone('cats')) { w.orderMove(w.units.filter((u) => u.type === 'blackcat'), s.x, s.z); hero(w, 'anton', s); } }); expect(w.over).toBe('win');
}, 200000);
it.each(L)('«Ярмарка до субботы» (%s)', (d) => { const w = begin('a-fair', d); play(w, 40, () => { const c = w.units.find((u) => u.owner === 1 && u.type === 'cart'), h = home(w); if (c && D(c, h) < 45) { for (const u of army(w)) if (!u.target) w.give(u, { t: 'attack', id: c.id }); } else guard(w, h, 10); }); expect(w.over).toBe('win'); }, 300000);
for (const [d, pick] of [['novice', 0], ['easy', 1], ['normal', 2]] as const) it(`«Табачный обоз» (${d}, ответ ${pick})`, () => { const w = begin('a-tobacco', d), m = w.mission!; let i = 1; play(w, 30, () => { const t = i < 5 ? m.marks[i] : m.marks[0]; if (m.lead() && D(m.lead()!, t) < 7) i++; squad(w, t, { near: 2 }); }, pick); expect(w.over).toBe('win'); }, 200000);
it.each(L)('«Вечный понедельник» (%s)', (d) => { const w = begin('a-monday', d); play(w, 40, () => { guard(w, home(w), 10); if (w.tickNo % 200 === 0) { const men = w.units.filter((u) => u.owner === 0 && u.type === 'worker'); for (const t of ['market', 'tavern', 'fountain'] as const) if (!w.buildings.some((b) => b.owner === 0 && b.type === t) && !w.whyNotBuild(0, t) && w.canAfford(0, { wood: 160, stone: 90 })) { const c = w.castle(0)!, s = w.mission!.spot(t, c.x + 9, c.z + 3); if (s) w.place(0, t, s.x, s.z, men.slice(0, 4)); break; } } }); expect(w.over).toBe('win'); }, 300000);
for (const [d, tuesday] of [['novice', false], ['easy', true], ['normal', true], ['normal', false]] as const) it(`«Самая длинная суббота» (${d}, ${tuesday ? 'Вторник' : 'без Вторника'})`, () => { const w = begin('a-saturday', d, { tuesday, 'won:a-tobacco': true }); play(w, 45, () => raid(w, w.castle(1), 34)); expect(w.over).toBe('win'); }, 400000);
