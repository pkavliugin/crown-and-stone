import { expect, it } from 'vitest';
import { D, begin, build, guard, hero, home, improve, play, squad, tour } from './saga-bot';
import { army } from './campaign-bot';

const L = ['novice', 'easy', 'normal'] as const;
const names = ['Мельник', 'Вдова', 'Кузнец', 'Отшельник', 'Рыбачки', 'Лесник', 'Смотритель', 'Барский'];
it.each(L)('«Срочная доставка» (%s)', (d) => { const w = begin('a-parcels', d), m = w.mission!; play(w, 25, () => { const g = ['one', 'two'].map((q) => m.get(q)!).filter((q) => q.state === 'open').sort((a, b) => a.left! - b.left!)[0], t = m.marks[names.findIndex((n) => g?.text.startsWith(n))]; if (!t) { squad(w, m.lead(), {}); return; } squad(w, t, { near: 2 }); if (!m.danger(t, 9)) hero(w, 'anton', t, 2); }, L.indexOf(d)); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Двое из мешка» (%s)', (d) => { const w = begin('a-kittens', d), m = w.mission!, s = w.map.starts[0], go = tour('anton', 9); play(w, 25, () => { if (go.i < 1 && go.step(w, m.marks.slice(8))) return; const c = w.units.find((u) => u.type === 'blackcat' && u.owner !== 0), t = c ? { x: c.x, z: c.z } : s; squad(w, t, { near: 2 }); if (!m.danger(t, 9)) hero(w, 'anton', t, 2); }); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Бродячий театр» (%s)', (d) => { const w = begin('a-theatre', d), m = w.mission!; play(w, 30, () => squad(w, m.marks[m.get('show')!.have ?? 0], { near: 2 }), d === 'easy' ? 1 : 0); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Писарь барона» (%s)', (d) => { const w = begin('a-quota', d), m = w.mission!, ai = w.players[0].ai; play(w, 30, () => { guard(w, home(w), 10); w.players[0].ai = (m.get('now')!.left ?? 0) < 75 ? null : ai; }, d === 'easy' ? 1 : 0); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Турнир лентяев» (%s)', (d) => { const w = begin('a-cup', d), m = w.mission!; let n = 0; play(w, 30, () => { if (m.isDone('go')) guard(w, m.marks[0], 6); else squad(w, m.marks[0], { near: 2 }); }, () => [1, 0, 2, 0, 0, 1, 2, 1][n++] ?? 0); expect(w.over).toBe('win'); }, 300000);
void D; void army; void build; void improve;
