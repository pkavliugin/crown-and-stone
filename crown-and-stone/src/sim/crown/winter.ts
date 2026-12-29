// Акт V, миссия 13: голодная зима в Новом Броде.
import type { Mission, MissionDef, Script } from '../campaign';
import { REALM } from '../saga-kit';
import type { Unit, World } from '../world';
import { BANDIT, NEUTRAL, daylight, many, nearby, ours } from './kit';

const STOCK = 1200, FREEZE = 660, NIGHTS = 3;
const pack = (m: Mission, w: World, wolves: number, bears: number, at: { x: number; z: number }) => { const us = m.squad(BANDIT, [...many('wolf', wolves), ...many('bear', bears)], at.x, at.z); return us; };
function winter(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; m.settle(14, 4, ['lumbermill', 'windmill', 'barracks']); m.squad(0, [...many('spearman', 6), ...many('archer', m.flags.spared ? 6 : 4)], c.x - 7, c.z - 7); Object.assign(me.res, { wood: 500, food: 350, stone: 300, gold: 250 }); me.age = 2; me.techs.add('age2');
  const names = ['Зимовье лесорубов', 'Зимовье пастухов', 'Зимовье рудокопов'], huts = [m.rel(0.8, -0.8), m.rel(0.8, 0.8), m.rel(1.95)].map((p, i) => { for (let a = 0; a < 2; a++) { const b = m.put('house', NEUTRAL, p.x - 4 + a * 6, p.z - 4); if (b) b.def = { ...b.def, name: names[i], desc: 'Люди внутри ждут огня. Поставьте рядом костёр.' }; } const den = m.squad(BANDIT, [...many('wolf', (3 + i) * k), ...many('bear', i * 0.8 * k)], p.x + 3, p.z + 3); for (const u of den) u.camp = -1 - i; m.scout(p.x, p.z, 6); return { ...p, name: names[i], warm: false, cold: false, seen: false }; });
  let turn = 0, dark = false, next = 0, i = 0, eat = 10, forage = 210, lead: Unit | null = null, boss = false; const g = m.goal('night', 'День: готовьтесь к ночи', { left: 0 });
  m.goal('huts', 'Поставьте костёр у трёх замёрзших зимовий', { need: 3, have: 0 }); m.goal('stock', 'Накопите еды на зиму', { need: STOCK, have: 0 }); m.goal('wolf', 'Переживите три ночи и убейте Белого вожака'); m.goal('cold', 'Согрейте все зимовья, пока они не остыли', { optional: true, keep: true, left: FREEZE });
  m.say('elder', 'Стены есть, а хлеба до весны не хватит. Крестьяне едят каждый день, так что пашите, ловите рыбу и собирайте ягоды из-под снега.', c); m.say('elder', 'В горах замело три зимовья. Люди живы, но дрова у них кончаются. Возьмите крестьянина с отрядом и разожгите рядом костёр.', huts[0]); m.say(m.flags.spared ? 'zhdan' : 'elder', 'И слушайте ночью. Волки этой зимой сбились в большую стаю, а ведёт её белый зверь ростом с телёнка.');
  return {
    update() {
      const t = w.time, d = daylight(m, 180, 110); if (!boss) g.left = d.left; const cold = m.get('cold')!; if (cold.state === 'open') cold.left = Math.max(0, FREEZE - t);
      for (const h of huts) {
        if (!h.seen && ours(m, h, 11)) { h.seen = true; if (!h.warm) m.say('elder', `${h.name}. Дым не идёт. Отгоните зверей и разведите костёр.`, h); }
        if (!h.warm && nearby(m, 'bonfire', h, 10)) { h.warm = true; m.squad(0, [...many('worker', h.cold ? 2 : 4), ...many('spearman', 2)], h.x, h.z + 1); w.recount(); m.give({ food: h.cold ? 60 : 160, wood: 80 }); m.count('huts', huts.filter((q) => q.warm).length); m.say('elder', h.cold ? `${h.name}: успели не ко всем, но живые идут с нами.` : `${h.name}: отогрелись! Идут к нам и несут всё, что запасли.`, h); if (huts.every((q) => q.warm)) m.done('cold'); }
        if (!h.warm && !h.cold && t >= FREEZE) { h.cold = true; m.fail('cold'); }
      }
      if ((eat -= 0.5) <= 0) { eat = 10; me.res.food = Math.max(0, me.res.food - Math.round(me.pop * (d.dark ? 0.22 : 0.1))); } if (m.count('stock', Math.floor(me.res.food))) m.say('elder', 'Амбары полны! Теперь дотянем до весны, если волки дадут.');
      if (d.dark && !dark && !boss) { dark = true; next = t + 3; g.text = `Ночь ${d.turn + 1}: берегите людей`; m.say('elder', d.turn ? 'Опять воют. Все к огню!' : 'Стемнело, и вой со всех сторон. Крестьян лучше держать у костров, а копейщиков снаружи.'); if (d.turn >= NIGHTS - 1) { boss = true; g.left = undefined; g.text = 'Белый вожак пришёл сам'; const at = m.ambush(c); [lead] = pack(m, w, 1, 0, at); if (lead) { lead.def = { ...lead.def, name: 'Белый вожак', desc: 'Старый, умный и очень голодный.', atk: 26, armor: 3 }; lead.hp = lead.maxHp = Math.round(200 + 700 * k); m.raid([lead, ...pack(m, w, 7 * k, 2 * k, at)]); m.say('elder', 'Вот он, белый. Стая идёт за ним. Убьём вожака, и остальные разбегутся!', at); } } }
      if (!d.dark && dark) { dark = false; turn = d.turn; if (!boss) { g.text = 'День: готовьтесь к ночи'; m.say('elder', turn === 1 ? 'Первая ночь позади.' : 'Вторая ночь позади. Следы вокруг замка стали крупнее.'); } }
      if ((d.dark || boss) && t >= next && !(boss && lead?.dead)) { next = t + (boss ? 70 : 34); const n = 2 + d.turn * 1.5 + i * 0.4, warm = huts.filter((h) => h.warm), to = i++ % 3 === 2 && warm.length ? warm[i % warm.length] : undefined, at = m.ambush(to ?? c); m.raid(pack(m, w, Math.max(1, Math.min(8, n) * k), i % 4 === 0 ? k : 0, at), undefined, to); w.events.push({ t: 'attacked', x: (to ?? c).x, z: (to ?? c).z, owner: 0 }); }
      if (t >= forage && !boss) { forage = t + 290; const at = m.ambush(c); m.raid(m.squad(3, [...many('spearman', (4 + d.turn) * k), ...many('archer', (2 + d.turn) * k)], at.x, at.z)); m.say('elder', 'Фуражиры Остромира! Граф тоже голоден и идёт за нашим хлебом.', at); }
      if (lead?.dead && m.done('wolf')) { m.done('night'); for (const u of [...w.units]) if (u.owner === BANDIT && u.def.cls === 'beast' && !u.camp) w.leave(u); m.say('elder', 'Вожак мёртв, и стая ушла в горы. Тихо-то как.'); }
      if (m.isDone('wolf') && m.isDone('huts') && m.isDone('stock')) m.win();
    },
    third: () => w.time <= 22 * 60,
  };
}
export const WOLVES: MissionDef = {
  id: 'wolves', n: 13, act: 'Акт V. Зима', title: 'Волчья зима', place: 'Новый Брод, глухая зима', map: 'passes', seed: 6, opponents: 3, minutes: 20, from: 'elder', allow: REALM.filter((q) => !['age3', 'workshop', 'catapult'].includes(q)), script: winter,
  letter: ['Новый Брод стоит, но амбары пусты. Нас стало больше, чем зерна, а зима только началась.', 'В горах замело три зимовья с нашими людьми. И волки в этом году ничего не боятся, даже собак. Продержимся до оттепели, тогда и о Камне поговорим.'],
  goals: ['Согрейте три зимовья и накопите 1200 еды', 'Переживите три ночи и убейте Белого вожака'], bonus: 'Согреть зимовья за 11 минут', third: 'Победить за 22 минуты',
  win: 'Оттепель. Люди выходят из домов и считают друг друга: все на месте. С самой высокой башни виден перевал, а на нём белая стена, которой ещё месяц назад не было.',
};
