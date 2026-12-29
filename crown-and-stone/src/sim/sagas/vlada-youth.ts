// Влада: юность. Дочь паромщика, ученица травницы, первая война и голодная зима.
import type { Mission, MissionDef, Script, Spot } from '../campaign';
import type { Building, Unit } from '../world';
import { HUNT, SANDS, TRADE, many } from '../saga-kit';
import { D, beasts, camp, city, roll, side, trek, wagon, work } from './craft';

// ---------- 1. Большая вода ----------
function flood(m: Mission): Script {
  const { w, c, k, me } = city(m, { workers: 9, houses: 2, has: ['lumbermill', 'barracks'], army: many('spearman', 6), res: { wood: 200, food: 250, stone: 100, gold: 60 } }), port = { x: c.x, z: c.z + 5 };
  const names = ['Лозовый', 'Нижний', 'Бобровый', 'Дальний', 'Песчаный'], farms = [m.rel(0.5, -0.6), m.rel(0.6, 0.45), m.rel(1.15, -0.5), m.rel(1.25, 0.4), m.rel(1.6, 0)].map((p, i) => ({ ...p, i, name: names[i], homes: m.hamlet(p, 2), dry: [330, 500, 690, 880, 1060][i], state: 'wait' as 'wait' | 'saved' | 'gone' }));
  for (const f of farms) { m.scout(f.x, f.z, 5); if (f.i) beasts(m, many('wolf', 1 + f.i * 0.8 * k), { x: f.x + 4, z: f.z + 3 }); }
  const road = new Map<Unit, Spot>(); let safe = 0, lost = 0, dam = false, next = 200, i = 0, laid = 0; const NEED = 6, WOOD = [250, 300, 350, 400, 450];
  const g = m.goal('folk', 'Заберите людей с хуторов и доведите телеги до города', { need: NEED, have: 0 }), water = m.goal('water', 'Вода подходит к хутору «Лозовый»', { left: farms[0].dry }); m.goal('all', 'Спасите семьи со всех пяти хуторов', { optional: true, keep: true });
  m.say('elder', 'Влада! Отец твой на пароме, а река идёт верхом. Пять хуторов на том лугу. Кто за людьми пойдёт, если не ты?', farms[0]); m.say('vlada', 'Мне шестнадцать, а не шесть. Дойду до каждого. Телеги сами найдут дорогу, только волков от них отгоняйте.'); m.say('elder', 'Вода поднимается по порядку: сперва Лозовый, потом Нижний, а Песчаный последним.');
  return {
    update() {
      const t = w.time;
      for (const f of farms) if (f.state === 'wait') {
        if (m.heroNear(f, 7) && !m.danger(f, 8)) { f.state = 'saved'; for (let j = 0; j < 2; j++) { const u = wagon(m, { x: f.x + j * 2, z: f.z + 2 }, port, 'Телега с семьёй', 'Дети, узлы и мокрая коза. Едет в город сама, но от волков не убежит.'); if (u) { u.hp = u.maxHp = Math.round(u.maxHp * 1.6); road.set(u, port); } } m.say('vlada', ['Садитесь, живо! Козу тоже. Козу первой.', 'Все здесь? Бабушка, сундук придётся оставить. Нет, и второй тоже.', 'Держитесь за борт. Я иду дальше, вас встретят у замка.', 'Кто на крыше, слезайте! Телеги внизу, вода ещё по щиколотку.', 'Последние. Сейчас и мы домой.'][f.i], f); if (t < f.dry - 60 && f.i < 4) m.squad(0, many('spearman', 1), f.x, f.z); }
        else if (t >= f.dry) { f.state = 'gone'; m.fail('all'); lost += 2; for (const b of f.homes) if (!b.dead) { w.removeBuilding(b); w.events.push({ t: 'collapse', b }); } m.say('elder', `Хутор «${f.name}» ушёл под воду. Люди спаслись на лодках, но далеко отсюда.`, f); }
      }
      const r = roll(m, road, 9); if (r.home.length) { safe += r.home.length; m.squad(0, many('worker', r.home.length), port.x, port.z + 1); w.recount(); if (safe <= 2) m.say('elder', 'Первая телега дома! Печи топятся, похлёбка кипит.', port); } if (r.lost.length) { lost += r.lost.length; m.fail('all'); }
      m.count('folk', safe); if (lost > 10 - NEED) { m.lose('Слишком многих не удалось довезти. Идите к хуторам по порядку, как поднимается вода, и прикрывайте телеги.'); return; }
      const wet = farms.find((f) => f.state === 'wait'); if (water.state === 'open') { if (wet) { water.text = `Вода подходит к хутору «${wet.name}», ${side(m, wet)}`; water.left = Math.max(0, wet.dry - t); } else m.done('water'); }
      if (!dam && !wet && !road.size) { dam = true; m.goal('dam', `Плотина: накопите ${WOOD[0]} дерева на первый ярус`, { need: 5, have: 0 }); next = t + 45; m.say('vlada', 'Люди дома. Теперь сам город: вода уже у нижней улицы. Рубим лес на плотину, все, кто держит топор!', c); }
      if (dam && laid < 5 && me.res.wood >= WOOD[laid]) { me.res.wood -= WOOD[laid++]; m.say('elder', ['Первый ярус стоит. Вода злится, но держится.', 'Второй! Отец твой вернулся, таскает мешки и делает вид, что не плачет.', 'Третий ярус. У кума сапоги уплыли, но он смеётся.', 'Четвёртый. Ещё один, и можно будет поспать.', 'Пятый ярус. Всё. Встала река.'][laid - 1], c); if (laid < 5) m.get('dam')!.text = `Плотина: накопите ${WOOD[laid]} дерева на ${['', 'второй', 'третий', 'четвёртый', 'пятый'][laid]} ярус`; if (m.count('dam', laid)) { m.win(); return; } }
      if (t >= next) { next = t + (dam ? 110 : 165); i++; const cart = [...road.keys()][0]; if (dam) m.strike([...many('bandit', (3 + i * 0.5) * k), ...many('archer', i * 0.4 * k)], undefined, i % 2 ? 'Мародёры! Пока мы спасаем дома, они их грабят.' : undefined, 'elder'); else if (cart) { const at = m.ambush(cart); m.raid(beasts(m, many('wolf', (1.5 + i * 0.3) * k), at), undefined, { x: cart.x, z: cart.z }); m.say('elder', 'Волки идут за телегами!', cart); } }
    },
    third: () => w.time <= 24 * 60,
  };
}

// ---------- 2. Травы до мороза ----------
const FROST = 1200;
function herbs(m: Mission): Script {
  const { w, k, s, men } = camp(m, [...many('spearman', 6), ...many('archer', 6)]); const hut = m.landmark('house', { x: s.x - 4, z: s.z - 4 }, 'Изба Агафьи', 'Здесь сушат травы и учат терпению.'); void hut; m.put('house', 0, s.x + 5, s.z - 5);
  const hit = (p: Spot) => { m.raid(beasts(m, many('wolf', 4 * k), m.ambush(p)), undefined, { x: p.x, z: p.z }); m.say('vlada', 'Ещё немного, корень сидит глубоко. И кто-то идёт на запах. Прикройте меня!', p); };
  const names = ['живокость', 'сон-трава', 'огнецвет', 'мать-и-мачеха', 'горный мёд', 'лунный мох', 'зимолюбка'], list = [m.rel(0.5, -0.45), m.rel(0.55, 0.5), m.rel(1, 0.1), m.rel(1.2, -0.6), m.rel(1.25, 0.55), m.rel(1.6, -0.25), m.rel(1.85, 0.15)].map((p, i) => ({ ...p, i, left: 14, hit: i % 2 ? () => hit(p) : undefined as (() => void) | undefined, met: false, b: m.landmark('bonfire', p, `Поляна: ${names[i]}`, 'Постойте здесь с Владой, пока она собирает травы.'), us: beasts(m, i === 3 || i === 6 ? many('bear', Math.max(1, 1.6 * k)) : i % 2 ? many('boar', (2 + i * 0.4) * k) : many('wolf', (2.5 + i * 0.5) * k), { x: p.x + 2, z: p.z + 3 }) }));
  for (const q of list) m.scout(q.x, q.z, 4); let n = 0, asked = false, home = false, next = 230, i = 0, foes: Unit[] = [];
  const g = m.goal('herbs', 'Соберите пять трав из семи', { need: 5, have: 0, left: FROST }); m.goal('seven', 'Соберите все семь трав', { optional: true, need: 7, have: 0 });
  m.say('agafya', 'Ночью ударит мороз, и до весны травы не будет. Семь полян, девочка. Мне хватит пяти, а больным нужны все семь.', s); m.say('vlada', 'А если я перепутаю сон-траву с волчьей ягодой?'); m.say('agafya', 'Тогда у нас будет очень спокойный медведь. Ступай.');
  return {
    update() {
      const t = w.time; if (m.downed('Влада пала в чаще. Пускайте вперёд копейщиков: они лучше всех держат зверя.')) return;
      for (const q of list) { if (q.left > 0 && !q.met && m.heroNear(q, 9)) { q.met = true; if (m.danger(q, 9)) m.say('vlada', q.i === 3 || q.i === 6 ? 'Тише. Медведь. Копейщики, станьте передо мной.' : 'Поляна занята. Хозяева на четырёх лапах.', q); }
        if (!work(m, q, 5, { g: m.get('seven') }) || t >= FROST) continue; n++; m.count('seven', n); m.say('vlada', `${names[q.i][0].toUpperCase()}${names[q.i].slice(1)} есть. ${['Лечит кости. Агафья говорит, что и гордость тоже.', 'Главное, не нюхать. Поздно. Ох, как спать хочется.', 'Горячая, будто уголёк. Это от лихорадки.', 'Самая простая, а нужна чаще всех.', 'Пчёлы нас простили. Кажется.', 'Он светится! Агафья не рассказывала, что он светится.', 'Последняя цветёт под снегом. Упрямая. Мне нравится.'][q.i]}`, q); if (m.count('herbs', n)) { home = true; g.left = undefined; m.goal('home', 'Вернитесь к избе Агафьи'); m.say('agafya', 'Пять есть, дыма из трубы уже вижу. Хочешь все семь, поторопись: иней на перилах. Или веди всех домой.', s); } if (n % 2 === 0) { m.squad(0, many(n === 2 ? 'archer' : 'spearman', 3), q.x, q.z + 2); w.recount(); m.say('elder', 'Охотники вышли на голоса и просятся с вами.', q); }
        if (n === 3 && !asked) { asked = true; m.ask({ who: 'gorazd', title: 'Мальчик под ёлкой', text: 'Под ёлкой сидит парень с распухшей рукой. «Я Горазд, ученик лекаря из города. Меня ужалила гадюка, а противоядие я сварил неправильно. Дважды. Только никому не говорите». На него уйдёт целая охапка трав.', options: [{ label: 'Вылечить его', note: 'Одну траву придётся собрать заново: понадобится шесть полян. Зато Горазд запомнит, кто его спас.' }, { label: 'Дать повязку и показать дорогу', note: 'Травы останутся целы. Горазд дойдёт сам, но обиду тоже унесёт с собой.' }] }); return; } }
      if (!home) { g.left = Math.max(0, FROST - t); if (t >= FROST) { m.lose('Мороз опередил вас. Идите сразу к следующей поляне и не ищите лишних драк.'); return; } }
      if (home && !foes.length && n >= 5) { const h = m.lead(); if (h && D(h, s) < w.n * 0.7) { const p = m.rel(0.5, 0.05), b = m.boss('bear', 'Шатун', 'Не лёг спать вовремя и теперь зол на весь лес.', p.x, p.z, 900, 26); foes = [b, ...beasts(m, many('wolf', 4 * k), p)]; m.raid(foes, undefined, { x: h.x, z: h.z }); m.goal('bear', 'Прогоните шатуна'); m.say('vlada', 'Между нами и домом кто-то очень большой. Держитесь вместе!', p); } }
      if (foes.length && !m.standing(foes)) m.done('bear'); if (home && foes.length && foes.every((u) => u.dead) && m.heroNear(s, 9)) { m.done('home'); m.win(); return; }
      if (t >= next) { next = t + 150; const h = m.lead()!; i++; m.raid(beasts(m, many('wolf', (2 + i * 0.4) * k), m.ambush(h)), undefined, { x: h.x, z: h.z }); if (i === 1) m.say('elder', 'Волки идут по следу. Встаньте спиной к спине.'); }
    },
    choose(q) { m.flags.friend = q === 0; if (!q) { m.get('herbs')!.need = 6; m.get('herbs')!.text = 'Соберите шесть трав из семи'; m.say('gorazd', 'Не печёт. Совсем не печёт! Как вы это сделали? Запишите мне. Нет, лучше покажите.'); } else m.say('gorazd', 'Повязка. Спасибо. Большое. Я как-нибудь сам.'); },
    third: () => men.filter((u) => !u.dead).length >= 9,
  };
}

// ---------- 3а. Полковая лекарка ----------
function regiment(m: Mission): Script {
  const { w, k, men } = camp(m, [...many('spearman', 7), ...many('archer', 7), ...many('swordsman', 4)]); const red = (l: Parameters<Mission['greys']>[0], p: Spot) => m.greys(l, p.x, p.z, 'Красный дозор');
  const hills = [m.rel(0.55, -0.3), m.rel(0.9, 0.4), m.rel(1.35, -0.35)].map((p, i) => ({ ...p, i, hold: 90, taken: false, done: false, tower: m.put('tower', 8, p.x + 2, p.z - 3), us: red([...many('spearman', (3 + i) * k), ...many('archer', (2 + i) * k), ...many('swordsman', i * k)], p) })); for (const p of hills) { if (p.tower) p.tower.def = { ...p.tower.def, name: 'Красный редут' }; m.scout(p.x, p.z, 6); }
  const fort = m.rel(1.85), wall = m.put('townhall', 0, fort.x - 2, fort.z - 2)!; wall.def = { ...wall.def, name: 'Осаждённая застава', desc: 'Сорок человек держатся тут третью неделю.' }; m.scout(wall.x, wall.z, 9); const siege = red([...many('spearman', 3 * k), ...many('archer', 3 * k)], { x: fort.x + (w.n / 2 - fort.x) * 0.4, z: fort.z + (w.n / 2 - fort.z) * 0.4 }); for (const u of siege) u.hold = true;
  let n = 0, wave = 0, last: Unit[] = [], captain: Unit | null = null, got = 0; const sick = new Set<Unit>();
  m.goal('hills', 'Возьмите три редута и удержите каждый', { need: 3, have: 0 }); m.goal('fort', 'Пробейтесь к осаждённой заставе'); m.goal('sick', 'Вылечите двенадцать раненых', { optional: true, need: 12, have: 0 });
  m.say('vlada', 'Барон Рогволд молод, горяч и воюет за чужую мельницу. А на носилках у всех одинаковые глаза. Я иду с полком, но меч не возьму.', hills[0]); m.say('elder', 'Дело простое, лекарка. Три редута, потом застава. Займём холм, постоим минуту с небольшим, и он наш. А ты поднимай тех, кто упал.');
  return {
    update() {
      if (m.downed('Полк остался без лекарки и повернул назад. Держите Владу за спинами копейщиков.')) return;
      for (const u of [...sick]) if (u.dead) sick.delete(u); else if (u.hp > u.maxHp * 0.85) { sick.delete(u); got++; m.count('sick', got); }
      const p = hills[n]; if (p) {
        const own = m.holds(p, 9) && (!p.tower || p.tower.dead); const g = m.get('hills')!; if (own && !p.taken) { p.taken = true; m.say('elder', ['Первый редут наш! Теперь отобьём ответный удар.', 'Второй! Барон пришлёт своих лучших. Держимся.', 'Третий взят. С него видно заставу, и флаг ещё висит!'][n], p); last = m.strike([...many('spearman', (3 + n) * k), ...many('archer', (2 + n) * k), ...many('cavalry', n * k)], { x: p.x, z: p.z }); wave = w.time + 40; }
        if (p.taken) { if (own) p.hold -= 0.5; g.left = Math.max(0, p.hold); if (w.time >= wave && p.hold > 20) { wave = w.time + 45; last = m.strike([...many('spearman', (2 + n) * k), ...many('swordsman', n * k)], { x: p.x, z: p.z }); }
          if (p.hold <= 0) { p.done = true; n++; g.left = undefined; m.count('hills', n); const us = m.squad(0, n === 2 ? ['swordsman', 'swordsman', 'archer', 'spearman', 'spearman', 'spearman'] : ['spearman', 'spearman', 'archer', 'archer', 'swordsman', 'swordsman'], p.x, p.z + 3); for (const u of us) { u.hp = Math.round(u.maxHp * 0.25); sick.add(u); } w.recount(); m.say('vlada', ['Шестерых принесли. Кладите рядом. Двое из них в красном? Тем более кладите.', 'Ещё шестеро. Кто может держать кружку, поит соседа.', 'Этих мы подняли из рва. Немного покоя, и пойдут с нами.'][n - 1], p); if (n === 3) { m.say('elder', 'Дорога к заставе открыта. Но капитан Вепрь поставил там свой шатёр.', wall); for (const u of siege) u.hold = false; m.raid(siege, undefined, fort); captain = m.boss('swordsman', 'Капитан Вепрь', 'Правая рука барона. Не отступал ни разу и очень от этого устал.', fort.x + (w.n / 2 - fort.x) * 0.45, fort.z + (w.n / 2 - fort.z) * 0.45, 900, 24); m.raid([captain], undefined, fort); m.goal('boss', 'Одолейте капитана Вепря'); } } }
      }
      if (captain?.dead) { m.done('boss'); if (m.heroNear(wall, 12)) { m.done('fort'); m.win(); } } void last;
    },
    third: () => men.filter((u) => !u.dead).length >= 10,
  };
}

// ---------- 3б. Закрытый город ----------
const TERM = 780;
function quarantine(m: Mission): Script {
  const { w, c, k } = city(m, { workers: 15, houses: 4, army: [...many('spearman', 6), ...many('archer', 5)], res: { wood: 350, food: 500, stone: 350, gold: 200 }, age: 2 }), homes: Building[] = [...m.hamlet({ x: c.x + 14, z: c.z + 3 }, 3), ...m.hamlet({ x: c.x - 13, z: c.z + 6 }, 3), ...w.buildings.filter((b) => b.owner === 0 && b.type === 'house').slice(0, 3)], ill = new Map<Building, { x: number; z: number; left: number }>();
  let next = 20, raid = 200, i = 0, cured = 0, bad = 0; const MAX = 5, plain = homes[0].def;
  const g = m.goal('term', 'Продержитесь, пока болезнь не уйдёт', { left: TERM }), s = m.goal('ill', 'Больных домов', { rival: true, need: MAX, have: 0 }); m.goal('cure', 'Вылечите шестнадцать домов', { need: 16, have: 0 }); m.goal('calm', 'Не дайте заболеть сразу четырём домам', { optional: true, keep: true });
  m.say('elder', 'Ворота закрыли снаружи, Влада. Кто внутри, тот внутри. Город говорит: одна лекарка на девять улиц.', c); m.say('vlada', 'Значит, буду ходить быстро. Пусть на больных домах вешают белую тряпку, я подойду к каждому.'); m.say('agafya', 'Поставь церковь, девочка. Где чисто и звонят вовремя, там хворь ходит медленнее.');
  return {
    update() {
      const t = w.time, clean = m.mine('church') > 0; g.left = Math.max(0, TERM - t);
      if (t >= next && t < TERM - 40) { next = t + Math.max(26, 50 - t / 40) * (clean ? 1.4 : 1) * (1.5 - 0.35 * Math.min(1.4, k)); const free = homes.filter((b) => !b.dead && !ill.has(b)); if (free.length) { const b = free[w.rng.int(0, free.length - 1)]; ill.set(b, { x: b.x, z: b.z, left: 7 }); b.def = { ...plain, name: 'Дом с белой тряпкой', desc: 'Здесь болеют. Приведите Владу к порогу.' }; if (ill.size === 1 || t < 100) m.say('elder', `Белая тряпка на двери! Дом к стороне «${side(m, b)}» от середины края.`, b); w.events.push({ t: 'attacked', x: b.x, z: b.z, owner: 0 }); } }
      for (const [b, p] of [...ill]) { if (b.dead) { ill.delete(b); continue; } if (work(m, p, 6)) { ill.delete(b); b.def = { ...plain }; cured++; if (cured === 1) m.say('vlada', 'Окна открыть, воду кипятить, бабушку слушать. Дальше!', b); if (cured === 6 && !clean) m.say('agafya', 'Шесть домов, а церкви всё нет. Себя побереги, поставь её.'); } }
      s.have = ill.size; if (ill.size >= 4) m.fail('calm'); m.count('cure', cured); bad = ill.size >= MAX ? bad + 0.5 : 0; s.left = bad ? 30 - bad : undefined; if (bad >= 30) { m.lose('Болезнь пошла по всем улицам. Не отпускайте Владу из города и поставьте церковь: она вдвое замедляет хворь.'); return; }
      if (t >= raid) { raid = t + 135; i++; const n = Math.min(10, 3 + i); m.strike([...many('bandit', n * 0.5 * k), ...many('spearman', n * 0.35 * k), ...many('archer', n * 0.3 * k)], undefined, i === 1 ? 'Грабители прослышали, что стража болеет. Идут к воротам!' : undefined, 'elder'); }
      if (t >= TERM) { m.done('term'); if (m.isDone('cure')) m.win(); else if (!ill.size && next < t) { cured = 16; m.count('cure', 16); m.win(); } }
    },
    third: () => { const b = w.castle(0); return !!b && b.hp >= b.maxHp * 0.85; },
  };
}

// ---------- 4. Голодная зима ----------
function hunger(m: Mission): Script {
  const { w, c, k, me } = city(m, { workers: 16, houses: 5, army: [...many('spearman', 6), ...many('swordsman', 3), ...many('archer', 6)], res: { wood: 450, food: 350, stone: 300, gold: 250 }, age: 2 }), gate = { x: c.x - 1, z: c.z + 5 };
  const names = ['Верхние Ключи', 'Сосновка', 'Каменный Яр', 'Дальняя Застава', 'Белая Гора'], list = [m.rel(0.75, -0.6), m.rel(0.8, 0.55), m.rel(1.3, -0.45), m.rel(1.35, 0.45), m.rel(1.75, 0)].map((p, i) => ({ ...p, i, name: names[i], homes: m.hamlet(p, 2), fed: false })); for (const v of list) m.scout(v.x, v.z, 5);
  const road = new Map<Unit, Spot>(), LOAD = 250; let sent = 0, lost = 0, next = 210, i = 0, asked = false, calm = false, wait = 40; const fed = () => list.filter((v) => v.fed).length;
  const g = m.goal('bread', `Накормите пять деревень: обоз выходит, когда в замке есть ${LOAD} еды`, { need: 5, have: 0 }); void g; m.goal('all', 'Не потеряйте ни одного обоза', { optional: true, keep: true });
  m.say('agafya', 'Урожай побило градом, реки встали. Пять деревень доедают кору. А я, девочка, уже не поднимусь: ноги забыли, как ходить.', c); m.say('vlada', 'Лежите. Вы меня учили не ждать, пока попросят. Пашем, печём, возим. Начнём с Верхних Ключей.', list[0]); m.say('elder', 'Обоз сам пойдёт, как только накопим еды. Но дорогу держать нам: по ней ходят и волки, и люди похуже.');
  return {
    update() {
      const t = w.time, v = list.find((q) => !q.fed && ![...road.values()].includes(q)); if (v && road.size < 2 && t >= wait && me.res.food >= LOAD) { me.res.food -= LOAD; wait = t + 50; const u = wagon(m, gate, v, `Обоз в ${v.name}`, 'Мука, сухари и три горшка мёда. Едет сам, охраняйте дорогу.', 1.7); if (u) { road.set(u, v); sent++; m.say('elder', `Обоз вышел: ${v.name}, ${side(m, v)}.`, v); m.raid([...beasts(m, many('wolf', (1.5 + sent * 0.4) * k), { x: (v.x + w.n / 2) / 2, z: (v.z + w.n / 2) / 2 }), ...(calm ? [] : m.greys([...many('bandit', (1 + sent * 0.5) * k), ...many('archer', sent * 0.4 * k)], (v.x + w.n / 2) / 2, (v.z + w.n / 2) / 2, 'Голодный разбойник'))], undefined, { x: (v.x + gate.x) / 2, z: (v.z + gate.z) / 2 }); } }
      const r = roll(m, road, 8); for (const u of r.home) { const q = list.find((e) => !e.fed && D(e, u) < 12); if (q) { q.fed = true; m.squad(0, many('archer', 2), q.x, q.z + 2); w.recount(); m.say('elder', [`${q.name}: дети ели молча, а потом попросили песню.`, `${q.name}: староста вынес вам соль. Последнюю.`, `${q.name}: печи снова дымят, все до одной.`][fed() % 3], q); } } if (r.lost.length) { lost += r.lost.length; m.fail('all'); m.say('vlada', 'Обоз пропал. Соберём другой. Там всё ещё ждут.', r.lost[0]); if (lost > 3) { m.lose('Слишком много хлеба досталось разбойникам. Пусть войско идёт впереди обоза, а не ждёт у замка.'); return; } }
      if (fed() >= 3 && !asked) { asked = true; m.ask({ who: 'rogvold', title: 'Красные у ворот', text: 'У ворот стоят люди барона Рогволда. Без оружия и без сапог. «Барон не знает, что мы пришли. Он сам не ел два дня и никому не сказал. Дайте сколько не жалко. А жалко, так мы поймём».', options: [{ label: 'Накормить', note: 'Нужно 200 еды. Разбойники из голодных отстанут от обозов, и барон это запомнит.' }, { label: 'Своим не хватает', note: 'Еда останется в замке. Но голодные люди с копьями никуда не денутся.' }] }); return; }
      if (m.count('bread', fed())) { m.say('agafya', 'Все пять. Великодушная ты моя.'); m.win(); return; }
      if (t >= next) { next = t + (calm ? 210 : 140); i++; const n = Math.min(10, 3 + i); m.strike(calm ? many('wolf', n * 0.6 * k) : [...many('bandit', n * 0.5 * k), ...many('spearman', n * 0.35 * k), ...many('archer', n * 0.35 * k)], undefined, i === 1 ? 'Запах хлеба слышен далеко. К замку идут, и не с просьбой.' : undefined, 'elder'); }
    },
    choose(n) { m.flags.bread = n === 0; calm = n === 0; if (!n) { me.res.food = Math.max(0, me.res.food - 200); m.say('rogvold', 'Мне рассказали. Я не просил. Но я умею считать, и двести мешков запомню.'); } else m.say('vlada', 'Простите. У меня пять деревень. Я запомню ваши лица и буду стыдиться.'); },
    third: () => w.time <= 24 * 60,
  };
}

const V1 = 'Глава I. Дочь паромщика', V2 = 'Глава II. Ученица травницы';
export const VLADA_YOUTH: MissionDef[] = [
  { id: 'v-flood', n: 1, act: V1, title: 'Большая вода', place: 'Паромная переправа, весна. Владе шестнадцать', map: 'valley', seed: 12, wide: true, opponents: 0, minutes: 20, from: 'elder', hero: 'vlada', at: [22, 40], allow: HUNT, script: flood,
    letter: ['Река сломала лёд за одну ночь. Паромщик Савва вывозит дальний берег, а на лугу остались пять хуторов.', 'Дома только его дочка. Говорят, она вчера выхаживала галчонка. Зовите дочку.'],
    goals: ['Заберите людей с хуторов, пока не пришла вода', 'Постройте плотину в пять ярусов'], bonus: 'Спасти семьи со всех пяти хуторов', third: 'Победить за 24 минуты',
    win: 'Вода ушла через неделю. На пороге паромщика стояла старуха с корзиной трав. «Это ты коз первыми сажала? Собирайся. Научу, что делать с людьми, когда они уже на берегу».' },
  { id: 'v-herbs', n: 2, act: V1, title: 'Травы до мороза', place: 'Предгорья, поздняя осень. Владе семнадцать', map: 'passes', seed: 11, wide: true, opponents: 0, minutes: 16, from: 'agafya', hero: 'vlada', at: [56, 17], after: ['v-flood'], camp: true, allow: HUNT, script: trek(herbs, 5),
    letter: ['Год ты мыла склянки и ни разу не спросила зачем. Хорошо. Теперь иди в лес.', 'Семь полян, семь трав, одна ночь до мороза. Возьми охотников, у леса зубы.'],
    goals: ['Соберите пять трав до мороза', 'Вернитесь к избе Агафьи'], bonus: 'Собрать все семь трав', third: 'Сберечь девять воинов отряда',
    win: 'Агафья перебрала травы и только хмыкнула. У неё это означало «превосходно». А весной пришли сразу два гонца: один с войны, другой из города, где закрыли ворота.' },
  { id: 'v-war', n: 3, act: V2, title: 'Полковая лекарка', place: 'Пограничье, лето. Владе двадцать', map: 'dunes', seed: 9, wide: true, opponents: 0, minutes: 17, from: 'elder', hero: 'vlada', at: [73, 52], after: ['v-herbs'], twin: 'v-plague', road: 'Уйти на войну с полком', camp: true, allow: HUNT, script: trek(regiment, 5),
    letter: ['Застава в осаде третью неделю. Полк идёт на выручку, а лекаря у нас нет: последний сам лежит.', 'Говорят, вы не делите раненых на своих и чужих. Нам бы и такую.'],
    goals: ['Возьмите и удержите три редута', 'Пробейтесь к заставе и одолейте капитана Вепря'], bonus: 'Вылечить двенадцать раненых', third: 'Сберечь десять воинов полка',
    win: 'На заставе сорок человек вышли строем и отдали честь девушке с сумкой бинтов. Капитан Вепрь лежал на соседних носилках и ворчал, что повязка слишком тугая.' },
  { id: 'v-plague', n: 3, act: V2, title: 'Закрытый город', place: 'Озёрный край, лето. Владе двадцать', map: 'lakes', seed: 14, opponents: 0, minutes: 14, from: 'agafya', hero: 'vlada', at: [47, 42], after: ['v-herbs'], twin: 'v-war', road: 'Остаться в городе, который заперли', allow: SANDS, script: quarantine,
    letter: ['В озёрном городе хворь, и ворота заперли. Войти можно, выйти нельзя, пока не кончится.', 'Я бы пошла сама. Но ты ходишь быстрее, а я уже всё тебе рассказала. Почти.'],
    goals: ['Продержитесь тринадцать минут', 'Вылечите шестнадцать домов'], bonus: 'Не дать заболеть сразу четырём домам', third: 'Сохранить замок почти целым (85%)',
    win: 'Ворота открыли на рассвете. Люди выходили по одному и трогали траву. На каждой двери осталась белая тряпка: теперь в этом городе её вешают, когда рады гостям.' },
  { id: 'v-bread', n: 4, act: V2, title: 'Голодная зима', place: 'Предгорья, зима. Владе двадцать три', map: 'passes', seed: 13, wide: true, opponents: 0, minutes: 20, from: 'agafya', hero: 'vlada', at: [69, 27], after: ['v-war', 'v-plague'], allow: TRADE.concat('church', 'granary'), script: hunger,
    letter: ['Град побил хлеб, а реки встали раньше срока. В горах пять деревень доедают кору.', 'Лечить голодного травами всё равно что красить дом, который горит. Вези хлеб, девочка.'],
    goals: ['Накормите пять деревень', 'Решите, что делать с голодными врагами'], bonus: 'Не потерять ни одного обоза', third: 'Победить за 24 минуты',
    win: 'Весной Агафья попросила вынести её на крыльцо и долго слушала, как звенят ручьи. Сумка с травами осталась Владе. И имя тоже: на пяти деревнях её теперь звали Великодушной.' },
];
