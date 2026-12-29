// Акт IV, миссия 11: последняя погоня за бароном Рогволдом.
import type { Mission, MissionDef, Script } from '../campaign';
import { SANDS } from '../saga-kit';
import type { Unit } from '../world';
import { BANDIT, band, daylight, many, ours } from './kit';

function hunting(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; m.settle(16, 4, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.squad(0, [...many('swordsman', 4), ...many('spearman', 4), ...many('archer', 5)], c.x - 7, c.z - 7); Object.assign(me.res, { wood: 700, food: 700, stone: 400, gold: 450 }); me.age = 2; me.techs.add('age2');
  const names = ['Старый караван-сарай', 'Соляные копи', 'Развалины у красных скал'], places = [m.rel(0.95, -0.85), m.rel(0.95, 0.85), m.rel(1.95)];
  const dens = places.map((p, i) => { const l = m.lair(p, [], names[i], true), us = band(m, [...many('spearman', (3 + i * 2) * k), ...many('archer', (2 + i) * k), ...many('swordsman', (1 + i) * k)], { x: l.x + 3, z: l.z + 3 }, 'Наёмник'); for (const u of us) u.camp = l.b.id; if (i === 2) m.put('tower', BANDIT, l.x - 5, l.z + 3); m.scout(p.x, p.z, 6); return { ...l, i, name: names[i], down: false }; });
  const horse = (at: number) => { const d = dens[at], b = m.boss('cavalry', 'Барон Рогволд', 'Бывший хозяин Красного замка. Бежать ему всё труднее.', d.x + 4, d.z + 1, 700, 20); b.camp = d.b.id; return b; };
  let den = 0, baron: Unit | null = horse(0), last = { x: dens[0].x, z: dens[0].z }, asked = false, next = 260, i = 0, night = false, help = 200; const chests = w.nodes.filter((q) => q.type === 'chest').length, need = Math.min(3, chests);
  m.goal('dens', 'Разорите убежища барона', { need: 3, have: 0 }); m.goal('baron', 'Схватите барона Рогволда'); if (need) m.goal('chests', 'Найдите спрятанные сундуки барона', { need, have: 0, optional: true });
  m.say('stefania', 'Ваш барон бродит по моим пескам. Убежищ у него три, и он кочует из одного в другое. Берите его себе, мне он не нужен.', dens[0]); m.say('elder', 'По ночам наёмники ходят с факелами: издалека видно. Но и мы в темноте видим хуже. Держите у замка огни.', c);
  return {
    update() {
      const t = w.time, d = daylight(m, 190, 100), left = dens.filter((q) => !q.b.dead); if (d.dark !== night) { night = d.dark; if (night && d.turn === 0) m.say('elder', 'Первая ночь в песках. Холодно и ничего не видно, кроме чужих костров.'); }
      for (const q of dens) if (q.b.dead && !q.down) { q.down = true; const n = 3 - left.length; m.give({ gold: 200, food: 150 }); m.count('dens', n); m.say('elder', n < 3 ? `${q.name}: пусто. Забрали 200 золота и 150 еды.` : 'Последнее убежище горит. Бежать барону больше некуда.', q); }
      if (baron && !baron.dead) {
        last = { x: baron.x, z: baron.z }; const here = dens[den], other = left.filter((q) => q !== here)[0];
        if (other && (here.b.dead || ours(m, here, 11) > 2 || baron.hp < baron.maxHp * 0.5)) { const hp = baron.hp; w.leave(baron); den = other.i; baron = horse(den); baron.hp = Math.max(hp, baron.maxHp * 0.6); m.say('rogvold', den === 2 || left.length < 2 ? 'Все ко мне! Здесь мы и встанем.' : 'Седлать коней! Пусть воюют с пустыми стенами.', here); m.scout(other.x, other.z, 7); m.say('elder', `Ушёл! Следы ведут туда, где ${other.name.toLowerCase()}.`, other); }
        else if (!other && here.b.dead && !baron.order && !baron.target) w.orderMove([baron], c.x, c.z + 5, true);
      }
      if (need) m.count('chests', chests - w.nodes.filter((q) => q.type === 'chest').length);
      if (help && t >= help) { help = 0; if (m.flags.union) { m.squad(0, many('horsearcher', 4), c.x - 7, c.z - 7); w.recount(); m.say('stefania', 'Четыре всадника из моей охраны знают эти пески. Верните их хотя бы троих.', c); } else { m.give({ food: 200 }); m.say('stefania', 'Помогать не стану, мы не союзники. Но еды продам. Ладно, эту партию даром.', c); } }
      if (t >= next && left.length) { next = t + 165; const n = Math.min(9, 3 + i++), q = left[i % left.length], us = band(m, [...many('spearman', n * 0.5 * k), ...many('archer', n * 0.35 * k), ...many('cavalry', (n - 3) * 0.3 * k)], { x: q.x + 4, z: q.z + 4 }, 'Наёмник', 3); m.raid(us); if (i === 1) m.say('elder', 'Наёмники вышли в поле и идут к нашему замку.', q); else w.events.push({ t: 'attacked', x: c.x, z: c.z, owner: 0 }); }
      if (baron?.dead && !left.length && !asked) { asked = true; m.done('baron'); m.ask({ who: 'rogvold', title: 'Последний разговор', text: 'Барон сидит на песке, шлем лежит рядом. «Думаете, я жёг Брод для себя? — говорит он. — Мне за него заплатили. Отпустите меня за море, и я скажу кто. А нет, так судите, и живите с этим вопросом дальше».', options: [{ label: 'Отпустить за правду', note: 'Рогволд уйдёт за море и назовёт имя. Вы успеете приготовиться к беде.' }, { label: 'Отдать под суд', note: 'Барон ответит за всё, а его казна достанется вам: 500 золота в следующей миссии.' }] }); }
    },
    choose(n) { m.flags.truth = n === 0; if (m.flags.truth) m.say('rogvold', 'Граф Остромир. Он платил мне за каждый сгоревший дом. Вы держали ключи от его дороги к Камню.', last); m.win(); },
    third: () => w.time <= 26 * 60,
  };
}
export const HUNTING: MissionDef = {
  id: 'hunt', n: 11, act: 'Акт IV. Пески', title: 'Охота на барона', place: 'Золотые пески, край пустыни', map: 'dunes', seed: 4, opponents: 0, minutes: 25, from: 'stefania', allow: [...SANDS, 'bonfire', 'granary', 'academy', 'lanterns', 'fountain'], script: hunting,
  letter: ['Рогволд высадился на моём берегу с последними людьми и последним мешком серебра. Нанял тех, кого я уволила за воровство.', 'Прячется он в трёх местах и нигде не ночует дважды. Заберите его, и дорога на север ваша.'],
  goals: ['Разорите три убежища', 'Схватите Рогволда и решите его судьбу'], bonus: 'Найти сундуки барона', third: 'Победить за 26 минут',
  win: 'С бароном покончено.',
  epilogue: (f) => `${f.truth ? 'Он назвал имя, и вы долго молчали: граф Остромир, друг вашего отца.' : 'На суде он молчал и только смеялся, когда спросили, кто ему платил.'} А утром пришло письмо от старосты: граф просит ключи от Каменного Брода «для вашей же безопасности».`,
};
