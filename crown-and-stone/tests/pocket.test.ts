import { expect, it } from 'vitest';
import { isPlace } from '../src/sim/places';
import { World } from '../src/sim/world';

/** Боец в закутке: вокруг кольцо из деревьев или стен. */
const boxed = (ring: 'tree' | 'wall') => {
  const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; w.units.length = 0; /* нужна пустая поляна */ for (const q of w.nodes.filter((e) => isPlace(e.type))) w.removeNode(q); const c = w.castle(0)!;
  const open = (x: number, z: number) => { for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (!w.canPass((z + j) * w.n + x + i, 0)) return false; return true; };
  let at: { x: number; z: number } | undefined; for (let r = 8; r < 40 && !at; r++) for (let a = 0; a < 6.28 && !at; a += 0.1) { const x = Math.round(c.x + Math.cos(a) * r), z = Math.round(c.z + Math.sin(a) * r); if (open(x, z)) at = { x, z }; }
  const { x, z } = at!; const k = ring === 'wall' ? 2 : 1; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) { if (ring === 'tree') w.addNode('tree', x + i, z + j, 0); else w.addBuilding('wall', 0, x + i * k, z + j * k, true); }
  const u = w.addUnit('spearman', 0, x + 0.5, z + 0.5), to = { x: x + 5.5, z: z + 0.5 }; w.orderMove([u], to.x, to.z); for (let i = 0; i < 200; i++) w.tick(); return Math.hypot(u.x - to.x, u.z - to.z);
};
it('из закутка между деревьями боец выходит', () => { expect(boxed('tree')).toBeLessThan(1); });
it('стены по-прежнему держат', () => { expect(boxed('wall')).toBeGreaterThan(3); });
