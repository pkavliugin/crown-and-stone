import { expect, it } from 'vitest';
import { World } from '../src/sim/world';

it('ИИ доводит осаду до конца, если игрок не защищается', () => {
  const w = new World({ map: 'valley', seed: 9, opponents: 1, difficulty: 'normal' });
  for (let i = 0; i < 20 * 60 * 20 && !w.over; i++) { w.tick(); w.events.length = 0; }
  expect(w.over).toBe('lose');
}, 120000);
