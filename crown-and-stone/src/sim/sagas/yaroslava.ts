// Ярослава Солнцеликая: «Карты и туман».
import type { Mission, MissionDef, Script, Spot } from '../campaign';
import type { Building, Unit } from '../world';
import { DAY } from '../calendar';
import { isCivil } from '../defs';
import { HUNT, REALM, SANDS, many } from '../saga-kit';

const D = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** Сторона света словами: игрок сверяет её с миникартой. */
const side = (m: Mission, p: Spot) => { const c = m.w.n / 2, dx = p.x - c, dz = p.z - c, ns = dz < -8 ? 'север' : dz > 8 ? 'юг' : '', ew = dx < -8 ? 'запад' : dx > 8 ? 'восток' : ''; return ns && ew ? `${ns}о-${ew}` : ns || ew || 'середина края'; };

// ---------- 1. Три карты ----------
function threeCards(m: Mission): Script {
  const w = m.w, k = m.force, s = w.map.starts[0]; Object.assign(w.players[0].res, { wood: 0, food: 0, stone: 0, gold: 0 }); m.hero(s.x + 1, s.z + 1); m.squad(0, [...many('spearman', 5), ...many('archer', 5)], s.x, s.z);
  // пять камней, из них три настоящих; загадка говорит, где искать, а ложные камни стоят в стороне
  const spots = [m.rel(0.55, 0.5), m.rel(1.1, -0.65), m.rel(1.75, 0.15), m.rel(0.6, -0.55), m.rel(1.35, 0.6)], stones = spots.map((p, i) => ({ ...p, i, real: i < 3, done: false, b: m.landmark('column', p, 'Гадальный камень', 'Приведите Ярославу. Не каждый камень говорит правду.'), us: m.greys([...many('bandit', (1.5 + i * 0.5) * k), ...many('archer', (i % 3) * k)], p.x + 2, p.z + 3) }));
  const names = ['Луна', 'Башня', 'Звезда']; let n = 0, wrong = 0, busy = 0, hunt = 280;
  const riddle = () => { const q = stones[n], line = [`Первая карта, «Луна», лежит там, где ${side(m, q)}. Луна любит тишину: ближний камень с той стороны.`, `Вторая, «Башня»: смотрите туда, где ${side(m, q)}. Башня стоит в стороне от дорог.`, `Третья, «Звезда»: ${side(m, q)}, дальше некуда. Звёзды всегда дальше, чем кажется.`][n]; m.say('yaroslava', line); const g = m.get('cards')!; g.text = `Найдите карту «${names[n]}»: ${side(m, q)}`; };
  m.goal('cards', 'Найдите три карты', { need: 3, have: 0 }); m.goal('right', 'Не ошибитесь ни одним камнем', { optional: true, keep: true });
  m.say('yaroslava', 'Туман не ушёл с рассветом, и из колоды выпали три карты. Они лежат у гадальных камней. Камней пять, правду говорят три.', s); m.say('seer', 'Стороны света смотри на малой карте: верх это север. Старая Веда плохому не научит, деточка.'); riddle();
  return {
    update() {
      if (m.downed('Ярослава пала, и карты замолчали. Пускайте её вперёд только когда дорога разведана.')) return;
      let near = false; for (const q of stones) {
        if (q.done || !m.heroNear(q, 5) || m.danger(q, 8)) continue; near = true; if ((busy += 0.5) < 4) continue; busy = 0;
        if (q.i === n) { q.done = true; n++; m.squad(0, many(n === 1 ? 'spearman' : 'archer', 3), q.x + 1, q.z + 3); w.recount(); m.say('yaroslava', ['«Луна» у меня. И трое путников, которых она хранила в тумане.', '«Башня». Карта перемен. Кто-то очень боится, что мы её прочтём.', '«Звезда». Вот теперь видно, чего не хватает: из колоды пропало «Солнце».'][n - 1], q); if (m.count('cards', n)) { m.win(); return; } riddle(); }
        else if (!q.real) { q.done = true; wrong++; m.fail('right'); m.say('yaroslava', 'Этот камень лжёт. И он только что рассказал о нас.', q); m.strike(many('bandit', 5 * k), { x: q.x, z: q.z }); }
        else { q.done = false; busy = -20; m.say('yaroslava', 'Камень настоящий, но его время ещё не пришло. Сначала та карта, о которой говорит загадка.', q); }
      }
      if (!near && busy > 0) busy = 0; if (w.time >= hunt) { hunt = w.time + 170; const h = m.lead()!; m.strike(many('wolf', 2.5 * k), { x: h.x, z: h.z }, hunt < 500 ? 'В тумане воют. Ближе друг к другу.' : undefined); }
    },
    third: () => w.time <= 12 * 60,
  };
}

// ---------- 2а. Дорога солнца ----------
function sunRoad(m: Mission): Script {
  const w = m.w, k = m.force, s = w.map.starts[0]; Object.assign(w.players[0].res, { wood: 0, food: 0, stone: 0, gold: 0 }); w.players[0].age = 2; m.hero(s.x + 2, s.z - 1); const men = m.squad(0, [...many('spearman', 6), ...many('archer', 6), ...many('swordsman', 2)], s.x - 1, s.z);
  const carts = new Set(m.squad(0, many('cart', 4), s.x + 3, s.z + 3)); for (const u of carts) u.def = { ...u.def, name: 'Повозка паломников', speed: 1.7, desc: 'Старики, дети и один очень громкий петух.' }; w.recount();
  const goal = m.rel(1.95), rests = [m.rel(0.55, 0.05), m.rel(1), m.rel(1.45, -0.05)].map((p, i) => ({ ...p, i, lit: false, us: m.greys([...many('spearman', (2 + i) * k), ...many('archer', (1 + i) * k), ...many('bandit', 2 * k)], p.x, p.z), b: null as Building | null })); for (const p of rests) { p.b = m.landmark('house', { x: p.x + 4, z: p.z - 3 }, 'Приют паломников', 'Очистите место, и здесь снова разожгут очаг.'); m.scout(p.x, p.z, 5); }
  m.put('church', 0, goal.x - 1, goal.z - 1); m.put('tower', 0, goal.x + 5, goal.z + 1); m.scout(goal.x, goal.z, 9); let saved = 0, lost = 0, hunt = 110, n = 0; const main = m.goal('carts', 'Доведите паломников до Солнечного храма', { need: 4, have: 0 }); m.goal('rests', 'Очистите три приюта у дороги', { need: 3, have: 0 }); m.goal('all', 'Не потеряйте ни одной повозки', { optional: true, keep: true });
  m.say('yaroslava', 'Мы идём открыто, посреди дороги, с песнями. Пусть Сумрак видит, что его не боятся.', goal); m.say('seer', 'У дороги три приюта. Прогоните из них серых, и там вас накормят, перевяжут и дадут людей.', rests[0]);
  return {
    update() {
      const t = w.time; if (m.downed('Ярослава пала, и паломники повернули назад.')) return;
      for (const p of rests) if (!p.lit && m.units((u) => !isCivil(u.def) && D(u, p) < 8).length && !m.danger(p, 10)) { p.lit = true; n++; m.count('rests', n); const c = m.put('church', 0, p.x - 4, p.z + 3); if (c) c.def = { ...c.def, name: 'Приют с очагом' }; m.squad(0, n === 2 ? many('archer', 4) : many('spearman', 4), p.x, p.z + 2); w.recount(); m.say('seer', ['Очаг горит! Отдохните здесь, раны затянутся сами.', 'Второй приют наш. Петух ваш, кстати, прекрасно поёт. Заберите его поскорее.', 'Третий очаг. Дальше только храм.'][n - 1], p); }
      for (const u of [...carts]) if (u.dead) { carts.delete(u); lost++; m.fail('all'); m.say('yaroslava', 'Повозка разбита. Сомкните ряды вокруг остальных!', u); } else if (D(u, goal) < 7) { carts.delete(u); saved++; w.leave(u); }
      main.have = saved; main.need = 4 - lost; if (lost > 2) { m.lose('Слишком много повозок разбито. Ведите их позади войска и ждите у приютов, пока впереди не станет чисто.'); return; } if (saved + lost === 4) { m.done('carts'); m.win(); return; }
      const one = [...carts][0]; if (t >= hunt && one) { hunt = t + 105; m.strike([...many('bandit', 2 * k), ...many('spearman', (1 + t / 300) * k), ...many('cavalry', t > 200 ? k : 0)], { x: one.x, z: one.z }, t < 200 ? 'Они идут на песню. Пойте громче, лучники, готовьтесь!' : undefined); }
    },
    third: () => men.filter((u) => !u.dead).length >= 9,
  };
}

// ---------- 2б. Дорога луны ----------
function moonRoad(m: Mission): Script {
  const w = m.w, k = m.force, s = w.map.starts[0]; w.setClock({ hour: 23, nights: true, hold: true }); Object.assign(w.players[0].res, { wood: 0, food: 0, stone: 0, gold: 0 }); w.players[0].age = 2; m.hero(s.x + 2, s.z - 1); const men = m.squad(0, [...many('archer', 8), ...many('swordsman', 5), ...many('cavalry', 3)], s.x, s.z), den = m.rel(1.95);
  const posts = [m.rel(0.6, -0.5), m.rel(0.9, 0.5), m.rel(1.4, -0.35)].map((p, i) => { const b = m.put('tower', 8, p.x, p.z)!; b.def = { ...b.def, name: 'Сигнальная вышка', desc: 'С неё серые плащи передают вести. Тихо погасите её.' }; b.hp = b.maxHp = 500; m.scout(b.x, b.z, 5); return { b, x: b.x, z: b.z, i, us: m.greys([...many('spearman', (1.5 + i * 0.7) * k), ...many('archer', (1.5 + i * 0.7) * k)], b.x + 2, b.z + 3), run: null as Unit | null, sent: false, down: false }; });
  const nest = m.lair(den, [...many('swordsman', 2 * k), ...many('archer', 3 * k), ...many('spearman', 3 * k)], 'Ставка гонцов'); m.scout(nest.x, nest.z, 6); let alarms = 0, n = 0;
  m.goal('posts', 'Погасите три сигнальные вышки', { need: 3, have: 0 }); m.goal('nest', 'Разгромите ставку гонцов'); m.goal('quiet', 'Не дайте ни одному гонцу доскакать до ставки', { optional: true, keep: true });
  m.say('yaroslava', 'Пойдём краем тумана. На каждой вышке держат осёдланного коня: заметят нас, и гонец поскачет в ставку. Его нужно перехватить.', posts[0]); m.say('seer', 'Конь у гонца быстрый, да дорога длинная. Поставь своих всадников между вышкой и ставкой, прежде чем стучаться.', den);
  return {
    update() {
      if (m.downed('Отряд пропал в тумане. Начинайте с крайней вышки и не бейтесь с двумя сразу.')) return;
      for (const p of posts) {
        if (!p.sent && m.units((u) => D(u, p) < 13).length) { p.sent = true; const [u] = m.greys(['cavalry'], p.x - 2, p.z - 3); if (u) { u.def = { ...u.def, name: 'Гонец', desc: 'Скачет в ставку за подмогой. Остановите!', atk: 4, speed: 3.7 }; u.hp = u.maxHp = 110; p.run = u; w.orderMove([u], den.x, den.z); m.say('yaroslava', 'Нас заметили! Гонец уже в седле.', u); } }
        const r = p.run; if (r) { if (r.dead) { p.run = null; m.give({ gold: 50 }); m.say('yaroslava', ['Гонец не доехал. Туман умеет хранить тайны.', 'И этот не доскакал.', 'Последний гонец. Теперь ставка слепа.'][Math.min(2, n)]); } else if (D(r, den) < 8) { p.run = null; w.leave(r); alarms++; m.fail('quiet'); m.strike([...many('cavalry', k), ...many('spearman', 3 * k), ...many('archer', k)], { x: p.x, z: p.z }, 'Гонец доскакал! Из ставки вышла погоня.', 'yaroslava', den); } else if (!r.order) w.orderMove([r], den.x, den.z); }
        if (!p.down && p.b.dead) { p.down = true; n++; m.count('posts', n); m.squad(0, many(n === 2 ? 'swordsman' : 'archer', 3), p.x, p.z + 2); w.recount(); m.say('seer', n < 3 ? 'Вышка погасла. Трое местных вышли из леса и просятся с вами.' : 'Все три погасли. Луна довольна. Осталась ставка.', n < 3 ? p : den); }
      }
      if (nest.b.dead) m.done('nest'); if (n === 3 && nest.b.dead) m.win();
    },
    third: () => men.filter((u) => !u.dead).length >= 9,
  };
}

// ---------- 3. Город миражей ----------
function mirage(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; m.settle(16, 4, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.hero(c.x - 6, c.z - 5); m.squad(0, [...many('spearman', 4), ...many('swordsman', 3), ...many('archer', 6)], c.x - 7, c.z - 8); Object.assign(me.res, { wood: 700, food: 700, stone: 400, gold: 450 }); me.age = 2; me.techs.add('age2');
  const real = 2 + (w.opt.seed % 3), camps = [m.rel(0.75, -0.6), m.rel(0.75, 0.65), m.rel(1.25, -0.65), m.rel(1.25, 0.6), m.rel(1.55, 0)].map((p, i) => ({ ...m.lair(p, [...many('spearman', (i === real ? 5 : 3) * k), ...many('archer', (i === real ? 5 : 2) * k), ...many('swordsman', i === real ? 3 * k : 0)], 'Шатёр с зеркалом', i === real), i, gone: false })); for (const q of camps) m.scout(q.x, q.z, 5);
  let card = 200, next = 280, i = 0, wrong = 0, asked = false; m.goal('mirror', 'Найдите настоящее зеркало среди пяти шатров и захватите его'); m.goal('few', 'Разрушьте не больше одного миража', { optional: true, keep: true });
  m.say('yaroslava', 'Пять шатров, пять зеркал. Четыре из них мираж. Морок спрятал в настоящем карту «Солнце».', c); m.say('seer', 'Не спеши, деточка. Каждые три минуты карты уберут один ложный шатёр. А кому ждать некогда, тот пусть смотрит, где охраны больше.');
  const vanish = (q: (typeof camps)[number], text: string) => { q.gone = true; for (const u of q.us) if (!u.dead) w.leave(u); if (!q.b.dead) { w.removeBuilding(q.b); w.events.push({ t: 'collapse', b: q.b }); } m.say('yaroslava', text, q); };
  return {
    update() {
      const t = w.time; for (const q of camps) if (!q.gone && q.b.dead) { q.gone = true; if (q.i === real) { if (!asked) { asked = true; m.done('mirror'); m.ask({ who: 'yaroslava', title: 'Зеркало Морока', text: '«Солнце» вплавлено в стекло. Если разбить зеркало, карта освободится, но погаснет. Если заглянуть, зеркало покажет замыслы Морока, а он увидит меня. Бабушка Веда молчит. Значит, решать мне.', options: [{ label: 'Заглянуть в зеркало', note: 'В последней битве карты предупредят об атаках намного раньше. Но и враг подготовится лучше.' }, { label: 'Разбить зеркало', note: 'Из осколков выйдут все, кого оно держало: в последней битве они встанут рядом.' }] }); } return; } wrong++; if (wrong > 1) m.fail('few'); m.say('yaroslava', 'Мираж! И засада вместе с ним.', q); m.strike([...many('bandit', 4 * k), ...many('archer', 2 * k)], { x: q.x, z: q.z }); }
      if (t >= card) { card = t + 180; const fake = camps.filter((q) => !q.gone && q.i !== real && !w.isVisible(q.x, q.z)); if (fake.length) vanish(fake[0], 'Карта легла рубашкой вверх. Этого шатра никогда не было.'); }
      if (t >= next) { next = t + 165; const n = Math.min(9, 3 + i++); m.strike([...many('spearman', n * 0.45 * k), ...many('archer', n * 0.35 * k), ...many('cavalry', (n - 3) * 0.3 * k)], undefined, i === 1 ? 'А вот этот отряд настоящий. Он идёт к замку.' : undefined); }
    },
    choose(n) { m.flags.mirror = n === 0; m.win(); },
    third: () => w.time <= 18 * 60,
  };
}

// ---------- 4. Рассвет ----------
const DAWN = 660;
function dawn(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force * (m.flags.mirror ? 1.12 : 1), me = w.players[0]; w.setClock({ hour: 23, nights: true, hold: true }); m.settle(18, 5, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery', 'blacksmith']); m.hero(c.x - 6, c.z - 5); m.squad(0, [...many('spearman', 6), ...many('swordsman', 4), ...many('archer', 7)], c.x - 7, c.z - 8); Object.assign(me.res, { wood: 900, food: 800, stone: 850, gold: 500 }); me.age = 2; me.techs.add('age2');
  const hill = m.rel(0.55), t0 = m.put('church', 0, hill.x - 1, hill.z - 1)!; t0.def = { ...t0.def, name: 'Солнечный храм', desc: 'Здесь карту «Солнце» положат на место. Нужно дождаться рассвета.' }; m.scout(t0.x, t0.z, 13);
  const ways = [m.rel(1.5, -0.6), m.rel(1.7, 0), m.rel(1.5, 0.6)], early = m.flags.mirror ? 60 : 25; let sun = false, i = 0, next = 210, told = false, way = 1, help = false, boss = false; const wave: Unit[] = [];
  const g = m.goal('dawn', 'Удержите Солнечный храм до рассвета', { left: DAWN }); m.goal('whole', 'Не дайте храму потерять больше половины прочности', { optional: true, keep: true });
  m.say('yaroslava', '«Солнце» лежит на алтаре. Когда сквозь окно упадёт первый луч, туман уйдёт. Нужно только дождаться утра.', t0); m.say('morok', 'Утра не будет, гадалка. Ты сама вытянешь эту карту.'); m.say('yaroslava', 'Перед каждой атакой я брошу карты и скажу, откуда их ждать. Держите войско у храма и слушайте.', t0);
  return {
    update() {
      const t = w.time; g.left = Math.max(0, DAWN - t); if (t0.dead) { m.lose('Храм пал до рассвета. Слушайте, откуда Ярослава ждёт врага, и ставьте башни с той стороны.'); return; } if (t0.hp < t0.maxHp * 0.5) m.fail('whole'); if (g.left <= 0) { m.done('dawn'); m.win(); return; }
      if (!sun && g.left <= 24) { sun = true; /* к концу отсчёта должно рассвести */ w.setClock({ hour: 6.9 - (g.left / DAY) * 24, hold: false }); m.say('yaroslava', 'Смотрите на восток! Небо светлеет.', t0); } if (!told && t >= next - early) { told = true; way = w.rng.int(0, 2); m.say('yaroslava', `${['Карта упала', 'Вижу', 'Туман шепчет'][i % 3]}: враг придёт со стороны, где ${side(m, ways[way])}.`, ways[way]); }
      if (t >= next && t < DAWN - 20) { next = t + Math.max(62, 95 - i * 4); told = false; const n = Math.min(12, 4 + i++); wave.push(...m.strike([...many('spearman', n * 0.4 * k), ...many('swordsman', (n - 4) * 0.35 * k), ...many('archer', n * 0.35 * k), ...many('wolf', i % 2 ? 2 * k : 0), ...many('catapult', i === 5 ? k : 0)], t0, undefined, 'yaroslava', ways[way])); }
      if (!help && t >= 330) { help = true; const list: Parameters<Mission['squad']>[1] = [...(m.flags.mirror === false ? [...many('swordsman', 4), ...many('archer', 4)] : []), ...(m.flags['won:y-sun'] ? many('spearman', 7) : []), ...(m.flags['won:y-moon'] ? many('cavalry', 4) : [])]; if (list.length) { m.squad(0, list, t0.x, t0.z + 5); w.recount(); } if (m.flags.mirror === false) m.say('seer', 'Осколки проснулись, деточка. Все, кого держало зеркало, пришли к храму.', t0); if (m.flags['won:y-sun']) m.say('elder', 'Паломники взяли колья и идут к вам. С песней и с петухом.', t0); if (m.flags['won:y-moon']) m.say('elder', 'Всадники, что водили вас краем тумана, снова здесь.', t0); }
      if (!boss && t >= DAWN - 130) { boss = true; const p = ways[1], b = m.boss('cavalry', 'Всадник без лица', 'Гонец Морока, которого никто не может догнать.', p.x, p.z, 800, 28); m.raid([b], undefined, t0); m.say('morok', 'Последняя карта моя. Всадник, погаси им утро.', p); }
    },
    third: () => { const b = w.castle(0); return !!b && b.hp >= b.maxHp * 0.9; },
  };
}

const Y = 'Ярослава Солнцеликая';
export const YAROSLAVA: MissionDef[] = [
  { id: 'y-cards', n: 1, act: Y, title: 'Три карты', place: 'Золотые пески, осень', map: 'dunes', seed: 2, opponents: 0, minutes: 8, from: 'seer', hero: 'yaroslava', at: [84.5, 42], camp: true, allow: HUNT, script: threeCards,
    letter: ['Деточка, сегодня туман не ушёл с рассветом. Такого не бывало на моей памяти, а я помню много.', 'Из твоей колоды выпали три карты. Найди их у гадальных камней, пока их не нашёл кто-то другой.'],
    goals: ['Разгадайте три загадки', 'Приведите Ярославу к верным камням'], bonus: 'Ни разу не ошибиться камнем', third: 'Победить за 12 минут',
    win: '«Луна», «Башня» и «Звезда» снова в колоде, а «Солнца» нет: его украл магистр Морок. К нему ведут две дороги. По одной идут днём, с песнями. По другой ночью, молча.' },
  { id: 'y-sun', n: 2, act: Y, title: 'Дорога солнца', place: 'Северные перевалы, поздняя осень', map: 'passes', seed: 4, opponents: 0, minutes: 10, from: 'yaroslava', hero: 'yaroslava', at: [71, 33], after: ['y-cards'], twin: 'y-moon', road: 'Идти открыто и вести за собой людей', camp: true, allow: HUNT, script: sunRoad,
    letter: ['Четыре повозки паломников боятся идти к Солнечному храму одни. Я пойду впереди.', 'Нас увидят издалека. Тем лучше: пусть все знают, что по этой дороге снова ходят.'],
    goals: ['Очистите приюты у дороги', 'Доведите паломников до храма'], bonus: 'Сберечь все четыре повозки', third: 'Сберечь девять воинов отряда',
    win: 'Паломники дошли, и в храме впервые за месяц зажгли свечи. Старик из последней повозки видел в пустыне город, которого нет ни на одной карте. В городе пять шатров и пять зеркал.' },
  { id: 'y-moon', n: 2, act: Y, title: 'Дорога луны', place: 'Озёрный край, поздняя осень', map: 'lakes', seed: 11, opponents: 0, minutes: 8, from: 'seer', hero: 'yaroslava', at: [38.8, 58.5], after: ['y-cards'], twin: 'y-sun', road: 'Идти тихо и отрезать врага от вестей', camp: true, allow: HUNT, script: moonRoad,
    letter: ['Тихий шаг длиннее громкого, деточка. Серые плащи держат по берегам сигнальные вышки.', 'Погаси их одну за другой, да смотри, чтобы гонцы не доскакали. Слепой враг это половина победы.'],
    goals: ['Погасите три вышки', 'Разгромите ставку гонцов'], bonus: 'Перехватить всех гонцов', third: 'Сберечь девять воинов отряда',
    win: 'Вышки молчат, и Морок ослеп. В сумке последнего гонца нашли письмо и обрывок плана: город в песках, пять шатров, пять зеркал.' },
  { id: 'y-mirage', n: 3, act: Y, title: 'Город миражей', place: 'Золотые пески, начало зимы', map: 'dunes', seed: 5, opponents: 0, minutes: 16, from: 'yaroslava', hero: 'yaroslava', at: [73, 60], after: ['y-sun', 'y-moon'], allow: SANDS, script: mirage,
    letter: ['В песках стоит город, которого нет. Пять шатров, и в каждом зеркало. Четыре лгут.', 'В пятом Морок спрятал «Солнце». Я слышу, как оно зовёт. Оно тёплое даже отсюда.'],
    goals: ['Найдите настоящий шатёр и возьмите зеркало', 'Решите, что с ним делать'], bonus: 'Разрушить не больше одного миража', third: 'Победить за 18 минут',
    win: 'Город растаял, и на песке осталась одна карта. «Солнце» едва тлеет. Вернуть ему силу можно только в храме за перевалом и только на рассвете.' },
  { id: 'y-dawn', n: 4, act: Y, title: 'Рассвет', place: 'Северные перевалы, зима', map: 'passes', seed: 8, opponents: 0, minutes: 12, from: 'yaroslava', hero: 'yaroslava', at: [78, 20.5], after: ['y-mirage'], allow: REALM, script: dawn,
    letter: ['Я положу «Солнце» на алтарь и буду ждать утра. Морок бросит на храм всё, что у него есть.', 'Карты скажут, откуда он придёт. А вы поверьте картам. Или хотя бы мне.'],
    goals: ['Удержите Солнечный храм одиннадцать минут'], bonus: 'Сохранить храм хотя бы наполовину целым', third: 'Сохранить замок почти целым (90%)',
    win: 'Первый луч лёг на карту, и туман ушёл так тихо, будто извинялся. Люди выходили из домов и щурились. Четвёртый из четырёх огней горит.',
    epilogue: (f) => `${f.mirror ? 'Иногда Ярослава видит в воде чужое лицо. Оно больше не пугает: теперь она знает, куда он смотрит.' : 'Осколки зеркала вставили в окна храма, и по утрам на стенах пляшут зайчики.'} ${f['won:y-sun'] ? 'По дороге солнца снова ходят паломники, и впереди всегда идёт петух.' : 'Дорогу луны знают теперь только контрабандисты и влюблённые.'} А старая Веда вытянула карту, улыбнулась и никому её не показала.` },
];
