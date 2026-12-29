// Календарь: сутки, дни недели, месяцы. Все сроки правятся здесь.
import type { Biome } from './maps';

/** Сколько секунд игры длятся сутки: три минуты, из них полторы светло. */
export const DAY = 180;
/** Дней в месяце. Месяц равен неделе, поэтому в каждом ровно одна суббота, а умения «раз в месяц» успевают вернуться за партию: 21 минута. */
export const MONTH_DAYS = 7;
/** Секунд игры в месяце. */
export const MONTH = DAY * MONTH_DAYS;
export const WEEKDAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
export const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
export const [MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY] = [0, 1, 2, 3, 4, 5, 6];
export const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_OF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
/** С какого месяца начинается игра в каждом краю: погода на карте не меняется. */
const FIRST_MONTH: Record<Biome, number> = { summer: 5, autumn: 8, winter: 11, desert: 3 };

/** С чего начинается отсчёт. */
export interface ClockStart { /** 0 январь. */ month: number; /** Число, с 1. */ day: number; /** 0 понедельник. */ weekday: number; /** Час, 0..24. */ hour: number; /** false: дни идут, но ночь не наступает. */ nights: boolean; /** true: время суток стоит на месте. */ hold?: boolean }
export interface GameDate {
  /** Число месяца, с 1. */ day: number; /** 0 январь. */ month: number; /** 0 понедельник. */ weekday: number; /** Час с дробной частью, 0..24. */ hour: number;
  /** Сколько полуночей и сколько первых чисел прошло с начала партии. Умения «раз в месяц» сравнивают months. */ days: number; months: number;
}
/** Четверг, утро, 4-е число: первая суббота через пять минут, новый месяц через одиннадцать. */
export const clockStart = (b: Biome): ClockStart => ({ month: FIRST_MONTH[b], day: 4, weekday: THURSDAY, hour: 8, nights: true });
export function dateAt(time: number, s: ClockStart): GameDate {
  const t = time / DAY + s.hour / 24 + 1e-9, days = Math.floor(t), d = s.day - 1 + days, months = Math.floor(d / MONTH_DAYS);
  return { day: (d % MONTH_DAYS) + 1, month: (s.month + months) % 12, weekday: (s.weekday + days) % 7, hour: (t - days) * 24, days, months };
}
const smooth = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Насколько темно в этот час: 0 днём, 1 глубокой ночью. Смеркается с 19 до 22, светает с 4 до 7. */
export const darkness = (hour: number) => (hour > 12 ? smooth(19, 22, hour) : 1 - smooth(4, 7, hour));
export const dateText = (d: GameDate) => `${d.day} ${MONTHS_OF[d.month]}`;
