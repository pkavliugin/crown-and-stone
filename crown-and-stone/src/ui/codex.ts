// Энциклопедия: герои и побочные персонажи обеих кампаний. Открывается из главного меню, а справка об одном герое ещё с карты кампании и из свободной игры.
import { progress } from '../progress';
import { assetUrl } from '../render/assets';
import { missionDef } from '../sim/campaign';
import { CHAMPS, type ChampId, isChamp } from '../sim/heroes';
import { SAGAS } from '../sim/sagas';
import { BIO } from '../sim/sagas/bio';
import { CODEX, SHELVES, kinOf } from '../sim/sagas/codex';
import { store } from '../store';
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

export function showCodex(ui: HTMLElement, back: () => void, sound: () => void) {
  const seen = store.get('cs-codex') ?? '', all = SHELVES.flatMap((s) => s.ids); let cur = all.includes(seen) ? seen : 'vlada';
  const root = el('div', 'realm codex'), views = el('div'), head = el('header'), left = el('div', '', '<h1>Энциклопедия</h1>'), tabs = el('nav', 'acts'), home = el('button', 'btn', 'В меню'), names = el('nav', 'maps'), page = el('article');
  const close = () => { removeEventListener('keydown', key); root.remove(); back(); }, go = (id: string) => { sound(); cur = id; draw(); };
  /* стрелки листают статьи по порядку */
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { sound(); close(); return; } const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); go(all[(all.indexOf(cur) + d + all.length) % all.length]); } };
  home.onclick = () => { sound(); close(); }; left.append(tabs); head.append(left, home); root.append(views, el('div', 'shade'), head, names, page); ui.append(root); addEventListener('keydown', key);
  const shelves = SHELVES.map((s) => { const b = el('button', '', s.name); b.onclick = () => go(s.ids[0]); tabs.append(b); return { s, b }; });
  const story = (id: string) => {
    if (isChamp(id)) { const b = BIO[id]; return { who: b.who, facts: b.facts, body: b.story.map((t) => `<p>${t}</p>`).join('') + `<p class="cry">«${CHAMPS[id].motto.replace(/\.$/, '')}»</p>` }; }
    const e = CODEX[id], open = e.later?.after.some((q) => progress().stars[q]);
    return { who: e.who, facts: e.facts, body: e.text.map((t) => `<p>${t}</p>`).join('') + (e.later ? `<div class="later${open ? '' : ' shut'}"><h3>Что было дальше</h3><p>${open ? e.later.text : `Узнаете после миссии ${e.later.after.map((q) => `«${missionDef(q).title}»`).join(' или ')}.`}</p></div>` : '') };
  };
  const draw = () => {
    store.set('cs-codex', cur); const shelf = SHELVES.find((s) => s.ids.includes(cur))!, q = story(cur), kin = kinOf(cur);
    shelves.forEach(({ s, b }) => { b.classList.toggle('on', s === shelf); b.setAttribute('aria-pressed', String(s === shelf)); });
    names.replaceChildren(...shelf.ids.map((id) => { const b = el('button', id === cur ? 'on' : '', nameOf(id)); b.setAttribute('aria-pressed', String(id === cur)); b.onclick = () => go(id); return b; })); names.querySelector('.on')!.scrollIntoView({ block: 'nearest', inline: 'center' }); tabs.querySelector('.on')!.scrollIntoView({ block: 'nearest', inline: 'center' });
    if ((views.lastElementChild as HTMLElement | null)?.dataset.id !== cur) { const v = el('div', 'scene'); v.dataset.id = cur; v.style.backgroundImage = photo(cur); views.append(v); while (views.children.length > 2) views.firstElementChild!.remove(); }
    page.innerHTML = `<h2>${nameOf(cur)}</h2><p class="motto">${q.who}</p><dl>${q.facts.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl><div class="tell">${q.body}</div><div class="kin"><h3>Связаны</h3>${kin.map((id) => `<button data-id="${id}">${nameOf(id)}</button>`).join('')}</div>`;
    page.scrollTop = root.scrollTop = 0; page.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => (b.onclick = () => go(b.dataset.id!)));
  }; draw();
}
