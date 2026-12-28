import { MISSIONS } from '../src/sim/campaign';
import { type Difficulty, isCivil } from '../src/sim/defs';
import { BANDIT, World } from '../src/sim/world';

/** Миссия, где деревней управляет компьютер, а войском, если нужно, проверка. */
export function start(id: string, difficulty: Difficulty = 'normal', o: { bot?: boolean; spared?: boolean; war?: (w: World) => void } = {}) {
  const d = MISSIONS.find((m) => m.id === id)!; const w = new World({ map: d.map, seed: d.seed, opponents: d.opponents, difficulty, humanAi: o.bot ?? true, mission: { id, stars: 0, flags: o.spared === undefined ? {} : { spared: o.spared } } });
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
