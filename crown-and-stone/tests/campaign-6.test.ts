import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { army, run, start, sum } from './campaign-bot';
import { guard } from './saga-bot';

type P = { x: number; z: number };
/** Отряд идёт по точкам впереди, повозки держатся сзади и ждут, пока впереди чисто. */
const escort = (path: (w: World) => P[]) => { let i = 0; return (w: World) => {
  if (w.mission!.get('gate')) { guard(w, w.map.starts[1], 7); return; } const pts = path(w), us = army(w), carts = w.units.filter((u) => u.owner === 0 && u.type === 'cart'), t = pts[Math.min(i, pts.length - 1)]; if (!us.length) { w.orderMove(carts, t.x, t.z); return; }
  const cx = us.reduce((s, u) => s + u.x, 0) / us.length, cz = us.reduce((s, u) => s + u.z, 0) / us.length, foe = w.units.find((e) => e.owner === 1 && [{ x: cx, z: cz }, ...carts].some((u: P) => Math.hypot(u.x - e.x, u.z - e.z) < 11));
  if (foe) { for (const u of us) if (!u.target) w.orderMove([u], foe.x, foe.z, true); if (carts.length) w.orderMove(carts, carts[0].x, carts[0].z); return; } if (us.some((u) => u.target)) return;
  const hurt = us.reduce((s, u) => s + u.hp / u.maxHp, 0) / us.length < 0.85 && w.buildings.some((b) => b.type === 'church' && Math.hypot(b.x - cx, b.z - cz) < 9); if (Math.hypot(cx - t.x, cz - t.z) < 5) { if (!hurt && w.mission!.goals.every((g) => g.left === undefined) && carts.every((c) => Math.hypot(c.x - t.x, c.z - t.z) < 9)) i++; } else if (carts.every((c) => Math.hypot(c.x - cx, c.z - cz) < 12)) w.orderMove(us, t.x, t.z, true); else for (const u of us) if (u.order) { u.order = null; u.path = null; u.homeX = u.x; u.homeZ = u.z; }
  if (carts.length) w.orderMove(carts, cx, cz);
}; };
const around = (w: World): P[] => { const [h, g, sw, ne] = w.map.starts; return [ne, h, sw, g].map((p) => ({ x: p.x, z: p.z })); }, rush = (w: World): P[] => [w.map.starts[1]];

for (const [d, spared] of [['novice', false], ['easy', true], ['normal', true], ['normal', false], ['hard', true]] as const) it(`«Последний обоз» (${d}, ${spared ? 'пощада' : 'казнь'})`, () => { const w = start('convoy', d, { spared }); const log = run(w, 30, escort(around)); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); }, 300000);
it('повозки без охраны не проходят', () => { const w = start('convoy', 'normal', {}); const log = run(w, 30, (q) => { if (q.tickNo < 40) { const g = rush(q)[0]; q.orderMove(q.units.filter((u) => u.owner === 0 && u.type === 'cart'), g.x, g.z); } }); sum(w, log); expect(w.over).not.toBe('win'); }, 300000);
