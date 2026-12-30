import { expect } from 'vitest';
import { restore, snapshot } from '../src/sim/save';
import type { World } from '../src/sim/world';

/** Запись мира, какой её отдаёт хранилище браузера: копия без общих объектов. */
export const copy = (w: World) => structuredClone(snapshot(w));
/** Короткая сводка мира: если два мира разошлись, она разойдётся. */
export const gist = (w: World) => ({ time: w.time, over: w.over, res: w.players.map((p) => ({ ...p.res })), units: w.units.map((u) => [u.id, u.type, u.owner, u.x, u.z, u.hp, u.order?.t, u.target, u.def.name]), buildings: w.buildings.map((b) => [b.id, b.type, b.owner, b.hp, b.progress, b.queue.length, b.lvl, b.def.name]), nodes: w.nodes.length, goals: w.mission?.goals.map((g) => ({ ...g })), choice: w.mission?.choice?.title });
/** Сохранить, загрузить и прожить вместе с исходным миром ещё sec секунд. */
export function twin(w: World, sec: number, step?: (w: World) => void): World {
  const s = copy(w), t = restore(s); expect(gist(t)).toEqual(gist(w)); expect(copy(t).table.length).toBe(s.table.length);
  const news = (q: World) => { const l = q.events.map((e) => (e.t === 'talk' ? e.line.text : e.t === 'goal' ? e.text : e.t)); q.events.length = 0; return l; };
  for (let i = 0; i < sec * 20 && !w.over; i++) { for (const q of [w, t]) { if (q.mission?.choice) q.mission.choose(0); if (i % 20 === 0) step?.(q); q.tick(); } expect(news(t)).toEqual(news(w)); if (i % 400 === 0) expect(gist(t)).toEqual(gist(w)); } expect(gist(t)).toEqual(gist(w)); return t;
}
