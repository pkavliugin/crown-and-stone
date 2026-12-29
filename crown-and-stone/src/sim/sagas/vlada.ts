// Влада Великодушная: «Дорога милосердия».
import type { Mission, MissionDef, Script } from '../campaign';
import type { Unit } from '../world';
import { VLADA_YOUTH } from './vlada-youth';
import { trek, work } from './craft';
import { isCivil } from '../defs';
import { HUNT, REALM, SANDS, WAR, many } from '../saga-kit';

// ---------- 1. Чёрный ручей ----------
const CURE = 22;
function blackBrook(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force; m.settle(9, 2, ['lumbermill', 'barracks']); m.hero(c.x + 6, c.z + 5); m.squad(0, many('spearman', 5), c.x + 7, c.z + 6);
  const names = ['Ивовая', 'Заречная', 'Каменка', 'Вязы'], list = [m.rel(0.45, -0.75), m.rel(0.7, 0.3), m.rel(0.62, 0.95), m.rel(0.85, -0.25)].map((p, i) => ({ ...p, i, name: names[i], homes: m.hamlet(p, 3), left: CURE, met: false, ok: false, us: m.greys(many('bandit', Math.max(2, (3.5 + i) * k)), p.x + 2, p.z + 3) }));
  for (const v of list) m.scout(v.x, v.z, 5); let next = 200, i = 0, clean = 70, tide = 0, spring: ReturnType<Mission['lair']> | null = null; const source = m.rel(1.45, -0.25);
  m.goal('cure', 'Приведите Владу в четыре деревни и вылечите людей', { need: 4, have: 0 }); m.goal('homes', 'Не дайте сжечь ни одного дома в деревнях', { optional: true, keep: true });
  m.say('elder', 'Вода в ручье почернела за одну ночь. В четырёх деревнях люди спят и не просыпаются. Вся надежда на вас, Влада.', list[0]);
  m.say('vlada', 'Успеем. Мне нужно постоять рядом с ними совсем немного, но только пока вокруг спокойно.');
  return {
    update() {
      const t = w.time;
      for (const v of list) {
        if (v.homes.some((b) => b.dead)) m.fail('homes'); if (v.ok) continue; const near = m.heroNear(v, 6);
        if (!v.met && near) { v.met = true; m.say('elder', v.us.some((u) => !u.dead) ? `${v.name}. У колодца люди в серых плащах. Никого не подпускают!` : `${v.name}. Все живы, но спят. Скорее!`, v); }
        const g = m.get('cure')!; if (!near) continue; if (m.danger(v, 8)) { g.left = undefined; continue; } v.left -= 0.5; g.left = v.left; if (v.left > 0) continue;
        v.ok = true; g.left = undefined; const n = list.filter((q) => q.ok).length; m.squad(0, many(v.i === 1 ? 'archer' : 'spearman', 3), v.x, v.z); m.give({ food: 120, wood: 80 }); w.recount();
        m.say('vlada', ['Просыпаются. Вода здесь снова чистая, а трое парней просятся с нами.', 'И эти встали. Посмотрите, что было на дне колодца: склянка с серой печатью.', 'И здесь склянка. Такая же. Кто-то ходит от колодца к колодцу и не спешит.', 'Последние. Теперь я знаю: это не болезнь, это яд. Его льют в ручей там, за рекой, у самого истока.'][n - 1], v); if (m.count('cure', n)) { spring = m.lair(source, [...many('bandit', 6 * k), ...many('archer', 4 * k), ...many('swordsman', 2 * k)], 'Лагерь у истока'); m.scout(spring.x, spring.z, 6); m.goal('spring', 'Разрушьте лагерь у истока ручья'); m.say('elder', 'Исток на том берегу. Перейти можно бродом, и лучше идти всем вместе.', spring); }
      }
      if (spring?.b.dead) {
        if (m.done('spring')) { m.goal('pure', 'Очистите исток: Владе нужно постоять у воды', { left: clean }); m.say('vlada', 'Лагеря нет, а вода всё ещё чёрная. Мне нужна минута у самого родника. Не подпускайте никого.', spring); }
        const g = m.get('pure')!; if (m.heroNear(spring, 8) && !m.danger(spring, 7)) clean -= 0.5; g.left = Math.max(0, clean); if (tide < 3 && clean < 62 - tide * 22) { tide++; m.strike([...many('bandit', (3 + tide) * k), ...many('spearman', (1 + tide) * k), ...many('archer', (1 + tide) * k)], { x: spring.x, z: spring.z }, tide === 1 ? 'Серые возвращаются! Им нужен этот родник.' : undefined); }
        if (clean <= 0) { m.done('pure'); m.win(); } return;
      }
      if (t >= next && !spring) { next = t + 200; const v = list.filter((q) => !q.ok)[i % Math.max(1, list.filter((q) => !q.ok).length)], home = i++ % 2 === 1; m.strike([...many('bandit', 2 * k + i * 0.6)], home || !v ? undefined : v, i === 1 ? 'Серые плащи вернулись в деревню. Они хотят скрыть следы!' : undefined); }
    },
    third: () => w.time <= 20 * 60,
  };
}

// ---------- 2а. Лазарет у брода ----------
const HOLD = 780;
function infirmary(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force; m.settle(14, 3, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.squad(0, [...many('spearman', 5), ...many('archer', 4)], c.x + 8, c.z + 5); Object.assign(w.players[0].res, { wood: 500, food: 500, stone: 450, gold: 250 });
  const ward = m.rel(0.38, 0.1), church = m.put('church', 0, ward.x - 1, ward.z - 1)!; church.def = { ...church.def, name: 'Лазарет', desc: 'Лечит раненых поблизости. Если он падёт, лечить будет негде.' }; m.hero(church.x, church.z + 4);
  const sick = new Set<Unit>(); let healed = 0, lost = 0, bring = 20, group = 0, next = 100, i = 0;
  const g = m.goal('hold', 'Защитите лазарет, пока не подойдёт обоз с лекарствами', { left: HOLD }); m.goal('heal', 'Поставьте на ноги шестнадцать раненых', { need: 16, have: 0 }); m.goal('all', 'Не потеряйте ни одного раненого, пока он не встал', { optional: true, keep: true });
  m.say('vlada', 'Раненых везут со всей долины. Кладите их у лазарета, я сама обойду каждого.', church); m.say('elder', 'Серые плащи знают, кто здесь лежит. Живой свидетель им ни к чему, так что ждите гостей.');
  return {
    update() {
      const t = w.time; g.left = Math.max(0, HOLD - t); if (church.dead) { m.lose('Лазарет разрушен. Держите войско рядом с ним и поставьте башню: одних стен мало.'); return; }
      if (t >= bring && group < 8) { bring = t + 75; group++; const us = m.squad(0, group % 2 ? ['spearman', 'spearman', 'archer'] : ['swordsman', 'archer', 'spearman'], church.x + 2, church.z + 3); for (const u of us) { u.hp = Math.round(u.maxHp * 0.18); sick.add(u); } w.recount(); if (group < 3) m.say('elder', group === 1 ? 'Первые раненые! Еле дышат.' : 'Ещё трое. Кладите ближе к Владе.', church); }
      for (const u of [...sick]) if (u.dead) { sick.delete(u); lost++; m.fail('all'); } else if (u.hp > u.maxHp * 0.85) { sick.delete(u); healed++; if (healed === 1) m.say('vlada', 'Первый уже на ногах и просит копьё. Пусть остаётся с нами.', u); }
      m.count('heal', healed); if (lost > 5 && !m.isDone('heal')) { m.lose('Слишком многие раненые погибли. Не отводите Владу от лазарета и не посылайте раненых в бой.'); return; }
      if (t >= next) { const n = Math.min(11, 3 + i); next = t + 85; const list = [...many('bandit', n * 0.5 * k), ...many('spearman', n * 0.4 * k), ...many('archer', (n - 2) * 0.35 * k)]; m.strike(list, i % 4 === 3 ? undefined : church, i === 0 ? 'Идут! Прямо к лазарету.' : i === 3 ? 'Эти решили обойти нас и ударить по замку!' : undefined); i++; }
      if (g.left <= 0) { m.done('hold'); if (m.isDone('heal')) m.win(); }
    },
    third: () => church.hp >= church.maxHp * 0.7,
  };
}

// ---------- 2б. Чужие раненые ----------
function strangers(m: Mission): Script {
  const w = m.w, k = m.force, s = w.map.starts[0]; Object.assign(w.players[0].res, { wood: 0, food: 0, stone: 0, gold: 0 }); w.players[0].age = 2;
  m.hero(s.x + 2, s.z + 2); const guard = m.squad(0, [...many('spearman', 5), ...many('archer', 5), ...many('swordsman', 2)], s.x, s.z);
  const abbey = m.rel(1.9), home = m.put('church', 0, abbey.x - 1, abbey.z - 1)!; home.def = { ...home.def, name: 'Обитель на том берегу' }; m.put('tower', 0, abbey.x + 5, abbey.z + 2); m.scout(abbey.x, abbey.z, 9);
  const camps = [m.rel(0.5, -0.6), m.rel(0.75, 0.55), m.rel(1.15, -0.5), m.rel(1.45, 0.4)].map((p, i) => ({ ...p, i, left: 16, done: false, fire: m.landmark('house', { x: p.x + 3, z: p.z }, 'Сгоревший дозор', 'Здесь стояли красные дозорные барона Рогволда.'), us: m.greys([...many('bandit', (2 + i) * k), ...many('archer', (1 + i) * k)], p.x - 2, p.z + 2) })); for (const p of camps) m.scout(p.x, p.z, 6);
  m.greys([...many('spearman', 4 * k), ...many('archer', 3 * k)], abbey.x + (w.n / 2 - abbey.x) * 0.45, abbey.z + (w.n / 2 - abbey.z) * 0.45);
  const folk = new Set<Unit>(); let saved = 0, lost = 0, hunt = 100; m.goal('find', 'Найдите четыре дозора с ранеными', { need: 4, have: 0 }); const main = m.goal('bring', 'Доведите раненых до обители', { need: 12, have: 0 }); m.goal('all', 'Доведите всех шестнадцать', { optional: true, need: 16, have: 0 });
  m.say('vlada', 'Это люди барона Рогволда. Вчера они жгли наши сёла, сегодня истекают кровью в лесу. Я иду за ними.', camps[0]); m.say('elder', 'Ребята ворчат, но пойдут. Лечите их по дороге, Влада: с вами они и дышат ровнее, и шагают быстрее.');
  return {
    update() {
      if (m.downed('Влада пала, и без неё раненых не поднять. Держите её за спинами воинов.')) return;
      for (const p of camps) if (!p.done && work(m, p, 7, { g: m.get('find') })) {
        p.done = true; const us = m.squad(0, ['spearman', 'spearman', 'archer', 'swordsman'], p.x, p.z); for (const u of us) { u.hp = Math.round(u.maxHp * 0.3); u.def = { ...u.def, name: 'Красный дозорный', desc: 'Раненый воин барона. Доведите его до обители.' }; folk.add(u); } w.recount();
        const n = camps.filter((q) => q.done).length; m.count('find', n); m.say(n === 1 ? 'rogvold' : 'vlada', n === 1 ? 'Говорят, целительница подбирает моих людей. Передайте ей: платить мне нечем. Передайте ещё, что я запомню.' : n === 2 ? 'Вставайте, милые. До обители дойдём, а там бульон и чистые простыни.' : n === 3 ? 'Ещё четверо. Один просит пить, другой просит прощения. Обоим поможем.' : 'Это последние. Теперь все вместе, через озеро, к обители.', n === 4 ? home : p);
      }
      for (const u of [...folk]) if (u.dead) { folk.delete(u); lost++; m.fail('all'); } else if (Math.hypot(u.x - home.x, u.z - home.z) < 7) { folk.delete(u); saved++; w.leave(u); }
      m.count('all', saved); main.have = Math.min(12, saved); if (lost > 4) { m.lose('Слишком многие раненые погибли в дороге. Ведите их позади отряда и давайте Владе время их вылечить.'); return; }
      if (camps.every((p) => p.done) && !folk.size && saved >= 12) { m.done('bring'); m.win(); return; }
      const t = w.time, target = [...folk][0] ?? m.lead(); if (t >= hunt && target) { hunt = t + 90; m.strike([...many('bandit', 3 * k), ...many('cavalry', folk.size ? k : 0)], { x: target.x, z: target.z }, hunt < 200 ? 'За нами погоня. Раненых в середину!' : undefined); }
    },
    third: () => guard.filter((u) => !u.dead).length >= 8,
  };
}

// ---------- 3. Горький колодец ----------
function bitterWell(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; m.settle(15, 4, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.hero(c.x - 7, c.z - 5); m.squad(0, [...many('spearman', 4), ...many('swordsman', 3), ...many('archer', 5)], c.x - 8, c.z - 7); Object.assign(me.res, { wood: 650, food: 750, stone: 400, gold: 400 }); me.age = 2; me.techs.add('age2');
  const wells = [m.rel(0.75, -0.65), m.rel(1, 0.1), m.rel(0.8, 0.75)].map((p, i) => ({ ...m.lair(p, [...many('spearman', (2 + i) * k), ...many('archer', (2 + i) * k), ...many('swordsman', i * k)], 'Котёл отравителей', i > 0), i, down: false, seen: false })); let sip = 15, next = 230, i = 0, asked = false, vat: ReturnType<Mission['lair']> | null = null;
  m.goal('wells', 'Разрушьте три котла отравителей', { need: 3, have: 0 }); m.goal('food', 'Пусть еды в запасе всегда будет не меньше ста', { optional: true, keep: true }); for (const q of wells) m.scout(q.x, q.z, 4);
  m.say('stefania', 'Мои колодцы горчат, мои верблюды спят, а мои казначеи плачут. Дорогая Влада, если вы это прекратите, я буду должна вам лично.', c); m.say('vlada', 'Яд варят в трёх котлах. Пока они кипят, часть еды приходится выливать. Чем быстрее погасим огонь, тем меньше людей заболеет.', wells[0]);
  return {
    update() {
      const t = w.time; for (const q of wells) { if (!q.seen && w.isVisible(q.x, q.z)) { q.seen = true; m.say('vlada', q.i ? 'Ещё котёл. Башня рядом, берите с собой мечников.' : 'Вот он. Чувствуете запах? Не дышите глубоко.', q); } if (!q.down && q.b.dead) { q.down = true; m.give({ food: 200, gold: 100 }); } }
      const left = wells.filter((q) => !q.down).length; m.count('wells', 3 - left); if ((sip -= 0.5) <= 0) { sip = 15; me.res.food = Math.max(0, me.res.food - left * 6); } if (t > 30 && me.res.food < 100) m.fail('food');
      if (!left && !vat) { const p = m.rel(1.5, 0.1); vat = m.lair(p, [...many('swordsman', 4 * k), ...many('archer', 5 * k), ...many('spearman', 4 * k)], 'Котёл за дюнами', true); m.put('tower', 8, p.x - 5, p.z + 4); m.scout(p.x, p.z, 7); m.goal('vat', 'Разрушьте главный котёл за дюнами'); m.squad(0, [...many('horsearcher', 3), ...many('swordsman', 2)], c.x - 7, c.z - 7); w.recount(); m.say('stefania', 'Три погасли, а вода всё горчит. Мои соколы видят за дюнами ещё дым, самый большой. Посылаю лучших наездников.', p); }
      if (vat?.b.dead) m.done('vat'); if (vat?.b.dead && !asked) { asked = true; m.ask({ who: 'gorazd', title: 'Суд над отравителем', text: (m.flags.friend === true ? 'У последнего котла взяли лекаря Горазда, того самого мальчика из-под ёлки. «Влада? Вы меня когда-то спасли, а я вот что сделал. ' : m.flags.friend === false ? 'У последнего котла взяли лекаря Горазда. «Влада? Вы дали мне повязку и показали дорогу. Я пошёл по ней и пришёл сюда. ' : 'У последнего котла взяли лекаря Горазда. «') + 'Морок обещал, что люди просто уснут и перестанут бояться. Я не знал, что они не проснутся. Я знаю противоядие, но кто теперь поверит мне хоть слово?»', options: [{ label: 'Взять в ученики', note: 'Горазд сварит противоядие. Когда придут слуги Морока, оно пригодится.' }, { label: 'Отдать под суд', note: 'Стефания оценит порядок и пришлёт золото и воинов.' }] }); return; }
      if (t >= next && !asked) { next = t + 160; const n = Math.min(8, 3 + i++); m.strike([...many('spearman', n * 0.5 * k), ...many('archer', n * 0.4 * k), ...many('cavalry', (n - 3) * 0.3 * k)], undefined, i === 1 ? 'Отравители поняли, что мы здесь. Их отряд идёт к замку.' : undefined); }
    },
    choose(n) { m.flags.gorazd = n === 0; m.win(); },
    third: () => w.time <= 28 * 60,
  };
}

// ---------- 4. Огонь милосердия ----------
function mercy(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; m.settle(18, 5, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery', 'blacksmith']); m.hero(c.x - 6, c.z - 6); m.squad(0, [...many('spearman', 5), ...many('swordsman', 4), ...many('archer', 6)], c.x - 7, c.z - 8); Object.assign(me.res, { wood: 900, food: 800, stone: 800, gold: 500 + (m.flags.gorazd === false ? 300 : 0) }); me.age = 2; me.techs.add('age2');
  const names = ['Северное', 'Озёрное', 'Южное'], holy = [m.rel(0.5, -0.45), m.rel(0.62, 0), m.rel(0.5, 0.45)].map((p, i) => { const b = m.put('church', 0, p.x - 1, p.z - 1)!; b.def = { ...b.def, name: `${names[i]} святилище`, desc: 'В нём укрылись спасённые люди. Лечит воинов рядом.' }; m.scout(b.x, b.z, 9); return { b, name: names[i], lost: false }; });
  const g = m.goal('waves', 'Отбейте одиннадцать атак Сумрака', { need: 11, have: 0 }); m.goal('one', 'Сохраните хотя бы одно святилище', { keep: true }); m.goal('all', 'Сохраните все три святилища', { optional: true, keep: true });
  let next = 200, i = 0, help = 0, boss: Unit | null = null; const last: Unit[] = [];
  m.say('vlada', 'Все, кого мы подняли на ноги, теперь здесь, в трёх святилищах. Морок придёт за ними, потому что каждый проснувшийся делает его слабее.', holy[1].b); m.say('morok', 'Ты лечишь их, чтобы они снова страдали. Сон милосерднее. Отойди, целительница, и я никого не разбужу.'); m.say('elder', 'У нас чуть больше трёх минут. Стройте башни у святилищ: на три стороны войска не хватит.', c);
  return {
    update() {
      const t = w.time; for (const h of holy) if (!h.lost && h.b.dead) { h.lost = true; m.fail('all'); m.say('vlada', `${h.name} святилище погасло. Уводите людей к соседнему!`, h.b); } const live = holy.filter((h) => !h.lost); if (!live.length) { m.lose('Все три святилища погасли. Поставьте у каждого башню и держите Владу с резервом посередине.'); return; }
      if (i < 11 && t >= next) {
        next = t + 105; i++; const n = Math.min(12, 3 + i), weak = m.flags.gorazd && i >= 5 ? 0.6 : 1, h = live[(i * 2) % live.length], both = i === 4 || i === 7 || i === 10 ? live[(i * 2 + 1) % live.length] : null;
        last.push(...m.strike([...many('spearman', n * 0.4 * k), ...many('swordsman', (n - 4) * 0.35 * k), ...many('archer', n * 0.4 * k), ...many('catapult', i === 6 || i === 9 ? k : 0)], h.b, `Сумрак идёт на ${h.name.toLowerCase()} святилище!`)); if (both) last.push(...m.strike(many('bandit', n * 0.6 * k), both.b, `И на ${both.name.toLowerCase()} тоже!`));
        if (weak < 1) for (const u of last) if (!u.dead && u.hp > u.maxHp * weak) u.hp = u.maxHp * weak; if (i === 5 && m.flags.gorazd) m.say('gorazd', 'Противоядие в кострах, ветер в их сторону. Они надышатся и ослабнут. Хоть раз мои склянки сделают доброе дело.');
        if (i === 11) { const at = m.ambush(h.b); boss = m.boss('swordsman', 'Тень Морока', 'Правая рука магистра. Раненые рядом с ней не встают.', at.x, at.z, 900, 26); m.raid([boss], undefined, h.b); last.push(boss); m.say('morok', 'Довольно. Эту дверь я закрою сам.', h.b); }
      }
      if (!help && i >= 3) { help = 1; if (m.flags['won:v-siege']) { m.squad(0, [...many('swordsman', 4), ...many('archer', 4)], c.x - 7, c.z - 7); m.say('elder', 'Помните раненых из лазарета? Они дошли сами. Говорят, теперь их очередь.', c); } if (m.flags['won:v-enemy']) { m.squad(0, many('cavalry', 5), c.x - 7, c.z - 7); m.say('rogvold', 'Я обещал запомнить. Пятеро всадников ваши. И не благодарите, мне за это неловко.', c); } w.recount(); }
      const left = m.standing(last); g.have = Math.max(g.have ?? 0, left ? i - 1 : i); if (i === 11 && (!left || t > next + 100)) { m.done('waves'); m.win(); }
    },
    third: () => w.units.filter((u) => u.owner === 0 && !isCivil(u.def)).length >= 20,
  };
}

const V3 = 'Глава III. Чёрная вода', V4 = 'Глава IV. Огонь милосердия';
export const VLADA: MissionDef[] = [
  ...VLADA_YOUTH,
  { id: 'v-brook', n: 5, act: V3, title: 'Чёрный ручей', place: 'Лесные деревни, ранняя осень', map: 'valley', seed: 6, opponents: 0, minutes: 15, from: 'elder', hero: 'vlada', at: [20.4, 26.5], after: ['v-bread'], allow: HUNT, script: blackBrook,
    letter: ['Влада, ручей почернел, и люди засыпают прямо за работой. Будим, а они не слышат.', 'Говорят, от ваших рук отступает любая хворь. Приезжайте, пока не уснули последние.'],
    goals: ['Вылечите людей в четырёх деревнях', 'Разрушьте лагерь и очистите исток ручья'], bonus: 'Сберечь все дома в деревнях', third: 'Победить за 20 минут',
    win: 'Четыре деревни проснулись. На дне колодцев нашли склянки с серой печатью, а на дорогах раненых: своих, у брода, и чужих, в озёрном лесу. Влада успеет только к одним.' },
  { id: 'v-siege', n: 6, act: V3, title: 'Лазарет у брода', place: 'Каменный Брод, осень', map: 'valley', seed: 3, opponents: 0, minutes: 14, from: 'elder', hero: 'vlada', at: [30.6, 48], after: ['v-brook'], twin: 'v-enemy', road: 'Остаться со своими и держать оборону', allow: WAR, script: infirmary,
    letter: ['Раненых свозят к броду, и лазарет уже полон. Все они видели, кто травил ручьи.', 'Значит, серые плащи придут, чтобы свидетелей не осталось. Останьтесь с нами, Влада.'],
    goals: ['Продержитесь тринадцать минут', 'Поставьте на ноги шестнадцать раненых'], bonus: 'Не потерять ни одного раненого', third: 'Сохранить лазарет целым (70%)',
    win: 'Обоз пришёл, и лазарет устоял. Один из раненых узнал запах яда: так пахнут колодцы на юге, в песках.' },
  { id: 'v-enemy', n: 6, act: V3, title: 'Чужие раненые', place: 'Озёрный край, осень', map: 'lakes', seed: 4, wide: true, opponents: 0, minutes: 15, from: 'vlada', hero: 'vlada', at: [38.8, 31], after: ['v-brook'], twin: 'v-siege', road: 'Пойти за врагами, которых бросили в лесу', camp: true, allow: HUNT, script: trek(strangers, 5),
    letter: ['В озёрном лесу лежат четыре дозора барона Рогволда. Серые плащи напали и на них.', 'Мне говорят, что это враги. Но у боли нет знамени. Я возьму отряд и доведу их до обители на том берегу.'],
    goals: ['Найдите четыре дозора в лесу', 'Доведите до обители не меньше двенадцати раненых'], bonus: 'Довести всех шестнадцать', third: 'Сберечь восемь воинов отряда',
    win: 'Кровати в обители заняты, и на каждой висит красный плащ. Самый молодой шепчет: «Склянки везли с юга. Из песков».' },
  { id: 'v-well', n: 7, act: V4, title: 'Горький колодец', place: 'Золотые пески, осень', map: 'dunes', seed: 4, opponents: 0, minutes: 22, from: 'stefania', hero: 'vlada', at: [70.3, 57], after: ['v-siege', 'v-enemy'], allow: SANDS, script: bitterWell,
    letter: ['Милая Влада, в моих песках завелись отравители. Три котла кипят день и ночь, и каждый колодец горчит.', 'Приезжайте скорее. Воду я пока покупаю, и это меня очень огорчает.'],
    goals: ['Разрушьте три котла, а потом главный', 'Решите судьбу лекаря Горазда'], bonus: 'Не дать запасу еды упасть ниже ста', third: 'Победить за 28 минут',
    win: 'Котлы погасли. На стенке последнего выбито имя: магистр Морок. Он собирает войско Сумрака и идёт к озёрам, где укрылись все, кого вы спасли.' },
  { id: 'v-mercy', n: 8, act: V4, title: 'Огонь милосердия', place: 'Озёрный край, поздняя осень', map: 'lakes', seed: 6, opponents: 0, minutes: 23, from: 'vlada', hero: 'vlada', at: [56, 26], after: ['v-well'], allow: REALM, script: mercy,
    letter: ['Они поставили три святилища и поддерживают в них огонь: крестьяне, стражники и даже красные дозорные.', 'Морок придёт погасить этот огонь. Я не умею побеждать. Я умею не отходить от тех, кому плохо. Надеюсь, этого хватит.'],
    goals: ['Отбейте одиннадцать атак', 'Сохраните хотя бы одно святилище'], bonus: 'Сохранить все три святилища', third: 'Закончить с войском не меньше 20 бойцов',
    win: 'Тень рассеялась, а огонь в святилищах стал выше и светлее. Его нельзя задуть: он зажигается от каждого, кому помогли. Первый из четырёх огней горит.',
    epilogue: (f) => `${f['won:v-enemy'] ? 'Рогволд прислал в обитель сорок одеял и просил не говорить, от кого.' : 'Лазарет у брода остался навсегда, и очередь в нём короче с каждым днём.'} ${f.gorazd ? 'Горазд варит микстуры от кашля и каждую сперва пробует сам.' : 'Горазда судили честно: он чистит колодцы, которые отравил, и осталось ещё девять.'}` },
];
