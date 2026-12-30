import { missionDef } from '../sim/campaign';
import { MAPS } from '../sim/maps';
import { sagaOf } from '../sim/sagas';
import { LANG } from '../i18n';
import { SaveInfo, dropGames, savedGames } from '../saves';
import { I } from './icons';
import { el } from './menu';

/** Название партии и сколько в неё сыграно. Собирается из кодов, поэтому всегда на языке игры. */
export function saveTitle(s: SaveInfo): { name: string; kind: string; played: string; when: string } {
  const m = s.mission ? missionDef(s.mission) : undefined, day = new Date(s.at), now = new Date(), clock = day.toLocaleTimeString(LANG, { hour: '2-digit', minute: '2-digit' }), ago = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime()) / 864e5);
  const date = ago === 0 ? 'сегодня' : ago === 1 ? 'вчера' : day.toLocaleDateString(LANG, { day: 'numeric', month: 'long' });
  return { name: m?.title ?? MAPS.find((q) => q.id === s.map)?.name ?? '', kind: m ? sagaOf(m.id)?.name ?? 'Каменный Брод' : { war: 'Война', calm: 'Мир', tough: 'Испытания' }[s.mode], played: `${Math.max(1, Math.round(s.time / 60))} мин игры`, when: `${date} ${clock}` };
}
/** Окно со всеми сохранениями: продолжить любое или удалить лишнее. */
export function showSaves(ui: HTMLElement, sound: () => void, load: (s: SaveInfo) => void, closed: (left: SaveInfo[]) => void) {
  const v = el('div', 'veil'), d = el('div', 'dlg panel', '<h2>Сохранения</h2>'), list = el('div', 'saves'), foot = el('div', 'btns'), out = el('button', 'btn', 'Назад'); let all: SaveInfo[] = []; const gone = new AbortController();
  const close = () => { gone.abort(); v.remove(); closed(all); };
  const row = (s: SaveInfo) => {
    const t = saveTitle(s), r = el('div', 'save'), go = el('button', 'btn', `<b>${t.name}</b><small>${t.kind}, ${t.played}, ${t.when}</small><small>${s.hand ? 'Сохранено вами' : 'Сохранено само'}</small>`), cut = el('button', 'cut', I.cross); cut.title = 'Удалить'; cut.setAttribute('aria-label', `Удалить: ${t.name}`);
    go.onclick = () => { sound(); gone.abort(); v.remove(); load(s); };
    cut.onclick = () => { sound(); if (!cut.classList.contains('sure')) { cut.classList.add('sure'); cut.textContent = 'Удалить?'; cut.onblur = () => { cut.classList.remove('sure'); cut.innerHTML = I.cross; }; return; } cut.onblur = null; void dropGames([s.id]).then(() => { all = all.filter((q) => q !== s); r.remove(); if (!all.length) close(); }).catch(() => {}); };
    r.append(go, cut); return r;
  };
  out.onclick = () => { sound(); close(); }; foot.append(out); d.append(list, foot); v.append(d); v.onclick = (e) => { if (e.target === v) close(); }; ui.append(v); addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); }, { signal: gone.signal }); out.focus({ preventScroll: true });
  void savedGames().then((l) => { all = l; list.append(...l.map(row)); });
}
