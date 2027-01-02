import { RES, Res } from '../sim/defs';
import type { World } from '../sim/world';
import { canReward, rewarded } from '../platform';
import { el } from './menu';

/** Награды за просмотр рекламы в версии для Яндекс Игр. Всё это добавка: начать, продолжить и выиграть можно и без рекламы, этого требует площадка. */
export const BOON = {
  /** Полная казна в начале партии или после поражения: столько каждого ресурса. */
  start: 200,
  /** Дар купцов: когда приходит первый раз, через сколько секунд игры снова и сколько привозит в каждую эпоху. */
  first: 240, every: 420, gift: (age: number) => 150 + 100 * age,
};
export const enrich = (w: World) => { for (const r of RES) w.players[0].res[r] += BOON.start; };

const GIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 8H4v4h7zm2 0v4h7V8zM5 13.5V21h6v-7.5zm8 0V21h6v-7.5zM12 7C9 7 6.5 6 7 4s4-1 5 3c1-4 4.5-5 5-3s-2 3-5 3z"/></svg>';
const FILM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3zm7 3.5v7l6-3.5z" fill-rule="evenodd"/></svg>';
/** Кнопка «посмотреть рекламу»: что получит игрок, написано на ней самой. */
export function adButton(name: string, gain: string, done: () => void): HTMLButtonElement | null {
  if (!canReward()) return null;
  const b = el('button', 'btn ad', `${FILM}<span>${name}<small></small></span>`) as HTMLButtonElement, small = b.querySelector('small')!; small.textContent = gain;
  b.onclick = async () => { b.disabled = true; small.textContent = 'Открываем рекламу…'; const ok = await rewarded(); if (!b.isConnected) return; if (ok) return done(); b.disabled = false; small.textContent = 'Рекламу не показали до конца, награды нет. Можно попробовать ещё раз.'; };
  return b;
}
export const richStart = (done: () => void) => adButton('С полной казной', `За рекламу: +${BOON.start} каждого ресурса`, done);
export const richAgain = (done: () => void) => adButton('Начать заново с подмогой', `За рекламу: +${BOON.start} каждого ресурса`, done);

/** Дар купцов: игрок сам выбирает, чего не хватает, и смотрит рекламу. Без рекламы купцы просто уходят. */
export function giftDialog(d: HTMLElement, w: World, img: (r: Res) => string, take: (r: Res, n: number) => void, close: () => void) {
  const n = BOON.gift(w.players[0].age), NAMES: Record<Res, string> = { wood: 'Дерево', food: 'Еда', stone: 'Камень', gold: 'Золото' }; let pick: Res = 'gold';
  d.innerHTML = `<h2>Дар купцов</h2><p class="lead">Купцы готовы помочь городу. Выберите, что привезти, и посмотрите рекламу: +${n} сразу в казну.</p>`;
  const row = el('div', 'gifts'), list = RES.map((r) => { const b = el('button', 'btn', `${img(r)}<span>${NAMES[r]}<small>+${n}</small></span>`); b.onclick = () => { pick = r; mark(); }; row.append(b); return [r, b] as const; }), mark = () => list.forEach(([r, b]) => { b.classList.toggle('on', r === pick); b.setAttribute('aria-pressed', String(r === pick)); }); mark();
  const btns = el('div', 'btns'), ad = adButton('Посмотреть рекламу', `Награда: +${n} выбранного ресурса`, () => take(pick, n)), no = el('button', 'btn', 'Не сейчас'); no.onclick = close; if (ad) { ad.classList.add('go'); btns.append(ad); } btns.append(no); d.append(row, btns);
}
/** Значок дара на экране партии. */
export const giftBadge = (open: () => void) => { const b = el('button', 'adgift panel', `${GIFT}<span>Дар за рекламу</span>`); b.style.display = 'none'; b.onclick = () => { b.blur(); open(); }; return b; };
