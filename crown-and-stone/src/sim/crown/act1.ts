// Акт I, миссия 3: три ночи поджигателей перед большой войной.
import type { Mission, MissionDef, Script } from '../campaign';
import { HUNT } from '../saga-kit';
import type { Unit } from '../world';
import { band, daylight, many, nearby } from './kit';

const LIGHT = 150, DARK = 130, NIGHTS = 3;
function watch(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, mid = w.n / 2; m.settle(12, 3, ['lumbermill', 'windmill', 'barracks']); m.squad(0, [...many('spearman', 6), ...many('archer', 3)], c.x + 7, c.z + 5); Object.assign(w.players[0].res, { wood: 450, food: 400, stone: 260, gold: 200 });
  const farms = ([[36, 27, 'Верхний хутор'], [43, 53, 'Речной хутор'], [40, 92, 'Нижний хутор']] as const).map(([x, z, name]) => { const p = m.open(x, z); m.scout(p.x, p.z, 8); return { ...p, name, homes: m.hamlet(p, 3), lit: false, lost: false }; }), all = farms.flatMap((f) => f.homes);
  const fords = m.fords(), raiders: Unit[] = []; let turn = -1, dark = false, next = 0, i = 0, runner: Unit | null = null, sent = false, warned = false;
  const g = m.goal('nights', 'Готовьтесь к ночи', { left: LIGHT }); m.goal('fires', 'Поставьте по костру у каждого хутора (вкладка «Город»)', { need: 3, have: 0 }); m.goal('count', 'Переживите три ночи', { need: NIGHTS, have: 0 }); m.goal('runner', 'Перехватите гонца с письмом', { optional: true });
  m.say('elder', 'Третью ночь подряд за рекой видят факелы. Приходят в темноте, жгут крайние дома и уходят до рассвета. Хуторов у нас три, все на отшибе.', farms[0]);
  m.say('elder', 'Ночью видно плохо, зато у костра чужого заметишь издалека. Разложите огни у хуторов, пока светло, и поставьте там людей.', farms[1]); m.say('ostromir', 'Башня тоже светит, и ещё она стреляет. Из неё можно пустить огненную стрелу в темноту.');
  return {
    update() {
      const d = daylight(m, LIGHT, DARK); for (const f of farms) { if (!f.lit && nearby(m, 'bonfire', f, 9)) { f.lit = true; m.say('elder', `${f.name}: огонь горит. Теперь нас так просто не поджечь.`, f); } if (!f.lost && f.homes.every((b) => b.dead)) { f.lost = true; m.say('elder', `${f.name} сгорел дотла. Люди успели убежать в замок.`, f); } } m.count('fires', farms.filter((f) => f.lit).length);
      if (farms.every((f) => f.lost)) { m.lose('Все три хутора сгорели. Днём ставьте костры и башни у хуторов, а ночью держите там воинов.'); return; }
      if (d.dark && !dark) { dark = true; next = w.time + 4; g.text = `Ночь ${d.turn + 1}: берегите хутора`; m.say('elder', ['Стемнело. Все по местам и слушайте лес.', 'Вторая ночь. Сегодня их будет больше: вчерашнего они не простят.', 'Третья ночь. Если выстоим, дальше они не сунутся.'][Math.min(2, d.turn)]); }
      if (!d.dark && d.turn !== turn) {
        turn = d.turn; if (dark) { dark = false; m.get('count')!.have = turn; m.give({ wood: 120, food: 120, stone: 90, gold: 80 }); m.say('elder', turn < NIGHTS ? 'Рассвело. Соседи привезли дерева и камня: чините дома и готовьтесь к следующей ночи.' : 'Солнце! Мы выстояли.'); } g.text = 'Готовьтесь к ночи';
        for (const u of raiders) if (!u.dead) w.leave(u); raiders.length = 0; if (turn >= NIGHTS) { m.done('nights'); m.done('fires'); m.done('count'); if (!sent) m.done('runner'); m.win(); return; }
      }
      g.left = d.left; if (!dark) return;
      if (w.time >= next && d.left > 20) {
        next = w.time + 32; const goals = farms.filter((f) => !f.lost), home = i % 4 === 3, f = goals[i % goals.length], to = home ? c : f, from = m.open(home ? 10 : i % 2 ? f.x - 24 : f.x + 6, home ? c.z - 30 : f.z + (f.z > mid ? 16 : -18)), at = w.isVisible(from.x, from.z) ? m.ambush(to) : from; i++;
        const us = band(m, [...many('bandit', (3.5 + d.turn * 2) * k), ...many('archer', d.turn * 1.5 * k)], at, 'Поджигатель', 3); raiders.push(...us); m.raid(us, undefined, to); if (i < 3) m.say('elder', home ? 'Факелы у самого замка!' : `Факелы! Идут на ${f.name.toLowerCase()}.`, to); else w.events.push({ t: 'attacked', x: to.x, z: to.z, owner: 0 });
      }
      if (!sent && d.turn === NIGHTS - 1 && d.k > 45) { sent = true; const at = m.open(12, c.z - 22), [u] = band(m, ['cavalry'], at, 'Гонец', 6); if (u) { runner = u; u.def = { ...u.def, name: 'Гонец', desc: 'Везёт письмо за реку и ни с кем не дерётся, если его не трогать.', speed: 3.2, sight: 1 }; w.orderMove([u], fords[1].x, fords[1].z); w.orderMove([u], w.n - 12, fords[1].z, false, true); m.say('elder', 'Всадник с фонарём! Скачет к среднему броду, прочь от замка. Это гонец, не упустите его!', at); } }
      if (runner) { if (runner.dead) { runner = null; if (m.done('runner')) m.say('elder', 'Письмо у нас. Красная печать: «Поджигателей больше не шлите, на днях приду сам. Рогволд».'); } else if (runner.x > w.n - 18) { w.leave(runner); runner = null; m.fail('runner'); } else if (!runner.order) w.orderMove([runner], w.n - 12, fords[1].z); }
      if (!warned && all.some((b) => !b.dead && b.hp < b.maxHp * 0.6)) { warned = true; m.say('elder', 'Дом горит! Отгоните их, а утром пошлите крестьян чинить.', all.find((b) => !b.dead && b.hp < b.maxHp * 0.6)!); }
    },
    third: () => all.every((b) => !b.dead),
  };
}

export const DOZOR: MissionDef = {
  id: 'watch', n: 3, act: 'Акт I. Брод', title: 'Ночной дозор', place: 'Хутора у реки, конец лета', map: 'valley', seed: 2, opponents: 0, minutes: 15, from: 'elder', allow: [...HUNT, 'tower', 'wall', 'gate', 'bonfire', 'outpost'], script: watch,
  letter: ['Братства нет, а пожары не кончились. По ночам из-за реки приходят люди с факелами и жгут крайние дома.', 'На хуторах боятся ложиться спать. Помогите нам продержаться: ещё немного, и хлеб будет убран.'],
  goals: ['Разложите костры у трёх хуторов', 'Переживите три ночи'], bonus: 'Перехватить гонца', third: 'Не потерять ни одного дома',
  win: 'Поджигатели больше не приходят. Но за рекой теперь стучат топоры, и по вечерам там горит слишком много костров для простых разбойников.',
};
