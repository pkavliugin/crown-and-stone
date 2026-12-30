// Пещеры, таверны и вольные замки на экране: сведения, кнопки, разговор с хозяином и список взятых заданий.
import type { Game } from '../game';
import { NODES } from '../sim/defs';
import { BEER, CAVE, Cave, Host, PLACE_INFO, PlaceId, Places, Quest, TREAT, payText } from '../sim/places';
import type { ResNode, Unit } from '../sim/world';
import { I } from './icons';
import type { Cmd } from './hud';
import { el } from './menu';

const clock = (s: number) => { s = Math.max(0, Math.ceil(s)); return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; };
const party = (g: Game, l: { type: string; hp: number; maxHp: number }[]) => l.map((u) => `<span class="chip">${g.hud.img('u:' + u.type)}<i style="width:${Math.max(0, u.hp / u.maxHp) * 100}%"></i></span>`).join('');
/** Что сейчас сделано по заданию. */
function progress(g: Game, q: Quest): string {
  const w = g.w; if (q.id === 'bring') return `Есть ${Math.min(q.n!, Math.floor(w.players[0].res[q.res!]))} из ${q.n}`; if (q.id === 'siege') return !q.foes ? `Враг подойдёт через ${clock(q.from! - w.time)}` : `Врагов осталось: ${q.foes.filter((u) => !u.dead).length}${q.held ? `, у ворот ${Math.floor(q.held)} с` : ''}`; if (q.id === 'rob') return `Осталось разбойников: ${q.foes!.filter((u) => !u.dead).length}`; return '';
}
function caveInfo(g: Game, c: Cave): string {
  if (c.phase === 'done') return '<p>Здесь больше никого и ничего. Пещера ваша.</p>'; if (!c.in.length) return `<p>${c.foes?.some((f) => f.hp > 0) ? 'Хозяева ещё внутри и зализывают раны. Приведите отряд сильнее.' : `${PLACE_INFO.cave.text} Выберите отряд и нажмите сюда правой кнопкой.`}</p>`;
  const foes = g.w.places!.seen(c); return `<div class="squad cavern">${party(g, c.in)}${foes ? `<b>против</b>${party(g, foes)}` : ''}</div><p>${c.phase === 'gather' ? 'Отряд собирается у входа.' : foes ? 'Идёт бой!' : 'Глаза привыкают к темноте…'}</p>`;
}
export function placeInfo(g: Game, q: ResNode, por: string): string {
  const p = g.w.places!, h = p.host(q.id), c = p.cave(q.id); let t = `<p>${PLACE_INFO.keg.text}</p>`; if (c) t = caveInfo(g, c);
  else if (h) t = !h.met ? `<p>${PLACE_INFO[h.kind].text} Пошлите сюда любого бойца, чтобы познакомиться.</p>` : h.quest ? `<p><b class="gift">${h.quest.title}.</b> ${h.quest.goal}. ${progress(g, h.quest)}</p>` : `<p>${h.who}. ${p.whyNotTalk(h) ?? `Есть работа! Осталось заданий: ${p.left(h)}`}.</p>`;
  return `${por}<div class="bd"><h3>${h ? h.name : NODES[q.type].name}</h3>${t}</div>`;
}
export function placeCommands(g: Game, q: ResNode): Cmd[] {
  const p = g.w.places!, h = p.host(q.id), c = p.cave(q.id), out: Cmd[] = [], no = (why: string | null) => { if (why) g.deny(why); };
  if (c?.in.length && c.phase !== 'done') out.push({ key: 'R', svg: I.ashore, label: 'отойти', name: 'Отступить', desc: 'Вывести отряд из пещеры. Если бой уже идёт, враги успеют ударить в спину.', act: () => p.retreat(c) });
  if (h?.met) {
    if (h.quest) out.push({ key: 'X', svg: I.stop, label: 'отказ', name: 'Отказаться от задания', desc: 'Награды не будет, а новая работа появится чуть позже.', act: () => p.drop(h) });
    else { const why = p.whyNotTalk(h); out.push({ key: 'Q', svg: I.scroll, label: 'работа', name: 'Спросить о работе', desc: 'Хозяин предложит два задания на выбор. Награда известна заранее.', why, act: () => no(p.ask(h)) }); }
    if (h.kind === 'inn') out.push({ key: 'W', img: 'n:keg', label: 'пиво', name: 'Угостить отряд', desc: `Все бойцы рядом с таверной полностью вылечатся, но ${BEER.time} секунд будут пьяны.`, cost: { gold: TREAT.gold }, why: p.whyNotTreat(h), act: () => no(p.treat(h)) });
  }
  return out;
}
/** Послать бойцов к месту. @returns кого посылать или причину, почему нельзя. */
export function visitors(p: Places, us: Unit[], t: PlaceId, q: ResNode): Unit[] | string {
  const walk = us.filter((u) => !u.def.naval && u.type !== 'cart'); if (t !== 'cave') return walk.length ? walk : 'Каравану тут делать нечего'; const c = p.cave(q.id)!; if (c.phase === 'done') return 'Пещера уже разведана'; const brave = walk.filter((u) => p.brave(u));
  return !brave.length ? 'В темноту идут только воины или ополчение' : c.in.length >= CAVE.most ? 'В пещере больше нет места' : brave.slice(0, CAVE.most - c.in.length);
}
export const talkHtml = (g: Game, h: Host) => `<h2>${h.name}</h2><p class="lead">${h.who}: «${h.kind === 'inn' ? 'Садитесь к огню! Есть у меня к вам дело.' : 'Рад гостям. Моим людям не помешает помощь.'}»</p><div class="btns lores jobs">${h.offers.map((q, i) => `<button class="btn" data-i="${i}">${g.hud.img(questImg(q))}<span><b>${q.title}</b><small class="tale">«${q.text}»</small><small class="do">${q.goal}</small><small class="pay">Награда: ${payText(q.pay)}</small></span></button>`).join('')}<button class="btn no" data-i="-1">Не сейчас</button></div>`;
const questImg = (q: Quest) => ({ bring: 'r:' + q.res, rob: 'u:bandit', beast: 'u:' + q.type, lost: 'u:worker', letter: 'f:library', cave: 'n:cave', siege: 'n:keep' })[q.id];

/** Взятые задания в углу экрана: цель, время, нажатие показывает место. */
export class Errands {
  readonly box = el('div', 'errands panel'); private sig = '';
  constructor(private g: Game, private above: () => HTMLElement[]) { this.box.style.display = 'none'; }
  update() {
    const p = this.g.w.places, l = p?.quests() ?? []; if (!l.length) { if (this.sig) { this.sig = ''; this.box.style.display = 'none'; } return; }
    const h = l.map((q) => `<button data-h="${q.host}"><b>${q.title}</b><em>${clock((q.id === 'siege' && !q.foes ? q.from! : q.until) - this.g.w.time)}</em><span>${progress(this.g, q) || q.goal}</span></button>`).join(''); let top = 0, right = 0; for (const e of this.above()) if (e.offsetHeight) { top = Math.max(top, e.offsetTop + e.offsetHeight + 14); right = Math.max(right, e.offsetLeft + e.offsetWidth + 24); }
    // под списками до миникарты места мало: поручения встают рядом, вторым столбцом
    const map = this.box.parentElement?.querySelector<HTMLElement>('.mini'), side = !!map && top + this.box.scrollHeight + 14 > map.offsetTop && right + this.box.offsetWidth < innerWidth; this.box.style.left = side ? right + 'px' : ''; this.box.style.setProperty('--at', top && !side ? top + 'px' : '');
    if (h === this.sig || this.box.matches(':active')) return; if (!this.sig) this.box.style.display = ''; this.sig = h; this.box.innerHTML = h;
    this.box.querySelectorAll<HTMLElement>('[data-h]').forEach((b) => (b.onclick = () => { const o = p!.hosts[+b.dataset.h!], q = o.quest; if (!q) return; const at = q.id === 'siege' || q.id === 'bring' ? o.q : q.foes?.find((u) => !u.dead && this.g.w.isVisible(u.x, u.z)) ?? q.at ?? o.q; this.g.sound.play('click'); this.g.view.focus(at.x, at.z); this.g.hud.ping(at.x, at.z); }));
  }
}
