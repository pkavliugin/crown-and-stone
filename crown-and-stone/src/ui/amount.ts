// Выбор количества для торговли: минус, поле для своего числа, плюс и готовые значения.
import type { Peace, Town } from '../sim/peace';
import type { World } from '../sim/world';
import { el } from './menu';

const MAX = 9999;
/** Чем больше число, тем крупнее шаг: 5, 10, потом 50, потом 100. */
const hop = (n: number, up: boolean) => { const s = n < 20 || (!up && n === 20) ? 5 : n < 100 || (!up && n === 100) ? 10 : n < 500 || (!up && n === 500) ? 50 : 100; return up ? (Math.floor(n / s) + 1) * s : (Math.ceil(n / s) - 1) * s; };

interface Opts {
  name: string; /** Меньше нельзя; с чего начать после «всё». */ min: number; start: number; /** Готовые значения; null это «всё» или «без счёта». */ picks: number[]; none: { text: string; title: string };
  get(): number | null; set(n: number | null): void; click(): void; /** Применять число сразу, пока его набирают. */ live?: boolean; /** Строка под выбором. */ note?(): string;
}

export class Amount {
  readonly box = el('div', 'amount'); private input = el('input'); private picks: [HTMLElement, number | null][] = []; private hint = el('small'); private typed = false;
  constructor(private o: Opts) {
    const fit = (n: number) => Math.max(o.min, Math.min(MAX, Math.round(n)));
    const put = (cls: string, text: string, title: string, fn: () => void) => { const b = el('button', cls, text); b.title = title; b.setAttribute('aria-label', `${o.name}: ${title}`); b.onclick = () => { this.typed = false; o.click(); fn(); this.update(); b.blur(); }; this.box.append(b); return b; };
    const step = (up: boolean) => { const n = o.get(); o.set(n === null ? o.start : fit(hop(n, up))); }, i = this.input;
    this.box.append(el('span', '', o.name)); put('pm', '−', 'меньше', () => step(false)); this.box.append(i); put('pm', '+', 'больше', () => step(true));
    i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = 4; i.autocomplete = 'off'; i.placeholder = o.none.text; i.setAttribute('aria-label', o.name); i.title = 'Можно ввести своё число';
    const take = () => { const n = parseInt(i.value, 10); if (n > 0) o.set(fit(n)); };
    i.onfocus = () => i.select(); i.oninput = () => { this.typed = true; i.value = i.value.replace(/\D/g, ''); if (o.live) take(); };
    i.onblur = () => { if (this.typed && !o.live) take(); this.typed = false; this.update(); };
    // горячие клавиши игры не должны срабатывать, пока набирают число
    i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') this.typed = false; if (e.key === 'Enter' || e.key === 'Escape') i.blur(); };
    for (const n of o.picks) this.picks.push([put('pk', String(n), String(n), () => o.set(n)), n]); this.picks.push([put('pk', o.none.text, o.none.title, () => o.set(null)), null]); if (o.note) this.box.append(this.hint);
  }
  update() {
    const n = this.o.get(), text = n === null ? '' : String(n); if (!this.typed && this.input.value !== text) this.input.value = text;
    for (const [b, v] of this.picks) if (b.classList.contains('on') !== (v === n)) { b.classList.toggle('on', v === n); b.setAttribute('aria-pressed', String(v === n)); }
    const h = this.o.note?.() ?? ''; if (this.hint.textContent !== h) this.hint.textContent = h;
  }
}

/** Рынок: одно число и для покупки, и для продажи. */
export const marketAmount = (w: World, get: () => number | null, set: (n: number | null) => void, click: () => void) => new Amount({
  name: 'Сколько', min: 10, start: 100, picks: [50, 100, 500], none: { text: 'всё', title: 'купить на всё золото или продать весь запас' }, live: true, get, set, click,
  note: () => { const n = get(); return n === null ? 'Купить на всё золото или продать весь запас' : `Купить за ${w.bill(0, true, n)} золота, продать за ${w.bill(0, false, n)}`; },
});
/** Рынок: сколько изделий мастерских продать за раз. */
export const wareAmount = (get: () => number | null, set: (n: number | null) => void, click: () => void) => new Amount({ name: 'Изделия', min: 1, start: 10, picks: [5, 20], none: { text: 'всё', title: 'продать весь запас' }, live: true, get, set, click });
/** Вольный город: сколько всего продать и сколько закупить. Число убывает, пока караваны возят. */
export const townAmounts = (p: Peace, t: Town, click: () => void) => [false, true].map((buy) => new Amount({
  name: buy ? 'Закупить' : 'Продать', min: 10, start: 100, picks: [200, 500], none: { text: '∞', title: 'без счёта, пока не снимете товар' }, get: () => t.left[buy ? 'buy' : 'sell'], set: (n) => p.setLeft(t, buy, n), click,
}));
