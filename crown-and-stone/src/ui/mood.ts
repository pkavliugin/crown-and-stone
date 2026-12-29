import type { Game } from '../game';
import { BUILDINGS, BuildingId, isPeaceful } from '../sim/defs';
import { CALM, MONUMENTS, TAXES, TAX_EVERY, moodName } from '../sim/mood';
import { I } from './icons';
import { el } from './menu';

const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
/** Лицо в верхней полосе и лист под ним: из чего складывается настроение и какой налог брать. */
export class MoodPanel {
  readonly chip = el('button', 'res moodc', '<span></span><b></b>'); readonly panel = el('div', 'moodp paper'); open = false; private sig = ''; private face = '';
  constructor(private g: Game) {
    this.panel.style.display = 'none'; this.chip.onclick = () => { this.toggle(); this.chip.blur(); };
    this.panel.onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; if (b.dataset.tax) { const k = +b.dataset.tax; if (g.w.setTax(0, k)) g.sound.play(k ? 'coin' : 'click'); else g.deny(g.w.whyNotTax(0)); this.sig = ''; this.update(); } else this.toggle(false); };
  }
  toggle(on = !this.open) { if (on === this.open) return; this.open = on; this.panel.style.display = on ? '' : 'none'; this.chip.classList.toggle('on', on); this.g.sound.play('click'); this.sig = ''; this.update(); }
  update() {
    const w = this.g.w, p = w.players[0], m = Math.round(p.mood), goal = Math.round(p.moodGoal), face = m >= 60 ? 'joy' : m >= 40 ? 'calm' : 'sad';
    if (this.face !== face + m) { this.face = face + m; this.chip.children[0].innerHTML = I[face]; this.chip.children[1].textContent = String(m); this.chip.classList.toggle('good', face === 'joy'); this.chip.classList.toggle('poor', face === 'sad'); this.chip.title = `Настроение: ${m} из 100, ${moodName(m).toLowerCase()}. Здесь же налоги (N)`; this.chip.setAttribute('aria-label', this.chip.title); }
    if (!this.open) return; const parts = w.moodParts(0), why = w.whyNotTax(0), get = (k: number) => Math.round(w.taxYield(0, k)); const sig = [m, goal, p.tax, why, get(3), ...parts.map((q) => q.name + q.n)].join(); if (sig === this.sig) return; this.sig = sig;
    const d = m - CALM, T = TAXES[p.tax], miss = (['tavern', ...MONUMENTS] as BuildingId[]).filter((t) => !w.locked(0, t) && (!isPeaceful(t) || p.age >= BUILDINGS[t].age) && !w.buildings.some((b) => b.owner === 0 && b.type === t && b.done)).slice(0, 5);
    this.panel.innerHTML = `<h3><span>Настроение: ${m}. ${moodName(m)}</span><button aria-label="Закрыть" title="Закрыть">✕</button></h3><p>${d ? `Крестьяне работают на ${Math.abs(d)}% ${d > 0 ? 'быстрее' : 'медленнее'}.` : 'Крестьяне работают как обычно.'}${goal !== m ? ` ${goal > m ? 'Растёт' : 'Падает'} до ${goal}.` : ''}</p><div class="scale"><i style="left:${m}%"></i></div>`
      + `<ul>${parts.map((q, i) => `<li><span>${q.name}</span><b class="${i ? (q.n > 0 ? 'up' : 'dn') : ''}">${i ? signed(q.n) : q.n}</b></li>`).join('')}</ul>${miss.length ? `<p class="note">Ещё поднимут: ${miss.map((t) => BUILDINGS[t].name.toLowerCase()).join(', ')}.</p>` : ''}`
      + `<h4>Налог</h4><div class="seg">${TAXES.map((t, k) => `<button data-tax="${k}" class="${k === p.tax ? 'on' : ''}"${k && why ? ' disabled' : ''}>${t.name}</button>`).join('')}</div><p class="note">${why ? `${why}.` : p.tax ? `Казна получает ${get(p.tax)} золота раз в ${TAX_EVERY} секунд. Настроение ${signed(T.mood)}.` : `Сейчас люди не платят. Малый налог дал бы ${get(1)} золота раз в ${TAX_EVERY} секунд, настроение ${signed(TAXES[1].mood)}.`}</p>`;
  }
}
