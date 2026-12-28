import { isOpen, missionStart, progress } from '../progress';
import { DIFF, Difficulty, PLAYER_COLORS } from '../sim/defs';
import { Choice as Fork, Goal, Line, MISSIONS, Who } from '../sim/campaign';
import { suggestQuality } from '../gpu';
import { store } from '../store';
import { Choice, el } from './menu';

/** Гербы говорящих: цвет и знак на щите. */
const PEOPLE: Record<Who, { name: string; c: string; d: string }> = {
  ostromir: { name: 'Граф Остромир', c: PLAYER_COLORS[3].css, d: 'M20 9c-6 3-8 8-6 13 1 2 3 4 5 4v6h2v-6c2 0 4-2 5-4 2-5 0-10-6-13z' },
  rogvold: { name: 'Барон Рогволд', c: PLAYER_COLORS[1].css, d: 'M19 9h2v3c4-3 8-2 9 0-2 1-2 6 0 8-1 2-5 3-9 0v12h-2z' },
  stefania: { name: 'Герцогиня Стефания', c: PLAYER_COLORS[2].css, d: 'M10 28l-2-13 7 6 5-10 5 10 7-6-2 13zM10 30h20v3H10z' },
  zhdan: { name: 'Атаман Ждан', c: '#7a5b3a', d: 'M13 10c12 2 16 8 16 20l-2-1C26 19 22 14 12 12zM12 31l13-13-1-3 5-2-2 5-3-1-11 15z' },
  elder: { name: 'Староста Добрыня', c: PLAYER_COLORS[0].css, d: 'M20 10 10 19h3v11h5v-7h4v7h5V19h3z' },
};
export const shield = (w: Who) => `<svg class="shield" viewBox="0 0 40 44" aria-hidden="true"><path d="M3 3h34v19c0 10-8 16-17 20C11 38 3 32 3 22z" fill="${PEOPLE[w].c}" stroke="#efd08a" stroke-width="2"/><path d="M20 4h16v18c0 9-7 15-16 19z" fill="#0002"/><path d="${PEOPLE[w].d}" fill="#fff3d6"/></svg>`;
export const starRow = (n: number) => `<span class="stars" role="img" aria-label="Звёзд: ${n} из 3">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;

// ---------- в игре: цели и реплики ----------
const clock = (s: number) => `${(s / 60) | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function goalsHtml(title: string, goals: Goal[], touch: boolean) {
  const row = (g: Goal) => `<li class="${g.state}"><i>${g.state === 'done' ? '✓' : g.state === 'fail' ? '✕' : '•'}</i><span>${touch && g.touch ? g.touch : g.text}${g.state === 'open' && g.need && g.need > 1 ? ` <b>${g.have ?? 0}/${g.need}</b>` : ''}${g.state === 'open' && g.left !== undefined ? ` <b>${clock(g.left)}</b>` : ''}</span></li>`;
  const foe = goals.filter((g) => g.rival), main = goals.filter((g) => !g.optional && !g.rival), open = main.filter((g) => g.state !== 'done'), done = main.length - open.length, extra = goals.filter((g) => g.optional);
  return `<h3>${title}</h3><ul>${open.map(row).join('')}</ul>${foe.map((g) => `<div class="foe">${g.text}: <b>${g.have ?? 0}/${g.need}</b></div>`).join('')}${done ? `<div class="was">Выполнено: ${done}</div>` : ''}${extra.length ? `<div class="rw">Дополнительно</div><ul>${extra.map(row).join('')}</ul>` : ''}`;
}
/** Реплики персонажей: показываются по одной, щелчок листает дальше. */
export class Talk {
  private box = el('button', 'talk paper'); private list: Line[] = []; private left = 0; private cur: Line | null = null;
  constructor(ui: HTMLElement, private look: (x: number, z: number) => void) { this.box.style.display = 'none'; this.box.onclick = () => { const at = this.cur?.at; this.next(); if (at) this.look(at.x, at.z); this.box.blur(); }; ui.append(this.box); }
  add(l: Line) { this.list.push(l); if (!this.cur) this.next(); else this.left = Math.min(this.left, 4); }
  tick(dt: number) { if (this.cur && (this.left -= dt) <= 0) this.next(); }
  private next() {
    const l = (this.cur = this.list.shift() ?? null); this.box.style.display = l ? '' : 'none'; if (!l) return; this.left = 3.5 + l.text.length * 0.065;
    this.box.innerHTML = `${shield(l.who)}<span><b>${PEOPLE[l.who].name}</b>${l.text}${l.at ? '<em>Нажмите, чтобы увидеть место</em>' : ''}</span>`;
  }
}
export function forkHtml(f: Fork) { return `<h2>${f.title}</h2><div class="said">${shield(f.who)}<p>${f.text}</p></div><div class="btns fork">${f.options.map((o, i) => `<button class="btn" data-i="${i}"><b>${o.label}</b><small>${o.note}</small></button>`).join('')}</div>`; }

// ---------- карта кампании ----------
interface Stop { x: number; y: number; title: string }
const ROUTE: Stop[] = [
  { x: 118, y: 318, title: 'Пепел на Броду' }, { x: 176, y: 226, title: 'Лесное братство' }, { x: 236, y: 342, title: 'Три брода' }, { x: 352, y: 268, title: 'Красный замок' }, { x: 432, y: 352, title: 'Золотой остров' },
  { x: 520, y: 282, title: 'Последний обоз' }, { x: 598, y: 446, title: 'Жажда' }, { x: 618, y: 196, title: 'Зимний исход' }, { x: 712, y: 140, title: 'Белая стена' }, { x: 806, y: 84, title: 'Корона и Камень' },
];
const at = (l: number[][], f: (x: number, y: number, s: number) => string) => l.map(([x, y, s = 1]) => f(x, y, s)).join('');
const tree = (x: number, y: number, s: number) => `<path d="M${x} ${y - 15 * s}l${7 * s} ${14 * s}h${-14 * s}z" fill="#6f7f45"/><path d="M${x} ${y - 1}v${4 * s}" stroke="#5b4326" stroke-width="2"/>`;
const peak = (x: number, y: number, s: number) => `<path d="M${x - 24 * s} ${y}L${x} ${y - 40 * s}L${x + 24 * s} ${y}z" fill="#a08c6c" stroke="#5b4326" stroke-width="1.6"/><path d="M${x} ${y - 40 * s}l${9 * s} ${15 * s}-${6 * s} -${3 * s}-${4 * s} ${6 * s}-${8 * s} -${3 * s}z" fill="#fbf6ea"/>`;
const dune = (x: number, y: number, s: number) => `<path d="M${x - 24 * s} ${y}q${14 * s} ${-15 * s} ${26 * s} ${-4 * s}q${10 * s} ${-7 * s} ${22 * s} ${4 * s}" fill="none" stroke="#a9803f" stroke-width="2"/>`;
const LAND = 'M48 250C40 190 90 150 150 146c60-4 90-40 160-38 70 2 120 30 190 6C570 90 610 40 700 30c80-8 160 10 170 70 8 50-40 80-60 130-16 44 10 90-20 150-34 68-110 130-210 130-70 0-100-50-170-54-80-4-130 20-210 8C130 452 60 360 48 250z';
const MAP = `<svg viewBox="0 0 900 540" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><radialGradient id="cg" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#4f86bd"/><stop offset="1" stop-color="#28508a"/></radialGradient><clipPath id="cl"><path d="${LAND}"/></clipPath><filter id="cb"><feGaussianBlur stdDeviation="16"/></filter></defs>
<rect width="900" height="540" fill="url(#cg)"/><g fill="none" stroke="#cfe6f5"><path d="${LAND}" stroke-width="44" stroke-opacity=".12"/><path d="${LAND}" stroke-width="24" stroke-opacity=".2"/><path d="${LAND}" stroke-width="9" stroke-opacity=".5"/></g><path d="${LAND}" fill="#e6d09c" stroke="#5b4326" stroke-width="2.5"/>
<g clip-path="url(#cl)"><g filter="url(#cb)"><path d="M0 60h300l10 460H0z" fill="#8fb04a" opacity=".85"/><path d="M320 40h250l10 460H330z" fill="#d9893c" opacity=".6"/><path d="M490 390h380v150H470z" fill="#f0c25c" opacity=".85"/><path d="M590 0h310v330l-320 -10z" fill="#f6f5f0" opacity=".95"/></g><path d="M262 100c-30 60 24 110-6 170s-14 120 20 210" fill="none" stroke="#4f8fbe" stroke-width="13" stroke-linecap="round"/><ellipse cx="432" cy="350" rx="66" ry="42" fill="#4f8fbe" stroke="#376d97" stroke-width="2"/><ellipse cx="432" cy="354" rx="25" ry="14" fill="#e0c489"/></g>
${at([[96, 236], [120, 214], [146, 196, 1.2], [204, 198], [222, 226, 1.1], [150, 258], [92, 268, 0.9], [330, 170], [356, 158, 1.1], [382, 172], [470, 236], [492, 220, 1.1], [150, 400], [126, 412, 0.9], [330, 400, 0.9]], tree)}${at([[574, 128, 0.8], [650, 108], [684, 220, 1.1], [742, 226, 0.9], [752, 78, 1.1], [560, 250, 0.7], [838, 158, 0.8], [668, 74, 0.7]], peak)}${at([[540, 480], [610, 404, 0.8], [690, 462, 1.1], [620, 494, 0.8], [740, 390, 0.8]], dune)}
<path d="M${ROUTE.map((p) => `${p.x} ${p.y}`).join('L')}" fill="none" stroke="#8f2a1b" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/><g font-family="Alegreya" font-weight="800" fill="#5b4326" text-anchor="middle" font-size="24" letter-spacing="2" opacity=".75"><text x="206" y="424">Брод</text><text x="420" y="218">Озёра</text><text x="680" y="430">Пески</text><text x="722" y="296">Перевалы</text></g></svg>`;

export function showCampaign(ui: HTMLElement, go: (c: Choice) => void, back: () => void, sound: () => void, pick?: number) {
  const saved = JSON.parse(store.get('cs-opt2') ?? '{}') as Partial<Choice>; const p = progress(); let diff: Difficulty = saved.difficulty && DIFF[saved.difficulty] ? saved.difficulty : 'easy'; const next = MISSIONS.findIndex((m) => !p.stars[m.id]); let cur = pick ?? (next < 0 ? MISSIONS.length - 1 : next); if (!isOpen(cur)) cur = 0;
  const root = el('div', 'camp'), head = el('header', '', '<h1>Наследство Каменного Брода</h1>'), home = el('button', 'btn', 'В меню'); home.onclick = () => { sound(); root.remove(); back(); }; head.append(home); const map = el('div', 'cmap', MAP), page = el('section', 'page panel'); root.append(head, map, page); ui.append(root);
  const pins = ROUTE.map((s, i) => { const m = MISSIONS[i], open = isOpen(i), b = el('button', `pin${m && p.stars[m.id] ? ' won' : ''}${m ? '' : ' soon'}`, `<b>${i + 1}</b><span>${s.title}${m && p.stars[m.id] ? starRow(p.stars[m.id]) : ''}</span>`); b.style.left = (s.x / 900) * 100 + '%'; b.style.top = (s.y / 540) * 100 + '%'; b.disabled = !open; b.title = m ? (open ? s.title : 'Сначала пройдите предыдущую миссию') : 'Эта миссия ещё в работе'; b.onclick = () => { sound(); cur = i; draw(); }; map.append(b); return b; });
  const draw = () => {
    const m = MISSIONS[cur], st = missionStart(cur); pins.forEach((b, i) => b.classList.toggle('on', i === cur)); page.scrollTop = 0;
    page.innerHTML = `<div class="act">${m.act}. Миссия ${m.n}</div><h2>${m.title}</h2><div class="where">${m.place}, около ${m.minutes} минут</div><div class="letter">${shield(m.from)}<div>${m.letter.map((t) => `<p>${t}</p>`).join('')}<cite>${PEOPLE[m.from].name}</cite></div></div><h3>Цели</h3><ul>${m.goals.map((g) => `<li>${g}</li>`).join('')}</ul><h3>Звёзды</h3><ol class="st"><li>Победить</li><li>${m.bonus}</li><li>${m.third}</li></ol>${st.stars ? `<p class="gift">Запас за прошлую миссию (звёзд: ${st.stars}): по ${st.stars * 60} дерева и еды, по ${st.stars * 30} камня и золота.</p>` : ''}<h3>Сложность</h3><div class="seg">${(Object.keys(DIFF) as Difficulty[]).map((k) => `<button data-d="${k}" class="${k === diff ? 'on' : ''}" aria-pressed="${k === diff}">${DIFF[k].name}</button>`).join('')}</div>`;
    page.querySelectorAll<HTMLElement>('[data-d]').forEach((b) => (b.onclick = () => { sound(); diff = b.dataset.d as Difficulty; const y = page.scrollTop; draw(); page.scrollTop = y; })); const g = el('button', 'btn go', 'В путь'); g.onclick = () => { root.remove(); store.set('cs-opt2', JSON.stringify({ ...saved, difficulty: diff })); go(missionChoice(cur, diff, saved.quality)); }; page.append(g);
  };
  draw();
}
function missionChoice(i: number, difficulty: Difficulty, quality = suggestQuality()): Choice { const m = MISSIONS[i]; return { map: m.map, seed: m.seed, opponents: m.opponents, difficulty, quality, mission: missionStart(i) }; }
