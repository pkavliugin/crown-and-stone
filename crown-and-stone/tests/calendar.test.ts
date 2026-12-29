import { describe, expect, it } from 'vitest';
import { DAY, MONTH_DAYS, MONDAY, SATURDAY, THURSDAY, clockStart, darkness, dateAt, dateText } from '../src/sim/calendar';
import { World } from '../src/sim/world';

const S = clockStart('summer');
const make = (mission?: string) => { const w = new World({ map: 'valley', seed: 2, opponents: 0, difficulty: 'easy', ...(mission ? { mission: { id: mission, stars: 0, flags: {} } } : {}) }); return w; };
describe('календарь', () => {
  it('начинается в четверг, 4 июня, утром', () => { const d = dateAt(0, S); expect([d.weekday, dateText(d), Math.round(d.hour), d.days, d.months]).toEqual([THURSDAY, '4 июня', 8, 0, 0]); });
  it('дни недели идут подряд, месяц равен неделе, год замыкается', () => {
    const at = (n: number) => dateAt(n * DAY, S); expect(at(2).weekday).toBe(SATURDAY); expect(at(9).weekday).toBe(SATURDAY); expect(dateText(at(3))).toBe('7 июня'); expect(at(3).months).toBe(0); expect(dateText(at(4))).toBe('1 июля'); expect(at(4)).toMatchObject({ weekday: MONDAY, months: 1 });
    const y = at(12 * MONTH_DAYS); expect([dateText(y), y.months]).toEqual(['4 июня', 12]);
  });
  it('темно ночью, светло днём, без скачков', () => { expect(darkness(12)).toBe(0); expect(darkness(0)).toBe(1); expect(darkness(23.9)).toBe(1); expect(darkness(8)).toBe(0); expect(darkness(20.5)).toBeCloseTo(0.5); expect(darkness(5.5)).toBeCloseTo(0.5); });
  it('мир сообщает о каждом новом дне и месяце', () => {
    const w = make(); let days = 0, months = 0; for (let i = 0; i < 20 * DAY * MONTH_DAYS; i++) { w.tick(); for (const e of w.events) if (e.t === 'day') { days++; if (e.month) months++; } w.events.length = 0; } expect([days, months]).toEqual([MONTH_DAYS, 1]);
  });
  it('в миссии ночи нет, пока её не включит сценарий; счёт дней не сбивается', () => {
    const w = make('ashes'); w.setClock({ hour: 0 }); expect(w.isNight()).toBe(false); w.setClock({ nights: true, weekday: SATURDAY, hour: 23 }); expect([w.isNight(), w.weekday, w.date.days]).toEqual([true, SATURDAY, 0]);
    for (let i = 0; i < 20 * DAY / 12; i++) w.tick(); expect([w.weekday, w.date.days]).toEqual([6, 1]); w.setClock({ hour: 12 }); expect(w.date.days).toBe(1); for (let i = 0; i < 20 * DAY; i++) w.tick(); expect(w.date.days).toBe(2);
    w.setClock({ hour: 1, hold: true }); for (let i = 0; i < 20 * DAY; i++) w.tick(); expect([w.isNight(), Math.round(w.date.hour), w.date.days]).toEqual([true, 1, 2]); w.setClock({ hold: false }); for (let i = 0; i < 20 * DAY / 3; i++) w.tick(); expect(w.isNight()).toBe(false);
  });
});
