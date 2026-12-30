// Энциклопедия: справочник по игре (src/sim/guide.ts) и персонажи кампаний (src/sim/sagas/codex.ts). Открывается из главного меню, с привала и со знака вопроса у выбранного здания или бойца.
import { progress } from '../progress';
import { type Assets, assetUrl } from '../render/assets';
import type { LandId } from '../render/land';
import type { Quality } from '../render/view';
import { missionDef } from '../sim/campaign';
import { CHAPTERS, type Page, pageOf } from '../sim/guide';
import { CHAMPS, type ChampId, isChamp } from '../sim/heroes';
import { LEVELS, ROMAN } from '../sim/levels';
import { SAGAS } from '../sim/sagas';
import { BIO } from '../sim/sagas/bio';
import { CODEX, SHELVES, kinOf } from '../sim/sagas/codex';
import { store } from '../store';
import { Diorama } from './diorama';
import { el } from './menu';

/** Лист во весь экран поверх карты. Закрывается кнопкой, клавишей Escape или щелчком мимо. */
export function sheet(ui: HTMLElement, sound: () => void, fill: () => HTMLElement, done?: () => void) {
  const v = el('div', 'veil'), d = el('div', 'dlg panel wide'), close = () => { v.remove(); removeEventListener('keydown', key, true); done?.(); }, key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const draw = () => { const r = el('div', 'btns'), b = el('button', 'btn go', 'Готово'); b.onclick = () => { sound(); close(); }; r.append(b); d.replaceChildren(fill(), r); };
  draw(); v.append(d); v.onclick = (e) => { if (e.target === v) close(); }; ui.append(v); addEventListener('keydown', key, true); return draw;
}
/** Справка о герое: кто это, где вырос и о чём главы его кампании. */
export function openBio(ui: HTMLElement, hero: ChampId, sound: () => void) {
  const b = BIO[hero], c = CHAMPS[hero], acts = [...new Set(SAGAS.find((q) => q.hero === hero)!.missions.map((m) => m.act))], box = el('div', 'hsheet bio'); box.style.setProperty('--tale', `var(--tale-${hero})`);
  box.innerHTML = `<div class="who"><h2>${c.name} ${c.title}</h2></div><p class="motto">${b.who}</p><div class="life"><dl>${b.facts.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl><div class="tell">${b.story.map((t) => `<p>${t}</p>`).join('')}<p class="cry">«${c.motto.replace(/\.$/, '')}»</p></div></div><ol>${acts.map((a, i) => { const [n, ...t] = a.split('. '); return `<li><small>${n}</small><h3>${t.join('. ')}</h3><p>${b.acts[i]}</p></li>`; }).join('')}</ol>`;
  sheet(ui, sound, () => box);
}

const nameOf = (id: string) => (isChamp(id) ? `${CHAMPS[id].name} ${CHAMPS[id].title}` : CODEX[id].name);
/** Снимок персонажа. У героев это портреты кампаний; в игре одним файлом снимки лежат в переменных страницы. */
const photo = (id: string) => (isChamp(id) ? `var(--tale-${id})` : `var(--cast-${id}, url("${new URL(assetUrl('assets/', `cast/${id}.jpg`), location.href).href}"))`);

/** Главы энциклопедии по порядку вкладок: справочник по игре и персонажи. */
export const TABS = [...CHAPTERS, { id: 'cast', name: 'Персонажи', parts: SHELVES.map((s) => ({ name: s.name, ids: s.ids })) }];
const ALL = [...new Set(TABS.flatMap((t) => t.parts.flatMap((p) => p.ids)))], tabOf = (id: string) => TABS.find((t) => t.parts.some((p) => p.ids.includes(id)))!;
const titleOf = (id: string) => pageOf(id)?.name ?? nameOf(id);
/** Чьё имя короче и чья статья ближе к запросу: сначала совпадения в названии, потом в тексте. */
let words: Map<string, string> | null = null; const plain = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
export function findPages(q: string): string[] {
  words ??= new Map(ALL.map((id) => { const p = pageOf(id); return [id, plain(p ? [p.who, ...(p.text ?? []), ...(p.tips ?? []), ...(p.facts ?? []).flat(), ...(p.blocks ?? []).flatMap((b) => b.rows.flatMap((r) => [r.name ?? '', r.text]))].join(' ') : isChamp(id) ? BIO[id].who : [CODEX[id].who, ...CODEX[id].text].join(' '))]; }));
  const l = plain(q).split(/\s+/).filter(Boolean); if (!l.length) return []; const rank = (id: string) => { const n = plain(titleOf(id)); return n.startsWith(l[0]) && l.every((w) => n.includes(w)) ? 0 : l.every((w) => n.includes(w)) ? 1 : l.every((w) => n.includes(w) || words!.get(id)!.includes(w)) ? 2 : 9; };
  return ALL.map((id) => [id, rank(id)] as const).filter(([, r]) => r < 9).sort((x, y) => x[1] - y[1]).slice(0, 40).map(([id]) => id);
}
export interface CodexOptions { /** Модели для живых сценок: пока их нет, позади статьи снимок. */ assets?: Promise<Assets>; quality?: Quality; /** В чьём краю показывать постройки. */ land?: LandId; /** С какой статьи открыть. */ open?: string; /** Надпись на кнопке выхода. */ out?: string }

export function showCodex(ui: HTMLElement, back: () => void, sound: () => void, opt: CodexOptions = {}) {
  const seen = opt.open ?? store.get('cs-codex') ?? '', past: string[] = []; let cur = ALL.includes(seen) ? seen : ALL[0], stage: Diorama | null = null, gone = false, lvl = 1;
  const root = el('div', 'realm codex'), views = el('div'), canvas = el('canvas', 'stage'), head = el('header'), left = el('div', '', '<h1>Энциклопедия</h1>'), tabs = el('nav', 'acts'), side = el('div', 'out'), find = el('input', 'find'), home = el('button', 'btn', opt.out ?? 'В меню'), names = el('nav', 'maps'), page = el('article'), rank = el('div', 'rank');
  find.type = 'search'; find.placeholder = 'Поиск'; find.setAttribute('aria-label', 'Поиск по энциклопедии'); names.setAttribute('aria-label', 'Статьи'); canvas.setAttribute('aria-hidden', 'true');
  const close = () => { gone = true; removeEventListener('keydown', key, true); removeEventListener('resize', size); stage?.dispose(); stage = null; root.remove(); back(); };
  const go = (id: string, from = true) => { sound(); if (from && id !== cur) past.push(cur); cur = id; draw(); };
  /* стрелки листают статьи по порядку; пока открыта энциклопедия, игра под ней клавиш не слышит */
  const key = (e: KeyboardEvent) => {
    e.stopPropagation(); if (e.key === 'Escape') { sound(); if (find.value) { find.value = ''; list(); } else close(); return; } if (e.target === find) { if (e.key === 'Enter') { const f = findPages(find.value)[0]; if (f) go(f); } return; }
    if (e.key === 'Backspace' && past.length) { e.preventDefault(); go(past.pop()!, false); return; } const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); go(ALL[(ALL.indexOf(cur) + d + ALL.length) % ALL.length]); }
  };
  const size = () => { if (!stage) return; stage.shift = innerWidth <= 820 && innerHeight > 520 ? 0 : innerHeight <= 520 ? 0.17 : 0.24; stage.resize(); };
  home.onclick = () => { sound(); close(); }; find.oninput = () => list(); side.append(find, home); left.append(tabs); head.append(left, side); views.append(canvas); root.append(views, el('div', 'shade'), head, names, page, rank); ui.append(root); addEventListener('keydown', key, true); addEventListener('resize', size);
  const chapters = TABS.map((t) => { const b = el('button', '', t.name); b.onclick = () => { find.value = ''; go(t.parts[0].ids[0]); }; tabs.append(b); return { t, b }; });
  /* сцену строим после первого кадра, чтобы статья открылась сразу */
  void opt.assets?.then((a) => setTimeout(() => { if (gone) return; try { stage = new Diorama(a, canvas, opt.quality ?? 'medium', opt.land); size(); scene(); } catch (e) { console.warn('Сценка энциклопедии недоступна', e); stage?.dispose(); stage = null; } }, 60)).catch(() => {});
  const story = (id: string) => {
    if (isChamp(id)) { const b = BIO[id]; return { who: b.who, facts: b.facts, body: b.story.map((t) => `<p>${t}</p>`).join('') + `<p class="cry">«${CHAMPS[id].motto.replace(/\.$/, '')}»</p>` }; }
    const e = CODEX[id], open = e.later?.after.some((q) => progress().stars[q]);
    return { who: e.who, facts: e.facts, body: e.text.map((t) => `<p>${t}</p>`).join('') + (e.later ? `<div class="later${open ? '' : ' shut'}"><h3>Что было дальше</h3><p>${open ? e.later.text : `Узнаете после миссии ${e.later.after.map((q) => `«${missionDef(q).title}»`).join(' или ')}.`}</p></div>` : '') };
  };
  const guide = (p: Page) => ({
    who: p.who, facts: p.facts ?? [], body: (p.text ?? []).map((t) => `<p>${t}</p>`).join('') + (p.tips?.length ? `<div class="tips"><h3>Советы</h3><ul>${p.tips.map((t) => `<li>${t}</li>`).join('')}</ul></div>` : '')
      + (p.blocks ?? []).map((b) => `<section><h3>${b.h}</h3>${b.rows.map((r) => `<div class="row${r.mark ? ' num' : ''}">${r.mark ? `<i>${r.mark}</i>` : ''}<div>${r.name ? (r.to ? `<button data-id="${r.to}">${r.name}</button>` : `<b>${r.name}</b>`) : ''}<p>${r.text}</p>${r.note ? `<small>${cap(r.note)}</small>` : ''}</div></div>`).join('')}</section>`).join(''),
  });
  const list = () => {
    const q = find.value.trim(), t = tabOf(cur), out: HTMLElement[] = [], item = (id: string) => { const b = el('button', id === cur ? 'on' : '', titleOf(id)); b.setAttribute('aria-pressed', String(id === cur)); b.onclick = () => go(id); out.push(b); };
    if (q) { const l = findPages(q); for (const c of TABS) { const has = l.filter((id) => tabOf(id) === c); if (has.length) { out.push(el('h3', '', c.name)); has.forEach(item); } } if (!l.length) out.push(el('p', '', 'Ничего не нашлось. Попробуйте другое слово.')); } else for (const p of t.parts) { out.push(el('h3', '', p.name)); p.ids.forEach(item); }
    names.replaceChildren(...out); names.classList.toggle('found', !!q); chapters.forEach(({ t: c, b }) => { b.classList.toggle('on', c === t); b.setAttribute('aria-pressed', String(c === t)); });
    if (q) names.scrollTop = names.scrollLeft = 0; else { const on = names.querySelector<HTMLElement>('.on')!; if (on.previousElementSibling?.previousElementSibling) on.scrollIntoView({ block: 'nearest', inline: 'center' }); else names.scrollTop = names.scrollLeft = 0; } tabs.querySelector('.on')!.scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  /** Позади статьи: у персонажа портрет, у карты её вид, у остального живая сценка. */
  const scene = () => {
    const p = pageOf(cur), still = !p ? photo(cur) : p.scene.photo ? `var(--land-${p.scene.photo})` : stage ? '' : 'var(--land-summer)'; views.classList.toggle('live', !still); canvas.style.display = still ? 'none' : '';
    if (!still) { views.querySelectorAll('.scene').forEach((v) => v.remove()); stage!.show(p!.scene, p!.levels && LEVELS[p!.levels] ? lvl : 0); size(); }
    else if ((views.lastElementChild as HTMLElement).dataset.id !== still) { const v = el('div', 'scene'); v.dataset.id = still; v.style.backgroundImage = still; v.classList.toggle('land', !!p); views.append(v); while (views.children.length > 3) views.children[1].remove(); }
    const n = p?.levels && LEVELS[p.levels] ? 5 : 0; rank.style.display = n && stage ? '' : 'none'; if (n) rank.replaceChildren(el('span', '', 'Уровень'), ...[1, 2, 3, 4, 5].map((i) => { const b = el('button', i === lvl ? 'on' : '', ROMAN[i]); b.setAttribute('aria-pressed', String(i === lvl)); b.onclick = () => { sound(); lvl = i; stage?.level(i); rank.querySelectorAll('button').forEach((q, j) => { q.classList.toggle('on', j + 1 === i); q.setAttribute('aria-pressed', String(j + 1 === i)); }); }; return b; }));
  };
  const draw = () => {
    store.set('cs-codex', cur); lvl = 1; const p = pageOf(cur), q = p ? guide(p) : story(cur), kin = p ? (p.kin ?? []) : [...kinOf(cur), ...(isChamp(cur) ? ['h:' + cur] : [])]; list(); scene();
    page.innerHTML = `<h2>${titleOf(cur)}</h2><p class="motto">${q.who}</p>${q.facts.length ? `<dl>${q.facts.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl>` : ''}<div class="tell">${q.body}</div>${kin.length ? `<div class="kin"><h3>${p ? 'Читайте ещё' : 'Связаны'}</h3>${kin.map((id) => `<button data-id="${id}">${titleOf(id)}</button>`).join('')}</div>` : ''}`; page.classList.toggle('guide', !!p);
    page.scrollTop = root.scrollTop = 0; page.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => (b.onclick = () => { find.value = ''; go(b.dataset.id!); }));
  }; draw();
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
