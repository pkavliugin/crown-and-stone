import { describe, expect, it } from 'vitest';
import { fortLot, isFort, joints, linksAt } from '../src/render/forts';
import { BuildingId } from '../src/sim/defs';
import { World } from '../src/sim/world';

const make = () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; w.explored.fill(1); for (const q of [...w.nodes]) w.removeNode(q); for (const b of [...w.buildings]) if (b.type !== 'castle') w.removeBuilding(b); w.map.terrain.fill(0); w.map.height.fill(1); return w; };
const O = 40, put = (w: World, t: BuildingId, x: number, z: number, owner = 0) => w.addBuilding(t, owner, x, z, true);
const links = (w: World, x: number, z: number) => joints(linksAt((i, j) => { const o = w.building(w.occ[j * w.n + i]); return o && o.owner === 0 && isFort(o.type) ? o : null; }, x, z));

describe('укрепления вплотную', () => {
  it('стена встаёт вплотную к башне, даже если та стоит на нечётной клетке', () => {
    for (const [x, z] of [[O, O], [O + 1, O], [O + 1, O + 1]]) { const w = make(); put(w, 'tower', x, z); for (const slip of [-0.9, 0, 0.9]) { expect(fortLot(w, 0, x + 2 + slip, z + slip)).toEqual({ cx: x + 2, cz: z }); expect(fortLot(w, 0, x + slip, z - 2 + slip)).toEqual({ cx: x, cz: z - 2 }); } }
  });
  it('башня и ворота встают вплотную к стене, чужие укрепления на сетку не влияют', () => {
    const w = make(); put(w, 'wall', O, O); put(w, 'tower', O + 9, O + 1, 1); expect(fortLot(w, 0, O + 2.7, O + 0.6)).toEqual({ cx: O + 2, cz: O }); expect(fortLot(w, 0, O + 0.4, O - 0.4)).toEqual({ cx: O, cz: O }); expect(w.canPlace('gate', O, O, 0)).toBe(true); expect(fortLot(w, 0, O + 12, O).cz % 2).toBe(0);
  });
  it('линия стены держит сетку своего начала', () => { const w = make(); put(w, 'tower', O + 1, O + 1); const a = fortLot(w, 0, O + 3, O + 1); put(w, 'tower', O + 14, O); const c = fortLot(w, 0, O + 11.2, O + 1.3, a); expect((c.cx - a.cx) % 2).toBe(0); expect(c.cz).toBe(a.cz); });
  it('сосед узнаётся с каждой стороны, со сдвигом тоже', () => {
    const w = make(); put(w, 'wall', O, O); put(w, 'tower', O + 2, O); put(w, 'wall', O - 2, O + 1); put(w, 'gate', O - 1, O - 2); expect(links(w, O, O)).toEqual([{ fort: 1, slip: 0 }, { fort: 0, slip: 1 }, null, { fort: 2, slip: -1 }]); expect(links(w, O + 2, O)[1]).toEqual({ fort: 0, slip: 0 }); expect(joints(3)).toEqual([{ fort: 0, slip: 0 }, { fort: 0, slip: 0 }, null, null]);
  });
  it('через сомкнутый ряд стен и башен не пройти, через ворота проходят только свои', () => {
    const w = make(); let i = 0; for (let x = O; x < O + 12; x += 2) put(w, (['tower', 'wall', 'gate', 'wall', 'wall', 'tower'] as BuildingId[])[i++], x, O);
    for (let x = O; x < O + 12; x++) for (const z of [O, O + 1]) { const gate = x === O + 4 || x === O + 5; expect(w.canPass(z * w.n + x, 0)).toBe(gate); expect(w.canPass(z * w.n + x, 1)).toBe(false); }
  });
});
