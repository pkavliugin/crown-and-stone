import { MISSIONS } from '../src/sim/campaign';
import { type Difficulty, isCivil } from '../src/sim/defs';
import { BANDIT, World } from '../src/sim/world';

/** Миссия, где деревней управляет компьютер, а войском, если нужно, проверка. */
export function start(id: string, difficulty: Difficulty = 'normal', o: { bot?: boolean; spared?: boolean; union?: boolean; war?: (w: World) => void } = {}) {
  const d = MISSIONS.find((m) => m.id === id)!; const w = new World({ map: d.map, seed: d.seed, opponents: d.opponents, difficulty, humanAi: o.bot ?? true, mission: { id, stars: 0, flags: { ...(o.spared === undefined ? {} : { spared: o.spared }), ...(o.union === undefined ? {} : { union: o.union }) } } });
  if (o.war && w.players[0].ai) Object.assign(w.players[0].ai, { war: () => o.war!(w) }); return w;
}
export const run = (w: World, min: number, step?: (w: World) => void) => { const log: string[] = []; for (let i = 0; i < min * 1200 && !w.over && !w.mission!.choice; i++) { if (step && i % 20 === 0) step(w); w.tick(); for (const e of w.events) { if (e.t === 'goal') log.push(`${w.time | 0} с: ${e.ok ? '+' : '-'} ${e.text.slice(0, 40)}`); } w.events.length = 0; } return log; };
export const army = (w: World) => w.units.filter((u) => u.owner === 0 && !isCivil(u.def));
export const sum = (w: World, log: string[]) => console.log(`${w.mission!.def.title}, ${w.opt.difficulty}: ${w.over} за ${(w.time / 60).toFixed(1)} мин, звёзд ${w.mission!.stars}, войско ${army(w).length}, потери ${w.players[0].stats.lost}, замок ${((w.castle(0)?.hp ?? 0) / 36) | 0}%\n  ${log.join('\n  ')}`);
/** Собрать отряд и идти на ближайшее неразрушенное логово. */
export const hunt = (w: World) => {
  const us = army(w), c = w.castle(0)!; if (us.length < 10) return; const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z);
  const lair = w.buildings.filter((b) => b.type === 'camp').sort(near)[0], left = w.units.find((u) => u.owner === BANDIT && u.camp), t = lair ?? left; if (!t) return; const lazy = us.filter((u) => !u.order && !u.target); if (!lazy.length) return;
  if (lazy.some((u) => Math.hypot(u.x - t.x, u.z - t.z) > 9)) w.orderMove(lazy, t.x, t.z + 3, true); else for (const u of lazy) w.give(u, { t: 'attack', id: t.id });
};
/** Собрать отряд у замка, занять место и стоять там; новобранцы подходят группами. */
export const post = (w: World, at: { x: number; z: number }, need: number) => {
  const h = w.castle(0); if (!h) return; const L = Math.hypot(at.x - h.x, at.z - h.z), camp = { x: h.x + ((at.x - h.x) / L) * 13, z: h.z + ((at.z - h.z) / L) * 13 }, near = (u: { x: number; z: number }, p: { x: number; z: number }, r: number) => Math.hypot(u.x - p.x, u.z - p.z) < r;
  const us = army(w), home = us.filter((u) => near(u, camp, 13)), there = us.filter((u) => near(u, at, 14)).length, go = home.length >= (there >= 6 ? 6 : need);
  for (const u of us) if (!u.order && !u.target && !near(u, at, 8)) { if (home.includes(u) && !go) continue; const p = go || !near(u, h, 30) ? at : camp; w.orderMove([u], p.x + ((u.id % 5) - 2), p.z + ((u.id % 7) - 3), true); }
};
