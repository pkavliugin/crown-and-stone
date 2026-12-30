// Четыре героя королевства: кто они, что умеют, как растут. Все числа героев правятся здесь.
// Не путать с героями из лесной темницы (finds.ts): те присоединяются в пути, а этого игрок выбирает сам.
import type { Cost } from './defs';

export type ChampId = 'vlada' | 'anton' | 'andrey' | 'yaroslava';
export type SkillId =
  | 'herbs' | 'hope' | 'heart' | 'fame' | 'bread' | 'faith'
  | 'friday' | 'charm' | 'bath' | 'eyes' | 'rings' | 'lives'
  | 'aim' | 'mates' | 'gem' | 'nose' | 'friend' | 'storm'
  | 'extra' | 'far' | 'luck' | 'dawn' | 'noon' | 'sunny'
  /* боевые */ | 'iron' | 'heavy' | 'ember' | 'venom' | 'mire' | 'plague' | 'throw' | 'boomer' | 'sledge' | 'fan' | 'deck' | 'trump';
/** Всё, что герой уносит с собой из партии в партию. bonus: очки навыков, подаренные за звёзды миссий. */
export interface ChampState { id: ChampId; xp: number; bonus: number; skills: SkillId[] }

export interface Skill {
  id: SkillId; name: string; desc: string;
  /** Что станет другим: о чём речь, как сейчас и как будет. */ what: string; was: string; now: string;
  /** Какое из начальных умений навык усиливает. Если пусто, он даёт новое. */ boosts?: Base;
}
/** Что герой умеет с самого начала: действует всегда, умение на Q, умение месяца на E. */
export type Base = 'gift' | 'act' | 'month';
export interface SkillBranch { name: string; skills: [Skill, Skill, Skill] }
export interface Champ {
  name: string; title: string; /** «Влады», «Антона»: чей. */ of: string; motto: string; story: string; /** Действует всегда, пока герой жив. */ gift: string;
  /** Главное умение, клавиша Q. */ act: { name: string; desc: string; svg: 'heart' | 'smoke' | 'paw' | 'sun' };
  /** Умение раз в месяц, клавиша E. */ month: { name: string; desc: string; svg: 'gift' | 'pipe' | 'hammer' | 'cards' };
  /** Две мирные ветки и третья боевая: её первый навык открывает удар на W. */ branches: [SkillBranch, SkillBranch, SkillBranch];
}
/** Расстояния, сроки и сила умений. */
export const HERO = {
  wait: 45, aura: 7, herbsAura: 9, heal: 2, herbs: 4, hands: 80, handsR: 8, gift: 15, giftFor: 120, fame: 8, bread: 1.15, faith: 2,
  saturday: 0.15, bath: 0.3, charm: 0.9, smoke: { r: 3.6, sec: 8, far: 5.2, long: 14, miss: 0.65, cover: 0.5 }, eyes: 5, lives: 20,
  mend: 0.004, bite: { r: 8, n: 4, dmg: 30, more: 8, hard: 60, stun: 3 }, aim: 0.9, tuned: 3, mates: 5, tune: { work: 1.5, yield: 1.25 }, gem: { work: 1.75, yield: 1.5 }, friend: 2, nose: 17,
  cards: { r: 8, sec: 20, far: 12, long: 60, gold: 150, food: 150 }, flash: { r: 5, dmg: 40, far: 7 }, dawn: 3, /** Радиус её света ночью. */ shine: 7, sunny: 3,
  /** Боевые навыки: перезарядка, прибавка к урону за каждый уровень героя и числа каждого. */
  blow: {
    wait: 40, grow: 0.06, anton: { reach: 10, high: 3.8, r: 2.4, wide: 3.4, dmg: 60, wall: 60, stun: 1.5, daze: 3, burn: 6, quick: 25 }, vlada: { reach: 9, r: 2.8, dps: 8, sec: 8, slow: 0.5, jump: 3 },
    yaroslava: { reach: 11, r: 3.2, n: 5, more: 9, dmg: 35, hop: 4 }, andrey: { reach: 10, dmg: 130, hard: 200, stun: 2, pass: 50, path: 0.9, wall: 150, breach: 450 },
  },
};

const dec = (n: number) => String(n).replace('.', ',');
const BL = HERO.blow;
const K = (id: SkillId, name: string, desc: string, [what, was, now]: [string, string, string], boosts?: Base): Skill => ({ id, name, desc, what, was, now, boosts });

export const CHAMPS: Record<ChampId, Champ> = {
  vlada: {
    name: 'Влада', title: 'Великодушная', of: 'Влады', motto: 'Никого не бросать.', story: 'Лечит бойцов и заботится о людях. С ней войско живёт дольше, а город счастливее.',
    gift: 'Лечит своих бойцов рядом с собой.',
    act: { name: 'Тёплые руки', desc: 'Сразу возвращает 80 здоровья каждому своему бойцу рядом.', svg: 'heart' },
    month: { name: 'Щедрый дар', desc: 'Раздаёт людям хлеб и монеты: настроение +15 на две минуты.', svg: 'gift' },
    branches: [
      { name: 'Милосердие', skills: [
        K('herbs', 'Целебные травы', 'Лечит рядом с собой вдвое быстрее и дальше на 2 клетки.', ['Лечение рядом', `${HERO.heal * 2} в секунду, ${HERO.aura} клеток`, `${HERO.herbs * 2} в секунду, ${HERO.herbsAura} клеток`], 'gift'),
        K('hope', 'Последняя надежда', 'Боец рядом с ней один раз переживёт смертельный удар и останется с третью здоровья.', ['Смертельный удар', 'боец погибает', 'один раз выживет']),
        K('heart', 'Большое сердце', '«Тёплые руки» лечат всё войско, где бы оно ни было.', ['Кого лечит', `бойцов в ${HERO.handsR} клетках`, 'всё войско'], 'act'),
      ] },
      { name: 'Щедрость', skills: [
        K('fame', 'Добрая слава', 'Настроение жителей всегда выше на 8.', ['Настроение жителей', 'обычное', `+${HERO.fame}`]),
        K('bread', 'Хлеб для всех', 'Еда добывается на 15% быстрее.', ['Добыча еды', 'обычная', '+15%']),
        K('faith', 'За ней идут люди', 'В начале каждого месяца к замку бесплатно приходят два крестьянина.', ['Крестьяне даром', 'не приходят', `${HERO.faith} каждый месяц`]),
      ] },
      { name: 'Бой', skills: [
        K('venom', 'Горькое зелье', 'Влада бросает склянку: все враги в зелёном облаке отравлены и теряют здоровье 8 секунд. Броня от яда не спасает.', ['Новый удар', 'нет', `яд, ${BL.vlada.dps * BL.vlada.sec} урона каждому`]),
        K('mire', 'Вязкий яд', 'Отравленные враги ходят вдвое медленнее: не догонят и не убегут.', ['Отравленные враги', 'идут как обычно', 'вдвое медленнее']),
        K('plague', 'Зараза', 'Когда отравленный враг погибает, яд переходит на его соседей.', ['Гибель отравленного', 'яд пропадает', `яд переходит на всех в ${BL.vlada.jump} клетках`]),
      ] },
    ],
  },
  anton: {
    name: 'Антон', title: 'Красивый', of: 'Антона', motto: 'В субботу всё получается само.', story: 'Ходит с трубкой и двумя чёрными котами, Угольком и Сажей. Любит субботы, и субботы любят его.',
    gift: 'По субботам все работы и предприятия идут на 15% быстрее.',
    act: { name: 'Дымовая завеса', desc: 'Закуривает трубку: 8 секунд враги в дыму чаще всего промахиваются, а стрелы реже находят ваших.', svg: 'smoke' },
    month: { name: 'Внеочередная суббота', desc: 'Объявляет сегодняшний день субботой, что бы ни говорил календарь.', svg: 'pipe' },
    branches: [
      { name: 'Субботы', skills: [
        K('friday', 'Вечер пятницы', 'Субботняя работа начинается уже в пятницу.', ['Быстрая работа', 'в субботу', 'в пятницу и субботу'], 'gift'),
        K('charm', 'Обаяние', 'Перед ним трудно устоять: воины и крестьяне обходятся на 10% дешевле.', ['Цена воинов и крестьян', 'полная', '−10%']),
        K('bath', 'Банный день', 'В субботу работы идут быстрее на 30% вместо 15%.', ['Работа в субботу', `+${HERO.saturday * 100}%`, `+${HERO.bath * 100}%`], 'gift'),
      ] },
      { name: 'Коты и трубка', skills: [
        K('eyes', 'Кошачий глаз', 'Уголёк и Сажа смотрят по сторонам: Антон видит дальше на 5 клеток.', ['Обзор Антона', 'обычный', `+${HERO.eyes} клеток`]),
        K('rings', 'Кольца дыма', 'Завеса шире и держится 14 секунд.', ['Завеса держится', `${HERO.smoke.sec} секунд`, `${HERO.smoke.long} секунд, и она шире`], 'act'),
        K('lives', 'Семь жизней', 'Погибнув, Антон через 20 секунд сам возвращается в замок, бесплатно.', ['После гибели', 'вернуть за плату', `сам через ${HERO.lives} секунд`]),
      ] },
      { name: 'Бой', skills: [
        K('iron', 'Железный Антон', 'Антон взлетает и падает сверху на врагов: бьёт всех вокруг и сбивает их с толку. Перелетает и стены, а в воздухе его не достать.', ['Новый удар', 'нет', `${BL.anton.dmg} урона в ${dec(BL.anton.r)} клетках`]),
        K('heavy', 'Тяжёлая посадка', 'Приземляется так, что дрожит земля: удар шире, а враги приходят в себя вдвое дольше.', ['Приземление', `${dec(BL.anton.r)} клетки, враги стоят ${dec(BL.anton.stun)} секунды`, `${dec(BL.anton.wide)} клетки, враги стоят ${BL.anton.daze} секунды`]),
        K('ember', 'Раскалённые сапоги', 'Враги под ним загораются, а взлетать можно чаще.', ['Взлёт', `раз в ${BL.wait} секунд`, `раз в ${BL.anton.quick} секунд, и враги горят`]),
      ] },
    ],
  },
  andrey: {
    name: 'Андрей', title: 'Пряморукий', of: 'Андрея', motto: 'Сделано на совесть.', story: 'Мастер ремёсел. За ним всюду ходит Торт, белый и очень лохматый пёс.',
    gift: 'Здания рядом с ним понемногу чинятся сами.',
    act: { name: 'Торт, взять!', desc: 'Пёс бросается на врагов рядом: четверо получают по 30 урона и сбиты с толку на 3 секунды.', svg: 'paw' },
    month: { name: 'Золотые руки', desc: 'Настраивает три здания на выбор: месяц они работают в полтора раза быстрее и дают на четверть больше.', svg: 'hammer' },
    branches: [
      { name: 'Ремесло', skills: [
        K('aim', 'Меткий глаз', 'Новые здания обходятся на 10% дешевле.', ['Цена новых зданий', 'полная', '−10%']),
        K('mates', 'Подмастерья', '«Золотых рук» хватает на пять зданий в месяц.', ['Зданий в месяц', `${HERO.tuned}`, `${HERO.mates}`], 'month'),
        K('gem', 'Шедевр', 'Настроенные здания работают быстрее на 75% и дают в полтора раза больше.', ['Настроенное здание', 'скорость +50%, добыча +25%', 'скорость +75%, добыча +50%'], 'month'),
      ] },
      { name: 'Торт', skills: [
        K('nose', 'Нюх Торта', 'Пёс чует сквозь туман сундуки, находки и лагеря.', ['Тайники в тумане', 'не видны', `Торт чует за ${HERO.nose} клеток`]),
        K('friend', 'Верный друг', 'Рядом с ним спокойнее: у бойцов поблизости +2 к броне.', ['Броня бойцов рядом', 'обычная', `+${HERO.friend}`]),
        K('storm', 'Гроза врагов', 'По команде «взять» Торт треплет восьмерых, каждого на 60 урона.', ['Торт треплет', `${HERO.bite.n} врагов по ${HERO.bite.dmg}`, `${HERO.bite.more} врагов по ${HERO.bite.hard}`], 'act'),
      ] },
      { name: 'Бой', skills: [
        K('throw', 'Бросок молота', 'Андрей бросает молот во врага или в здание. Молот оглушает и сам возвращается в руку.', ['Новый удар', 'нет', `${BL.andrey.dmg} урона врагу, ${BL.andrey.wall} зданию`]),
        K('boomer', 'Туда и обратно', 'Молот задевает всех, кто окажется у него на пути, и туда, и обратно.', ['Враги на пути молота', 'целы', `${BL.andrey.pass} урона каждому`]),
        K('sledge', 'Стенобой', 'Молот бьёт врага в полтора раза сильнее, а здания втрое.', ['Удар молота', `${BL.andrey.dmg} врагу, ${BL.andrey.wall} зданию`, `${BL.andrey.hard} врагу, ${BL.andrey.breach} зданию`]),
      ] },
    ],
  },
  yaroslava: {
    name: 'Ярослава', title: 'Солнцеликая', of: 'Ярославы', motto: 'Карты не врут, если светло.', story: 'Раскладывает карты и видит то, что скрыто туманом. Там, где она, светлее.',
    gift: 'Видит дальше всех героев.',
    act: { name: 'Солнечная вспышка', desc: 'Обжигает светом всех врагов рядом: 40 урона, ночью вдвое больше.', svg: 'sun' },
    month: { name: 'Расклад карт', desc: 'Открывает три карты. Выберите одну, и место из неё станет видно сквозь туман.', svg: 'cards' },
    branches: [
      { name: 'Карты', skills: [
        K('extra', 'Лишняя карта', 'Раскладывать карты можно дважды в месяц.', ['Раскладов в месяц', '1', '2'], 'month'),
        K('far', 'Дальний взор', 'Карта открывает больше земли, и вы видите там всё целую минуту.', ['Карта открывает', `${HERO.cards.r} клеток на ${HERO.cards.sec} секунд`, `${HERO.cards.far} клеток на минуту`], 'month'),
        K('luck', 'Счастливая карта', 'Каждый расклад приносит ещё 150 золота и 150 еды.', ['Подарок расклада', 'нет', `${HERO.cards.gold} золота и ${HERO.cards.food} еды`], 'month'),
      ] },
      { name: 'Солнце', skills: [
        K('dawn', 'Ясный свет', 'Ночью она светится, а видит дальше на 3 клетки.', ['Обзор Ярославы', 'обычный', `+${HERO.dawn} клетки и свет ночью`], 'gift'),
        K('noon', 'Полуденный жар', 'Вспышка жжёт вдвое сильнее и достаёт дальше.', ['Вспышка', `${HERO.flash.dmg} урона, ${HERO.flash.r} клеток`, `${HERO.flash.dmg * 2} урона, ${HERO.flash.far} клеток`], 'act'),
        K('sunny', 'Солнечный круг', 'Бойцы рядом с ней бьют сильнее: +3 к урону.', ['Урон бойцов рядом', 'обычный', `+${HERO.sunny}`]),
      ] },
      { name: 'Бой', skills: [
        K('fan', 'Летящие карты', 'Ярослава мечет пять острых карт. Они сами находят врагов рядом с местом, куда она целит.', ['Новый удар', 'нет', `${BL.yaroslava.n} карт по ${BL.yaroslava.dmg} урона`]),
        K('deck', 'Полная колода', 'За один раз летят девять карт вместо пяти.', ['Карт за бросок', `${BL.yaroslava.n}`, `${BL.yaroslava.more}`]),
        K('trump', 'Козырь', 'Каждая карта, попав в цель, отскакивает ещё в одного врага рядом.', ['Одна карта ранит', 'одного врага', 'двух врагов']),
      ] },
    ],
  },
};
export const CHAMP_IDS = Object.keys(CHAMPS) as ChampId[];
export const isChamp = (t: string): t is ChampId => t in CHAMPS;
export const fullName = (id: ChampId) => `${CHAMPS[id].name} ${CHAMPS[id].title}`;

// ---------- опыт и навыки ----------
/** Сколько всего опыта нужно к каждому уровню. */
export const LEVEL_XP = [0, 60, 150, 270, 420, 600, 820];
export const MAX_HERO = LEVEL_XP.length;
/** За что герой получает опыт. foe умножается на цену врага в населении. */
export const XP = { foe: 5, built: 6, upgrade: 8, tech: 10, site: 30, month: 20, near: 14 };
/** С каждым уровнем герой крепче и бьёт сильнее. */
export const GROW = { hp: 0.08, atk: 1 };
/** Обучение в школе: цена, время и нужный уровень школы растут вместе со ступенью навыка. */
export const LESSON: { cost: Cost; time: number }[] = [{ cost: { food: 80, gold: 60 }, time: 20 }, { cost: { food: 120, gold: 120 }, time: 30 }, { cost: { food: 200, gold: 200 }, time: 40 }];

export const newChamp = (id: ChampId): ChampState => ({ id, xp: 0, bonus: 0, skills: [] });
export const levelOf = (s: ChampState) => { let l = 1; while (l < MAX_HERO && s.xp >= LEVEL_XP[l]) l++; return l; };
/** Доля пути к следующему уровню; на последнем уровне 1. */
export const levelPart = (s: ChampState) => { const l = levelOf(s); return l >= MAX_HERO ? 1 : (s.xp - LEVEL_XP[l - 1]) / (LEVEL_XP[l] - LEVEL_XP[l - 1]); };
/** Свободные очки: по одному за каждый уровень после первого и подаренные за звёзды. */
export const pointsOf = (s: ChampState) => Math.max(0, levelOf(s) - 1 + s.bonus - s.skills.length);
/** @returns сколько новых уровней принёс опыт. */
export function addXp(s: ChampState, n: number): number { const was = levelOf(s); s.xp = Math.min(LEVEL_XP[MAX_HERO - 1], s.xp + n); return levelOf(s) - was; }

const home = new Map<SkillId, { champ: ChampId; branch: number; tier: number; skill: Skill }>();
for (const c of CHAMP_IDS) CHAMPS[c].branches.forEach((b, i) => b.skills.forEach((q, j) => home.set(q.id, { champ: c, branch: i, tier: j, skill: q })));
/** Чей это навык, в какой он ветке и на какой ступени (0..2). */
export const skillInfo = (id: SkillId) => home.get(id)!;
export const isSkill = (id: string): id is SkillId => home.has(id as SkillId);
/** Почему навык пока нельзя изучить. */
export function whyNotLearn(s: ChampState, id: SkillId): string | null {
  const q = home.get(id); if (!q || q.champ !== s.id) return 'Это навык другого героя'; if (s.skills.includes(id)) return 'Уже изучено';
  if (q.tier) { const need = CHAMPS[s.id].branches[q.branch].skills[q.tier - 1]; if (!s.skills.includes(need.id)) return `Сначала: ${need.name}`; }
  return pointsOf(s) ? null : 'Нет свободных очков навыков';
}
/** Одно условие навыка: выполнено ли, как его назвать и что коротко написать под закрытым навыком. */
export interface Need { ok: boolean; text: string; short: string }
/** Что нужно для навыка от самого героя: предыдущая ступень и очко. Пусто, если навык уже изучен. */
export function needsOf(s: ChampState, id: SkillId): Need[] {
  if (s.skills.includes(id)) return []; const q = skillInfo(id), out: Need[] = [], n = pointsOf(s), was = q.tier ? CHAMPS[s.id].branches[q.branch].skills[q.tier - 1] : null;
  if (was) out.push({ ok: s.skills.includes(was.id), text: `Навык «${was.name}»`, short: 'Закрыто' }); out.push({ ok: n > 0, text: 'Одно очко навыков', short: 'Нужно очко' }); return out;
}
export const canLearn = (s: ChampState, id: SkillId) => !whyNotLearn(s, id);
export function learnSkill(s: ChampState, id: SkillId): boolean { if (!canLearn(s, id)) return false; s.skills.push(id); return true; }
/** Прочитать состояние, сохранённое в браузере: чужие и повторные навыки отбрасываются. */
export function readChamp(id: ChampId, raw: unknown): ChampState {
  const r = (raw ?? {}) as Partial<ChampState>, num = (v: unknown) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0), s: ChampState = { id, xp: Math.min(LEVEL_XP[MAX_HERO - 1], num(r.xp)), bonus: num(r.bonus), skills: [] };
  if (Array.isArray(r.skills)) for (const b of CHAMPS[id].branches) for (const q of b.skills) if (r.skills.includes(q.id)) learnSkill(s, q.id); return s;
}

/** Карта из расклада Ярославы: что за место и где оно. */
export interface Card { name: string; desc: string; img: string; x: number; z: number }
