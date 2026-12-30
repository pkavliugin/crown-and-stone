import { expect, it } from 'vitest';
import { MISSIONS, SAGAS, missionDef } from '../src/sim/campaign';
import { newChamp } from '../src/sim/heroes';
import { Stale, restore, watch } from '../src/sim/save';
import type { GameOptions } from '../src/sim/world';
import { World } from '../src/sim/world';
import { copy, gist, twin } from './save-kit';

const free = (o: Partial<GameOptions>) => watch(new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'normal', champ: newChamp('anton'), ...o })), go = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } return w; };
const mission = (id: string) => { const d = missionDef(id); return watch(new World({ map: d.map, seed: d.seed, opponents: d.opponents, difficulty: 'easy', mission: { id, stars: 1, flags: {} } })); };

it('свободная игра после загрузки идёт точно так же, как шла бы без неё', () => { const w = go(free({ map: 'lakes', opponents: 2, size: 'big' }), 420); w.players[1].ai && expect(w.units.length).toBeGreaterThan(20); twin(twin(w, 60), 60); }, 120000);
it('море и флот', () => { twin(go(free({ map: 'isles', opponents: 1, humanAi: true }), 600), 60); }, 120000);
it('мирная игра и испытания', () => { twin(go(free({ peace: 4, difficulty: 'novice', humanAi: true }), 400), 60); twin(go(free({ peace: 3, trials: true, difficulty: 'novice', map: 'passes' }), 500), 60); }, 120000);
for (const m of [...MISSIONS, ...SAGAS.flatMap((s) => s.missions)]) it(`миссия ${m.id}`, () => { twin(go(mission(m.id), 45), 60); }, 120000);

it('сохранение с прежней версии: новые поля получают обычные значения, лишние не мешают', () => {
  const w = go(free({}), 60), s = copy(w); for (const r of s.table) if (r.k === 'e' && r.o.kind === 'unit') { delete r.o.drunk; r.o.forgotten = 1; } const t = restore(s); expect(t.units.every((u) => u.drunk === 0)).toBe(true); go(t, 20); expect(t.over).toBe(null);
});
it('неподходящее сохранение отклоняется, а не ломает игру', () => {
  const s = copy(go(mission('watch'), 5)); expect(gist(restore(structuredClone(s))).time).toBeGreaterThan(4);
  expect(() => restore({ ...s, format: 0 })).toThrow(Stale); expect(() => restore({ ...s, sig: 'x' })).toThrow(Stale); const f = copy(free({})); for (const r of f.table) if (r.k === 'e' && r.o.type === 'castle') r.o.type = 'нет такого'; expect(() => restore(f)).toThrow(Stale);
});
