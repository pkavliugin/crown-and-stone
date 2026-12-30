import { EN } from '../i18n';
import { Base, CHAMPS, CHAMP_IDS, Card, ChampId, ChampState, LEVEL_XP, MAX_HERO, Need, SkillId, levelOf, levelPart, needsOf, pointsOf } from '../sim/heroes';
import { ROMAN } from '../sim/levels';
import { BIO } from '../sim/sagas/bio';
import type { Assets } from '../render/assets';
import { Figures } from '../render/figures';
import { I } from './icons';
import { el } from './menu';

/** Портрет: четверть общего снимка public/assets/champs.jpg. */
export const portrait = (id: ChampId, cls = '') => `<i class="face ${cls}" role="img" aria-label="${CHAMPS[id].name}" style="background-position:${(CHAMP_IDS.indexOf(id) * 100) / 3}% 0"></i>`;
export const SKILL_SVG: Record<SkillId, string> = {
  herbs: I.leaf, hope: I.hold, heart: I.heart, fame: I.crown, bread: I.gift, faith: I.pop, friday: I.pipe, charm: I.coins, bath: I.calendar, eyes: I.eye, rings: I.smoke, lives: I.cat,
  aim: I.hammer, mates: I.pop, gem: I.gem, nose: I.eye, friend: I.hold, storm: I.paw, extra: I.cards, far: I.eye, luck: I.coins, dawn: I.lamp, noon: I.sun, sunny: I.army,
  iron: I.leap, heavy: I.quake, ember: I.boot, venom: I.vial, mire: I.drop, plague: I.pop, throw: I.mallet, boomer: I.around, sledge: I.breach, fan: I.fan, deck: I.cards, trump: I.star,
};
export const xpText = (s: ChampState) => { const l = levelOf(s); return l >= MAX_HERO ? 'высший уровень' : `опыт ${s.xp - LEVEL_XP[l - 1]} из ${LEVEL_XP[l] - LEVEL_XP[l - 1]}`; };
export const pointsText = (n: number) => `${n} ${(EN ? n === 1 : n % 10 === 1 && n % 100 !== 11) ? 'очко' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 11 || n % 100 > 14) ? 'очка' : 'очков'} навыков`;

/** Как из карты навыков учат героя. Если не передать, карта только показывает. */
export interface Study { /** Все условия навыка, выполненные и нет. */ needs(id: SkillId): Need[]; act(id: SkillId): void; /** Откуда брать очки, если не только из опыта. */ earn?: string; /** Навык, который герой учит прямо сейчас. */ busy?: SkillId; /** Подпись на кнопке: чем платят. */ price?(id: SkillId): string; /** Подсказка сверху вместо обычной. */ tip?: string }
/** Обучение без школы, сразу за очки: так это делают на карте кампании. */
export const plainStudy = (s: ChampState, act: (id: SkillId) => void): Study => ({ needs: (id) => needsOf(s, id), act, earn: 'Очко даёт каждая новая звезда в миссиях героя и каждый его новый уровень.' });

const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 19.500 2.500 12.500l2.600-2.600 4.400 4.400L18.900 4.900l2.600 2.600z"/></svg>', PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/></svg>';
/** Навык, который только что начали учить: после перерисовки карта остаётся на нём. */
let just: SkillId | null = null;

/** Карта навыков: герой во весь экран, две тропы по три навыка и внизу всё о выбранном. */
export function heroSheet(s: ChampState, study?: Study): HTMLElement {
  const c = CHAMPS[s.id], n = pointsOf(s) - (study?.busy ? 1 : 0), lvl = levelOf(s), all = c.branches.flatMap((b) => b.skills), box = el('div', 'hsheet'), needs = (id: SkillId) => (study ? study.needs(id) : needsOf(s, id));
  const state = (id: SkillId): 'has' | 'busy' | 'can' | 'shut' => (s.skills.includes(id) ? 'has' : study?.busy === id ? 'busy' : study && needs(id).every((q) => q.ok) ? 'can' : 'shut');
  const word = (id: SkillId) => ({ has: 'Изучено', busy: 'Учится', can: 'Можно изучить', shut: needs(id).find((q) => !q.ok)?.short ?? 'Не изучено' })[state(id)], open = all.filter((q) => state(q.id) === 'can').length;
  const base: Record<Base, { svg: string; name: string; desc: string; when: string; key: string }> = { gift: { svg: I.star, name: 'Дар героя', desc: c.gift, when: 'Действует всегда, пока герой жив', key: '' }, act: { svg: I[c.act.svg], name: c.act.name, desc: c.act.desc, when: 'Умение, раз в 45 секунд', key: 'Q' }, month: { svg: I[c.month.svg], name: c.month.name, desc: c.month.desc, when: 'Умение, раз в месяц', key: 'E' } };
  const more = study?.earn ?? (lvl >= MAX_HERO ? 'Герой уже на высшем уровне.' : `До следующего очка ${LEVEL_XP[lvl] - s.xp} опыта. Его дают бои рядом с героем, стройка, науки и находки.`);
  const tip = all.every((q) => state(q.id) === 'has') ? 'Все навыки изучены.' : study?.tip ?? (study?.busy ? `Герой учит «${all.find((q) => q.id === study.busy)?.name}». Следующий навык можно начать после урока.` : open ? 'Зелёным светятся навыки, которые можно изучить. Выберите один из них.' : n ? 'Очко есть, но пока не хватает другого. Выберите навык и посмотрите, что ему нужно.' : more);
  const first = all.find((q) => state(q.id) === 'can') ?? all.find((q) => state(q.id) === 'busy') ?? all.find((q) => state(q.id) !== 'has') ?? all[0]; let pick: SkillId | Base = just && all.some((q) => q.id === just) ? just : first.id; just = null;

  box.style.setProperty('--tale', `var(--tale-${s.id})`);
  box.innerHTML = `<div class="who"><h2>${c.name} ${c.title}</h2><div class="lv"><b>Уровень ${lvl}</b><div class="xp"><i style="width:${levelPart(s) * 100}%"></i></div><span>${xpText(s)}</span></div></div>`
    + `<p class="pts${n ? ' has' : ''}"><b>${n}</b><span>${n ? `${pointsText(n).replace(/^\d+ /, '')}${open ? ', можно потратить' : ''}` : 'свободных очков навыков'}<small>${tip}</small></span></p>`
    + `<div class="ways"><div class="own"><h3>С самого начала</h3>${(Object.keys(base) as Base[]).map((k) => `<button class="bs" data-p="${k}">${base[k].svg}<span>${base[k].name}</span>${base[k].key ? `<kbd>${base[k].key}</kbd>` : ''}</button>`).join('')}</div>`
    + c.branches.map((b) => `<section><h3>${b.name}</h3><ol>${b.skills.map((q, i) => { const st = state(q.id); return `<li class="${st}"><button class="sk" data-p="${q.id}" aria-label="${q.name}. ${word(q.id)}"><i>${SKILL_SVG[q.id]}<u>${st === 'has' ? TICK : st === 'can' ? PLUS : st === 'shut' ? I.lock : ROMAN[i + 1]}</u></i><b>${q.name}</b><em>${word(q.id)}</em></button></li>`; }).join('')}</ol></section>`).join('') + '</div><div class="about" aria-live="polite"></div>';

  const about = box.querySelector<HTMLElement>('.about')!;
  const show = () => {
    const q = all.find((k) => k.id === pick), up = q ? q.boosts : (pick as Base); box.querySelectorAll<HTMLElement>('[data-p]').forEach((b) => { const id = b.dataset.p!; b.classList.toggle('on', id === pick); b.setAttribute('aria-pressed', String(id === pick)); b.classList.toggle('kin', id !== pick && (q ? id === up : all.some((k) => k.id === id && k.boosts === pick))); });
    if (!q) { const b = base[pick as Base], l = all.filter((k) => k.boosts === pick); about.innerHTML = `<div class="txt"><p class="kick">${b.when}${b.key ? `, клавиша ${b.key}` : ''}</p><h2>${b.name}</h2><p>${b.desc}</p></div><div class="need"><h3>Усиливают навыки</h3><ul>${l.map((k) => `<li class="${s.skills.includes(k.id) ? 'ok' : ''}"><button data-to="${k.id}">${k.name}</button></li>`).join('')}</ul></div><div class="do"><p class="fin">Герой это уже умеет</p></div>`; }
    else {
      const st = state(q.id), w = c.branches.find((b) => b.skills.includes(q))!, i = w.skills.indexOf(q), next = w.skills[i + 1], miss = needs(q.id).filter((k) => !k.ok);
      about.innerHTML = `<div class="txt"><p class="kick">${w.name}, ступень ${ROMAN[i + 1]}${up ? `. Усиливает «${base[up].name}»` : w === c.branches[2] ? (i ? `. Усиливает «${w.skills[0].name}»` : '. Новый удар, клавиша W') : '. Новая способность'}</p><h2>${q.name}</h2><p>${q.desc}</p></div>`
        + `<div class="diff"><h3>${q.what}</h3><p><span><small>${st === 'has' ? 'Было' : 'Сейчас'}</small>${q.was}</span><span class="new"><small>${st === 'has' ? 'Стало' : 'Станет'}</small>${q.now}</span></p></div>`
        + (st === 'has' ? `<div class="do"><p class="fin">${TICK}Изучено</p>${next && state(next.id) !== 'has' ? `<button class="lnk" data-to="${next.id}">Дальше: ${next.name}</button>` : ''}</div>`
          : st === 'busy' ? '<div class="do"><p class="fin">Герой учит этот навык</p><p class="hint">Урок идёт в школе. Закройте карту, и время пойдёт дальше.</p></div>'
          : `<div class="need"><h3>Что нужно</h3><ul>${needs(q.id).map((k) => `<li class="${k.ok ? 'ok' : 'no'}">${k.ok ? TICK : I.lock}${k.text}</li>`).join('')}</ul></div><div class="do">${study ? `<button class="btn go learn"${st === 'can' ? '' : ' disabled'}>${st === 'can' ? 'Изучить' : 'Пока закрыто'}${st === 'can' ? `<small>${study.price?.(q.id) ?? 'за 1 очко навыков'}</small>` : ''}</button>` : ''}${miss.length ? `<p class="hint">Не хватает: ${miss.map((k) => k.text[0].toLowerCase() + k.text.slice(1)).join(', ')}</p>` : ''}</div>`);
      const go = about.querySelector<HTMLButtonElement>('.learn'); if (go) go.onclick = () => { just = q.id; study!.act(q.id); };
    }
    about.querySelectorAll<HTMLElement>('[data-to]').forEach((b) => (b.onclick = () => { pick = b.dataset.to as SkillId; show(); }));
  };
  box.querySelectorAll<HTMLElement>('[data-p]').forEach((b) => (b.onclick = () => { pick = b.dataset.p as SkillId | Base; show(); })); show(); return box;
}
/** Открыть карту сразу на этом навыке. */
export const aimSheet = (id: SkillId) => { just = id; };

/** Расклад Ярославы: три карты, одну из них можно выбрать. */
export function cardsHtml(l: Card[], img: (k: string) => string) {
  return `<h2>Расклад карт</h2><p class="lead">Выберите карту: туман над этим местом рассеется.</p><div class="deck">${l.map((c, i) => `<button class="tarot" data-i="${i}" style="--i:${i}"><u>${ROMAN[i + 1]}</u>${img(c.img)}<b>${c.name}</b><small>${c.desc}</small></button>`).join('')}</div>`;
}
/** Выбор героя перед свободной игрой: живые фигурки в ряд, выбранная выходит вперёд. Пока модели грузятся, видны имена; если 3D нет, вместо фигурок остаются портреты. */
export function heroPicker(get: () => ChampId | '', set: (id: ChampId | '') => void, ready: Promise<Assets>, tell: (id: ChampId) => void): { box: HTMLElement; mark: () => void; run: (on: boolean) => void; end: () => void } {
  const box = el('div', 'crew'), row = el('div', 'faces wait'), cv = el('canvas'), word = el('p'), none = el('button', 'none', 'Играть без героя'), about = el('button', 'none', 'История героя'), foot = el('div', 'foot'); let over: ChampId | '' = ''; cv.setAttribute('aria-hidden', 'true'); row.append(cv); about.onclick = () => { const id = get(); if (id) tell(id); }; foot.append(about, none); box.append(row, word, foot); let figs: Figures | null = null, on = false, gone = false;
  const all = CHAMP_IDS.map((id) => { const b = el('button', 'hc', `${portrait(id)}<span>${CHAMPS[id].name}<small>${CHAMPS[id].title}</small></span>`); b.dataset.id = id; b.onclick = () => set(id); const hover = (v: ChampId | '') => { over = v; say(); }; b.onpointerenter = (e) => { if (e.pointerType === 'mouse') hover(id); }; b.onpointerleave = () => hover(''); b.onfocus = () => { if (b.matches(':focus-visible')) hover(id); }; b.onblur = () => hover(''); row.append(b); return { id, b }; }); none.onclick = () => set('');
  const lay = () => { for (const { id, b } of all) { const q = figs!.spotOf(id); b.style.left = cv.offsetLeft + q.x * cv.clientWidth + 'px'; b.style.width = q.wide * cv.clientWidth + 'px'; b.style.top = q.top * 100 + '%'; b.style.setProperty('--low', `${(q.low - q.top) * cv.clientHeight}px`); } };
  const flat = () => { row.classList.remove('wait', 'live'); figs = null; all.forEach(({ b }) => b.removeAttribute('style')); };
  const wake = () => { if (!on || gone) return; if (figs) return figs.run(true); void ready.then((a) => { if (gone || !on || figs) return; figs = new Figures(cv, a, lay); row.classList.replace('wait', 'live'); figs.pick(get()); figs.run(true); }).catch(flat); };
  /* под курсором видна история героя, без курсора его умения */
  const say = () => { const id = get(); word.innerHTML = over ? `<b>${BIO[over].who}</b> ${BIO[over].short}` : id ? `<b>${CHAMPS[id].motto}</b> ${CHAMPS[id].gift} Умения: «${CHAMPS[id].act.name}» и раз в месяц «${CHAMPS[id].month.name}».` : 'Без героя не будет его умений и школы. Остальное как прежде.'; };
  const mark = () => { const id = get(); row.querySelectorAll<HTMLElement>('.hc').forEach((b) => { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); figs?.pick(id); none.classList.toggle('on', !id); none.setAttribute('aria-pressed', String(!id)); about.style.visibility = id ? '' : 'hidden'; say(); };
  return { box, mark, run: (v) => { on = v; if (v) wake(); else figs?.run(false); }, end: () => { gone = true; figs?.dispose(); figs = null; } };
}
