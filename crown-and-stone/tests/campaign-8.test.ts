import { expect, it } from 'vitest';
import { Ai } from '../src/sim/ai';
import { DIFF, isCivil } from '../src/sim/defs';
import type { World } from '../src/sim/world';
import { army, drive, run, start, sum } from './campaign-bot';

/** Уйти в северную долину, поставить замок и дальше жить как обычно, с войском у замка. */
const settler = () => { let ai = false; const seen = new Set<number>(); return (w: World) => {
  const v = w.map.starts[3], all = w.units.filter((u) => u.owner === 0), men = all.filter((u) => u.type === 'worker'), carts = all.filter((u) => u.type === 'cart'), us = army(w), c = w.castle(0), far = (u: { x: number; z: number }) => Math.hypot(u.x - v.x, u.z - v.z);
  if (!c) { if (all.some((u) => isCivil(u.def) && far(u) > 11 && !u.order)) w.orderMove(all.filter((u) => isCivil(u.def)), v.x, v.z + 4); for (const u of us) if (!u.order && !u.target && far(u) > 11) w.orderMove([u], v.x, v.z + 9, true); if (men.some((u) => far(u) < 9)) for (let r = 0; r < 6 && !w.castle(0); r++) w.place(0, 'castle', v.x - 2 + r, v.z - 3, men); return; }
  if (!c.done) { for (const u of men) if (u.order?.t !== 'build') w.give(u, { t: 'build', id: c.id }); return; } for (const u of carts) if (!u.order) w.orderMove([u], c.x, c.z + 5);
  if (!ai) { ai = true; const a = (w.players[0].ai = new Ai(w, 0, DIFF[w.opt.difficulty])); a.raids = false; Object.assign(a, { war: () => { const m = w.mission!, l = m.get('lost'), q = l?.state === 'open' ? w.buildings.filter((b) => b.def.name === 'Чужой костёр').filter((b) => w.units.some((u) => u.owner === 3 && Math.hypot(u.x - b.x, u.z - b.z) < 9) || !(l.have ?? 0) || !seen.has(b.id)).sort((x, y) => Math.hypot(x.x - c.x, x.z - c.z) - Math.hypot(y.x - c.x, y.z - c.z))[0] : undefined; if (q && army(w).some((u) => Math.hypot(u.x - q.x, u.z - q.z) < 6) && !w.units.some((u) => u.owner === 3 && Math.hypot(u.x - q.x, u.z - q.z) < 9)) seen.add(q.id); drive(w, q && { x: q.x, z: q.z }, 14); } }); }
}; };
for (const [d, spared] of [['novice', false], ['easy', true], ['normal', true], ['normal', false], ['hard', true]] as const) it(`«Зимний исход» (${d}, ${spared ? 'пощада' : 'казнь'})`, () => { const w = start('exodus', d, { spared }); const log = run(w, 50, settler()); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); }, 200000);
it('«Зимний исход» нельзя пройти, оставшись на месте', () => { const w = start('exodus', 'normal', { bot: false }); const log = run(w, 25); sum(w, log); expect(w.over).not.toBe('win'); }, 200000);
