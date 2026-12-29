// Настроение жителей, памятники и налоги. Числа правятся здесь.
import type { BuildingId } from './defs';

/** Обычное настроение: работа идёт с обычной скоростью. Каждый пункт выше или ниже меняет её на 1%. */
export const CALM = 50;
/** На сколько пунктов в секунду настроение движется к новому значению. */
export const MOOD_STEP = 1;
/** Под этим именем налоги открываются в миссиях кампании (список allow). */
export const TAX = 'tax';
export const TAX_AGE = 2;
/** Раз в столько секунд казна получает собранное. */
export const TAX_EVERY = 10;
/** Ступени налога: сколько золота платит крестьянин за один сбор и как это отзывается на настроении. */
export const TAXES = [
  { name: 'Нет', gold: 0, mood: 0 },
  { name: 'Малый', gold: 0.7, mood: -10 },
  { name: 'Средний', gold: 1.25, mood: -20 },
  { name: 'Большой', gold: 1.7, mood: -35 },
];
export const MONUMENTS: BuildingId[] = ['fountain', 'masters', 'column', 'bathhouse', 'theatre', 'ploughman', 'wayfarer', 'obelisk', 'clocktower', 'glasshouse'];
export const moodName = (m: number) => (m >= 80 ? 'Ликуют' : m >= 60 ? 'Довольны' : m >= 40 ? 'Спокойны' : m >= 25 ? 'Недовольны' : 'Ропщут');
/** Прибавка к скорости труда, в долях: 0.15 это на 15% быстрее. */
export const labour = (mood: number) => (mood - CALM) / 100;
export const clampMood = (m: number) => Math.max(0, Math.min(100, m));
