// Редкие находки свободной игры: на карте всего три особых места. Алтарь хранит артефакт, библиотека знание, в темнице ждёт герой.
import type { BuildingId, Cost, UnitId } from './defs';
import { Rng } from './rng';

export type SiteId = 'altar' | 'library' | 'prison';
/** Артефакты действуют сразу на всё королевство. */
export type RelicId = 'chalice' | 'banner' | 'seal' | 'keystone';
/** Знания открывают особое улучшение для зданий. */
export type LoreId = 'cannon' | 'fire' | 'gears';
export type HeroId = 'ratibor' | 'lada' | 'arina';
export type FindId = RelicId | LoreId | HeroId;

export const SITES: SiteId[] = ['altar', 'library', 'prison'];
export const isSite = (t: string): t is SiteId => (SITES as string[]).includes(t);
/** Захват: сколько секунд держать место, на каком расстоянии стоять и как далеко должен быть враг. */
export const CAPTURE = { time: 8, near: 3.5, clear: 7 };
export const SITE_INFO: Record<SiteId, { goal: string; hint: string; empty: string }> = {
  altar: { goal: 'Артефакт', hint: 'Подведите любого воина или крестьянина, чтобы забрать артефакт.', empty: 'Алтарь пуст: артефакт уже у вас.' },
  library: { goal: 'Знание', hint: 'Прогоните стражу и удержите место воинами 8 секунд. Из трёх свитков вы возьмёте один.', empty: 'Свитки вывезены в ваш замок.' },
  prison: { goal: 'Герой', hint: 'Прогоните стражу и удержите место воинами 8 секунд, чтобы освободить героя.', empty: 'Узник на свободе и служит вам.' },
};

export const RELICS: Record<RelicId, { name: string; desc: string }> = {
  chalice: { name: 'Чаша изобилия', desc: 'Поля дают на 25% больше еды.' },
  banner: { name: 'Знамя первого короля', desc: 'Все воины бьют сильнее: +2 к урону.' },
  seal: { name: 'Печать зодчего', desc: 'Улучшения зданий стоят на 25% дешевле.' },
  keystone: { name: 'Краеугольный камень', desc: 'Здания понемногу чинятся сами, если их не атакуют.' },
};
export interface Lore { name: string; desc: string; on: BuildingId[]; where: string; action: string; gain: string; cost: Cost; time: number }
export const LORE: Record<LoreId, Lore> = {
  cannon: { name: 'Чертёж пушки', desc: 'На замок и ратушу можно поставить пушку: далеко бьёт ядрами сразу по нескольким врагам.', on: ['castle', 'townhall'], where: 'замок, ратуша', action: 'Поставить пушку', gain: 'Бьёт ядрами на 12 клеток и задевает всех рядом с целью.', cost: { wood: 150, stone: 200, gold: 150 }, time: 30 },
  fire: { name: 'Рецепт греческого огня', desc: 'Стрелы, болты и ядра башен поджигают врага: он продолжает терять здоровье после попадания. С огненными стрелами огонь держится вдвое дольше.', on: ['tower'], where: 'сторожевые башни', action: 'Греческий огонь', gain: 'Всё, чем стреляет башня, поджигает врага: 24 урона за 4 секунды, броня не спасает. Огненные стрелы жгут вдвое дольше.', cost: { wood: 60, gold: 60 }, time: 16 },
  gears: { name: 'Секрет зубчатых колёс', desc: 'В лесопилку, рудник и мельницу можно встроить механизм: всё, что туда сдают, даёт на 25% больше.', on: ['lumbermill', 'mine', 'windmill'], where: 'лесопилка, рудник, мельница', action: 'Встроить механизм', gain: 'Сданное сюда даёт на 25% больше.', cost: { wood: 100, stone: 60, gold: 40 }, time: 20 },
};
export interface Hero { title: string; aura: string; skill: string; skillDesc: string; svg: 'hammer' | 'heart' | 'up'; none: string }
export const HEROES: Record<HeroId, Hero> = {
  ratibor: { title: 'Воевода Ратибор', aura: 'Воины рядом с ним бьют сильнее: +3 к урону.', skill: 'Сокрушающий удар', skillDesc: 'Наносит 70 урона всем врагам вокруг.', svg: 'hammer', none: 'Рядом нет врагов' },
  lada: { title: 'Знахарка Лада', aura: 'Лечит всех ваших бойцов рядом с собой.', skill: 'Живая вода', skillDesc: 'Сразу возвращает 90 здоровья каждому своему рядом.', svg: 'heart', none: 'Рядом нет раненых' },
  arina: { title: 'Соколица Арина', aura: 'Видит дальше всех и быстро ездит.', skill: 'Град стрел', skillDesc: 'Выпускает 12 стрел по ближайшим врагам, по 22 урона каждая.', svg: 'up', none: 'Рядом нет врагов' },
};
export const isHero = (t: UnitId | string): t is HeroId => t in HEROES;
/** Перезарядка умения и расстояния, на которых действуют герои. */
export const SKILL = { wait: 45, blow: 3.2, heal: 8, shots: 9.5, aura: 7 };
export const CANNON = { range: 12, dmg: 45, splash: 1.7, cooldown: 4.5 };
export const FIRE = { sec: 4, dmg: 3 };
export const LORE_YIELD = 1.25, CHALICE = 1.25, SEAL = 0.75;

const loreOf = new Map<BuildingId, LoreId>(); for (const id of Object.keys(LORE) as LoreId[]) for (const b of LORE[id].on) loreOf.set(b, id);
/** Какое знание подходит этому зданию. */
export const loreFor = (t: BuildingId) => loreOf.get(t);

interface Pt { x: number; z: number }
/**
 * Места находок: ровно по одному каждого вида. Все достижимы пешком от первого старта, лежат вдали от замков, лагерей и друг от друга
 * и не ближе к соперникам, чем к игроку: в этом краю находки ищет только он.
 */
export function siteSpots(n: number, open: (c: number) => boolean, starts: Pt[], away: Pt[], sizes: number[], seed: number, /** Искать и за водой, а не только там, куда дойдёт пеший. */ over = false): Pt[] {
  const rng = new Rng(seed ^ 0xa47e), S = starts[0], seen = new Uint8Array(n * n), q = [S.z * n + S.x + 4]; seen[q[0]] = 1;
  if (over) for (let c = 0; c < n * n; c++) if (open(c)) seen[c] = 1; while (q.length) { const c = q.pop()!; for (const d of [1, -1, n, -n]) { const e = c + d; if (e >= 0 && e < n * n && !seen[e] && open(e)) { seen[e] = 1; q.push(e); } } }
  const out: Pt[] = [], dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
  // сначала строгие требования, потом всё мягче: место найдётся на любой карте
  for (const s of sizes) for (let soft = 0, done = false; soft < 6 && !done; soft++) for (let t = 0; t < 400 && !done; t++) {
    const p = { x: rng.int(6, n - 7 - s), z: rng.int(6, n - 7 - s) }, k = 1 - soft * 0.15; if (dist(p, S) < Math.max(23, 27 * k) || starts.slice(1).some((e) => dist(p, e) < 24 * k || dist(p, e) + 8 + soft * 6 < dist(p, S))) continue;
    if (away.some((e) => dist(p, e) < 9 * k) || out.some((e) => dist(p, e) < n * 0.24 * k)) continue; const pad = soft > 3 ? 1 : 2; let ok = true;
    for (let j = p.z - pad; ok && j < p.z + s + pad; j++) for (let i = p.x - pad; i < p.x + s + pad; i++) if (!seen[j * n + i]) { ok = false; break; } if (ok) { out.push(p); done = true; }
  }
  return out;
}
