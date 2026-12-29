// Акт III, море: корсары барона и их остров.
import type { Mission, MissionDef, Script } from '../campaign';
import { REALM, TRADE } from '../saga-kit';
import type { Unit } from '../world';
import { isCivil } from '../defs';
import { BANDIT, flotilla, many, openSea, sailOn, shore } from './kit';

const NAVY = [...TRADE, 'shipyard', 'longship', 'cog', 'fireship', 'hulls', 'sails', 'ballistas', 'outpost', 'picks', 'granary', 'tavern', 'church'];
// ---------- Чёрные паруса ----------
function sails(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, mid = w.n / 2, me = w.players[0]; m.settle(17, 4, ['lumbermill', 'windmill', 'mine', 'barracks']); m.squad(0, [...many('spearman', 4), ...many('archer', 6)], c.x - 7, c.z - 6); Object.assign(me.res, { wood: 900, food: 600, stone: 450, gold: 500 }); me.age = 2; me.techs.add('age2');
  const bay = openSea(m, { x: c.x - 12, z: c.z - 12 }), spots = [openSea(m, { x: mid + 2, z: 98 }), openSea(m, { x: 98, z: mid - 4 }), openSea(m, { x: mid - 22, z: mid - 14 })], ships = [2, 3, 4].map((n, i) => flotilla(m, 1, [...many('longship', n * k), ...many('cog', i * 0.8 * k)], spots[i])); m.scout(bay.x, bay.z, 9);
  let next = 330, i = 0, built = 0, flag: Unit | null = null, hadPort = false; const raid: Unit[] = [], shores = () => w.buildings.filter((b) => b.owner === 0 && (b.type === 'port' || b.type === 'shipyard'));
  m.goal('port', 'Постройте порт на берегу моря'); m.goal('yard', 'Постройте верфь (вкладка «Война»)'); m.goal('keep', 'Не потеряйте ни порта, ни верфи', { optional: true, keep: true });
  m.say('elder', 'Дальше дороги нет, одно море. Пески Стефании на том берегу, а между нами чёрные паруса: корсары берут дань с каждой лодки.', bay); m.say('elder', 'Лес у нас есть, плотники тоже. Нужен порт, а за ним верфь. Ставьте их прямо у воды.', bay);
  m.say('rogvold', 'Замок вы у меня отняли, но не друзей. Хотите на юг? Плывите. Мои корсары давно не топили героев.');
  return {
    update() {
      const t = w.time, now = shores().length; if (now < built) m.fail('keep'); built = now; for (const u of w.units) if (u.owner === 1 && !u.def.naval) w.leave(u);
      if (m.mine('port') && m.done('port')) { hadPort = true; m.say('elder', 'Порт готов. Рыбаки уже чинят сети, а купцы спрашивают, когда откроется море.'); }
      if (hadPort && m.mine('shipyard') && m.done('yard')) { m.give({ wood: 300 }); m.goal('fleet', 'Постройте пять боевых кораблей', { need: 5, have: 0 }); m.goal('patrol', 'Потопите три дозора корсаров', { need: 3, have: 0 }); m.say('elder', 'Верфь стоит, и плотники привезли 300 брёвен! Ладьи быстрые и дешёвые, коги крепкие и бьют в четыре стрелы. Держите корабли вместе и чините их у порта.', bay); for (const p of spots) m.scout(p.x, p.z, 7); }
      if (m.get('fleet')) m.count('fleet', m.units((u) => !!u.def.naval && !isCivil(u.def)).length);
      const sunk = ships.filter((l) => l.every((u) => u.dead)).length, g = m.get('patrol'); if (g && g.state === 'open') { const was = g.have ?? 0; m.count('patrol', sunk); if (sunk > was) { m.give({ gold: 150, wood: 150 }); m.say('elder', sunk < 3 ? 'Дозор на дне, а их добыча у нас: 150 золота и 150 дерева.' : 'Последний дозор потоплен. Но кто-то поднял на мачте красный флаг.'); } }
      if (t >= next && !flag) { next = t + Math.max(130, 190 - i * 8); const l = [...many('longship', (1.5 + i * 0.5) * k + 0.4), ...many('cog', (i - 2) * 0.4 * k)], us = flotilla(m, 1, l, openSea(m, i % 2 ? { x: mid, z: 24 } : { x: 24, z: mid })); raid.push(...us); if (us[0]) { if (i === 0) m.say('elder', 'Чёрные паруса идут к нашему берегу!', bay); else w.events.push({ t: 'attacked', x: bay.x, z: bay.z, owner: 0 }); } i++; }
      if (!flag && m.isDone('patrol') && m.isDone('fleet')) {
        const p = openSea(m, { x: 34, z: 50 }); [flag] = flotilla(m, 1, ['cog'], p); if (flag) { flag.def = { ...flag.def, name: 'Флагман «Красный ворон»', desc: 'Корабль самого барона. Крепкий, но неповоротливый.', atk: 13, speed: 1.9 }; flag.hp = flag.maxHp = Math.round(500 + 900 * k); const us = flotilla(m, 1, [...many('longship', 4 * k), ...many('cog', 3 * k)], p); raid.push(flag, ...us); m.goal('flag', 'Потопите флагман «Красный ворон»'); m.scout(p.x, p.z, 8); m.say('rogvold', 'Довольно. «Красный ворон», поднять якорь! Сожгите им порт вместе с причалом.', p); m.say('elder', 'Он идёт прямо на нас. Встретим его у своего берега: порт чинит корабли, а башни помогут стрелами.', bay); }
      }
      sailOn(m, raid); if (flag?.dead) { m.done('flag'); m.win(); }
    },
    third: () => w.time <= 25 * 60,
  };
}

// ---------- Гнездо корсаров ----------
function nest(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, mid = w.n / 2, me = w.players[0], red = w.map.starts[1]; m.settle(18, 5, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery', 'stables']); const port = shore(m, 'port', 0, { x: c.x - 14, z: c.z - 14 }), yard = shore(m, 'shipyard', 0, { x: c.x - 16, z: c.z - 6 }); m.squad(0, [...many('swordsman', 5), ...many('spearman', 5), ...many('archer', 6)], c.x - 6, c.z - 6); Object.assign(me.res, { wood: 900, food: 800, stone: 500, gold: 600 }); me.age = 2; me.techs.add('age2');
  const bay = openSea(m, port ?? c); flotilla(m, 0, ['transport', 'longship', 'longship', 'cog'], bay);
  const ai = m.kingdom(1, red, 0.7); ai.raids = false; ai.limit = 22 * k; m.settle(12, 4, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery'], 1); m.squad(1, [...many('spearman', 6 * k), ...many('archer', 6 * k), ...many('swordsman', 3 * k)], red.x + 8, red.z + 8); m.put('tower', 1, red.x + 9, red.z + 3); m.put('tower', 1, red.x + 3, red.z + 9); if (k >= 1) m.put('tower', 1, red.x + 8, red.z + 8); shore(m, 'port', 1, { x: red.x + 14, z: red.z + 14 });
  const s = w.nearestFree(mid, mid, 0) ?? { x: mid, z: mid }, jail = m.put('camp', BANDIT, s.x - 1, s.z - 1)!; jail.def = { ...jail.def, name: 'Невольничий острог', desc: 'Здесь корсары держат пленных гребцов.' }; const guards = m.greys([...many('spearman', 4 * k), ...many('archer', 3 * k)], jail.x + 3, jail.z + 3, 'Корсар'); for (const u of guards) u.camp = jail.id;
  const raid: Unit[] = []; let next = 300, i = 0, close = false, engines = 420, landed = false;
  m.goal('castle', 'Разрушьте замок корсаров на северо-западном острове'); m.goal('rowers', 'Освободите гребцов на среднем острове', { optional: true }); m.scout(red.x, red.z, 10); m.scout(jail.x, jail.z, 8);
  m.say('elder', 'Вот оно, гнездо. Пешком не дойти, вокруг одна вода.', red); m.say('elder', 'Один транспорт у нас есть, в нём четырнадцать мест. Выделите отряд и прикажите идти на тот берег: он погрузится сам.', port ?? c); m.say('elder', 'На среднем острове корсары держат пленных гребцов. Освободим их, и они пойдут с нами.', jail);
  void yard; return {
    update() {
      const t = w.time; if (!w.castle(1)) { m.done('castle'); m.win(); return; }
      if (jail.dead && m.done('rowers')) { m.squad(0, [...many('swordsman', 4), ...many('spearman', 4)], jail.x, jail.z); flotilla(m, 0, ['transport'], openSea(m, jail)); m.give({ gold: 250 }); w.recount(); m.say('elder', 'Свободны! Восемь гребцов взяли оружие, и у острога нашёлся ещё один транспорт.', jail); }
      if (t >= next) { next = t + 210; const us = flotilla(m, 1, [...many('longship', (1.5 + i * 0.5) * k + 0.4), ...many('cog', (i - 1) * 0.5 * k)], openSea(m, i % 2 ? { x: mid, z: 40 } : { x: 40, z: mid })); raid.push(...us); if (i++ === 0) m.say('elder', 'Корсары идут грабить наш порт. Держите ладьи у берега.', bay); else w.events.push({ t: 'attacked', x: bay.x, z: bay.z, owner: 0 }); } sailOn(m, raid);
      if (t >= engines) { const first = engines === 420, n = 2 - m.units((u) => u.type === 'catapult').length; engines = t + 260; if (n > 0) { m.squad(0, many('catapult', n), c.x - 7, c.z - 7); w.recount(); m.say('elder', first ? 'Мастера собрали две катапульты. В транспорте каждая занимает три места, зато стены долго не простоят.' : 'Мастера прислали новые катапульты.', c); } }
      if (!landed && w.units.some((u) => u.owner === 0 && !u.def.naval && Math.hypot(u.x - red.x, u.z - red.z) < 34)) { landed = true; m.say('rogvold', 'Высадились? На мой остров? Все на берег, сбросьте их в море!', red); }
      if (!close && w.castle(1)!.hp < w.castle(1)!.maxHp * 0.5) { close = true; m.say('rogvold', 'Готовьте лодку. Не эту. Маленькую, без флага.', red); }
    },
    third: () => w.time <= 30 * 60,
  };
}

export const FLEET_WAR: MissionDef = {
  id: 'sails', n: 8, act: 'Акт III. Море', title: 'Чёрные паруса', place: 'Срединное море, осенние штормы', map: 'sea', seed: 2, opponents: 1, minutes: 20, from: 'elder', allow: NAVY, script: sails,
  letter: ['Мы вышли к морю. Дальше, за водой, лежат пески Стефании, и других дорог на юг нет.', 'Море заперли корсары под чёрными парусами. Платит им Рогволд. Придётся вам, хозяин Брода, научиться строить корабли.'],
  goals: ['Постройте порт, верфь и пять кораблей', 'Потопите дозоры и флагман корсаров'], bonus: 'Не потерять порт и верфь', third: 'Победить за 25 минут',
  win: '«Красный ворон» лёг на дно, и на горизонте впервые за месяц белые паруса. Пленный кормчий показал, где гнездо остальных.',
};
export const NEST: MissionDef = {
  id: 'nest', n: 9, act: 'Акт III. Море', title: 'Гнездо корсаров', place: 'Архипелаг, поздняя осень', map: 'isles', seed: 2, opponents: 1, minutes: 25, from: 'stefania', allow: REALM.filter((q) => !['age3', 'workshop', 'catapult', 'castle', 'column'].includes(q)), script: nest,
  letter: ['Вы потопили половину корсаров, и мои купцы пьют за ваше здоровье. Допейте вторую половину, и я пришлю бочку.', 'Их замок стоит на острове к северо-западу. Рогволд прячется там же. Соберите войско и транспорты: вплавь в латах не добраться.'],
  goals: ['Переправьте войско через море', 'Разрушьте замок корсаров'], bonus: 'Освободить пленных гребцов', third: 'Победить за 30 минут',
  win: 'Гнездо сгорело, а море открыто. Рогволда опять нет: рыбаки видели лодку без флага, она ушла на юг, к пескам.',
};
