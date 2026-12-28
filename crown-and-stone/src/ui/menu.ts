import { suggestQuality } from '../gpu';
import { store } from '../store';
import { I } from './icons';
import { progress } from '../progress';
import { MISSIONS } from '../sim/campaign';
import { DIFF, Difficulty } from '../sim/defs';
import { MAPS, generateMap } from '../sim/maps';
import type { GameOptions } from '../sim/world';
import { paintPreview } from '../render/preview';
import type { Quality } from '../render/view';

export interface Choice extends GameOptions { quality: Quality }
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
export const css = (c: number[], k = 1) => `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join()})`;

/** Автор игры и связь с ним: в главном меню и в окне паузы. */
export const AUTHOR = `<div class="author"><span>Автор игры <b>Petr Kavliugin</b></span><a href="https://t.me/Petr_Kavliugin" target="_blank" rel="noopener" title="Написать автору в Telegram">${I.telegram}@Petr_Kavliugin</a></div>`;

export function showMenu(ui: HTMLElement, start: (c: Choice) => void, sound: () => void, campaign: () => void) {
  const saved = JSON.parse(store.get('cs-opt2') ?? '{}') as Partial<Choice>; const st: Choice = { map: MAPS.some((m) => m.id === saved.map) ? saved.map! : 'valley', opponents: saved.opponents ?? 1, difficulty: saved.difficulty && DIFF[saved.difficulty] ? saved.difficulty : 'easy', quality: saved.quality ?? suggestQuality(), seed: 1 + Math.floor(Math.random() * 99999), big: saved.big ?? true };
  const save = () => store.set('cs-opt2', JSON.stringify(st));
  /** Ряд переключателей; возвращает сам ряд и функцию, которая отмечает выбранное. */
  const seg = (items: [string, string][], get: () => string, set: (v: string) => void) => {
    const box = el('div', 'seg');
    for (const [v, t] of items) { const q = el('button', '', t); q.dataset.v = v; q.onclick = () => { sound(); set(v); save(); draw(); }; box.append(q); }
    const mark = () => box.querySelectorAll('button').forEach((q) => { const on = q.dataset.v === get(); q.classList.toggle('on', on); q.setAttribute('aria-pressed', String(on)); });
    return { box, mark };
  };

  // ---------- заставка ----------
  const m = el('div', 'menu'), inn = el('div', 'in', `${CROWN}<h1>Корона<br>и Камень</h1>`), pick = el('div', 'pick'); m.innerHTML = AUTHOR; m.append(inn); ui.append(m);
  const won = MISSIONS.filter((q) => progress().stars[q.id]).length;
  const tale = el('button', 'btn go tale', `${I.crown}<span>Кампания<small>${won ? `Пройдено миссий: ${won} из ${MISSIONS.length}` : 'Лучшее начало для новых игроков'}</small></span>`); tale.onclick = () => { sound(); m.remove(); campaign(); };
  const free = el('button', 'btn free', `${I.army}<span>Свободная игра<small>Своя карта, соперники и сложность</small></span>`); free.onclick = () => { sound(); setup.style.display = ''; draw(); };
  const gfx = seg([['low', 'Простая'], ['medium', 'Средняя'], ['high', 'Высокая']], () => st.quality, (v) => (st.quality = v as Quality)), gl = el('div', 'gfx', '<span>Графика</span>'); gl.append(gfx.box);
  pick.append(tale, free); inn.append(pick, gl);

  // ---------- настройка свободной игры ----------
  const setup = el('div', 'setup'), box = el('div', 'panel'), head = el('header', '', '<h2>Свободная игра</h2>'), back = el('button', 'btn', 'Назад'); setup.style.display = 'none'; setup.append(box); m.append(setup); back.onclick = () => { sound(); setup.style.display = 'none'; }; head.append(back);
  const cards = el('div', 'maps'), cvs: HTMLCanvasElement[] = []; for (const q of MAPS) { const b = el('button', 'mapc'), c = el('canvas'); b.append(c, q.name); b.dataset.id = q.id; b.onclick = () => { sound(); st.map = q.id; draw(); }; cards.append(b); cvs.push(c); }
  const about = el('div', 'about'), desc = el('p'), other = el('button', 'btn', 'Другая местность'); other.title = 'Новый вариант этих же карт'; other.onclick = () => { sound(); st.seed = 1 + Math.floor(Math.random() * 99999); draw(); }; about.append(desc, other);
  const foes = seg([['1', '1'], ['2', '2'], ['3', '3']], () => String(st.opponents), (v) => (st.opponents = +v)), diff = seg(Object.entries(DIFF).map(([k, d]) => [k, d.name]), () => st.difficulty, (v) => (st.difficulty = v as Difficulty));
  const size = seg([['', 'Обычная'], ['1', 'Большая']], () => (st.big ? '1' : ''), (v) => (st.big = !!v));
  const opts = el('div', 'opts'), named = (title: string, e: HTMLElement) => { const b = el('div', '', `<h3>${title}</h3>`); b.append(e); return b; }, go = el('button', 'btn go', 'В бой'), hint = el('div', 'hint'); go.onclick = () => { save(); m.remove(); start(st); };
  opts.append(named('Размер карты', size.box), named('Соперники', foes.box), named('Сложность', diff.box), go); box.append(head, cards, about, opts, hint);

  let last = ''; const draw = () => {
    const mp = MAPS.find((q) => q.id === st.map)!; st.opponents = Math.min(st.opponents, mp.maxPlayers - 1); gfx.mark(); foes.mark(); diff.mark(); size.mark();
    cards.querySelectorAll<HTMLElement>('.mapc').forEach((c) => c.classList.toggle('on', c.dataset.id === st.map)); foes.box.querySelectorAll('button').forEach((b) => (b.disabled = +b.dataset.v! > mp.maxPlayers - 1)); desc.textContent = mp.desc; hint.textContent = DIFF[st.difficulty].desc;
    if (setup.style.display === 'none') return; const k = st.seed + ':' + st.opponents + st.big; if (k !== last) { last = k; /* по карте за кадр, чтобы меню не замирало */ const foes = st.opponents, seed = st.seed, next = (i: number) => { if (last !== k || i >= MAPS.length || !m.isConnected) return; paintPreview(cvs[i], generateMap(MAPS[i].id, seed, st.big), Math.min(MAPS[i].maxPlayers, foes + 1)); setTimeout(next, 0, i + 1); }; next(0); }
  };
  draw(); return m;
}
const CROWN = '<svg class="crown" viewBox="0 0 74 52" aria-hidden="true"><path d="M8 40 3 13l17 11L37 4l17 20 17-11-5 27z" fill="#f6c44f"/><path d="M37 4l17 20 17-11-5 27H37z" fill="#d9962a"/><path d="M8 43h58v7H8z" fill="#ffe59a"/><path d="M37 22l6 8-6 8-6-8z" fill="#3563c4"/><circle cx="3.5" cy="12" r="3.5" fill="#ffe59a"/><circle cx="37" cy="4" r="4" fill="#ffe59a"/><circle cx="70.5" cy="12" r="3.5" fill="#ffe59a"/></svg>';
