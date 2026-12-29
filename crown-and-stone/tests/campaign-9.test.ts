import { expect, it } from 'vitest';
import type { World } from '../src/sim/world';
import { army, run, start, sum } from './campaign-bot';

const D = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Собрать войско у замка и бить ворота по одному ряду; внутренние рубят мечники, катапульты остаются позади. */
const storm = (w: World) => {
  const s = w.map.starts[1], h = w.castle(0); if (!h) return; if (w.mission!.get('hold')) { for (const u of army(w)) if (!u.order && !u.target && u.type !== 'catapult' && D(u, s) > 7) w.orderMove([u], s.x + 4, s.z + 3, true); return; } const all = army(w), guns = all.filter((u) => u.type === 'catapult'), men = all.filter((u) => u.type !== 'catapult'), camp = { x: h.x - 10, z: h.z - 10 }, ready = men.filter((u) => D(u, camp) < 14), out = men.filter((u) => D(u, camp) >= 14), go = ready.length >= 30 ? men : out.length >= 10 ? out : [];
  const gates = w.buildings.filter((b) => b.owner === 3 && b.type === 'gate' && b.x > s.x + 6).sort((a, b) => b.x - a.x), have = w.mission!.get('walls')!.have!, gate = gates.filter((b) => b.x < s.x + [23.5, 17.5, 11.5, 0][have])[0], t = gate ?? { x: s.x + 5, z: s.z + 4 };
  for (const u of men) if (!u.order && !u.target) { if (!go.includes(u)) w.orderMove([u], camp.x, camp.z, true); else if (gate && D(u, gate) < 9) w.give(u, { t: 'attack', id: gate.id }); else w.orderMove([u], t.x + (gate ? 4 : 0), t.z, true); }
  for (const u of guns) if (!u.order && !u.target) { if (!go.length) w.orderMove([u], camp.x, camp.z, true); else if (have < 2 && gate) w.give(u, { t: 'attack', id: gate.id }); }
};
for (const [d, spared] of [['novice', false], ['easy', true], ['normal', true], ['normal', false], ['hard', true]] as const) it(`«Белая стена» (${d}, ${spared ? 'пощада' : 'казнь'})`, () => { const w = start('whitewall', d, { spared, war: storm }); const log = run(w, 45); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); }, 300000);
it('камни катапульт рядом с храмом рушат его, и миссия проиграна', () => { const w = start('whitewall', 'normal', { bot: false }), b = w.buildings.find((q) => q.sacred)!; for (let i = 0; i < 40 && !b.dead; i++) { w.projectiles.push({ id: 1e6 + i, type: 'boulder', x0: b.x, y0: 1, z0: b.z, x1: b.x + 3, z1: b.z, t: 0, dur: 0.05, target: 0, dmg: 42, owner: 0, src: 0, splash: 1.6, bonusB: 110, siege: true }); run(w, 0.02); } run(w, 0.05); expect(w.over).toBe('lose'); });
