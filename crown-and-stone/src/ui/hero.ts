import { CHAMPS, CHAMP_IDS, Card, ChampId, ChampState, LEVEL_XP, MAX_HERO, SkillId, levelOf, levelPart, pointsOf, whyNotLearn } from '../sim/heroes';
import { ROMAN } from '../sim/levels';
import { I } from './icons';
import { el } from './menu';

/** Портрет: четверть общего снимка public/assets/champs.jpg. */
export const portrait = (id: ChampId, cls = '') => `<i class="face ${cls}" role="img" aria-label="${CHAMPS[id].name}" style="background-position:${(CHAMP_IDS.indexOf(id) * 100) / 3}% 0"></i>`;
export const SKILL_SVG: Record<SkillId, string> = {
  herbs: I.leaf, hope: I.hold, heart: I.heart, fame: I.crown, bread: I.gift, faith: I.pop, friday: I.pipe, charm: I.coins, bath: I.calendar, eyes: I.eye, rings: I.smoke, lives: I.cat,
  aim: I.hammer, mates: I.pop, gem: I.gem, nose: I.eye, friend: I.hold, storm: I.paw, extra: I.cards, far: I.eye, luck: I.coins, dawn: I.lamp, noon: I.sun, sunny: I.army,
};
export const xpText = (s: ChampState) => { const l = levelOf(s); return l >= MAX_HERO ? 'высший уровень' : `опыт ${s.xp - LEVEL_XP[l - 1]} из ${LEVEL_XP[l] - LEVEL_XP[l - 1]}`; };
export const pointsText = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'очко' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 11 || n % 100 > 14) ? 'очка' : 'очков'} навыков`;

/** Как из листа героя изучают навыки. Если не передать, лист только показывает. */
export interface Study { why(id: SkillId): string | null; act(id: SkillId): void; /** Подпись под навыком, который можно взять: цена или приглашение. */ note?(id: SkillId): string }
/** Обучение без школы, сразу за очки: так это делают на карте кампании. */
export const plainStudy = (s: ChampState, act: (id: SkillId) => void): Study => ({ why: (id) => whyNotLearn(s, id), act });

/** Лист героя: портрет, уровень, умения и обе ветки навыков. */
export function heroSheet(s: ChampState, study?: Study): HTMLElement {
  const c = CHAMPS[s.id], n = pointsOf(s), box = el('div', 'hsheet'), act = (key: string, svg: string, name: string, desc: string, when: string) => `<li>${svg}<span><b>${name}</b>${key ? `<kbd>${key}</kbd>` : ''}<small>${desc} ${when}</small></span></li>`;
  box.innerHTML = `<div class="who">${portrait(s.id)}<div><h2>${c.name}<small>${c.title}</small></h2><p class="lv"><b>Уровень ${levelOf(s)}</b> ${xpText(s)}</p><div class="xp"><i style="width:${levelPart(s) * 100}%"></i></div><p class="pts${n ? ' has' : ''}">${n ? `Свободно: ${pointsText(n)}` : 'Свободных очков нет'}</p></div></div>`
    + `<ul class="acts">${act('', I.star, 'Всегда', c.gift, '')}${act('Q', I[c.act.svg], c.act.name, c.act.desc, 'Раз в 45 секунд.')}${act('E', I[c.month.svg], c.month.name, c.month.desc, 'Раз в месяц.')}</ul>`
    + `<div class="ways">${c.branches.map((b) => `<section><h3>${b.name}</h3>${b.skills.map((q, i) => { const has = s.skills.includes(q.id), why = has ? null : study ? study.why(q.id) : whyNotLearn(s, q.id), can = !has && !why && !!study; return `<button data-s="${q.id}" class="sk${has ? ' has' : can ? ' can' : ''}"${can ? '' : ' disabled'}>${SKILL_SVG[q.id]}<span><b>${q.name}</b><small>${q.desc}</small><em>${has ? 'Изучено' : can ? study!.note?.(q.id) ?? 'Изучить' : why ?? 'Можно изучить в школе'}</em></span><u>${ROMAN[i + 1]}</u></button>`; }).join('')}</section>`).join('')}</div>`;
  box.querySelectorAll<HTMLButtonElement>('.sk.can').forEach((b) => (b.onclick = () => study!.act(b.dataset.s as SkillId))); return box;
}

/** Расклад Ярославы: три карты, одну из них можно выбрать. */
export function cardsHtml(l: Card[], img: (k: string) => string) {
  return `<h2>Расклад карт</h2><p class="lead">Выберите карту: туман над этим местом рассеется.</p><div class="deck">${l.map((c, i) => `<button class="tarot" data-i="${i}" style="--i:${i}"><u>${ROMAN[i + 1]}</u>${img(c.img)}<b>${c.name}</b><small>${c.desc}</small></button>`).join('')}</div>`;
}
/** Выбор героя перед свободной игрой. */
export function heroPicker(get: () => ChampId | '', set: (id: ChampId | '') => void): { box: HTMLElement; mark: () => void } {
  const box = el('div', 'crew'), row = el('div', 'faces'), word = el('p'), none = el('button', 'none', 'Играть без героя'); box.append(row, word, none);
  for (const id of CHAMP_IDS) { const b = el('button', 'hc', `${portrait(id)}<span>${CHAMPS[id].name}<small>${CHAMPS[id].title}</small></span>`); b.dataset.id = id; b.onclick = () => set(id); row.append(b); } none.onclick = () => set('');
  const mark = () => { const id = get(); row.querySelectorAll<HTMLElement>('.hc').forEach((b) => { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); none.classList.toggle('on', !id); none.setAttribute('aria-pressed', String(!id)); word.innerHTML = id ? `<b>${CHAMPS[id].motto}</b> ${CHAMPS[id].gift} Умения: «${CHAMPS[id].act.name}» и раз в месяц «${CHAMPS[id].month.name}».` : 'Без героя не будет его умений и школы. Остальное как прежде.'; };
  return { box, mark };
}
