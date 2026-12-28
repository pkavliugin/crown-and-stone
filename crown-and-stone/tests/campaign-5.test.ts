import { expect, it } from 'vitest';
import { World } from '../src/sim/world';
import { army, run, start, sum } from './campaign-bot';

/** Стоять у острова и бить проходящие караваны. */
const robbers = (w: World) => { const us = army(w), mid = w.n / 2, cart = w.units.find((u) => u.owner === 2 && u.type === 'cart'); if (us.length < 8) return; for (const u of us) if (cart) { if (u.order?.t !== 'attack') w.give(u, { t: 'attack', id: cart.id }); } else if (!u.order && !u.target && Math.hypot(u.x - mid, u.z - mid) > 12) w.orderMove([u], mid, mid + 3, true); };

for (const d of ['novice', 'easy', 'normal', 'hard'] as const) it(`«Золотой остров» (${d})`, () => { const w = start('gold', d, { war: robbers }); const log = run(w, 40); sum(w, log); console.log('золото', w.players.map((p) => p.earned)); if (d !== 'hard') expect(w.over).toBe('win'); }, 400000);
it('«Золотой остров» нельзя выиграть, ничего не делая', () => { const w = start('gold', 'normal', { bot: false }); const log = run(w, 40); sum(w, log); console.log('золото', w.players.map((p) => p.earned)); expect(w.over).toBe('lose'); }, 400000);
