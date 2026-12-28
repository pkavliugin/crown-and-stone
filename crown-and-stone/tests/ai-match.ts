import { expect } from 'vitest';
import { MAPS, MapSize } from '../src/sim/maps';
import { World } from '../src/sim/world';

const MINUTES: Record<MapSize, number> = { small: 14, big: 17, huge: 20 };
/** Прогоняет партию «компьютер против компьютера» без графики. */
export function match(map: string, seed = 9, size: MapSize = 'small') {
  const m = MAPS.find((q) => q.id === map)!; const w = new World({ map, seed, opponents: m.maxPlayers - 1, difficulty: 'normal', humanAi: true, size }); const t0 = performance.now(); let worst = 0; const marks: string[] = [];
  for (let i = 0; i < 20 * 60 * MINUTES[size] && !w.over; i++) {
    const t = performance.now(); w.tick(); worst = Math.max(worst, performance.now() - t);
    for (const e of w.events) { if (e.t === 'tech' && e.id.startsWith('age')) marks.push(`${e.owner}:${e.id}@${w.time | 0}`); if (e.t === 'defeat') marks.push(`${e.owner} пал@${w.time | 0}`); } w.events.length = 0;
  }
  const info = w.players.map((p) => `${p.id}: эпоха ${p.age}, люди ${p.pop}/${p.popCap}, собрано ${p.stats.gathered}, убито ${p.stats.killed}, снесено ${p.stats.razed}, построено ${p.stats.built}, склад ${Object.values(p.res).map((v) => v | 0)}`).join('\n  ');
  const civ = w.players.map((p) => `${p.id}: ` + (['granary', 'port', 'shipyard', 'academy', 'nomads', 'townhall'] as const).filter((t) => w.buildings.some((b) => b.owner === p.id && b.type === t)).join(' ') + ` лодок ${w.units.filter((u) => u.owner === p.id && u.def.naval).length}, конных лучников ${w.units.filter((u) => u.owner === p.id && u.type === 'horsearcher').length}`).join('; ');
  console.log(`${civ}\n${m.name}: ${w.time | 0} с, тик ср. ${((performance.now() - t0) / w.tickNo).toFixed(2)} мс, макс ${worst.toFixed(0)} мс\n  ${info}\n  ${marks.join(', ')}`);
  expect(Math.max(...w.players.map((p) => p.age))).toBeGreaterThanOrEqual(2); expect(w.players.reduce((s, p) => s + p.stats.killed, 0)).toBeGreaterThan(5);
}
