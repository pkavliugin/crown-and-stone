import { richStart } from './boon';
import { YANDEX } from '../platform';
import { suggestQuality } from '../gpu';
import { store } from '../store';
import { LANG, LANGS, Lang, setLang } from '../i18n';
import { assetUrl } from '../render/assets';
import { I } from './icons';
import { progress } from '../progress';
import { MISSIONS, SAGAS } from '../sim/campaign';
import { DIFF, Difficulty } from '../sim/defs';
import { MAPS, MapSize, SIZES, generateMap } from '../sim/maps';
import type { GameOptions } from '../sim/world';
import { paintPreview } from '../render/preview';
import { ChampId, isChamp, newChamp } from '../sim/heroes';
import { heroPicker } from './hero';
import { MAX_TOWNS, MIN_TOWNS } from '../sim/peace';
import { openBio, showCodex } from './codex';
import { SaveInfo, savedGames } from '../saves';
import { saveTitle, showSaves } from './saves';
import type { Assets } from '../render/assets';
import type { Quality } from '../render/view';

export interface Choice extends GameOptions { quality: Quality; /** Герой свободной игры; пустая строка, если без него. */ hero?: ChampId | ''; /** Мирная игра и сколько в ней вольных городов. */ calm?: boolean; towns?: number; /** Мир с испытаниями или спокойный. */ tough?: boolean }
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
export const css = (c: number[], k = 1) => `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join()})`;

/** Автор игры и связь с ним: в главном меню и в окне паузы. Яндекс Игры запрещают внешние ссылки, там остаётся только имя. */
export const AUTHOR = YANDEX ? '<div class="author"><span>Автор игры <b>Petr Kavliugin</b></span></div>' : `<div class="author"><span>Автор игры <b>Petr Kavliugin</b></span><a href="https://t.me/Petr_Kavliugin" target="_blank" rel="noopener" title="Написать автору в Telegram">${I.telegram}@Petr_Kavliugin</a></div>`;

/** Ролик за главным меню. Сначала виден первый кадр картинкой, ролик начинает грузиться после моделей игры и только если ничто не просит его не грузить. */
function film(after: Promise<unknown>): { box: HTMLElement; hold: HTMLButtonElement; play: (on: boolean) => void; end: () => void } {
  const box = el('div', 'film'), v = el('video'), hold = el('button', 'hold', I.pause), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, lean = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData; let held = false, gone = false;
  v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true; v.setAttribute('aria-hidden', 'true'); box.append(v); hold.hidden = true;
  const mark = () => { hold.innerHTML = held ? I.play : I.pause; hold.title = held ? 'Продолжить ролик' : 'Остановить ролик'; hold.setAttribute('aria-label', hold.title); }, run = () => void v.play().catch(() => {}); mark();
  v.onplaying = () => { v.classList.add('on'); hold.hidden = false; }; hold.onclick = () => { held = !held; mark(); if (held) v.pause(); else run(); };
  if (!document.getElementById('pack-bin') && !calm && !lean) void after.catch(() => {}).then(() => { if (gone) return; v.src = assetUrl('assets/', innerHeight > innerWidth ? 'intro-tall.mp4' : 'intro.mp4'); if (!held) run(); });
  return { box, hold, play: (on) => { if (!v.src || held) return; if (on) run(); else v.pause(); }, end: () => { gone = true; v.pause(); v.removeAttribute('src'); v.load(); } };
}

export function showMenu(ui: HTMLElement, start: (c: Choice, rich?: boolean) => void, sound: () => void, campaign: () => void, ready: Promise<Assets>, resume: (s: SaveInfo) => void, song: { music: boolean; setMusic(on: boolean): void }) {
  const saved = JSON.parse(store.get('cs-opt2') ?? '{}') as Partial<Choice>; const st: Choice = { map: MAPS.some((m) => m.id === saved.map) ? saved.map! : 'valley', opponents: saved.opponents ?? 1, difficulty: saved.difficulty && DIFF[saved.difficulty] ? saved.difficulty : 'easy', quality: saved.quality ?? suggestQuality(), seed: 1 + Math.floor(Math.random() * 99999), size: saved.size && SIZES[saved.size] ? saved.size : 'big', hero: saved.hero === '' || isChamp(saved.hero ?? '') ? saved.hero : 'vlada', calm: !!saved.calm, towns: Math.max(MIN_TOWNS, Math.min(MAX_TOWNS, saved.towns ?? 3)) };
  const save = () => store.set('cs-opt2', JSON.stringify(st));
  /** Ряд переключателей; возвращает сам ряд и функцию, которая отмечает выбранное. */
  const seg = (items: [string, string][], get: () => string, set: (v: string) => void) => {
    const box = el('div', 'seg');
    for (const [v, t] of items) { const q = el('button', '', t); q.dataset.v = v; q.onclick = () => { sound(); set(v); save(); draw(); }; box.append(q); }
    const mark = () => box.querySelectorAll('button').forEach((q) => { const on = q.dataset.v === get(); q.classList.toggle('on', on); q.setAttribute('aria-pressed', String(on)); });
    return { box, mark };
  };

  // ---------- заставка ----------
  const m = el('div', 'menu'), inn = el('div', 'in', `<h1>Корона<br>и Камень</h1><p class="motto">Стройте город. Ведите войско. Берите замки.</p>`), pick = el('div', 'pick'), clip = film(ready), leave = () => { clip.end(); crew.end(); m.remove(); }; m.append(clip.box, el('div', 'veil'), inn, clip.hold); m.insertAdjacentHTML('beforeend', AUTHOR); ui.append(m);
  const won = [...MISSIONS, ...SAGAS.flatMap((s) => s.missions)].filter((q) => progress().stars[q.id]).length;
  const tale = el('button', 'btn go tale', `${I.crown}<span>Кампании<small>${won ? `Пройдено миссий: ${won}` : 'Путь к короне и четыре героя'}</small></span>`); tale.onclick = () => { sound(); leave(); campaign(); };
  const free = el('button', 'btn free', `${I.army}<span>Свободная игра<small>Война с соперниками или мирная торговля</small></span>`); free.onclick = () => { sound(); setup.style.display = ''; clip.play(false); draw(); crew.run(true); };
  const gfx = seg([['low', 'Простая'], ['medium', 'Средняя'], ['high', 'Высокая']], () => st.quality, (v) => (st.quality = v as Quality)), gl = el('div', 'gfx', '<span>Графика</span>'); gl.append(gfx.box);
  const tongue = seg(LANGS, () => LANG, (v) => { if (v !== LANG) setLang(v as Lang); }), ln = el('div', 'lang', '<span>Язык</span>'); ln.append(tongue.box); tongue.mark(); gl.append(ln);
  const tune = seg([['1', 'Есть'], ['0', 'Нет']], () => (song.music ? '1' : '0'), (v) => { song.setMusic(v === '1'); tune.mark(); }), mu = el('div', 'lang', '<span>Музыка</span>'); mu.append(tune.box); tune.mark(); gl.append(mu);
  const book = el('button', 'btn book', `${I.book}<span>Энциклопедия<small>Здания, войско, находки и советы</small></span>`); book.onclick = () => { sound(); m.style.display = 'none'; clip.play(false); showCodex(ui, () => { m.style.display = ''; clip.play(true); book.focus({ preventScroll: true }); }, sound, { assets: ready, quality: st.quality }); };
  // начатая партия стоит первой: на следующий день достаточно одного нажатия
  const past = el('div', 'past'), offer = (l: SaveInfo[]) => {
    past.replaceChildren(); past.remove(); m.classList.toggle('has-past', !!l.length); tale.classList.toggle('go', !l.length); if (!l.length) return; const t = saveTitle(l[0]), on = el('button', 'btn go', `${I.play}<span>Продолжить<small>${t.name}, ${t.when}</small></span>`); on.onclick = () => { sound(); leave(); resume(l[0]); }; past.append(on);
    if (l.length > 1) { const more = el('button', 'btn more', `${I.save}<b>${l.length}</b>`); more.title = 'Все сохранения'; more.setAttribute('aria-label', 'Все сохранения'); more.onclick = () => { sound(); showSaves(ui, sound, (s) => { leave(); resume(s); }, offer); }; past.append(more); } pick.prepend(past);
  }; void savedGames().then((l) => { if (m.isConnected) offer(l); });
  pick.append(tale, free, book); inn.append(pick, gl);

  // ---------- настройка свободной игры ----------
  const setup = el('div', 'realm setup'), views = el('div'), head = el('header', '', '<h1>Свободная игра</h1>'), back = el('button', 'btn', 'Назад'), names = el('nav', 'maps'), plan = el('canvas', 'plan'), brief = el('section', 'brief'), word = el('div', 'word'), title = el('h2'), desc = el('p'), other = el('button', 'btn', 'Другая местность');
  setup.style.display = 'none'; m.append(setup); back.onclick = () => { sound(); setup.style.display = 'none'; clip.play(true); crew.run(false); }; head.append(back); plan.setAttribute('role', 'img'); plan.setAttribute('aria-label', 'План выбранной карты');
  for (const q of MAPS) { const b = el('button', '', q.name); b.dataset.id = q.id; b.onclick = () => { sound(); st.map = q.id; save(); draw(); }; names.append(b); }
  other.onclick = () => { sound(); st.seed = 1 + Math.floor(Math.random() * 99999); draw(); }; word.append(title, desc, other);
  const foes = seg([['1', '1'], ['2', '2'], ['3', '3']], () => String(st.opponents), (v) => (st.opponents = +v)), diff = seg(Object.entries(DIFF).map(([k, d]) => [k, d.name]), () => st.difficulty, (v) => (st.difficulty = v as Difficulty));
  const size = seg(Object.entries(SIZES), () => st.size!, (v) => (st.size = v as MapSize));
  const mode = seg([['war', 'Война'], ['calm', 'Мир'], ['tough', 'Испытания']], () => (st.calm ? (st.tough ? 'tough' : 'calm') : 'war'), (v) => { st.calm = v !== 'war'; st.tough = v === 'tough'; }), towns = seg([2, 3, 4, 5].map((n) => [String(n), String(n)]), () => String(st.towns), (v) => (st.towns = +v));
  const aims = el('div', 'aims'), play = el('div', 'play'), named = (t: string, e: HTMLElement) => { const b = el('div', '', `<h3>${t}</h3>`); b.append(e); return b; }, start1 = el('div', 'start'), go = el('button', 'btn go', 'В бой'), hint = el('div', 'hint'); const begin = (rich: boolean) => { save(); leave(); start({ ...st, peace: st.calm ? st.towns : undefined, trials: !!st.calm && !!st.tough, difficulty: st.calm ? 'novice' : st.difficulty, champ: st.hero ? newChamp(st.hero) : undefined }, rich); }; go.onclick = () => begin(false);
  const crew = heroPicker(() => st.hero!, (id) => { sound(); st.hero = id; save(); draw(); }, ready, (id) => { sound(); openBio(ui, id, sound); });
  start1.append(go); const ad = YANDEX ? richStart(() => begin(true)) : null; if (ad) start1.append(ad); const rivals = named('Соперники', foes.box), folk = named('Вольные города', towns.box), hard = named('Сложность', diff.box); aims.append(named('Размер карты', size.box), rivals, folk); play.append(named('Режим', mode.box), hard, hint, start1); brief.append(word, aims, play); setup.append(views, el('div', 'shade'), head, names, crew.box, plan, brief);

  let last = '';
  /** Вид края сменяется плавно: новый снимок ложится поверх прежнего. */
  const look = (land: string) => { if (views.lastElementChild?.classList.contains(land)) return; const v = el('div', `scene ${land}`); views.append(v); while (views.children.length > 2) views.firstElementChild!.remove(); };
  const draw = () => {
    const mp = MAPS.find((q) => q.id === st.map)!; st.opponents = Math.min(st.opponents, mp.maxPlayers - 1); gfx.mark(); foes.mark(); diff.mark(); size.mark(); crew.mark(); title.textContent = mp.name; desc.textContent = mp.desc; hint.textContent = st.calm ? st.tough ? 'Мир с испытаниями: караваны и союзы, но бывают набеги разбойников, хищники, снегопады, неурожай и пожары. Пригодятся стража, башни и колодец.' : 'Спокойный мир без врагов и сражений. Растите город, водите караваны в вольные города и заключите союз с каждым.' : DIFF[st.difficulty].desc; mode.mark(); towns.mark(); rivals.hidden = hard.hidden = !!st.calm; folk.hidden = !st.calm; go.textContent = st.calm ? 'В путь' : 'В бой';
    names.querySelectorAll<HTMLElement>('button').forEach((c) => { const on = c.dataset.id === st.map; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); }); foes.box.querySelectorAll('button').forEach((b) => (b.disabled = +b.dataset.v! > mp.maxPlayers - 1));
    if (setup.style.display === 'none') return; look(mp.isles ? 'isles' : mp.sea ? 'sea' : mp.biome); const k = [st.map, st.seed, st.calm ? 0 : st.opponents, st.size].join(); if (k === last) return; last = k;
    setTimeout(() => { if (last !== k || !m.isConnected) return; paintPreview(plan, generateMap(mp.id, st.seed, st.size), st.calm ? 1 : Math.min(mp.maxPlayers, st.opponents + 1)); plan.classList.remove('laid'); void plan.offsetWidth; plan.classList.add('laid'); }, 30);
  };
  draw(); return m;
}
