import { expect, it } from 'vitest';
import { MOST, SaveInfo, extra, saveId } from '../src/saves';

const s = (i: number, hand: boolean): SaveInfo => ({ id: saveId('p' + i, hand), party: 'p' + i, hand, at: i, time: 60, map: 'valley', mode: 'war' });
it('лишние автосохранения убираются со старых, сохранения игрока они не вытесняют', () => {
  const l = [...Array.from({ length: MOST.auto + 2 }, (_, i) => s(i + 10, false)), s(1, true), s(2, true)]; expect(extra(l).sort()).toEqual([saveId('p10', false), saveId('p11', false)]); expect(extra(l.slice(2))).toEqual([]);
});
