import { describe, expect, it } from 'vitest';
import { MAPS, MapSize, generateMap } from '../src/sim/maps';
import { HOME, POOR, RICH, lodeName } from '../src/sim/stock';
import { World } from '../src/sim/world';

describe('запасы ресурсов', () => {
  for (const m of MAPS) for (const size of ['small', 'big', 'huge'] as MapSize[]) it(`${m.name}, ${size}: у замков поровну, вдали по-разному`, () => {
    for (const seed of [1, 7, 77]) {
      const d = generateMap(m.id, seed, size), lodes = d.nodes.filter((q) => q.type === 'gold' || q.type === 'stone'), near = (q: { x: number; z: number }) => Math.min(...d.starts.map((s) => Math.hypot(q.x - s.x, q.z - s.z)));
      for (const q of lodes) expect(q.amount).toBeGreaterThanOrEqual(900);
      for (const s of d.starts) for (const t of ['gold', 'stone'] as const) { const sum = lodes.filter((q) => q.type === t && Math.hypot(q.x - s.x, q.z - s.z) < 18).reduce((a, q) => a + q.amount!, 0); expect(Math.abs(sum - HOME[t]), `${seed} ${t}`).toBeLessThanOrEqual(20); }
      expect(new Set(lodes.filter((q) => near(q) > 21).map((q) => q.amount)).size).toBeGreaterThan(4);
    }
  });
  it('встречаются и скудные, и богатые жилы, имя их различает', () => {
    const all = [1, 2, 3, 4].flatMap((s) => generateMap('passes', s).nodes).filter((q) => q.type === 'gold').map((q) => q.amount!); expect(Math.min(...all)).toBeLessThanOrEqual(POOR); expect(Math.max(...all)).toBeGreaterThanOrEqual(RICH);
    expect([lodeName('gold', 1500), lodeName('gold', 3000), lodeName('stone', 1000)]).toEqual(['Золотая жила', 'Богатая золотая жила', 'Скудные залежи камня']);
  });
  it('запас карты попадает в игру', () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); for (const q of w.map.nodes) { if (q.amount === undefined) continue; const e = w.nodes.find((k) => k.cx === q.x && k.cz === q.z)!; expect([e.amount, e.max]).toEqual([q.amount, q.amount]); } });
});
