import { describe, expect, it } from 'vitest';
import { CLEAR, clearWith, inTheWay, marked, plot, treesIn, unmark } from '../src/sim/clearing';
import { GATHER } from '../src/sim/defs';
import { watch } from '../src/sim/save';
import { ResNode, Unit, World } from '../src/sim/world';
import { twin } from './save-kit';

/** Ровная поляна с рощей 6 на 6, посаженной сплошь, и без других деревьев. */
const make = (hands = 3) => {
  const w = watch(new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' })); w.players[1].ai = null; w.reveal = true; for (const q of [...w.nodes]) if (q.type === 'tree' || (q.x > 25 && q.x < 75 && q.z > 25 && q.z < 75)) w.removeNode(q);
  for (let z = 25; z < 75; z++) for (let x = 25; x < 75; x++) { const c = z * w.n + x; w.map.terrain[c] = 0; w.land[c] = 1; if (!w.occ[c]) w.pass[c] = 1; } w.map.height.fill(1);
  w.units = w.units.filter((u) => u.owner < 2); for (let z = 45; z < 51; z++) for (let x = 45; x < 51; x++) w.addNode('tree', x, z, 0.5, 100); const us: Unit[] = []; for (let i = 0; i < hands; i++) us.push(w.addUnit('worker', 0, 42 + i, 42)); return { w, us };
};
const run = (w: World, sec: number, stop?: () => boolean) => { const l: string[] = []; for (let i = 0; i < sec * 20 && !stop?.(); i++) { w.tick(); for (const e of w.events) l.push(e.t); w.events.length = 0; } return l; };
const grove = (w: World) => treesIn(w, 0, { x: 45, z: 45 }, { x: 50, z: 50 });

describe('расчистка леса', () => {
  it('участок не больше предела, а одно нажатие берёт пятачок', () => { expect(plot({ x: 10, z: 10 }, { x: 10, z: 10 })).toEqual({ x0: 8, z0: 8, x1: 12, z1: 12 }); expect(plot({ x: 90, z: 10 }, { x: 0, z: 12 })).toEqual({ x0: 91 - CLEAR.side, z0: 10, x1: 90, z1: 12 }); });
  it('крестьяне сводят чащу целиком, и на её месте можно строить', () => {
    const { w, us } = make(); expect(w.canPlace('house', 47, 47, 0)).toBe(false); expect(inTheWay(w, 47, 47, 2)).toBe(true); const l = grove(w), wood = w.players[0].res.wood; expect(l).toHaveLength(36); clearWith(w, 0, us, l);
    const news = run(w, 900, () => !marked(w, 0).length); expect(marked(w, 0)).toHaveLength(0); expect(grove(w)).toHaveLength(0); expect(w.canPlace('house', 47, 47, 0)).toBe(true); expect(w.players[0].res.wood - wood).toBe(36 * 100 * CLEAR.keep); expect(news).not.toContain('note'); expect(news.filter((t) => t === 'cleared').length).toBe(1);
    run(w, 3); expect(us.every((u) => !u.order)).toBe(true);
  });
  it('дерево падает быстрее обычной рубки, но дерева с неё за то же время не больше', () => {
    const { w, us } = make(1); us[0].x = 44.4; us[0].z = 45.5; const q = w.byId.get(w.occ[45 * w.n + 45]) as ResNode; clearWith(w, 0, us, [q]); let t = 0; while (!q.dead && t < 4000) { w.tick(); t++; } expect(t / 20).toBeLessThan(100 / GATHER.wood / 2); expect(CLEAR.speed * CLEAR.keep).toBeLessThan(1);
  });
  it('после работы крестьянин возвращается к прежнему делу, лишние деревья целы', () => {
    const { w, us } = make(1), own = w.addNode('gold', 40, 40, 0.5, 3000); w.give(us[0], { t: 'gather', id: own.id }); clearWith(w, 0, us, treesIn(w, 0, { x: 45, z: 45 }, { x: 46, z: 45 })); run(w, 200, () => !marked(w, 0).length); run(w, 2); expect(us[0].order).toMatchObject({ t: 'gather', id: own.id }); expect(grove(w)).toHaveLength(34);
  });
  it('отмена снимает отметки и отпускает людей', () => { const { w, us } = make(); clearWith(w, 0, us, grove(w)); run(w, 5); const left = grove(w).length; expect(unmark(w, 0)).toBe(left); run(w, 2); expect(us.every((u) => !u.order)).toBe(true); run(w, 30); expect(grove(w)).toHaveLength(left); });
  it('к дереву в глубине чащи не подойти: об этом говорят, и никто не стоит зря', () => { const { w, us } = make(); clearWith(w, 0, us, treesIn(w, 0, { x: 47, z: 47 }, { x: 48, z: 48 })); expect(run(w, 20)).toContain('note'); expect(us.every((u) => !u.order)).toBe(true); });
  it('ополченец после отбоя снова расчищает', () => { const { w, us } = make(1); clearWith(w, 0, us, grove(w)); run(w, 5); w.arm(us); expect(us[0].order).toBeNull(); w.disarm(us); expect(us[0].order?.t).toBe('clear'); });
  it('сохранение посреди расчистки', () => { const { w, us } = make(); clearWith(w, 0, us, grove(w)); run(w, 15); twin(w, 60); }, 60000);
});
