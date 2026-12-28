import { suggestQuality } from '../gpu';
import { store } from '../store';
import { progress } from '../progress';
import { MISSIONS } from '../sim/campaign';
import { DIFF, Difficulty } from '../sim/defs';
import { MAPS, generateMap } from '../sim/maps';
import type { GameOptions } from '../sim/world';
import { LOOK } from '../render/terrain';
import type { Quality } from '../render/view';
import { PLAYER_COLORS } from '../sim/defs';

export interface Choice extends GameOptions { quality: Quality }
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
export const css = (c: number[], k = 1) => `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join()})`;

export function paintMap(cv: HTMLCanvasElement, id: string, seed: number, players = 0) {
  const d = generateMap(id, seed), n = d.n, l = LOOK[d.info.biome]; cv.width = cv.height = n; const x = cv.getContext('2d')!, im = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = j * n + i, h = d.height[j * (n + 1) + i], hx = d.height[j * (n + 1) + i + 1]; let k = l.grassA; if (d.terrain[c] === 1) k = h < -0.9 ? l.deep : l.water; else if (d.terrain[c] === 2) k = l.rock; else if (h < 0.25) k = l.sand; else if (h > 1.5) k = l.grassB; const s = d.terrain[c] === 1 ? 1 : 1 + (h - hx) * 0.45; for (let q = 0; q < 3; q++) im.data[c * 4 + q] = Math.max(0, Math.min(255, k[q] * s * 255)); im.data[c * 4 + 3] = 255; }
  for (const q of d.nodes) { const k = q.type === 'tree' ? l.trees.tint[0].map((v) => v * 0.8) : q.type === 'gold' ? [1, 0.8, 0.2] : q.type === 'stone' ? [0.75, 0.77, 0.8] : q.type === 'berries' ? [0.85, 0.2, 0.3] : null; if (!k) continue; const s = q.type === 'gold' || q.type === 'stone' ? 2 : 1; for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) { const c = ((q.z + b) * n + q.x + a) * 4; for (let e = 0; e < 3; e++) im.data[c + e] = k[e] * 255; } }
  x.putImageData(im, 0, 0); d.starts.slice(0, players).forEach((s, i) => { x.fillStyle = '#140d08'; x.beginPath(); x.arc(s.x, s.z, 5.4, 0, 7); x.fill(); x.fillStyle = PLAYER_COLORS[i].css; x.beginPath(); x.arc(s.x, s.z, 4, 0, 7); x.fill(); });
}
export function showMenu(ui: HTMLElement, start: (c: Choice) => void, sound: () => void, campaign: () => void) {
  const saved = JSON.parse(store.get('cs-opt2') ?? '{}') as Partial<Choice>; const st: Choice = { map: MAPS.some((m) => m.id === saved.map) ? saved.map! : 'valley', opponents: saved.opponents ?? 1, difficulty: saved.difficulty && DIFF[saved.difficulty] ? saved.difficulty : 'easy', quality: saved.quality ?? suggestQuality(), seed: 1 + Math.floor(Math.random() * 99999) };
  const m = el('div', 'menu'), inn = el('div', 'in', `<h1>Корона и Камень</h1><p class="sub">Найдите богатства, отстройте город, соберите войско и разрушьте замки соперников раньше, чем они доберутся до вашего.</p>`); const won = MISSIONS.filter((q) => progress().stars[q.id]).length, tale = el('button', 'tale', `<span><b>Кампания</b>${won ? `Пройдено миссий: ${won} из ${MISSIONS.length}` : 'Поднимите сожжённую деревню и отстойте броды. Лучшее начало для новых игроков'}</span><i>${won ? 'Продолжить' : 'Начать'}</i>`); tale.onclick = () => { sound(); m.remove(); campaign(); }; inn.append(tale, el('h3', '', 'Свободная игра')); m.append(inn); ui.append(m); const cards = el('div', 'maps'); inn.append(cards); const cvs: HTMLCanvasElement[] = [];
  const opts = el('div', 'opts'); const seg = (title: string, items: [string, string][], get: () => string, set: (v: string) => void) => { const b = el('div', '', `<h3>${title}</h3>`), s = el('div', 'seg'); for (const [v, t] of items) { const q = el('button', '', t); q.dataset.v = v; q.onclick = () => { sound(); set(v); draw(); }; s.append(q); } b.append(s); opts.append(b); return () => s.querySelectorAll('button').forEach((q) => { q.classList.toggle('on', q.dataset.v === get()); }); };
  const s1 = seg('Соперники', [['1', '1'], ['2', '2'], ['3', '3']], () => String(st.opponents), (v) => (st.opponents = +v)); const s2 = seg('Сложность', Object.entries(DIFF).map(([k, d]) => [k, d.name]), () => st.difficulty, (v) => (st.difficulty = v as Difficulty)); const s3 = seg('Графика', [['low', 'Простая'], ['medium', 'Средняя'], ['high', 'Высокая']], () => st.quality, (v) => (st.quality = v as Quality));
  for (const q of MAPS) { const b = el('button', 'mapc'), c = el('canvas'); b.append(c, el('b', '', q.name), el('span', '', q.desc)); b.dataset.id = q.id; b.onclick = () => { sound(); st.map = q.id; draw(); }; cards.append(b); cvs.push(c); } const hint = el('div', 'hint'); inn.append(opts, hint); const go = el('div', 'start'), g = el('button', 'btn go', 'В бой'), r = el('button', 'btn', 'Другая местность'); go.append(g, r); inn.append(go);
  let last = ''; const draw = () => { const mp = MAPS.find((q) => q.id === st.map)!; st.opponents = Math.min(st.opponents, mp.maxPlayers - 1); cards.querySelectorAll<HTMLElement>('.mapc').forEach((c) => c.classList.toggle('on', c.dataset.id === st.map)); s1(); s2(); s3(); opts.querySelectorAll<HTMLButtonElement>('div:first-child .seg button').forEach((b) => { if (/^[123]$/.test(b.dataset.v!)) b.disabled = +b.dataset.v! > mp.maxPlayers - 1; }); hint.textContent = DIFF[st.difficulty].desc; const k = st.seed + ':' + st.opponents; if (k !== last) { last = k; MAPS.forEach((q, i) => paintMap(cvs[i], q.id, st.seed, Math.min(q.maxPlayers, st.opponents + 1))); } };
  r.onclick = () => { sound(); st.seed = 1 + Math.floor(Math.random() * 99999); draw(); }; g.onclick = () => { store.set('cs-opt2', JSON.stringify(st)); m.remove(); start(st); }; draw(); return m;
}
