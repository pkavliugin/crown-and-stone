import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { P, begin, guard, hero, play, raid, squad } from './saga-bot';
import { army } from './campaign-bot';

const L = ['novice', 'easy', 'normal'] as const;
const sites = (w: World, name: RegExp) => w.buildings.filter((b) => name.test(b.def.name));
it.each(L)('«Чёрный ручей» (%s)', (d) => {
  const w = begin('v-brook', d), m = w.mission!, v = m.marks; let i = 0;
  play(w, 25, () => { const n = m.get('cure')!.have ?? 0; if (n > i) i = n; const b = sites(w, /истока/)[0], t = b ?? v[Math.min(2, i)]; raid(w, t, b ? 14 : 5); if (b) return; if (army(w).length && !m.danger(t, 10)) hero(w, 'vlada', t); }); expect(w.over).toBe('win');
}, 200000);
it.each(L)('«Лазарет у брода» (%s)', (d) => { const w = begin('v-siege', d), at = sites(w, /Лазарет/)[0]; play(w, 15, () => { guard(w, { x: at.x, z: at.z + 4 }, 6); hero(w, 'vlada', { x: at.x, z: at.z + 4 }); }); expect(w.over).toBe('win'); }, 200000);
it.each(L)('«Чужие раненые» (%s)', (d) => {
  const w = begin('v-enemy', d), m = w.mission!, c = m.marks.slice(1), end = sites(w, /Обитель/)[0]; let rest = 0;
  play(w, 30, () => { const n = m.get('find')!.have ?? 0, t: P = n < 3 ? c[n] : end; const hurt = army(w).some((u) => u.hp < u.maxHp * 0.6); if (hurt && !army(w).some((u) => u.target) && rest++ < 60) return; rest = hurt ? rest : 0; squad(w, t, { near: 2 }); }); expect(w.over).toBe('win');
}, 200000);
it.each(L)('«Горький колодец» (%s)', (d) => { const w = begin('v-well', d); play(w, 40, () => { const b = sites(w, /Котёл/)[0]; raid(w, b, 22); }); expect(w.over).toBe('win'); }, 300000);
it.each(L)('«Огонь милосердия» (%s)', (d) => { const w = begin('v-mercy', d, { gorazd: true, 'won:v-siege': true }), mid = w.mission!.marks[1]; play(w, 30, () => { const hot = sites(w, /святилище/).find((b) => w.units.some((e) => w.hostile(e.owner, 0) && Math.hypot(e.x - b.x, e.z - b.z) < 16)); /* все волны вышли: добить тех, кто застрял у дальних построек */ const late = w.time > 1000 ? w.units.find((e) => w.hostile(e.owner, 0)) : undefined; guard(w, hot ?? late ?? mid, 7); }); expect(w.over).toBe('win'); }, 300000);
