import { ahead, gate, missionStart, progress, sagaDone, sagaOpen } from '../progress';
import { loadChamp, saveChamp } from '../champs';
import { CHAMPS, learnSkill, levelOf, pointsOf } from '../sim/heroes';
import { heroSheet, plainStudy } from './hero';
import { SAGAS, Saga, sagaOf } from '../sim/sagas';
import { BIO } from '../sim/sagas/bio';
import { DIFF, Difficulty, PLAYER_COLORS } from '../sim/defs';
import type { Assets } from '../render/assets';
import { Choice as Fork, Goal, HeroKey, Line, MISSIONS, MissionDef, Who, missionDef } from '../sim/campaign';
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
  vlada: { name: 'Влада Великодушная', c: '#b8476b', d: 'M20 31C9 23 9 17 11 14c3-4 8-2 9 2 1-4 6-6 9-2 2 3 2 9-9 17z' },
  anton: { name: 'Антон Красивый', c: '#3a3550', d: 'M11 11l5 4h8l5-4v11c0 5-4 8-9 8s-9-3-9-8zm5 9v3h2v-3zm6 0v3h2v-3z' },
  andrey: { name: 'Андрей Пряморукий', c: '#b0672a', d: 'M10 11h16v6h-6v14h-4V17h-6zM27 12l4 2-4 2z' },
  yaroslava: { name: 'Ярослава Солнцеликая', c: '#d69a1f', d: 'M20 14a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm-1-6h2v4h-2zm0 20h2v4h-2zM8 19h4v2H8zm20 0h4v2h-4zM11 12l1-1 3 3-1 1zm14 13 1-1 3 3-1 1zM11 28l3-3 1 1-3 3zm14-14 3-3 1 1-3 3z' },
  morok: { name: 'Магистр Морок', c: '#23262e', d: 'M25 9a11 11 0 1 0 5 17A10 10 0 0 1 25 9z' },
  gorazd: { name: 'Лекарь Горазд', c: '#4b7a52', d: 'M17 9h6v2h-1v6l6 11c1 2 0 3-2 3H14c-2 0-3-1-2-3l6-11v-6h-1z' },
  monday: { name: 'Барон Понедельник', c: '#6d7178', d: 'M11 11h18v19H11zm3 6v2h12v-2zm0 4v2h12v-2zm0 4v2h8v-2z' },
  clerk: { name: 'Писарь Вторник', c: '#4a6b8a', d: 'M29 9c-9 1-15 8-16 17l-3 6 2 1 3-6c8-1 13-8 14-18z' },
  wedge: { name: 'Клин, подмастерье', c: '#7d6a52', d: 'M12 10h16l-8 21z' },
  agafya: { name: 'Травница Агафья', c: '#5d7f3c', d: 'M19 31v-9c-6 0-9-4-9-9 5 0 8 2 9 5 1-5 4-8 10-9 0 7-3 12-8 13v9z' },
  luka: { name: 'Дядя Лука', c: '#7a4a2a', d: 'M9 17h10v3c0 5-2 8-5 8s-5-3-5-8zm10 0 12-5v3l-12 5z' },
  elisey: { name: 'Мастер Елисей', c: '#8a6b3a', d: 'M12 11h12v6h-4v14h-4V17h-4z' },
  rzha: { name: 'Ерёма, мастер Ржа', c: '#8c3b22', d: 'M20 9l3 7 7-2-4 6 4 6-7-2-3 7-3-7-7 2 4-6-4-6 7 2z' },
  seer: { name: 'Старая Веда', c: '#6a4a86', d: 'M20 11c6 0 11 5 13 9-2 4-7 9-13 9S9 24 7 20c2-4 7-9 13-9zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10z' },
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
const ROUTE: { x: number; y: number }[] = [[8.6, 36], [14, 24], [27, 23], [23.4, 37.5], [38.82, 31], [47.58, 43], [57.79, 33.5], [55, 57], [88, 65.5], [71, 50], [86, 43.5], [67.5, 31.5], [71, 18], [77.6, 21.5], [81.5, 10.5], [15, 51]].map(([x, y]) => ({ x, y }));
const VW = 1425, VH = 797, STAR = 'M10 1.6l2.5 5.6 6.1.6-4.6 4.1 1.3 6L10 14.8l-5.3 3.1 1.3-6L1.4 7.8l6.1-.6z', star = (on = true) => `<svg class="st${on ? '' : ' off'}" viewBox="0 0 20 20" aria-hidden="true"><path d="${STAR}"/></svg>`;
const LOCK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 7V5.2a3.4 3.4 0 0 1 6.8 0V7H13v7H3V7zm1.7 0h3.4V5.2a1.7 1.7 0 0 0-3.4 0z"/></svg>';
/** Дороги между миссиями: пройденные золотые, остальные точками. На развилке их две. */
function roads(links: [number, number, boolean][], at: { x: number; y: number }[], smooth: boolean) {
  const q = at.map((p) => [(p.x * VW) / 100, (p.y * VH) / 100]);
  const line = ([i, j]: [number, number, boolean]) => { const b = q[i], c = q[j]; if (smooth) { const a = q[Math.max(0, i - 1)], e = q[Math.min(q.length - 1, j + 1)]; return `M${b}C${b[0] + (c[0] - a[0]) / 7} ${b[1] + (c[1] - a[1]) / 7} ${c[0] - (e[0] - b[0]) / 7} ${c[1] - (e[1] - b[1]) / 7} ${c}`; } const mx = (b[0] + c[0]) / 2, my = (b[1] + c[1]) / 2, k = (j % 2 ? 1 : -1) * 0.12; return `M${b}Q${mx - (c[1] - b[1]) * k} ${my + (c[0] - b[0]) * k} ${c}`; };
  const all = links.map(line).join(''), won = links.filter((l) => l[2]).map(line).join(''), rest = links.filter((l) => !l[2]).map(line).join('');
  return `<svg class="road" viewBox="0 0 ${VW} ${VH}" fill="none" stroke-linecap="round" aria-hidden="true"><path d="${all}" stroke="#08121c" stroke-opacity=".45" stroke-width="5"/><path d="${rest}" stroke="#f4e6c6" stroke-opacity=".75" stroke-width="2.2" stroke-dasharray="1 8"/><path d="${won}" stroke="#ffd36b" stroke-width="3"/></svg>`;
}
const CROWN = { id: 'crown', name: 'Каменный Брод', title: 'Наследство Каменного Брода', pitch: 'Король умер, не назвав наследника, а ваш дом сожгли. Шестнадцать миссий от пепелища до короны и обратно домой: Рогволд, корсары, Стефания, предатель Остромир и древний Камень.', play: 'Лучшее начало для новых игроков: игра знакомит со всем по порядку.', missions: MISSIONS };
type Tale = Saga | typeof CROWN;
const isSaga = (t: Tale): t is Saga => t.id !== 'crown';
const sumStars = (t: Tale) => { const p = progress(); return t.missions.reduce((n, m) => n + (p.stars[m.id] ?? 0), 0); };
/** Сколько миссий нужно пройти до конца: на развилке считается одна дорога. */
const steps = (t: Tale) => { const p = progress(), done = new Set(t.missions.filter((m) => p.stars[m.id]).map((m) => m.n)).size; return { done, all: new Set(t.missions.map((m) => m.n)).size }; };

export function showCampaign(ui: HTMLElement, go: (c: Choice) => void, back: () => void, sound: () => void, ready: () => Promise<Assets>, from?: string, next = false) {
  if (!from) { showTales(ui, go, back, sound, ready); return; } const t = sagaOf(from) ?? CROWN, on = next ? ahead(t.missions)[0] : undefined; showMap(ui, t, go, () => showTales(ui, go, back, sound, ready, t.id), sound, ready, on?.id ?? from);
}

// ---------- выбор кампании: герои ----------
function showTales(ui: HTMLElement, go: (c: Choice) => void, back: () => void, sound: () => void, ready: () => Promise<Assets>, pick?: string) {
  const tales: Tale[] = [CROWN, ...SAGAS]; let cur = tales.find((t) => t.id === (pick ?? store.get('cs-tale'))) ?? CROWN;
  const root = el('div', 'realm setup tales'), views = el('div'), head = el('header', '', '<h1>Кампании</h1>'), home = el('button', 'btn', 'В меню'), names = el('nav', 'maps'), brief = el('section', 'brief');
  home.onclick = () => { sound(); root.remove(); back(); }; head.append(home); root.append(views, el('div', 'shade'), head, names, brief); ui.append(root);
  const items = tales.map((t) => { const open = !isSaga(t) || sagaOpen(t), b = el('button', '', `${t.name}${open ? '' : `<i class="lk">${LOCK}</i>`}<small>${isSaga(t) ? t.title : 'Первая кампания'}</small>`); b.onclick = () => { sound(); cur = t; draw(); }; names.append(b); return b; });
  const look = (id: string) => { if (views.lastElementChild?.classList.contains('t-' + id)) return; views.append(el('div', `scene t-${id}`)); while (views.children.length > 2) views.firstElementChild!.remove(); };
  const draw = () => {
    store.set('cs-tale', cur.id); look(cur.id); items.forEach((b, i) => { const on = tales[i] === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const open = !isSaga(cur) || sagaOpen(cur), s = steps(cur), hero = isSaga(cur) && cur.hero, c = hero ? loadChamp(hero) : null, left = SAGAS.filter((q) => q.hero && !sagaDone(q)).map((q) => q.name.split(' ')[0]);
    brief.innerHTML = `<div class="word"><div class="act">${isSaga(cur) ? cur.name : 'Первая кампания'}</div><h2>${cur.title}</h2><p>${cur.pitch}</p>${hero ? '<button class="btn bio-b">О герое</button>' : ''}</div><div class="aims"><div><h3>Как играть</h3><p>${cur.play}</p></div><div>${c ? `<h3>Герой</h3><p>Уровень ${levelOf(c)}${pointsOf(c) ? `, свободных очков навыков: ${pointsOf(c)}` : ''}. ${CHAMPS[c.id].gift}</p>` : `<h3>Путь</h3><p>${cur.id === 'night' ? 'Одна большая битва и все четыре героя сразу.' : 'Шестнадцать миссий и четыре решения, которые меняют историю.'}</p>`}</div></div><div class="play"><h3>${s.done ? `Пройдено ${s.done} из ${s.all}` : hero ? 'Восемь миссий и две развилки' : s.all > 1 ? `Миссий: ${s.all}` : 'Финал'} ${sumStars(cur) ? `<span class="got">${star()} ${sumStars(cur)}</span>` : ''}</h3><p class="hint">${open ? (hero ? 'Вся жизнь героя в четырёх главах. Дорогу на развилке выбираете вы, вторую можно пройти потом.' : '') : `Сначала пройдите кампании: ${left.join(', ')}.`}</p><div class="start"><button class="btn go"${open ? '' : ' disabled'}>${!open ? 'Закрыто' : s.done ? 'Продолжить' : 'Начать'}</button></div></div>`;
    if (hero) brief.querySelector<HTMLElement>('.bio-b')!.onclick = () => { sound(); openBio(ui, hero, sound); };
    brief.querySelector<HTMLElement>('.start button')!.onclick = () => { sound(); root.remove(); showMap(ui, cur, go, () => showTales(ui, go, back, sound, ready, cur.id), sound, ready); };
  }; draw();
}

// ---------- карта одной кампании ----------
function showMap(ui: HTMLElement, tale: Tale, go: (c: Choice) => void, back: () => void, sound: () => void, ready: () => Promise<Assets>, pick?: string) {
  const list = tale.missions, saved = JSON.parse(store.get('cs-opt2') ?? '{}') as Partial<Choice>, p = progress(), fresh = ahead(list), s = steps(tale), hero = isSaga(tale) ? tale.hero : undefined;
  const at = list.map((m, i) => (m.at ? { x: m.at[0], y: m.at[1] } : ROUTE[i])), links: [number, number, boolean][] = isSaga(tale) ? list.flatMap((m, j) => (m.after ?? []).map((a): [number, number, boolean] => { const i = list.findIndex((q) => q.id === a); return [i, j, !!p.stars[a] && (!!p.stars[m.id] || fresh.includes(m))]; })) : list.slice(1).map((_, i): [number, number, boolean] => [i, i + 1, !!p.stars[list[i].id]]);
  let diff: Difficulty = saved.difficulty && DIFF[saved.difficulty] ? saved.difficulty : 'easy', cur = list.find((m) => m.id === pick && gate(m.id, p) === 'open') ?? fresh[0] ?? list[list.length - 1]; if (gate(cur.id, p) !== 'open') cur = list[0];
  const root = el('div', 'realm'), view = el('div', 'view'), land = el('div', 'land'), ways = el('div', 'ways'), acts = [...new Set(list.map((m) => m.act))], tabs = el('nav', 'acts'), head = el('header', '', `<div><h1>${tale.title}</h1><div class="sum">Пройдено ${s.done} из ${s.all} ${star()} ${sumStars(tale)}</div></div>`), home = el('button', 'btn', 'К кампаниям'), brief = el('section', 'brief'), tools = el('div', 'tools');
  home.onclick = () => { sound(); root.remove(); back(); }; if (hero) { const a = el('button', 'btn bio-b', 'О герое'); a.onclick = () => { sound(); openBio(ui, hero, sound); }; tools.append(a); const b = el('button', 'btn', ''), label = () => { const n = pointsOf(loadChamp(hero)); b.innerHTML = `Навыки героя${n ? ` <b>${n}</b>` : ''}`; }; label(); b.onclick = () => { sound(); openSheet(ui, hero, sound, label); }; tools.append(b); } tools.append(home); head.append(tools); land.append(ways); view.append(land); if (acts.length > 1) head.firstElementChild!.append(tabs); root.append(view, el('div', 'shade'), head, brief); ui.append(root); let act = cur.act;
  /* глава выбирает, чьи точки крупные; остальные остаются огоньками на дороге */
  const chapters = acts.map((name) => { const l = list.filter((m) => m.act === name), open = l.some((m) => gate(m.id, p) === 'open'), done = l.every((m) => p.stars[m.id] || (m.twin && p.stars[m.twin])), b = el('button', open ? '' : 'far', ''); b.onclick = () => { sound(); act = name; const q = l.find((m) => fresh.includes(m)) ?? l.find((m) => gate(m.id, p) === 'open') ?? l[0]; cur = q; draw(); }; tabs.append(b); return { b, name, done, open }; });
  const pins = list.map((m, i) => {
    const g = gate(m.id, p), open = g === 'open', got = p.stars[m.id] ?? 0, b = el('button', `stop${open ? '' : ' shut'}${g === 'other' ? ' other' : ''}`, `<i>${open ? m.n : LOCK}</i><span>${m.title}</span>${got ? `<em>${[1, 2, 3].map((k) => star(k <= got)).join('')}</em>` : ''}`); b.style.left = at[i].x + '%'; b.style.top = at[i].y + '%';
    b.setAttribute('aria-label', `${m.n}. ${m.title}${open ? (got ? `, звёзд: ${got}` : '') : g === 'other' ? ', дорога не выбрана' : ', закрыта'}`); b.onclick = () => { sound(); cur = m; act = m.act; draw(); }; land.append(b); return b;
  });
  /* закрытую миссию можно прочитать заранее, но не начать */
  const why = (m: MissionDef) => {
    const g = gate(m.id, p); if (g === 'open') return ''; if (g === 'other') return 'Вы выбрали другую дорогу. Эта откроется, когда кампания будет пройдена.';
    const l = m.after?.map(missionDef) ?? [list[list.indexOf(m) - 1]]; return `Откроется после миссии ${l.map((q) => `«${q.title}»`).join(' или ')}.`;
  };
  const draw = () => {
    const m = cur, shut = why(m), i = list.indexOf(m), st = missionStart(m.id), fork = !!m.twin && !p.stars[m.id] && !p.stars[m.twin]; pins.forEach((b, j) => { b.classList.toggle('on', i === j); b.classList.toggle('dim', list[j].act !== act && i !== j); b.setAttribute('aria-pressed', String(i === j)); });
    chapters.forEach((c) => { const on = c.name === act, [n, ...t] = c.name.split('. '); c.b.classList.toggle('on', on); c.b.setAttribute('aria-pressed', String(on)); c.b.setAttribute('aria-label', `${c.name}${c.done ? ', пройдена' : c.open ? '' : ', впереди'}`); c.b.title = c.name; c.b.innerHTML = on ? `<b>${n}.</b> ${t.join('. ')}` : `<b>${n}</b>${c.done ? star() : ''}`; }); const near = links.filter(([, b]) => list[b].act === act); ways.innerHTML = `<div class="thin">${roads(links.filter((l) => !near.includes(l)), at, !isSaga(tale))}</div>${roads(near, at, !isSaga(tale))}`; view.scrollLeft = (at[i].x / 100) * land.offsetWidth - view.clientWidth / 2; const xs = at.filter((_, j) => list[j].act === act).map((q) => q.x), spare = Math.max(0, (land.offsetWidth - view.clientWidth) / 2), mid = (Math.min(...xs) + Math.max(...xs)) / 2; land.style.translate = getComputedStyle(land).position === 'absolute' ? `${Math.max(-spare, Math.min(spare, ((50 - mid) / 100) * land.offsetWidth))}px` : '';
    brief.innerHTML = `<div class="word"><div class="act">${fork ? `Развилка. ${m.road}` : `${isSaga(tale) ? m.place : m.act}. Миссия ${m.n}, около ${m.minutes} минут`}</div><h2>${m.title}</h2>${m.letter.map((t) => `<p>${t}</p>`).join('')}<cite>${PEOPLE[m.from].name}</cite></div><div class="aims"><div class="goal"><h3>Цели</h3><ul>${m.goals.map((g) => `<li>${g}</li>`).join('')}</ul></div><div><h3>Звёзды</h3><ul>${['Победить', m.bonus, m.third].map((t) => `<li>${star()}${t}</li>`).join('')}</ul></div>${fork ? `<p class="gift">Вторая дорога: «${missionDef(m.twin!).title}». Выбранная изменит финал, а другая закроется до конца кампании.</p>` : st.stars && !m.camp && !shut ? `<p class="gift">Запас за прошлую миссию: по ${st.stars * 60} дерева и еды, по ${st.stars * 30} камня и золота.</p>` : ''}</div><div class="play">${shut ? `<h3>Пока закрыта</h3><p class="hint">${shut}</p>` : `<h3>Сложность</h3><div class="seg">${(Object.keys(DIFF) as Difficulty[]).map((k) => `<button data-d="${k}" class="${k === diff ? 'on' : ''}" aria-pressed="${k === diff}">${DIFF[k].name}</button>`).join('')}</div>`}<div class="start"><button class="btn go"${shut ? ' disabled' : ''}>${shut ? 'Закрыто' : fork ? 'Выбрать' : 'В путь'}</button></div></div>`;
    const levels = brief.querySelectorAll<HTMLElement>('[data-d]'); levels.forEach((b) => (b.onclick = () => { sound(); diff = b.dataset.d as Difficulty; levels.forEach((o) => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', String(o === b)); }); }));
    brief.querySelector<HTMLElement>('.start button')!.onclick = () => { root.remove(); store.set('cs-opt2', JSON.stringify({ ...saved, difficulty: diff })); go(missionChoice(cur, diff, saved.quality)); };
  };
  draw();
}
/** Лист во весь экран поверх карты. Закрывается кнопкой, клавишей Escape или щелчком мимо. */
function sheet(ui: HTMLElement, sound: () => void, fill: () => HTMLElement, done?: () => void) {
  const v = el('div', 'veil'), d = el('div', 'dlg panel wide'), close = () => { v.remove(); removeEventListener('keydown', key, true); done?.(); }, key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const draw = () => { const r = el('div', 'btns'), b = el('button', 'btn go', 'Готово'); b.onclick = () => { sound(); close(); }; r.append(b); d.replaceChildren(fill(), r); };
  draw(); v.append(d); v.onclick = (e) => { if (e.target === v) close(); }; ui.append(v); addEventListener('keydown', key, true); return draw;
}
/** Навыки героя между миссиями: за очки, без школы. */
function openSheet(ui: HTMLElement, hero: HeroKey, sound: () => void, done: () => void) {
  const s = loadChamp(hero), draw = sheet(ui, sound, () => heroSheet(s, plainStudy(s, (id) => { if (learnSkill(s, id)) { saveChamp(s); sound(); draw(); } })), done);
}
/** Справка о герое: кто это, где вырос и о чём главы его кампании. */
function openBio(ui: HTMLElement, hero: HeroKey, sound: () => void) {
  const b = BIO[hero], c = CHAMPS[hero], acts = [...new Set(SAGAS.find((q) => q.hero === hero)!.missions.map((m) => m.act))], box = el('div', 'hsheet bio'); box.style.setProperty('--tale', `var(--tale-${hero})`);
  box.innerHTML = `<div class="who"><h2>${c.name} ${c.title}</h2></div><p class="motto">${b.who}</p><div class="life"><dl>${b.facts.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl><div class="tell">${b.story.map((t) => `<p>${t}</p>`).join('')}<p class="cry">«${c.motto.replace(/\.$/, '')}»</p></div></div><ol>${acts.map((a, i) => { const [n, ...t] = a.split('. '); return `<li><small>${n}</small><h3>${t.join('. ')}</h3><p>${b.acts[i]}</p></li>`; }).join('')}</ol>`;
  sheet(ui, sound, () => box);
}
function missionChoice(m: MissionDef, difficulty: Difficulty, quality = suggestQuality()): Choice { return { map: m.map, seed: m.seed, opponents: m.opponents, difficulty, quality, mission: missionStart(m.id) }; }
