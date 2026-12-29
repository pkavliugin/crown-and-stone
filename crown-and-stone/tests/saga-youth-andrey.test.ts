import { expect, it } from 'vitest';
import { D, begin, build, guard, hero, home, improve, play, squad, tour } from './saga-bot';
import { army } from './campaign-bot';

const L = ['novice', 'easy', 'normal'] as const;
const JOB: [RegExp, Parameters<typeof build>[1]][] = [[/дом/, 'house'], [/лесопил/, 'lumbermill'], [/поле/, 'farm'], [/мельниц/, 'windmill'], [/рудник/, 'mine'], [/казарм/, 'barracks'], [/стрельбищ/, 'archery']];
it.each(L)('«Первый гвоздь» (%s)', (d) => { const w = begin('r-nail', d), m = w.mission!; play(w, 30, () => { guard(w, home(w), 9); const g = m.get('job')!, t = JOB.find(([r]) => r.test(g.text))?.[1]; if (g.state === 'open' && t && !w.buildings.some((b) => b.owner === 0 && b.type === t && !b.done)) build(w, t, 99); }); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Мост через ущелье» (%s)', (d) => { const w = begin('r-bridge', d), m = w.mission!; let i = 0; play(w, 30, () => { const c = w.units.find((u) => u.owner === 0 && u.def.name === 'Воз с брёвнами'), gap = m.marks[0], n = m.get('span')!.have ?? 0; if (n < 4 && i <= n && !c) { const t = m.marks[i + 1]; squad(w, t, { near: 2 }); return; } if (c && i <= n) i = n + 1; guard(w, c ?? gap, 5); if (!m.danger(gap, 9)) hero(w, 'andrey', gap, 4); }); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Город на семи ветрах» (%s)', (d) => { const w = begin('r-winds', d), m = w.mission!; play(w, 45, () => { guard(w, home(w), 10); if (w.tickNo % 200) return; if (!m.isDone('homes')) build(w, 'house', 8); else { build(w, 'market'); build(w, 'church'); improve(w); } }); expect(w.over).toBe('win'); }, 400000);
it.each(L)('«Осадный обоз» (%s)', (d) => { const w = begin('r-forts', d), m = w.mission!; play(w, 30, () => squad(w, m.marks[m.get('forts')!.have ?? 0], { near: 2 }), d === 'normal' ? 1 : 0); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Щенок в метели» (%s)', (d) => { const w = begin('r-snow', d), m = w.mission!, go = tour('andrey', 16), s = w.map.starts[0]; play(w, 30, () => { if (go.step(w, m.marks.slice(0, 6))) return; const c = w.units.filter((u) => u.owner === 0 && u.type === 'cart').sort((a, b) => D(a, s) - D(b, s))[0]; guard(w, c ?? s, 4); }); expect(w.over).toBe('win'); }, 300000);
void army;
