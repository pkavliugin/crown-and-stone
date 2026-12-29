import { expect, it } from 'vitest';
import { D, begin, guard, hero, play, squad } from './saga-bot';
import { army } from './campaign-bot';
import type { HeroKey } from '../src/sim/campaign';

const ORDER: HeroKey[] = ['vlada', 'anton', 'andrey', 'yaroslava'];
for (const [d, kind] of [['novice', false], ['easy', true], ['normal', true], ['normal', false]] as const) it(`«Долгая ночь» (${d}, ${kind ? 'друзья' : 'строгий суд'})`, () => {
  const w = begin('n-night', d, { gorazd: kind, tuesday: kind, wedge: kind, mirror: kind }), m = w.mission!; let go = false;
  play(w, 60, () => { const c = w.castle(0); if (!c) return; const lit = m.get('fires')!.have ?? 0, k = m.marks.slice(0, 4).findIndex((q) => !w.buildings.some((b) => b.type === 'bonfire' && D(b, q) < 4)), t = lit < 4 ? m.marks[k] : undefined; const men = army(w).length; if (men >= 34) go = true; else if (men < 14) go = false; if (go && t) { squad(w, t); if (!m.danger(t, 10)) hero(w, ORDER[k], t); } else guard(w, { x: c.x, z: c.z + 6 }, 10); }); expect(w.over).toBe('win');
}, 500000);
