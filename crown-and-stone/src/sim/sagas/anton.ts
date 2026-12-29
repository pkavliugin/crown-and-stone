// Антон Красивый: «Дело о пропавшей субботе».
import type { Mission, MissionDef, Script, Spot } from '../campaign';
import type { Unit } from '../world';
import { ANTON_YOUTH } from './anton-youth';
import { D, trek, work } from './craft';
import { HUNT, REALM, SANDS, TRADE, many } from '../saga-kit';

/** Стража барона Понедельника: серые мундиры. */
const guards = (m: Mission, list: Parameters<Mission['greys']>[0], p: Spot) => m.greys(list, p.x, p.z, 'Надзиратель');

// ---------- 1. Два чёрных кота ----------
function twoCats(m: Mission): Script {
  const w = m.w, k = m.force, s = w.map.starts[0]; Object.assign(w.players[0].res, { wood: 0, food: 0, stone: 0, gold: 0 });
  m.hero(s.x + 1, s.z + 1, { pets: false }); m.squad(0, [...many('spearman', 5), ...many('archer', 4)], s.x, s.z); const camp = { x: s.x, z: s.z }; m.put('house', 0, s.x - 5, s.z - 4); m.put('house', 0, s.x + 4, s.z - 5);
  // шесть мест, где видели котов: в двух коты, в остальных разное
  const clues = [
    { p: m.rel(0.5, -0.5), hint: 'Рыбак у ближнего озера божится, что кто-то стащил у него всю сметану.', found: 'Сметану съел ёж. Зато рыбак отдал за труды двух сыновей с копьями.', cat: '' },
    { p: m.rel(0.55, 0.55), hint: 'На другой стороне, у старой мельницы, ночью светились два жёлтых глаза.', found: 'Уголёк! Сидит на мешке, как барон, и делает вид, что не рад.', cat: 'Уголёк' },
    { p: m.rel(1.3, -0.6), hint: 'Торговец видел дальше по дороге клетку под серой тряпкой. Из клетки ругались.', found: 'В клетке сидел попугай. Ругается он и правда замечательно, но это не кот.', cat: '' },
    { p: m.rel(1.6, 0.3), hint: 'Попугай повторяет одно: «Сажу на склад! Сажу на склад!» А склад у барона за озером.', found: 'Пусто. Мышей на складе нет, зато есть расписка: «Кошка чёрная, одна. Мышей съела всех. Отправлена в усадьбу, пока не съела казну».', cat: '' },
    { p: m.rel(1.85, -0.15), hint: 'Усадьба барона стоит на самом краю. Там тихо. Слишком тихо для дома, где живёт Сажа.', found: 'Сажа! Сидит в кресле барона, на подушке барона, и ест сметану барона.', cat: 'Сажа' },
  ].map((c, i) => ({ ...c, x: c.p.x, z: c.p.z, left: 10, i, done: false, told: false, us: guards(m, [...many('bandit', (2.5 + i) * k), ...many('archer', (0.5 + i * 0.8) * k)], { x: c.p.x + 2, z: c.p.z + 2 }) }));
  for (const c of clues) { m.landmark('house', c.p, ['Рыбацкий домик', 'Старая мельница', 'Стоянка торговца', 'Склад барона', 'Усадьба барона'][c.i], 'Здесь надо поискать.'); }
  const cats: Unit[] = []; let extra = 0, bailiff: Unit | null = null; const chests = w.nodes.filter((q) => q.type === 'chest').length, want = Math.min(2, chests);
  m.goal('cats', 'Найдите Уголька и Сажу', { need: 2, have: 0 }); m.goal('home', 'Вернитесь с котами в свой лагерь'); if (want) m.goal('chests', 'Найдите сундуки', { optional: true, need: want, have: 0 });
  const tell = (i: number) => { const c = clues[i]; if (!c || c.told) return; c.told = true; m.scout(c.p.x, c.p.z, 5); m.say('elder', c.hint, c.p); };
  m.say('anton', 'Просыпаюсь, а котов нет. Обоих. И на подушке записка: «Коты в субботу не работали. Изъяты. Барон Понедельник».', camp); m.say('anton', 'Так. Сначала трубку. Потом котов. Барона оставим на сладкое.'); tell(0); tell(1);
  return {
    update() {
      if (m.downed('Антон пал, а без него коты никому не поверят. Пускайте вперёд копейщиков.')) return;
      for (const u of cats) if (u.dead) { u.dead = false; const h = m.lead()!, [q] = m.squad(0, ['blackcat'], h.x, h.z); if (q) { q.def = { ...q.def, name: u.def.name }; cats[cats.indexOf(u)] = q; } return; } /* у котов девять жизней */
      if (want) m.count('chests', chests - w.nodes.filter((q) => q.type === 'chest').length);
      for (const c of clues) if (!c.done && work(m, c, 7, { g: m.get('cats') })) {
        c.done = true; m.say('anton', c.found, c.p); if (c.cat) { const [u] = m.squad(0, ['blackcat'], c.p.x + 2, c.p.z + 2); if (u) { u.def = { ...u.def, name: c.cat }; cats.push(u); } m.count('cats', cats.length); } else if (!extra++) m.squad(0, many('spearman', 2), c.p.x + 1, c.p.z + 3); else m.squad(0, many('archer', 3), c.p.x + 1, c.p.z + 3); w.recount();
        if (c.i < 2 && clues[0].done && clues[1].done) tell(2); if (c.i === 1) tell(2); if (c.i === 2) tell(3); if (c.i === 3) tell(4); if (cats.length === 2) m.say('anton', 'Все в сборе. Домой, хвосты. По дороге обсудим ваше поведение.', camp);
        if (cats.length === 2 && !bailiff) { const p = m.rel(0.8), at = m.lead()!; bailiff = m.boss('swordsman', 'Надзиратель Среда', 'Служит барону посередине недели. И посередине дороги.', p.x, p.z, 800, 22); m.raid([bailiff, ...guards(m, [...many('spearman', 4 * k), ...many('archer', 4 * k), ...many('cavalry', 2 * k)], p)], undefined, { x: at.x, z: at.z }); m.goal('bailiff', 'Одолейте надзирателя Среду'); m.say('monday', 'Кража казённых котов! Среда, задержать!', p); }
      }
      if (bailiff?.dead) m.done('bailiff'); const h = m.lead(); if (cats.length === 2 && bailiff?.dead && h && D(h, camp) < 9 && cats.every((u) => D(u, camp) < 12)) { m.done('home'); m.win(); }
    },
    third: () => w.time <= 22 * 60,
  };
}

// ---------- 2а. Ярмарка до субботы ----------
const FAIR = 3300;
function fair(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; m.settle(15, 3, ['lumbermill', 'windmill', 'mine', 'barracks']); m.hero(c.x - 6, c.z - 5); m.squad(0, [...many('spearman', 5), ...many('archer', 4)], c.x - 7, c.z - 7); Object.assign(me.res, { wood: 600, food: 450, stone: 250, gold: 150 }); me.age = 2; me.techs.add('age2');
  let next = 170, taken = 0, paid = 0, half = false; const collectors: Unit[] = []; const gate = { x: c.x - 1, z: c.z + 4 };
  m.goal('gold', 'Заработайте на ярмарку: добыча, торговля и трофеи', { need: FAIR, have: 0 }); m.goal('tax', 'Перехватите пятерых сборщиков барона', { optional: true, need: 5, have: 0 });
  m.say('anton', 'Барон говорит, что на выходные нет денег. Значит, покажем ему ярмарку, где их девать некуда. Нужно 3300 золота.', c); m.say('elder', 'Поставьте рудник у золота, потом рынок. А по дорогам ездят сборщики барона: доедет такой до замка, и прощай наши монеты.'); m.say('monday', 'Веселье облагается налогом. Смех тоже. Мои сборщики уже выехали.');
  return {
    update() {
      const t = w.time; if (t >= next) { next = t + 150; const at = m.ambush(gate), [u] = m.squad(1, ['cart'], at.x, at.z); if (u) { u.def = { ...u.def, name: 'Сборщик барона', speed: 1.7, desc: 'Везёт пустой сундук и очень длинный список.' }; collectors.push(u); w.orderMove([u], gate.x, gate.z); for (const g of m.squad(1, [...many('spearman', 1 + 1.5 * k), ...many('archer', k + paid * 0.3)], at.x + 1, at.z + 1)) w.orderMove([g], gate.x, gate.z, true); m.say('elder', 'Сборщик барона на дороге! Остановите повозку, пока она не у ворот.', at); } }
      for (const u of [...collectors]) {
        if (u.dead) { collectors.splice(collectors.indexOf(u), 1); taken++; m.give({ gold: 150 }); me.earned += 150; w.events.push({ t: 'loot', x: u.x, z: u.z, owner: 0, text: 'Сундук сборщика вскрыт: +150 золота' }); if (taken === 1) m.say('anton', 'Сборщик отпущен, сундук конфискован. Всё по закону. По моему.'); }
        else if (w.rectDist(u.x, u.z, c) < 4) { collectors.splice(collectors.indexOf(u), 1); w.leave(u); paid++; const n = Math.min(me.res.gold, 200); me.res.gold -= n; m.say('monday', `С вас ${Math.round(n)} золота. И две монеты за улыбку.`, c); } else if (!u.order) w.orderMove([u], gate.x, gate.z);
      }
      m.count('tax', taken); if (!half && me.earned >= FAIR / 2) { half = true; m.say('anton', 'Половина есть. Уголёк спит на мешке с серебром, а Сажа считает. Или наоборот, я их путаю в темноте.'); } if (m.count('gold', me.earned)) m.win();
    },
    third: () => w.time <= 20 * 60,
  };
}

// ---------- 2б. Табачный обоз ----------
function tobacco(m: Mission): Script {
  const w = m.w, k = m.force, s = w.map.starts[0], me = w.players[0]; Object.assign(me.res, { wood: 0, food: 0, stone: 0, gold: 350 }); me.age = 2; m.hero(s.x + 2, s.z - 2); const men = m.squad(0, [...many('spearman', 4), ...many('archer', 5), ...many('swordsman', 3)], s.x - 2, s.z);
  const carts = new Set(m.squad(0, many('cart', 3), s.x + 3, s.z + 2)); for (const u of carts) u.def = { ...u.def, name: 'Повозка с табаком', speed: 1.7, desc: 'Вишнёвый табак, лучший на юге. Не курить рядом.' }; w.recount();
  const goal = m.rel(1.95); m.put('church', 0, goal.x - 1, goal.z - 1); m.hamlet(goal, 3); m.scout(goal.x, goal.z, 9);
  const posts = [m.rel(0.42, -0.12), m.rel(0.8, 0.12), m.rel(1.2, -0.12), m.rel(1.58, 0.1)].map((p, i) => ({ ...p, i, met: false, quiet: false, us: guards(m, [...many('spearman', (2 + i) * k), ...many('archer', (2 + i * 0.7) * k), ...many('swordsman', i * 0.7 * k)], p), tower: null as ReturnType<Mission['put']> })); for (const p of posts) { p.tower = m.put('tower', 7, p.x + 4, p.z - 4); if (p.tower) p.tower.def = { ...p.tower.def, name: 'Застава барона' }; for (const u of p.us) { u.owner = 7; u.hold = true; } m.scout(p.x, p.z, 6); }
  let ask = -1, saved = 0, lost = 0, hunt = 240, smoke = true, deal = 0, push = 0, wave = 0; const price = [120, 150, 200, 250]; const main = m.goal('carts', 'Доведите повозки с табаком до деревни', { need: 3, have: 0 }); m.goal('all', 'Не потеряйте ни одной повозки', { optional: true, keep: true });
  m.say('anton', 'Три воза вишнёвого табака, и ни на одной бумаге нет печати. Впереди четыре заставы. Что ж, поговорим.', posts[0]); m.say('elder', 'На заставе можно заплатить, можно заговорить стражу за трубкой, а можно и подраться. Но трубка сработает только раз: слухи бегут быстрее возов.', posts[0]);
  /** Стража пропускает или хватается за оружие. */
  const calm = (i: number, ok: boolean) => { const p = posts[i]; p.quiet = ok; if (ok) return; for (const u of p.us) if (!u.dead) { u.owner = 8; u.hold = false; } if (p.tower && !p.tower.dead) p.tower.owner = 8; };
  return {
    update() {
      if (m.downed('Антон пал, и возницы разбежались. Держите его за спинами мечников.')) return;
      for (const p of posts) if (!p.met && m.units((u) => D(u, p) < 11).length) { p.met = true; ask = p.i; const c = price[p.i], rich = me.res.gold >= c; m.ask({ who: 'monday', title: ['Первая застава', 'Вторая застава', 'Третья застава', 'Последняя застава'][p.i], text: ['«Стой! Что в возах? Почему пахнет вишней? Пошлина за запах, пошлина за возы, пошлина за кота».', '«Мы вас ждали. Барон лично велел проверить каждую телегу. Это надолго. Если, конечно, мы не договоримся».', '«Предъявите разрешение на возы, на лошадей и на хорошее настроение. Последнее особенно подозрительно».', '«Дальше никто не проедет. Приказ. Подписан в понедельник, а понедельничные приказы не отменяют».'][p.i], options: [{ label: rich ? `Заплатить ${c} золота` : 'Заплатить (не хватает золота)', note: rich ? 'Стража пропустит обоз без боя.' : 'Стража увидит пустой кошель и рассердится.' }, ...(smoke ? [{ label: 'Предложить трубку', note: 'Сработает один раз за дорогу: на второй заставе уже всё знают.' }] : []), { label: 'Прорваться', note: 'Бой с заставой. Золото останется у вас, а после победы трое задержанных на заставе пойдут с вами.' }] }); return; }
      for (const u of [...carts]) if (u.dead) { carts.delete(u); lost++; m.fail('all'); m.say('anton', 'Воз горит! Все нюхают и плачут, даже враги.', u); } else if (D(u, goal) < 7) { carts.delete(u); saved++; w.leave(u); }
      main.have = saved; main.need = 3 - lost; if (lost > 1) { m.lose('Два воза пропали, и торговать нечем. Ставьте повозки позади отряда.'); return; } if (saved + lost === 3 && !deal) { deal = w.time + 160; push = w.time + 20; m.done('carts'); m.goal('deal', 'Отстойте деревню, пока идёт торг', { left: 160 }); m.squad(0, [...many('spearman', 4), ...many('archer', 4)], goal.x, goal.z + 4); w.recount(); m.say('monday', 'Табак. Без печати. В моём краю! Всем постам: отобрать, опечатать, проветрить!', goal); m.say('anton', 'Народ раскупает, а барон злится. Продержимся, пока не продадим последний лист.', goal); }
      if (deal) { const g = m.get('deal')!; g.left = Math.max(0, deal - w.time); if (w.time >= push && deal - w.time > 25) { push = w.time + 45; wave++; m.raid(guards(m, [...many('spearman', (2 + wave) * k), ...many('archer', (1 + wave) * k), ...many('cavalry', wave * k)], m.ambush(goal)), undefined, goal); } if (w.time >= deal && !m.danger(goal, 14)) { m.done('deal'); m.win(); } return; }
      for (const p of posts) if (p.met && !p.quiet && p.us.length && p.us.every((u) => u.dead)) { p.us.length = 0; m.squad(0, ['spearman', 'spearman', 'archer'], p.x, p.z + 2); w.recount(); m.give({ gold: 120 }); w.events.push({ t: 'loot', x: p.x, z: p.z, owner: 0, text: 'Касса заставы: +120 золота' }); if (p.tower && !p.tower.dead) w.removeBuilding(p.tower); }
      const t = w.time, one = [...carts][0]; if (t >= hunt && one) { hunt = t + 150; m.strike([...many('bandit', 2 * k + 1), ...many('cavalry', k)], { x: one.x, z: one.z }, t < 300 ? 'За нами увязались перекупщики. Табак не отдавать!' : undefined); }
    },
    choose(n) { const i = ask, pipe = smoke && n === 1; ask = -1; if (n === 0) { const ok = me.res.gold >= price[i]; if (ok) me.res.gold -= price[i]; calm(i, ok); m.say('anton', ok ? 'Приятно иметь дело с людьми, у которых на всё есть цена.' : 'Неловко вышло. Кажется, нас сейчас будут бить.', posts[i]); } else if (pipe) { smoke = false; calm(i, true); m.say('anton', 'Посидели, подымили, вспомнили детство. Стражник обещал уволиться в субботу.', posts[i]); } else { calm(i, false); m.say('anton', 'Не люблю этого. Правда не люблю. Вперёд!', posts[i]); } },
    third: () => men.filter((u) => !u.dead).length >= 8,
  };
}

// ---------- 3. Вечный понедельник ----------
function eternal(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; w.setClock({ weekday: 0, hour: 9, hold: true }); m.settle(18, 5, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.hero(c.x - 6, c.z - 5); m.squad(0, [...many('spearman', 5), ...many('archer', 5), ...many('swordsman', 2)], c.x - 7, c.z - 7); Object.assign(me.res, { wood: 350, food: 400, stone: 200, gold: 120 }); me.age = 2; me.techs.add('age2');
  let next = 170, i = 0, asked = false, stay = 0; const JOY = 74, KEEP = 240; m.goal('mood', `Поднимите настроение жителей до ${JOY}`, { need: JOY, have: 50 }); m.goal('works', 'Не дайте разрушить ни одного здания', { optional: true, keep: true }); const razed = new Set(w.buildings.filter((b) => b.owner === 0));
  m.say('monday', 'Указ! Отныне каждый день понедельник. Песни отменить, пироги сдать, котов поставить на учёт.', c); m.say('anton', 'Людей не победить, если им весело. Построим рынок, за ним таверну, и поставим фонтан. А дальше они сами.'); m.say('elder', 'Лицо вверху экрана показывает настроение. Нужно семьдесят четыре, и чтобы продержалось четыре минуты.' + (m.flags.satire ? ' А пьесу вашу про барона здесь до сих пор поют. Люди уже улыбаются.' : ''));
  if (m.flags.satire) { m.squad(0, many('archer', 5), c.x - 6, c.z - 8); w.recount(); } if (m.flags.ledger) { m.give({ gold: 250, wood: 200 }); m.say('elder', 'Из деревень прислали золото и дерево. Сказали: «Тому, кто вёл честную книгу».', c); }
  return {
    update() {
      const t = w.time, g = m.get('mood')!; for (const b of w.buildings) if (b.owner === 0 && b.done) razed.add(b); for (const b of razed) if (b.dead && b.hp <= 0) m.fail('works');
      if (g.state === 'open') { g.have = Math.min(JOY, Math.floor(me.mood)); if (me.mood >= JOY) { if (!stay) m.say('anton', 'Слышите? Кто-то засмеялся. В понедельник! Держим четыре минуты.', c); stay += 0.5; g.left = Math.max(0, KEEP - stay); if (stay >= KEEP) { g.left = undefined; m.done('mood'); } } else g.left = undefined; }
      if (m.isDone('mood') && !asked) { asked = true; m.ask({ who: 'clerk', title: 'Ночной гость', text: 'В таверну зашёл худой человек с чернильными пальцами. «Я писарь барона, зовут Вторник. Всю жизнь стою сразу за ним. Устал. Могу оставить открытыми его боковые ворота. Но если это ловушка, вы ведь об этом не узнаете, правда?»', options: [{ label: 'Налить ему и поверить', note: 'Перед штурмом Вторник откроет ворота и погасит башни барона.' }, { label: 'Проводить до двери', note: 'Честный штурм без подвоха. Зато таверна соберёт на войну 400 золота.' }] }); return; }
      if (t >= next) { next = t + 135; const n = Math.min(11, 3 + i++); const us = guards(m, [...many('spearman', n * 0.5 * k), ...many('archer', n * 0.4 * k), ...many('swordsman', (n - 4) * 0.3 * k)], m.ambush(c)); m.raid(us); m.say(i === 1 ? 'monday' : 'elder', i === 1 ? 'Там смеются? Послать надзирателей. Построже.' : 'Надзиратели барона снова идут к нам.', c); }
    },
    choose(n) { m.flags.tuesday = n === 0; m.win(); },
    third: () => w.time <= 24 * 60,
  };
}

// ---------- 4. Самая длинная суббота ----------
function longSaturday(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0], den = w.map.starts[1]; w.setClock({ weekday: 0, hour: 9, hold: true }); m.settle(18, 5, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery', 'blacksmith']); m.hero(c.x - 6, c.z - 5); m.squad(0, [...many('swordsman', 4), ...many('spearman', 5), ...many('archer', 6)], c.x - 7, c.z - 8); Object.assign(me.res, { wood: 800, food: 800, stone: 500, gold: 500 + (m.flags['won:a-fair'] ? 500 : 0) + (m.flags.tuesday === false ? 400 : 0) }); me.age = 2; me.techs.add('age2');
  m.kingdom(1, den, 0.7).limit = 26 * k; m.settle(12, 3, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery'], 1); m.squad(1, [...many('spearman', 5 * k), ...many('archer', 4 * k)], den.x + 7, den.z + 7);
  const towers = [[-7, 6], [7, -7], [6, 7], [-7, -6]].map(([x, z]) => m.put('tower', 1, den.x + x, den.z + z)); const clock = m.landmark('column', m.rel(1), 'Башенные часы', 'Барон остановил их в полночь на понедельник.'), bells = clock ?? m.rel(1); m.scout(den.x, den.z, 10); m.scout(bells.x, bells.z, 7); const watch = guards(m, [...many('bandit', 3 * k), ...many('archer', 2 * k)], { x: bells.x + 3, z: bells.z + 3 });
  let gifts = 0, engines = 300, open = false, rung = false; m.goal('castle', 'Разрушьте замок барона Понедельника'); m.goal('clock', 'Запустите часы на площади: приведите к ним Антона', { optional: true });
  m.say('anton', 'Сегодня должна быть суббота, мой любимый день. А в календаре опять понедельник. Непорядок.', c); m.say('monday', 'Субботы не существует! Я проверял. В моём календаре её вычеркнули.', den); m.say('elder', 'Посреди края стоят башенные часы. Барон их остановил. Запустите, и наступит суббота: работа пойдёт быстрее, и люди придут к вам.', bells);
  return {
    update() {
      const t = w.time; if (!w.castle(1)) { m.done('castle'); m.win(); return; }
      if (!rung && m.heroNear(bells, 7) && !m.danger(bells, 9)) { rung = true; m.done('clock'); w.setClock({ weekday: 5, hour: 12 }); m.squad(0, [...many('spearman', 5), ...many('archer', 4)], bells.x + 2, bells.z + 3); w.recount(); m.say('anton', 'Бом! Слышите? Это суббота. Все по домам. А, вы со мной? Ну тогда пойдёмте.', bells); }
      if (!gifts && t >= 150) { gifts = 1; if (m.flags['won:a-tobacco']) { m.squad(0, [...many('swordsman', 4), ...many('cavalry', 3)], c.x - 7, c.z - 7); w.recount(); m.say('elder', 'Помните стражника с заставы? Он уволился и привёл друзей. Говорит, трубка была очень убедительной.', c); } else if (m.flags['won:a-fair']) m.say('elder', 'Ярмарка прислала выручку: 500 золота уже в казне. Скоморохи просятся в обоз.', c); }
      if (!open && m.flags.tuesday && t >= 240) { open = true; for (const b of towers) if (b && !b.dead) { w.removeBuilding(b); w.events.push({ t: 'collapse', b }); } m.say('clerk', 'Башни погасли, ключи под ковриком. Удачи. Я в отпуск. Впервые в жизни.', den); }
      if (t >= engines) { const n = 3 - m.units((u) => u.type === 'catapult').length, first = engines === 300; engines = t + 240; if (n > 0) { m.squad(0, many('catapult', n), c.x - 7, c.z - 7); w.recount(); if (first) m.say('elder', 'Мастера собрали три катапульты. На боку написали: «Выходной». Берегите их.', c); } }
    },
    third: () => w.time <= 32 * 60,
  };
}

const A3 = 'Глава III. Пропавшая суббота', A4 = 'Глава IV. Последний понедельник';
export const ANTON: MissionDef[] = [
  ...ANTON_YOUTH,
  { id: 'a-cats', n: 5, act: A3, title: 'Два чёрных кота', place: 'Озёрный край, осень', map: 'lakes', seed: 7, wide: true, opponents: 0, minutes: 16, from: 'anton', hero: 'anton', at: [42, 24], after: ['a-cup'], camp: true, allow: HUNT, script: trek(twoCats, 5),
    letter: ['У меня было два чёрных кота, трубка и планы на субботу. Осталась трубка.', 'Уголька и Сажу увезли люди барона Понедельника. Я человек мирный, но это уже слишком.'],
    goals: ['Найдите Уголька и Сажу', 'Одолейте надзирателя Среду и вернитесь с котами в лагерь'], bonus: 'Найти сундуки в тумане', third: 'Победить за 22 минуты',
    win: 'Коты дома. Один спит на карте, другой на письме барона, где субботу объявляют вне закона. Чтобы её вернуть, нужны либо деньги, либо друзья.' },
  { id: 'a-fair', n: 6, act: A3, title: 'Ярмарка до субботы', place: 'Озёрный край, осень', map: 'lakes', seed: 8, opponents: 1, minutes: 20, from: 'elder', hero: 'anton', at: [47.6, 42.5], after: ['a-cats'], twin: 'a-tobacco', road: 'Заработать честно, весело и много', allow: TRADE, script: fair,
    letter: ['Антон, народ хочет ярмарку. С пирогами, качелями и чтобы барон позеленел.', 'Денег только нет. А сборщики барона уже выехали за последними.'],
    goals: ['Заработайте 3300 золота', 'Не подпускайте сборщиков к замку'], bonus: 'Перехватить пятерых сборщиков', third: 'Победить за 20 минут',
    win: 'Ярмарка гудела три дня. На второй барон прислал указ о запрете ярмарок, и его съела коза. Казна полна, народ весел, а значит, пора портить барону понедельник.' },
  { id: 'a-tobacco', n: 6, act: A3, title: 'Табачный обоз', place: 'Золотые пески, осень', map: 'dunes', seed: 6, wide: true, opponents: 0, minutes: 15, from: 'anton', hero: 'anton', at: [70, 57], after: ['a-cats'], twin: 'a-fair', road: 'Провезти контрабанду и завести друзей', camp: true, allow: HUNT, script: trek(tobacco, 4),
    letter: ['На юге застряли три воза вишнёвого табака. Барон обложил пошлиной даже запах.', 'Провезу их мимо четырёх застав. С одними поговорю, другим заплачу, а с третьими как пойдёт.'],
    goals: ['Проведите обоз через четыре заставы', 'Доведите повозки до деревни и отстойте её'], bonus: 'Сберечь все три повозки', third: 'Сберечь восемь воинов отряда',
    win: 'Табак доехал, и по всему югу запахло вишней. Половина стражников с застав теперь здоровается с Антоном за руку. Такие знакомства дороже золота.' },
  { id: 'a-monday', n: 7, act: A4, title: 'Вечный понедельник', place: 'Каменный Брод, поздняя осень', map: 'valley', seed: 5, opponents: 0, minutes: 22, from: 'monday', hero: 'anton', at: [22, 40.5], after: ['a-fair', 'a-tobacco'], allow: SANDS.concat('fountain', 'masters'), script: eternal,
    letter: ['Приказываю считать каждый день понедельником. Улыбки сдать до полудня. Котов поставить на учёт.', 'Недовольных нет, поскольку недовольство тоже запрещено. Барон Понедельник.'],
    goals: ['Поднимите настроение жителей до 74', 'Отбивайтесь от надзирателей'], bonus: 'Не потерять ни одного здания', third: 'Победить за 24 минуты',
    win: 'В городе танцуют, а указ барона пошёл на бумажные кораблики. Остался сам барон. Говорят, он сидит за перевалом и не спит, потому что серый гость в плаще обещал ему вечный понедельник взамен на солнце.' },
  { id: 'a-saturday', n: 8, act: A4, title: 'Самая длинная суббота', place: 'Предгорья, первый снег', map: 'passes', seed: 5, wide: true, opponents: 1, minutes: 28, from: 'anton', hero: 'anton', at: [68, 27], after: ['a-monday'], allow: REALM, script: longSaturday,
    letter: ['Завтра суббота. Мы идём к барону в гости, с войском, котами и пирогом.', 'Пирог на случай, если он передумает. Войско на случай, если нет.'],
    goals: ['Разрушьте замок барона Понедельника'], bonus: 'Запустить башенные часы', third: 'Победить за 32 минуты',
    win: 'Замок пал ровно в полдень, и часы пробили двенадцать. В подвале барон прятал фонарь с живым огнём: солнце, украденное из всех суббот сразу. Второй из четырёх огней горит.',
    epilogue: (f) => `${f.tuesday ? 'Вторник вернулся из отпуска загорелым и теперь пишет календари, в которых две субботы.' : 'Вторник так и сидит в таверне у окна и ждёт, пока ему поверят. Уголёк уже поверил: спит у него на коленях.'} ${f['won:a-fair'] ? 'Ярмарку назвали Субботней и проводят каждую неделю.' : 'На всех четырёх заставах теперь курильни, и пошлину там берут анекдотами.'} А барон, говорят, впервые выспался и просил больше его не будить.` },
];
