import { expect, it } from 'vitest';
import { World } from '../src/sim/world';
import { army, drive, run, start, sum } from './campaign-bot';

/** Собрать войско, взять остров, потом бить ворота (или идти через пролом) и замок. */
const siege = (w: World) => {
  const c = w.castle(1), h = w.castle(0), all = army(w); if (!c || !h) return; const mill = w.buildings.find((b) => b.owner === 1 && b.def.name.includes('усадьба')); if (mill) { drive(w, mill, 20); return; } const camp = { x: h.x - 12, z: h.z - 8 }, at = (u: { x: number; z: number }, p: { x: number; z: number }) => Math.hypot(u.x - p.x, u.z - p.z), ready = all.filter((u) => at(u, camp) < 13), out = all.filter((u) => at(u, camp) >= 13);
  const post = w.buildings.find((b) => b.owner === 1 && b.type === 'tower' && Math.hypot(b.x - w.n / 2, b.z - w.n / 2) < 12), t = post ?? c, go = ready.length >= 36 ? all : out.length >= 10 ? out : [];
  for (const u of go.length ? go : out) if (!u.order && !u.target) { if (!go.length) w.orderMove([u], camp.x, camp.z, true); else if (at(u, t) > 9) w.orderMove([u], t.x, t.z + 4, true); else w.give(u, { t: 'attack', id: t.id }); }
};
/** Можно ли пройти пешком от замка игрока до красного, ничего не ломая. */
const walk = (w: World) => { const seen = new Set<number>(), a = w.castle(0)!, b = w.castle(1)!, f = w.nearestFree(a.x, a.z + 4, 0)!, q = [w.cell(f.x, f.z)]; for (let i = 0; i < q.length; i++) { const k = q[i], x = k % w.n, z = (k / w.n) | 0; if (Math.hypot(x - b.x, z - b.z) < 5) return true; for (const [X, Z] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) { const j = Z * w.n + X; if (X < 0 || Z < 0 || X >= w.n || Z >= w.n || seen.has(j) || !w.canPass(j, 0)) continue; seen.add(j); q.push(j); } } return false; };

it('Ждан открывает пролом, без него крепость замкнута', () => { const o = { bot: false }; expect(walk(start('castle', 'normal', { ...o, spared: true }))).toBe(true); expect(walk(start('castle', 'normal', { ...o, spared: false }))).toBe(false); });
for (const [d, spared] of [['novice', false], ['easy', true], ['normal', true], ['normal', false], ['hard', true]] as const) it(`«Красный замок» (${d}, ${spared ? 'пощада' : 'казнь'})`, () => { const w = start('castle', d, { spared, war: siege }); const log = run(w, 60); sum(w, log); if (d !== 'hard') expect(w.over).toBe('win'); }, 400000);
