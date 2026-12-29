import { expect, it } from 'vitest';
import { D, begin, build, guard, hero, home, improve, play, squad, tour } from './saga-bot';
import { army } from './campaign-bot';

const L = ['novice', 'easy', 'normal'] as const;
it.each(L)('«Большая вода» (%s)', (d) => { const w = begin('v-flood', d), m = w.mission!, go = tour('vlada', 0, 6, true); play(w, 35, () => { if (go.step(w, m.marks.slice(0, 5))) return; const c = w.units.find((u) => u.owner === 0 && u.type === 'cart'); guard(w, c ?? home(w), 8); }); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Травы до мороза» (%s)', (d) => { const w = begin('v-herbs', d), m = w.mission!, go = tour('vlada', 16), s = w.map.starts[0]; play(w, 25, () => { if (m.get('home') || !go.step(w, m.marks.slice(0, 7))) { squad(w, s, { near: 2 }); } }, d === 'easy' ? 1 : 0); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Полковая лекарка» (%s)', (d) => { const w = begin('v-war', d), m = w.mission!; play(w, 30, () => squad(w, m.marks[m.get('hills')!.have ?? 0], { near: 2 })); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Закрытый город» (%s)', (d) => { const w = begin('v-plague', d); play(w, 25, () => { guard(w, home(w), 10); build(w, 'church'); const h = w.mission!.lead()!, b = w.buildings.filter((q) => /белой/.test(q.def.name)).sort((a, q) => D(a, h) - D(q, h))[0]; if (b) hero(w, 'vlada', b, 4); }); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Голодная зима» (%s)', (d) => { const w = begin('v-bread', d); play(w, 45, () => { const c = w.units.find((u) => u.owner === 0 && u.type === 'cart'); if (c) guard(w, { x: c.x, z: c.z }, 5); else guard(w, home(w), 9); if (w.tickNo % 200 === 0) build(w, 'farm', 6); }, d === 'easy' ? 1 : 0); expect(w.over).toBe('win'); }, 400000);
void army; void improve;
