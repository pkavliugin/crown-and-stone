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
/** Места миссий на снимке королевства (public/assets/realm.jpg), в процентах; их печатает tools/film/still.cjs вместе со снимком. */
const ROUTE: { x: number; y: number }[] = [[10.45, 38.66], [20.41, 27.42], [23.85, 42.82], [38.82, 32.28], [47.58, 43.53], [57.79, 33.99], [70.29, 58.87], [67.33, 24.19], [75.69, 18.67], [83.21, 13.69]].map(([x, y]) => ({ x, y }));
const VW = 1425, VH = 797, STAR = 'M10 1.6l2.5 5.6 6.1.6-4.6 4.1 1.3 6L10 14.8l-5.3 3.1 1.3-6L1.4 7.8l6.1-.6z', star = (on = true) => `<svg class="st${on ? '' : ' off'}" viewBox="0 0 20 20" aria-hidden="true"><path d="${STAR}"/></svg>`;
const LOCK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 7V5.2a3.4 3.4 0 0 1 6.8 0V7H13v7H3V7zm1.7 0h3.4V5.2a1.7 1.7 0 0 0-3.4 0z"/></svg>';
/** Дорога: пройденная часть золотая, дальше точки. */
function road(open: number) {
  const q = ROUTE.map((p) => [(p.x * VW) / 100, (p.y * VH) / 100]), seg = (from: number, to: number) => { let d = `M${q[from]}`; for (let i = from; i < to; i++) { const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], e = q[Math.min(q.length - 1, i + 2)]; d += `C${b[0] + (c[0] - a[0]) / 7} ${b[1] + (c[1] - a[1]) / 7} ${c[0] - (e[0] - b[0]) / 7} ${c[1] - (e[1] - b[1]) / 7} ${c}`; } return d; };
  return `<svg class="road" viewBox="0 0 ${VW} ${VH}" fill="none" stroke-linecap="round" aria-hidden="true"><path d="${seg(0, q.length - 1)}" stroke="#08121c" stroke-opacity=".45" stroke-width="5"/><path d="${seg(open, q.length - 1)}" stroke="#f4e6c6" stroke-opacity=".75" stroke-width="2.2" stroke-dasharray="1 8"/><path d="${seg(0, open)}" stroke="#ffd36b" stroke-width="3"/></svg>`;
}

export function showCampaign(ui: HTMLElement, go: (c: Choice) => void, back: () => void, sound: () => void, pick?: number) {
  const saved = JSON.parse(store.get('cs-opt2') ?? '{}') as Partial<Choice>, p = progress(), next = MISSIONS.findIndex((m) => !p.stars[m.id]), last = next < 0 ? MISSIONS.length - 1 : next, sum = MISSIONS.reduce((n, m) => n + (p.stars[m.id] ?? 0), 0);
  let diff: Difficulty = saved.difficulty && DIFF[saved.difficulty] ? saved.difficulty : 'easy', cur = pick ?? last; if (!isOpen(cur)) cur = 0;
  const root = el('div', 'realm'), view = el('div', 'view'), land = el('div', 'land', road(last)), head = el('header', '', `<div><h1>Наследство Каменного Брода</h1><div class="sum">Пройдено ${MISSIONS.filter((m) => p.stars[m.id]).length} из ${MISSIONS.length} ${star()} ${sum} из ${MISSIONS.length * 3}</div></div>`), home = el('button', 'btn', 'В меню'), brief = el('section', 'brief');
  home.onclick = () => { sound(); root.remove(); back(); }; head.append(home); view.append(land); root.append(view, el('div', 'shade'), head, brief); ui.append(root);
  const pins = ROUTE.map((s, i) => { const m = MISSIONS[i], open = isOpen(i), got = p.stars[m.id] ?? 0, b = el('button', 'stop', `<i>${open ? i + 1 : LOCK}</i><span>${m.title}</span>${got ? `<em>${[1, 2, 3].map((k) => star(k <= got)).join('')}</em>` : ''}`); b.style.left = s.x + '%'; b.style.top = s.y + '%'; b.disabled = !open; b.setAttribute('aria-label', `${i + 1}. ${m.title}${open ? (got ? `, звёзд: ${got}` : '') : ', закрыта'}`); b.onclick = () => { sound(); cur = i; draw(); }; land.append(b); return b; });
  const draw = () => {
    const m = MISSIONS[cur], st = missionStart(cur); pins.forEach((b, i) => { b.classList.toggle('on', i === cur); b.setAttribute('aria-pressed', String(i === cur)); }); view.scrollLeft = (ROUTE[cur].x / 100) * land.offsetWidth - view.clientWidth / 2;
    brief.innerHTML = `<div class="word"><div class="act">${m.act}. Миссия ${m.n}, около ${m.minutes} минут</div><h2>${m.title}</h2>${m.letter.map((t) => `<p>${t}</p>`).join('')}<cite>${PEOPLE[m.from].name}</cite></div><div class="aims"><div class="goal"><h3>Цели</h3><ul>${m.goals.map((g) => `<li>${g}</li>`).join('')}</ul></div><div><h3>Звёзды</h3><ul>${['Победить', m.bonus, m.third].map((t) => `<li>${star()}${t}</li>`).join('')}</ul></div>${st.stars ? `<p class="gift">Запас за прошлую миссию: по ${st.stars * 60} дерева и еды, по ${st.stars * 30} камня и золота.</p>` : ''}</div><div class="play"><h3>Сложность</h3><div class="seg">${(Object.keys(DIFF) as Difficulty[]).map((k) => `<button data-d="${k}" class="${k === diff ? 'on' : ''}" aria-pressed="${k === diff}">${DIFF[k].name}</button>`).join('')}</div><div class="start"><button class="btn go">В путь</button></div></div>`;
    const levels = brief.querySelectorAll<HTMLElement>('[data-d]'); levels.forEach((b) => (b.onclick = () => { sound(); diff = b.dataset.d as Difficulty; levels.forEach((o) => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', String(o === b)); }); }));
    brief.querySelector<HTMLElement>('.start button')!.onclick = () => { root.remove(); store.set('cs-opt2', JSON.stringify({ ...saved, difficulty: diff })); go(missionChoice(cur, diff, saved.quality)); };
  };
  draw();
}
function missionChoice(i: number, difficulty: Difficulty, quality = suggestQuality()): Choice { const m = MISSIONS[i]; return { map: m.map, seed: m.seed, opponents: m.opponents, difficulty, quality, mission: missionStart(i) }; }
