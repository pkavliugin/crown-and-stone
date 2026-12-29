// Общий финал кампаний героев: «Долгая ночь».
import type { HeroKey, Mission, MissionDef, Script, Who } from '../campaign';
import type { Unit } from '../world';
import type { BuildingId } from '../defs';
import { BUILDINGS } from '../defs';
import { REALM, many } from '../saga-kit';

const KEEPERS: { id: HeroKey; fire: string; say: string }[] = [
  { id: 'vlada', fire: 'Огонь милосердия', say: 'Гори. За тех, кто проснулся.' },
  { id: 'anton', fire: 'Огонь радости', say: 'Прикурил от трубки. Теперь это самый субботний костёр в мире.' },
  { id: 'andrey', fire: 'Огонь труда', say: 'Сложил колодцем, с тягой. До утра не погаснет, проверено.' },
  { id: 'yaroslava', fire: 'Огонь надежды', say: 'Карта «Солнце» легла в пламя и не сгорела.' },
];
const FIRE = ('bonfire' in BUILDINGS ? 'bonfire' : 'outpost') as BuildingId;
function longNight(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, f = m.flags, me = w.players[0]; m.settle(20, 6, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery', 'blacksmith', 'workshop']); Object.assign(me.res, { wood: 1000, food: 1000, stone: 900, gold: 800 }); me.age = 3; me.techs.add('age2').add('age3');
  w.setClock({ weekday: 4, hour: 23, nights: true, hold: true }); KEEPERS.forEach((h, i) => m.hero(c.x - 6 + i * 2, c.z - 6, { id: h.id })); m.squad(0, [...many('spearman', 6), ...many('swordsman', 6), ...many('archer', 8), ...many('catapult', 2)], c.x - 7, c.z - 9);
  const spots = [m.rel(0.5, -0.4), m.rel(0.55, 0.4), m.rel(1.05, -0.35), m.rel(1.05, 0.35)], den = m.rel(1.85), fires = KEEPERS.map((h, i) => { const p = spots[i], us = m.greys([...many('spearman', (2 + i) * k), ...many('archer', (2 + i * 0.6) * k), ...many('swordsman', (i - 1) * 1.5 * k)], p.x + 3, p.z + 3); m.scout(p.x, p.z, 6); return { ...h, x: p.x, z: p.z, b: m.landmark('camp', p, h.fire, 'Кострище первого короля. Очистите место и приведите того, чей это огонь.'), us, heat: 0, lit: false, called: false }; });
  m.scout(den.x, den.z, 7); const gate = m.lair(den, [...many('swordsman', 4 * k), ...many('archer', 5 * k), ...many('spearman', 4 * k)], 'Шатёр Морока', true); let morok: Unit | null = null, next = 240, i = 0, help = 0, n = 0, vigil = 0, push = 0, tide = 0;
  m.goal('fires', 'Зажгите четыре огня: каждый герой свой', { need: 4, have: 0 }); m.goal('morok', 'Победите магистра Морока'); m.goal('alive', 'Сберегите всех четырёх героев', { optional: true, keep: true });
  m.say('yaroslava', 'Пятница, одиннадцать вечера. Часы стоят, и полночь не наступает. Он остановил ночь на самом тёмном месте.', c); m.say('anton', 'То есть до субботы один час, и он его не отдаёт? Всё. Теперь это личное.'); m.say('andrey', 'Четыре кострища, четыре огня. Поодиночке не удержим, пойдём вместе.', spots[0]); m.say('vlada', 'Держитесь рядом со мной. Сегодня я никого не отпущу.');
  const aid = (list: Parameters<Mission['squad']>[1], who: Who, text: string) => { m.squad(0, list, c.x - 7, c.z - 7); w.recount(); m.say(who, text, c); };
  return {
    update() {
      const t = w.time; for (const h of KEEPERS) if (!m.lead(h.id)) m.fail('alive'); if (KEEPERS.every((h) => !m.lead(h.id)) && !w.castle(0)) return;
      for (const q of fires) { if (q.lit) continue; const g = m.get('fires')!; if (!m.heroNear(q, 6, q.id)) { if (!q.called && !m.danger(q, 9) && KEEPERS.some((h) => m.heroNear(q, 6, h.id))) { q.called = true; m.say(q.id, `Это кострище моё. Подождите меня, я иду зажигать ${q.fire.toLowerCase()}.`, q); } continue; } if (m.danger(q, 9)) continue; q.heat += 0.5; g.left = Math.max(0, 6 - q.heat); if (q.heat < 6) continue; q.lit = true; g.left = undefined; n++; if (q.b) w.removeBuilding(q.b); w.addBuilding(FIRE, 0, Math.round(q.x), Math.round(q.z), true); m.say(q.id, q.say, q); if (m.count('fires', n)) { vigil = t + 200; push = t + 20; m.goal('vigil', 'До полуночи: не дайте теням погасить огни', { left: 200 }); m.say('morok', 'Четыре искры против ночи. Посмотрим, сколько в них масла.', den); m.say('vlada', 'Часы пошли! Три минуты до полуночи. Каждый к своему огню, а войско туда, где темнее.', fires[0]); } else next = Math.min(next, t + 40); }
      if (vigil && !morok) { m.get('vigil')!.left = Math.max(0, vigil - t); if (t >= push && vigil - t > 25) { push = t + 32; tide++; const q = fires[(tide * 3) % 4]; m.strike([...many('spearman', (3 + tide * 0.5) * k), ...many('archer', (2 + tide * 0.5) * k), ...many('wolf', 3 * k), ...many('swordsman', tide * 0.7 * k)], { x: q.x, z: q.z }, undefined); m.say('yaroslava', `Тени идут туда, где ${q.fire.toLowerCase()}.`, q); } if (t >= vigil) { m.done('vigil'); m.say('morok', 'Четыре искры против ночи. Хорошо. Я выйду к вам сам.', den); const at = { x: gate.x + 2, z: gate.z + 5 }; morok = m.boss('swordsman', 'Магистр Морок', 'Хозяин Сумрака. Когда-то был смотрителем первого маяка и однажды уснул.', at.x, at.z, f.pity ? 1600 : 2100, f.pity ? 28 : 34); if (f.pity) m.say('yaroslava', 'У него на груди моя «Звезда». Он её сохранил. Ему тяжело драться, я вижу.', at); m.raid([morok, ...m.greys([...many('swordsman', 5 * k), ...many('archer', 6 * k), ...many('cavalry', 3 * k)], at.x, at.z)]); } return; }
      if (morok?.dead) { m.done('morok'); w.setClock({ weekday: 5, hour: 7, hold: false }); m.win(); return; }
      if (t >= next) { next = t + 135; const q = Math.min(12, 4 + i++); m.strike([...many('spearman', q * 0.4 * k), ...many('swordsman', q * 0.25 * k), ...many('archer', q * 0.35 * k), ...many('wolf', i % 2 ? 2 * k : 0)], undefined, i === 1 ? 'Тени отделились от деревьев и идут к замку!' : undefined, 'yaroslava'); }
      if (help === 0 && t >= 90) { help = 1; if (f.gorazd) aid(many('archer', 5), 'gorazd', 'Я привёл пятерых лучников и сумку склянок. На этот раз все склянки правильные.'); else aid(many('swordsman', 3), 'stefania', 'Влада, я помню про долг. Трое лучших мечников юга. Расписки не надо.'); }
      if (help === 1 && t >= 200) { help = 2; if (f.tuesday) aid(many('cavalry', 4), 'clerk', 'Вторник на связи. Я списал с баронской конюшни четырёх всадников. По бумагам их никогда не было.'); else { m.give({ gold: 500 }); m.say('elder', 'Таверна собрала вам 500 золота. Говорят, лучший понедельник в жизни был тот, который вы отменили.', c); } }
      if (help === 2 && t >= 320) { help = 3; if (f.wedge) aid(many('catapult', 3), 'wedge', 'Три камнемёта, все детали на месте. Я проверил дважды.'); else { m.give({ stone: 500, wood: 400 }); m.say('elder', 'Каменщики прислали 500 камня и 400 дерева. Стройте крепко, мастер.', c); } }
      if (help === 3 && t >= 440) { help = 4; if (f.mirror) { for (const q of fires) m.scout(q.x, q.z, 14); m.scout(den.x, den.z, 14); aid(many('horsearcher', 4), 'seer', 'Ты заглянула в зеркало, и теперь я вижу его твоими глазами. Вся дорога к нему открыта. И четыре лучника в сёдлах впридачу.'); } else aid([...many('spearman', 4), ...many('archer', 3)], 'seer', 'Те, кого держало зеркало, снова идут за тобой, деточка.'); }
    },
    third: () => w.time <= 34 * 60,
  };
}
export const NIGHT: MissionDef[] = [
  { id: 'n-night', n: 1, act: 'Четыре огня', title: 'Долгая ночь', place: 'Северные перевалы, самая длинная ночь года', map: 'passes', seed: 9, wide: true, opponents: 0, minutes: 30, from: 'yaroslava', at: [75.7, 20], allow: REALM, script: longNight,
    letter: ['Четыре огня горят в четырёх концах королевства, и Мороку осталось одно: остановить время. Сегодня полночь не наступила.', 'Мы встретились у старого перевала: целительница, картёжница, мастер и человек с двумя котами. Здесь четыре кострища первого короля. Зажжём их, и ночь кончится.'],
    goals: ['Зажгите четыре огня, каждый герой свой', 'Сберегите огни до полуночи', 'Победите магистра Морока'], bonus: 'Сберечь всех четырёх героев', third: 'Победить за 34 минуты',
    win: 'Часы пробили полночь, и сразу за ней наступило утро. Морок сидел у костра и грел руки. «Я просто хотел выспаться», сказал он. Влада накрыла его плащом.',
    epilogue: (f) => 'Была суббота. Антон раскурил трубку, Андрей чинил чей-то забор, Торт спал, а на нём спали два чёрных кота. Ярослава вытянула карту, не глядя. «Солнце», сказала она. И никто не удивился. Прошло двадцать лет. В пяти горных деревнях девочек через одну зовут Владами. На лавке «Лука и племянник» висит табличка «закрыто, суббота», и висит она каждый день. Мост через ущелье стоит, под ним греются внуки Торта. А на маяке снова горит огонь, и зажигает его ' + (f.pity ? 'старый смотритель, который больше ни разу не уснул.' : 'Ярослава, когда приезжает навестить тех, кто уплыл.') },
];
