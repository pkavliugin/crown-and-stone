import type { Game } from '../game';
import { RES_NAME } from '../sim/defs';
import { BOND, GOODS, GOOD_OF, Good, Town, askOf } from '../sim/peace';
import { WARES } from '../sim/wares';
import { WARE_SVG, waresHtml } from './craft';
import type { Cmd } from './hud';
import { TRIALS, TrialId, Trials } from '../sim/trials';
import { I } from './icons';
import { el } from './menu';

const SNOW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 1h2v5l2.500-2.500 1.400 1.400L13 8.800v1.500l1.300-.8 1.400-5.300 2 .5-1 3.500 4.300-2.500 1 1.700-4.300 2.500 3.400 1-.5 1.900-5.300-1.400-1.300.8 1.300.7 5.300-1.400.5 1.900-3.400 1 4.300 2.500-1 1.700-4.300-2.500 1 3.500-2 .5-1.400-5.300-1.300-.8v1.500l3.900 3.900-1.400 1.400L13 18v5h-2v-5l-2.500 2.500-1.400-1.400 3.900-3.900v-1.500l-1.300.8-1.400 5.300-2-.5 1-3.500L3 18.300l-1-1.700 4.300-2.500-3.400-1 .5-1.900 5.300 1.400 1.300-.7-1.300-.8-5.300 1.400-.5-1.900 3.400-1L2 7.100l1-1.700 4.300 2.500-1-3.500 2-.5 1.400 5.300 1.300.8V8.800L7.100 4.900l1.400-1.400L11 6z"/></svg>';
/** Как город к вам относится, словом. */
const tie = (t: Town) => (t.union ? 'Союзники' : t.rel >= BOND.union ? 'Близкие друзья' : t.rel >= 55 ? 'Друзья' : t.rel >= BOND.pact ? 'Добрые соседи' : t.rel >= 20 ? 'Знакомые' : 'Присматриваются');
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.ceil(s % 60)) % 60).padStart(2, '0')}`;

/** Кнопки вольного города: что возить, что закупать, караваны, просьба, подарок и союз. */
export function townCommands(g: Game, t: Town): Cmd[] {
  const w = g.w, p = w.peace!, out: Cmd[] = [], toll = p.toll(t), run = (why: string | null, snd: 'coin' | 'order' = 'order') => { if (why) g.deny(why); else g.sound.play(snd); };
  if (!t.met) return out;
  const say = (r: Good) => (t.folk.needs === r ? 'Городу этого не хватает, платят дорого.' : t.folk.makes === r ? 'Этого тут и своего вдоволь, платят мало.' : 'Обычный товар.') + (t.flow[r] < -0.15 ? ' Сейчас товара в избытке: подождите, и цена вырастет.' : '') + (t.fair?.res === r ? ' Сейчас платят в полтора раза больше!' : '');
  GOODS.forEach((r, i) => { const n = p.price(t, r, false); out.push({ key: 'QWE'[i], img: 'r:' + r, label: `+${n + toll}`, name: `Продавать ${GOOD_OF[r] === 'еды' ? 'еду' : RES_NAME[r].toLowerCase()}`, desc: `${say(r)} За 100 единиц: ${n} золота и ещё ${toll} за дорогу. Второе нажатие снимает товар.${t.left.sell === null || t.sell !== r ? ' Сколько всего продать, выберите над кнопками.' : ` Осталось отправить: ${t.left.sell}.`}`, on: t.sell === r, act: () => { p.setGood(t, r, false); g.sound.play('click'); } }); });
  const l = p.on(t).length; out.push({ key: 'R', img: 'u:cart', label: `×${l}`, name: 'Послать караван', desc: 'Свободный караван будет ходить сюда сам: туда с товаром, обратно с золотом и покупками. Можно и выбрать караван, а потом нажать на город правой кнопкой.', why: p.whyNotSend(t), act: () => run(p.send(t)) });
  GOODS.forEach((r, i) => { const n = p.price(t, r, true); out.push({ key: 'ASD'[i], img: 'r:' + r, label: `−${n}`, name: `Закупать ${GOOD_OF[r] === 'еды' ? 'еду' : RES_NAME[r].toLowerCase()}`, desc: `${t.folk.makes === r ? 'Здесь это делают сами и продают дёшево.' : 'Привозной товар, здесь он недёшев.'} 100 единиц стоят ${n} золота: караван заплатит из выручки или из казны и привезёт товар домой.${t.left.buy === null || t.buy !== r ? ' Сколько всего закупить, выберите над кнопками.' : ` Осталось закупить: ${t.left.buy}.`}`, on: t.buy === r, act: () => { p.setGood(t, r, true); g.sound.play('click'); } }); });
  out.push({ key: 'F', svg: I.home, label: 'домой', name: 'Отозвать караван', desc: 'Один караван вернётся домой. Что не успел продать, он привезёт назад.', why: l ? null : 'Сюда караваны не ходят', act: () => run(p.recall(t)) });
  const a = t.ask; if (a) out.push({ key: 'Z', svg: a.ware ? WARE_SVG[a.ware] : I.scroll, label: a.sent ? 'в пути' : 'помочь', fork: !a.sent, name: `Просьба: ${a.n} ${askOf(a)}`, desc: `Город заплатит ${a.pay} золота, отношения +${BOND.ask}. Груз повезёт ближайший караван.${a.ware ? ` На складе ${p.wares[a.ware]} из ${a.n}.` : ''}`, cost: a.ware ? undefined : { [a.res]: a.n }, why: p.whyNotAsk(t), act: () => run(p.answer(t)) });
  const c = p.giftCost(t); out.push({ key: 'X', svg: I.gift, label: 'подарок', name: 'Отправить подарок', desc: `Отношения +${BOND.gift}. Каждый следующий подарок этому городу дороже.`, cost: c, why: p.whyNotGift(t), act: () => run(p.gift(t), 'coin') });
  const s = p.step(t); if (s) out.push(s.k === 'pact'
    ? { key: 'C', svg: I.scroll, label: 'договор', fork: !p.whyNotStep(t), name: 'Договор о торговле', desc: 'Цены станут выгоднее, купцы города начнут ездить на ваш рынок и платить пошлину, а гонцы расскажут о соседнем городе. Нужны отношения ' + s.need + '.', cost: s.cost, why: p.whyNotStep(t), lock: t.rel < s.need ? String(s.need) : undefined, act: () => run(p.agree(t), 'coin') }
    : { key: 'C', svg: I.crown, label: 'союз', fork: !p.whyNotStep(t), name: 'Заключить союз', desc: `Устройте общий пир. Союзник делится мастерством: ${t.folk.boon}. Нужны отношения ${s.need}: выше ${BOND.trust} их поднимают только просьбы и подарки.`, cost: s.cost, why: p.whyNotStep(t), lock: t.rel < s.need ? String(s.need) : undefined, act: () => run(p.agree(t), 'coin') });
  const row = 'QWERFASDXCZ'; return out.sort((x, y) => row.indexOf(x.key) - row.indexOf(y.key));
}

/** Описание города для нижней панели. */
export function townInfo(g: Game, t: Town, por: string): string {
  const w = g.w, f = t.folk, left = t.ask ? t.ask.until - w.time : 0; const note = t.ask ? `<b class="gift">Просит ${t.ask.n} ${askOf(t.ask)}.</b> ${t.ask.sent ? 'Ваш караван уже собирается или в пути.' : `Заплатит ${t.ask.pay} золота. Ждёт ещё ${clock(left)}.`}` : t.fair ? `<b class="gift">За ${{ wood: 'дерево', food: 'еду', stone: 'камень', gold: 'золото' }[t.fair.res]} платят в полтора раза больше</b> ещё ${clock(t.fair.until - w.time)}.` : t.union ? `Дар союзника: ${f.boon}.` : `Нужно: ${GOOD_OF[f.needs]}. ${f.makes ? `Дёшево продаёт: ${RES_NAME[f.makes].toLowerCase()}.` : 'Сам ничего не добывает, торгует всем.'} Любит ${f.likes.map((q) => WARES[q].what).join(', ')}.`;
  return `${por}<div class="bd"><h3>${f.name}</h3><div class="hp tie" title="Отношения"><i style="width:${t.rel}%"></i><u style="left:${BOND.pact}%"></u><u style="left:${BOND.union}%"></u></div><div class="stats"><span>${I.heart}${tie(t)} <b>${Math.floor(t.rel)}/100</b></span><span>${I.coins}Выручка <b>${t.earned}</b></span></div><p class="beast">${f.who}. ${note}</p></div>`;
}

/** Что сейчас происходит: набег, непогода или предупреждение о ней. */
function trialsHtml(q: Trials): string {
  const t = q.time, out: string[] = [], line = (cls: string, svg: string, name: string, sub: string) => out.push(`<div class="trial ${cls}">${svg}<div><b>${name}</b>${sub ? `<span>${sub}</span>` : ''}</div></div>`); const r = q.raid, n = q.now, d = n && TRIALS[n.id], o = q.omen;
  if (r) line(r.phase === 'leave' ? 'soon' : 'bad', I.attack, r.phase === 'warn' ? `Разбойники: через ${clock(Math.max(0, r.until - t))}` : r.phase === 'fight' ? `Набег: осталось ${r.us.size}` : `Уходят с добычей: ${r.us.size}`, r.phase === 'warn' ? `Их ${r.n}. Стража, башни или откуп в замке` : r.phase === 'fight' ? 'Отбейте их, и получите трофеи' : 'Догоните, и золото вернётся');
  if (n && d) line(d.good ? 'good' : 'bad', ICON[n.id] ?? I.star, `${n.id === 'fire' && q.burning ? `Горит: ${q.burning.def.name.toLowerCase()}` : d.name}${n.id === 'fire' || n.until < t ? '' : ` ${clock(n.until - t)}`}`, d.effect);
  if (o && TRIALS[o.id].omen) line('soon', ICON[o.id] ?? I.eye, `Скоро: ${TRIALS[o.id].name.toLowerCase()}`, ''); return out.join('');
}
const ICON: Partial<Record<TrialId, string>> = { snow: SNOW, sand: I.sun, gale: I.smoke, hunger: I.leaf, bounty: I.leaf, sick: I.heart, fire: I.flame, wolves: I.paw, circus: I.star };

/** Список вольных городов слева под заданием: отношения, просьбы, союзы. Нажатие показывает город. */
export class TownsPanel {
  readonly box = el('div', 'folk paper'); private sig = '';
  constructor(private g: Game, private above: HTMLElement) {
    this.box.onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]'); if (!b) return; const t = g.w.peace!.towns[+b.dataset.t!]; g.select([t.hall.id]); g.view.focus(t.x, t.z); };
  }
  update() {
    const p = this.g.w.peace!, met = p.towns.filter((t) => t.met), on = this.g.selected()[0], cur = on?.kind === 'building' ? p.town(on) : undefined;
    const top = this.above.style.display === 'none' ? '' : `${this.above.offsetTop + this.above.offsetHeight + 14}px`; if (this.box.style.getPropertyValue('--at') !== top) this.box.style.setProperty('--at', top);
    const h = `<h3><span>Вольные города</span><small>союзы: ${p.allies} из ${p.towns.length}</small></h3>${this.g.w.trials ? trialsHtml(this.g.w.trials) : ''}${met.map((t) => `<button data-t="${t.id}" class="${t === cur ? 'on' : ''}" title="${t.folk.name}: ${tie(t).toLowerCase()}"><b>${t.folk.name}</b>${t.ask && !t.ask.sent ? `<em>просит ${t.ask.ware ? WARES[t.ask.ware].what : { wood: 'дерево', food: 'еду', stone: 'камень', gold: 'золото' }[t.ask.res]}</em>` : t.union ? `<em class="ok">союз</em>` : !p.whyNotStep(t) ? `<em>${t.pact ? 'ждёт союза' : 'ждёт договора'}</em>` : `<span>${Math.floor(t.rel)}</span>`}<i><u style="width:${t.rel}%"></u></i></button>`).join('')}${met.length < p.towns.length ? `<p>${met.length ? 'Ещё не найдены' : 'Где-то в тумане есть города'}: ${p.towns.length - met.length}</p>` : ''}${waresHtml(this.g)}`;
    if (h !== this.sig) { this.sig = h; this.box.innerHTML = h; }
  }
}
