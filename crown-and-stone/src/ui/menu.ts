import { suggestQuality } from '../gpu';
import { store } from '../store';
import { assetUrl } from '../render/assets';
import { I } from './icons';
import { progress } from '../progress';
import { MISSIONS } from '../sim/campaign';
import { DIFF, Difficulty } from '../sim/defs';
import { MAPS, MapSize, SIZES, generateMap } from '../sim/maps';
import type { GameOptions } from '../sim/world';
import { wood } from '../render/parchment';
import { paintPreview } from '../render/preview';
import type { Quality } from '../render/view';

export interface Choice extends GameOptions { quality: Quality }
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
export const css = (c: number[], k = 1) => `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join()})`;

/** Автор игры и связь с ним: в главном меню и в окне паузы. */
export const AUTHOR = `<div class="author"><span>Автор игры <b>Petr Kavliugin</b></span><a href="https://t.me/Petr_Kavliugin" target="_blank" rel="noopener" title="Написать автору в Telegram">${I.telegram}@Petr_Kavliugin</a></div>`;

/** Доски стола рисуются один раз, при первом показе карт. */
export const showDesk = (e: HTMLElement) => { e.classList.add('desk'); setTimeout(() => e.style.setProperty('--wood', `url("${wood()}")`), 60); };

/** Ролик за главным меню. Сначала виден первый кадр картинкой, ролик начинает грузиться после моделей игры и только если ничто не просит его не грузить. */
function film(after: Promise<unknown>): { box: HTMLElement; hold: HTMLButtonElement; play: (on: boolean) => void; end: () => void } {
  const box = el('div', 'film'), v = el('video'), hold = el('button', 'hold', I.pause), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, lean = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData; let held = false, gone = false;
  v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true; v.setAttribute('aria-hidden', 'true'); box.append(v); hold.hidden = true;
  const mark = () => { hold.innerHTML = held ? I.play : I.pause; hold.title = held ? 'Продолжить ролик' : 'Остановить ролик'; hold.setAttribute('aria-label', hold.title); }, run = () => void v.play().catch(() => {}); mark();
  v.onplaying = () => { v.classList.add('on'); hold.hidden = false; }; hold.onclick = () => { held = !held; mark(); if (held) v.pause(); else run(); };
  if (!document.getElementById('pack-bin') && !calm && !lean) void after.catch(() => {}).then(() => { if (gone) return; v.src = assetUrl('assets/', innerHeight > innerWidth ? 'intro-tall.mp4' : 'intro.mp4'); if (!held) run(); });
  return { box, hold, play: (on) => { if (!v.src || held) return; if (on) run(); else v.pause(); }, end: () => { gone = true; v.pause(); v.removeAttribute('src'); v.load(); } };
}

export function showMenu(ui: HTMLElement, start: (c: Choice) => void, sound: () => void, campaign: () => void, ready: Promise<unknown>) {
  const saved = JSON.parse(store.get('cs-opt2') ?? '{}') as Partial<Choice>; const st: Choice = { map: MAPS.some((m) => m.id === saved.map) ? saved.map! : 'valley', opponents: saved.opponents ?? 1, difficulty: saved.difficulty && DIFF[saved.difficulty] ? saved.difficulty : 'easy', quality: saved.quality ?? suggestQuality(), seed: 1 + Math.floor(Math.random() * 99999), size: saved.size && SIZES[saved.size] ? saved.size : 'big' };
  const save = () => store.set('cs-opt2', JSON.stringify(st));
  /** Ряд переключателей; возвращает сам ряд и функцию, которая отмечает выбранное. */
  const seg = (items: [string, string][], get: () => string, set: (v: string) => void) => {
    const box = el('div', 'seg');
    for (const [v, t] of items) { const q = el('button', '', t); q.dataset.v = v; q.onclick = () => { sound(); set(v); save(); draw(); }; box.append(q); }
    const mark = () => box.querySelectorAll('button').forEach((q) => { const on = q.dataset.v === get(); q.classList.toggle('on', on); q.setAttribute('aria-pressed', String(on)); });
    return { box, mark };
  };

  // ---------- заставка ----------
  const m = el('div', 'menu'), inn = el('div', 'in', `${CROWN}<h1>Корона<br>и Камень</h1><p class="motto">Стройте город. Ведите войско. Берите замки.</p>`), pick = el('div', 'pick'), clip = film(ready), leave = () => { clip.end(); m.remove(); }; m.append(clip.box, el('div', 'veil'), inn, clip.hold); m.insertAdjacentHTML('beforeend', AUTHOR); ui.append(m);
  const won = MISSIONS.filter((q) => progress().stars[q.id]).length;
  const tale = el('button', 'btn go tale', `${I.crown}<span>Кампания<small>${won ? `Пройдено миссий: ${won} из ${MISSIONS.length}` : 'Лучшее начало для новых игроков'}</small></span>`); tale.onclick = () => { sound(); leave(); campaign(); };
  const free = el('button', 'btn free', `${I.army}<span>Свободная игра<small>Своя карта, соперники и сложность</small></span>`); free.onclick = () => { sound(); setup.style.display = ''; clip.play(false); showDesk(setup); draw(); };
  const gfx = seg([['low', 'Простая'], ['medium', 'Средняя'], ['high', 'Высокая']], () => st.quality, (v) => (st.quality = v as Quality)), gl = el('div', 'gfx', '<span>Графика</span>'); gl.append(gfx.box);
  pick.append(tale, free); inn.append(pick, gl);

  // ---------- настройка свободной игры ----------
  const setup = el('div', 'setup'), work = el('div', 'work'), field = el('div', 'field'), big = el('canvas'), ribbon = el('div', 'ribbon'), box = el('div', 'vellum'), head = el('header', '', '<h2>Свободная игра</h2>'), back = el('button', 'btn quill', 'Назад');
  setup.style.display = 'none'; field.append(big, ribbon); work.append(field, box); setup.append(work); m.append(setup); back.onclick = () => { sound(); setup.style.display = 'none'; clip.play(true); }; head.append(back);
  const cards = el('div', 'maps'), cvs: HTMLCanvasElement[] = []; for (const q of MAPS) { const b = el('button', 'mapc'), c = el('canvas'); b.append(c, q.name); b.dataset.id = q.id; b.onclick = () => { sound(); st.map = q.id; draw(); }; cards.append(b); cvs.push(c); }
  const about = el('div', 'about'), desc = el('p'), other = el('button', 'btn quill', 'Другая местность'); other.title = 'Новый вариант этих же карт'; other.onclick = () => { sound(); st.seed = 1 + Math.floor(Math.random() * 99999); draw(); }; about.append(desc, other);
  const foes = seg([['1', '1'], ['2', '2'], ['3', '3']], () => String(st.opponents), (v) => (st.opponents = +v)), diff = seg(Object.entries(DIFF).map(([k, d]) => [k, d.name]), () => st.difficulty, (v) => (st.difficulty = v as Difficulty));
  const size = seg(Object.entries(SIZES), () => st.size!, (v) => (st.size = v as MapSize));
  const opts = el('div', 'opts'), named = (title: string, e: HTMLElement) => { const b = el('div', '', `<h3>${title}</h3>`); b.append(e); return b; }, go = el('button', 'btn go', 'В бой'), hint = el('div', 'hint'); go.onclick = () => { save(); leave(); start(st); };
  const hard = named('Сложность', diff.box); hard.append(hint); opts.append(named('Размер карты', size.box), named('Соперники', foes.box), hard); box.append(head, cards, about, opts, go);

  let last = '', shown = ''; const painted = new Set<string>();
  /** Выбранный лист крупно: та же карта, что и на маленьком листе. */
  const lay = () => { if (!painted.has(st.map) || shown === last + st.map) return; shown = last + st.map; const c = cvs[MAPS.findIndex((q) => q.id === st.map)]; big.width = c.width; big.height = c.height; big.getContext('2d')!.drawImage(c, 0, 0); big.classList.remove('laid'); void big.offsetWidth; big.classList.add('laid'); };
  const draw = () => {
    const mp = MAPS.find((q) => q.id === st.map)!; st.opponents = Math.min(st.opponents, mp.maxPlayers - 1); gfx.mark(); foes.mark(); diff.mark(); size.mark(); ribbon.textContent = mp.name;
    cards.querySelectorAll<HTMLElement>('.mapc').forEach((c) => { const on = c.dataset.id === st.map; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); foes.box.querySelectorAll('button').forEach((b) => (b.disabled = +b.dataset.v! > mp.maxPlayers - 1)); desc.textContent = mp.desc; hint.textContent = DIFF[st.difficulty].desc;
    if (setup.style.display === 'none') return; const k = st.seed + ':' + st.opponents + st.size + ':'; if (k === last) return lay();
    // по карте за раз, выбранная первой, чтобы меню не замирало
    last = k; painted.clear(); const foesN = st.opponents, seed = st.seed, queue = [mp, ...MAPS.filter((q) => q !== mp)], next = () => { const q = queue.shift(); if (last !== k || !q || !m.isConnected) return; paintPreview(cvs[MAPS.indexOf(q)], generateMap(q.id, seed, st.size), Math.min(q.maxPlayers, foesN + 1)); painted.add(q.id); lay(); setTimeout(next, 30); }; setTimeout(next, 30);
  };
  draw(); return m;
}
const CROWN = '<svg class="crown" viewBox="0 0 74 52" aria-hidden="true"><path d="M8 40 3 13l17 11L37 4l17 20 17-11-5 27z" fill="#f6c44f"/><path d="M37 4l17 20 17-11-5 27H37z" fill="#d9962a"/><path d="M8 43h58v7H8z" fill="#ffe59a"/><path d="M37 22l6 8-6 8-6-8z" fill="#3563c4"/><circle cx="3.5" cy="12" r="3.5" fill="#ffe59a"/><circle cx="37" cy="4" r="4" fill="#ffe59a"/><circle cx="70.5" cy="12" r="3.5" fill="#ffe59a"/></svg>';
