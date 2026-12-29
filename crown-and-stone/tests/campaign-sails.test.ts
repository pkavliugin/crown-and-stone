import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { isCivil } from '../src/sim/defs';
import { run, start, sum } from './campaign-bot';

/** Собрать флот у порта и бить дозоры по одному, раненые корабли чинить. */
const admiral = (w: World) => {
  const port = w.buildings.find((b) => b.owner === 0 && b.type === 'port' && b.done), yard = w.buildings.find((b) => b.owner === 0 && b.type === 'shipyard'), men = w.units.filter((u) => u.owner === 0 && u.type === 'worker'); const c = w.castle(0)!; w.players[0].ai!.limit = 14;
  for (const type of ['port', 'shipyard'] as const) if ((type === 'port' ? !w.buildings.some((b) => b.owner === 0 && b.type === 'port') : port && !yard) && !w.whyNotBuild(0, type)) { let s = null, bd = 60; for (let z = 3; z < w.n - 7; z++) for (let x = 3; x < w.n - 7; x++) { const d = Math.hypot(x - c.x, z - c.z); if (d < bd && w.canPlace(type, x, z, 0) && w.bodySize[w.shoreBody(x, z, 4)] > 600) { bd = d; s = { x, z }; } } if (s) w.place(0, type, s.x, s.z, men.slice(0, 3)); }
  if (yard?.done && yard.queue.length < 2) w.train(yard, w.units.filter((u) => u.owner === 0 && u.type === 'cog').length < 5 ? 'cog' : 'longship'); if (!port) return;
  const us = w.units.filter((u) => u.owner === 0 && u.def.naval && !isCivil(u.def)), foes = w.units.filter((u) => u.owner === 1 && u.def.naval).sort((a, b) => Math.hypot(a.x - port.x, a.z - port.z) - Math.hypot(b.x - port.x, b.z - port.z)), near = foes[0] && Math.hypot(foes[0].x - port.x, foes[0].z - port.z) < 22, out = us.filter((u) => Math.hypot(u.x - port.x, u.z - port.z) > 16).length;
  for (const u of us) if (!u.order && !u.target) { if (foes[0] && (near || us.length >= 8 || out >= 4)) w.orderMove([u], foes[0].x, foes[0].z, true); else if (Math.hypot(u.x - port.x, u.z - port.z) > 12) w.orderMove([u], port.x, port.z); }
};
for (const d of ['novice', 'easy', 'normal', 'hard'] as const) it(`«Чёрные паруса» (${d})`, () => { const w = start('sails', d, { war: admiral }); const log = run(w, 50); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); }, 400000);
