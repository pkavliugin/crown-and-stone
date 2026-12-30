import type { Game } from '../game';
import { CRAFTING, CURIOS, FEAST, TRIP, WARES, WARE_IDS, Ware, useText } from '../sim/wares';
import type { Building, World } from '../sim/world';
import type { Cmd } from './hud';
import { I } from './icons';

const s = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
/** Значки изделий. */
export const WARE_SVG: Record<Ware, string> = {
  sweets: s('M12 1.500a4 4 0 0 0-3.400 6.100L4.500 7a2.200 2.200 0 0 0-.6 4.400l4.300.8-.4 3.300-2.600 3.700a2.200 2.200 0 0 0 3.600 2.500L12 17.800l3.200 3.900a2.200 2.200 0 0 0 3.600-2.500l-2.600-3.700-.4-3.300 4.300-.8a2.200 2.200 0 0 0-.6-4.400l-4.100.6A4 4 0 0 0 12 1.500z'),
  furniture: s('M5 2h3v9h8V2h3v20h-2.800v-5H7.800v5H5zM8 4h8v2H8zM8 7.500h8v2H8z'),
  pots: s('M8 2h8v2.500l-1.200 1.700C18 7.800 20 10.300 20 13.500c0 3.800-2.500 6.700-5 8.500H9c-2.500-1.800-5-4.700-5-8.500 0-3.200 2-5.700 5.200-7.300L8 4.500zM6.300 12h11.400v2H6.300z'),
  cloth: s('M3 3.500C5 2 8 2 9.500 3.500H21V14H10v5.500C8.500 22 4.500 22 3 19.500zM12 16h9v5h-9z'),
  ham: s('M14.500 2.500c4 0 7 2.600 7 6.300 0 5.200-5.200 8.700-10.200 8.500l-3 3a2.100 2.100 0 1 1-3.200.9 2.100 2.100 0 1 1 .6-3.500l2.800-2.900c-.6-5.300 1.500-12.300 6-12.300zm1.500 3.300a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z'),
  cider: s('M4 5h12v3h3.500A1.500 1.500 0 0 1 21 9.500v6A3.500 3.500 0 0 1 17.500 19H16v3H4zm12 5.500v6h1.300c.7 0 1.200-.5 1.200-1.200v-4.800zM5 1.500h10a2 2 0 0 1 1 2.500H4a2 2 0 0 1 1-2.500z'),
  jewels: s('M8.500 1.500h7L18.500 5 12 11.500 5.500 5zM12 9.500a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zm0 2.800a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400z'),
};
const pct = (n: number) => `${Math.round(n * 100)}%`;
const small = (l: Ware[]) => l.map((g) => WARES[g].name.toLowerCase()).join(', ');

/** Кнопки мастерских, ярмарочной площади и посольского двора. */
export function craftCommands(g: Game, b: Building, all: Building[]): Cmd[] {
  const p = g.w.peace!, out: Cmd[] = [], r = p.recipe(b);
  if (r) { const off = p.idleShops.has(b.id); out.push({ key: 'F', svg: off ? I.play : I.pause, label: off ? 'пуск' : 'стоп', on: off, name: off ? 'Снова за работу' : 'Остановить мастерскую', desc: off ? 'Мастера вернутся к работе.' : `Мастерская перестанет тратить сырьё${useText(r) ? '' : ' и время'}. Готовые изделия останутся на складе.`, act: () => { for (const q of all) if (p.idleShops.has(q.id) === off) p.toggle(q); g.sound.play('click'); } }); }
  if (b.type === 'fairground') { const l = p.feastWares(); out.push({ key: 'F', svg: I.gift, label: 'ярмарка', fork: !p.whyNotFeast(), name: 'Устроить ярмарку', desc: `Нужно по ${FEAST.n} штук хотя бы ${FEAST.kinds} видов изделий. ${l.length ? `Сейчас готовы: ${small(l)}. Выручка ${p.feastGold(b)} золота` : 'Пока ничего не готово. Изделия раскупят в полтора раза дороже'}, настроение +${FEAST.mood} на минуту, отношения со всеми знакомыми городами +${FEAST.bond}.`, cost: FEAST.cost, why: p.whyNotFeast(), act: () => { const why = p.holdFeast(b); if (why) g.deny(why); else g.sound.play('win', 0.6); } }); }
  if (b.type === 'embassy') for (const k of ['goods', 'curio'] as const) { const left = CURIOS.length - p.curios; out.push({ key: k === 'goods' ? 'Q' : 'W', svg: k === 'goods' ? I.coins : I.star, label: k === 'goods' ? 'товары' : `${p.curios} из ${CURIOS.length}`, on: p.trip?.kind === k, name: k === 'goods' ? 'Поход за товарами' : 'Поход за диковиной', desc: k === 'goods' ? `Путешественники вернутся через ${TRIP.time} секунд и привезут ${TRIP.gold[0]}–${TRIP.gold[1]} золота и ${TRIP.wares} изделий.` : `Через ${TRIP.time} секунд привезут диковину: каждая навсегда даёт городу небольшую прибавку.${left ? ` Осталось найти: ${left}. Каждая следующая дороже.` : ''}`, cost: p.tripCost(k), why: p.whyNotTrip(k), act: () => { const why = p.explore(k); if (why) g.deny(why); else g.sound.play('horn', 0.5); } }); }
  return out;
}
/** Чем занято здание: строка для нижней панели. Пустая, если сказать нечего. */
export function craftInfo(g: Game, b: Building): string {
  const w = g.w, p = w.peace!, r = p.recipe(b);
  if (r) { const why = p.whyIdle(b), n = p.helpers(b), v = p.speed(b); return `<p class="work">${WARE_SVG[r.ware]}<span>${WARES[r.ware].name}: <b>${p.wares[r.ware]} из ${p.store}</b></span></p><p>${why ? `<span class="warn">${why}.</span>` : `${CRAFTING.batch} штук за ${Math.round(CRAFTING.time / v)} с${useText(r) ? `, уходит ${useText(r, CRAFTING.batch)}` : ''}.`} ${n ? `Рядом ${r.near.word}${n > 1 ? ` (${n})` : ''}: ${r.near.must && n < 2 ? 'есть из чего делать' : `быстрее на ${pct(r.near.per * (r.near.must ? n - 1 : n))}`}.` : r.near.must ? '' : `Построите рядом: ${r.near.word}, и дело пойдёт на ${pct(r.near.per)} быстрее.`}</p>`; }
  if (b.type === 'guestyard') return `<p>Даёт место для ещё ${b.def.boost} караванов и расширяет склад: теперь в нём ${p.store} изделий каждого вида. Караванов: ${p.carts()} из ${p.room()}.</p>`;
  if (b.type === 'fairground') { const why = p.whyNotFeast(); return `<p>${why ? `${why}.` : `<b class="gift">Всё готово к ярмарке.</b> Выручка: ${p.feastGold(b)} золота.`}</p>`; }
  if (b.type === 'embassy') return `<p>${p.trip ? `<b class="gift">Путешественники в дороге,</b> вернутся через ${Math.ceil(p.trip.until - w.time)} с. ` : ''}${p.curios ? `Диковины: ${CURIOS.slice(0, p.curios).map((c) => `<span title="${c.tale}">${c.name.toLowerCase()} (${c.gain})</span>`).join('; ')}.` : 'Диковин пока нет. Отправьте путешественников в дальние страны.'}</p>`;
  return '';
}
/** Изделия, о которых уже есть что сказать: лежат на складе или их делает мастерская. */
export function knownWares(w: World): Ware[] { const p = w.peace; if (!p) return []; const have = new Set(w.buildings.filter((b) => b.owner === 0 && b.done && p.recipe(b)).map((b) => p.recipe(b)!.ware)); return WARE_IDS.filter((q) => p.wares[q] || have.has(q)); }
/** Кнопки рынка: продать изделия мастерских. lot: сколько штук, null значит всё, кроме того, что просят города. */
export function stallCommands(g: Game, lot: number | null): Cmd[] {
  const p = g.w.peace!; return knownWares(g.w).map((q) => {
    const c = WARES[q], count = () => lot ?? Math.max(0, p.spare(q)), n = count(), held = lot === null && p.wares[q] > n ? ` Ещё ${p.wares[q] - n} бережём для просьбы города.` : '';
    return { key: 'TYHVIOK'[WARE_IDS.indexOf(q)], svg: WARE_SVG[q], label: `+${p.stallPay(q, n)}`, name: lot === null ? `Продать весь запас ${c.of}` : `Продать ${n} ${c.of}`, desc: `Вы получите ${p.stallPay(q, n)} золота. На складе ${p.wares[q]}.${held} Вольные города платят за изделия больше, но туда их везёт караван.`, why: n < 1 ? 'Продавать нечего' : p.wares[q] < n ? `Нужно ${n} ${c.of}` : null, act: () => { const why = p.vend(q, count()); if (why) g.deny(why); else g.sound.play('coin'); } };
  });
}
/** Склад изделий под списком городов. Пусто, пока нет ни одной мастерской. */
export function waresHtml(g: Game): string {
  const p = g.w.peace!, l = knownWares(g.w); if (!l.length) return '';
  return `<div class="wares" title="Склад изделий">${l.map((q) => `<span class="${p.wares[q] >= p.store ? 'full' : ''}" title="${WARES[q].name}: ${p.wares[q]} из ${p.store}">${WARE_SVG[q]}${p.wares[q]}</span>`).join('')}</div>`;
}
