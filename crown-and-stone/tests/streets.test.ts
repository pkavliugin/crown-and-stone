import { describe, expect, it } from 'vitest';
import { Streets, snapHouse } from '../src/render/streets';
import { Building, World } from '../src/sim/world';

/** Ровная пустая площадка: на ней виден только порядок домов. */
const make = () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; w.explored.fill(1); for (const q of [...w.nodes]) w.removeNode(q); for (const b of [...w.buildings]) if (b.type !== 'castle') w.removeBuilding(b); w.map.terrain.fill(0); w.map.height.fill(1); return w; };
const house = (w: World, x: number, z: number, owner = 0): Building => w.addBuilding('house', owner, x, z, true);
const O = 40;

describe('улицы', () => {
  it('соседние дома не похожи друг на друга', () => {
    const w = make(), s = new Streets(w), l = [0, 1, 2, 3, 4, 5].map((i) => house(w, O + i * 2, O)); s.sync(); const p = l.map((b) => s.of(b)!); for (let i = 1; i < p.length; i++) { expect(p[i].form).not.toBe(p[i - 1].form); expect(p[i].wall).not.toBe(p[i - 1].wall); }
  });
  it('дом не меняет внешность, когда рядом строят и сносят', () => {
    const w = make(), s = new Streets(w), a = house(w, O, O); s.sync(); const { form, wall, seed } = s.of(a)!; const b = house(w, O + 2, O); s.sync(); expect(s.of(a)).toMatchObject({ form, wall, seed, right: true, left: false }); w.removeBuilding(b); s.sync(); expect(s.of(a)).toMatchObject({ form, wall, seed, right: false });
  });
  it('два ряда смотрят друг на друга, между ними мостовая', () => {
    const w = make(), s = new Streets(w), up = [0, 2, 4].map((x) => house(w, O + x, O)), low = [0, 2, 4].map((x) => house(w, O + x, O + 4)); s.sync(); for (const b of up) expect(s.of(b)!.side).toBe(0); for (const b of low) expect(s.of(b)!.side).toBe(2); for (let x = 0; x < 6; x++) for (const z of [2, 3]) expect(s.paving.get((O + z) * w.n + O + x)).toBe(255); expect(s.of(low[0])).toMatchObject({ left: true, right: false });
  });
  it('улица вдоль другой стороны света', () => { const w = make(), s = new Streets(w), a = [0, 2].map((z) => house(w, O, O + z)), b = [0, 2].map((z) => house(w, O + 4, O + z)); s.sync(); expect(a.map((h) => s.of(h)!.side)).toEqual([1, 1]); expect(b.map((h) => s.of(h)!.side)).toEqual([3, 3]); expect(s.paving.get(O * w.n + O + 2)).toBe(255); });
  it('чужие и недостроенные дома не срастаются, одинокий дом не мостит', () => { const w = make(), s = new Streets(w), a = house(w, O, O); house(w, O + 2, O, 1); w.addBuilding('house', 0, O - 2, O); s.sync(); expect(s.of(a)).toMatchObject({ left: false, right: false, row: 1 }); expect(s.paving.size).toBe(0); });
  it('в глубине квартала дом без свободных стен не ломает расчёт', () => { const w = make(), s = new Streets(w), l: Building[] = []; for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) l.push(house(w, O + x * 2, O + z * 2)); s.sync(); expect(s.of(l[4])).toMatchObject({ left: true, right: true, back: true, front: true }); });
  it('призрак показывает тот дом, который получится', () => { const w = make(), s = new Streets(w); house(w, O, O); const p = s.preview(O + 2, O, 0); const b = house(w, O + 2, O); s.sync(); expect(s.of(b)).toEqual(p); });
  it('новый дом притягивается к соседу, но проход в клетку оставить можно', () => {
    const w = make(); house(w, O, O); expect(snapHouse(w, 0, O + 2.6, O + 0.5)).toEqual({ cx: O + 2, cz: O }); expect(snapHouse(w, 0, O + 0.3, O + 4.4)).toEqual({ cx: O, cz: O + 4 }); expect(snapHouse(w, 0, O + 3, O)).toBeNull(); expect(snapHouse(w, 0, O + 9, O)).toBeNull(); expect(snapHouse(w, 1, O + 2.2, O)).toBeNull();
  });
});
