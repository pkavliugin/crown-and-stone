// Андрей Пряморукий: «Золотые руки».
import type { Mission, MissionDef, Script } from '../campaign';
import type { Res } from '../defs';
import type { Building, Unit } from '../world';
import { ANDREY_YOUTH } from './andrey-youth';
import { trek, work } from './craft';
import { HUNT, REALM, SANDS, TOWN, many } from '../saga-kit';


// ---------- 1. Мастерская на пепелище ----------
function forge(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; m.settle(10, 2, []); m.hero(c.x + 6, c.z + 4); m.squad(0, many('spearman', 5), c.x + 8, c.z + 5); Object.assign(me.res, { wood: 240, food: 300, stone: 80, gold: 60 }); me.age = 2; me.techs.add('age2');
  let step = 0, again = 0, next = 240, i = 0, mob: Unit[] = []; const good = () => w.buildings.filter((b) => b.owner === 0 && b.lvl >= 2).length; const seen = new Set<Building>();
  m.goal('mill', 'Поставьте лесопилку у леса'); m.goal('mine', 'Поставьте рудник у залежей'); m.goal('wind', 'Поставьте мельницу у ягод или полей'); m.goal('keep', 'Не потеряйте ни одного здания', { optional: true, keep: true });
  m.say('andrey', 'Кто так ломает? Балки пилили, а не рубили. Гвозди вынули и сложили кучкой. Это работал мастер. Злой, но мастер. Гвозди кучкой… Я такое уже видел. Однажды.', c); m.say('andrey', 'Ладно. Торт, не копай здесь, здесь будет лесопилка.');
  return {
    update() {
      const t = w.time; for (const b of w.buildings) if (b.owner === 0 && b.done) seen.add(b); for (const b of seen) if (b.dead && b.hp <= 0) m.fail('keep'); m.count('mill', m.mine('lumbermill')); m.count('mine', m.mine('mine')); m.count('wind', m.mine('windmill')); m.count('best', good());
      if (!step && m.isDone('mill') && m.isDone('mine') && m.isDone('wind')) { step = 1; m.give({ wood: 200, stone: 120, gold: 80 }); m.goal('best', 'Улучшите любые восемь зданий до второго уровня', { need: 8, have: good() }); m.say('andrey', 'Стоит ровно. Теперь сделаем так, чтобы и работало как надо. Выберите здание и нажмите «Улучшить».', c); m.say('elder', 'После улучшения у здания можно выбрать путь. Андрей говорит: выбирайте тот, который нужен сегодня, а не когда-нибудь.'); }
      if (step === 1 && m.isDone('best')) { step = 2; m.squad(0, many('archer', 4), c.x + 7, c.z + 6); w.recount(); mob = m.strike([...many('bandit', 7 * k), ...many('archer', 3 * k)], undefined, 'Вот. За такое не стыдно. А вот и ломатели, всей толпой. Покажем им, что теперь тут крепко.'); m.goal('mob', 'Отбейте толпу с ломами'); }
      if (step === 2) { if (!m.standing(mob)) { if (again++) { m.done('mob'); m.win(); } else { mob = m.strike([...many('spearman', 5 * k), ...many('archer', 4 * k), ...many('swordsman', 3 * k), ...many('catapult', k > 0.5 ? 1 : 0)], undefined, 'Отбились. Нет, стойте. Второй отряд, и у этих строй ровный. Их кто-то учил.'); m.get('mob')!.text = 'Отбейте второй отряд'; } } return; }
      if (t >= next) { next = t + 190; m.strike(many('bandit', Math.min(8, 3 + i++) * k), undefined, i === 1 ? 'Те же люди с пилами и ломами! Не подпускайте их к постройкам.' : undefined); }
    },
    third: () => w.time <= 18 * 60,
  };
}

// ---------- 2а. Башенные часы ----------
function clocks(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; m.settle(15, 4, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); const spot = m.rel(0.42), clock = m.put('column', 0, spot.x, spot.z)!; clock.def = { ...clock.def, name: 'Башенные часы', desc: 'Пока это только леса и чертёж. Сюда сносят всё, что нужно мастеру.' }; m.scout(clock.x, clock.z, 10); m.hero(clock.x + 3, clock.z + 3); m.squad(0, [...many('spearman', 6), ...many('archer', 5)], clock.x - 3, clock.z + 3); Object.assign(me.res, { wood: 300, food: 400, stone: 200, gold: 150 }); me.age = 2; me.techs.add('age2');
  const parts: { name: string; need: Partial<Record<Res, number>>; say: string }[] = [
    { name: 'Основание: 400 дерева и 250 камня', need: { wood: 400, stone: 250 }, say: 'Основание готово. Стоит так, что внуки спасибо скажут.' }, { name: 'Шестерни: 280 золота и 200 дерева', need: { gold: 280, wood: 200 }, say: 'Шестерни сели с первого раза. Торт сел на чертёж. Чертёж больше не нужен, повезло.' }, { name: 'Циферблат: 250 камня и 200 дерева', need: { stone: 250, wood: 200 }, say: 'Двенадцать цифр. Семёрка вышла красивее всех, не знаю почему.' }, { name: 'Маятник: 220 золота и 250 еды', need: { gold: 220, food: 250 }, say: 'Маятник качнулся. Дети качаются вместе с ним, вся площадь.' }, { name: 'Колокол: 400 еды мастерам и 240 золота', need: { food: 400, gold: 240 }, say: 'Слышите? Идут. Ровно, секунда в секунду.' }];
  let n = 0, next = 200, i = 0; m.goal('parts', 'Соберите часы: накопите материалы для каждой части', { need: 5, have: 0 }); const g = m.goal('part', parts[0].name); m.goal('pure', 'Не дайте врагу повредить часы больше чем наполовину', { optional: true, keep: true });
  m.say('andrey', 'Рядом со сломанными часами люди теряют день, потом неделю, а потом и самих себя. Мастер Ржа это понял первым. Починим, и туман отступит.', clock); m.say('elder', 'Как только в замке наберётся всё нужное, мастера заберут это сами. Тратьте с умом!');
  return {
    update() {
      const t = w.time; if (clock.dead) { m.lose('Часы разбиты. Поставьте рядом башню и держите там войско: Ржа всегда метит в механизм.'); return; } if (clock.hp < clock.maxHp * 0.5) m.fail('pure');
      const p = parts[n]; if (p && (Object.keys(p.need) as Res[]).every((r) => me.res[r] >= p.need[r]!)) { for (const r of Object.keys(p.need) as Res[]) me.res[r] -= p.need[r]!; n++; m.say('andrey', p.say, clock); m.count('parts', n); if (n === 5) { m.done('part'); m.win(); return; } g.text = parts[n].name; next = Math.min(next, t + 25); }
      if (t >= next) { next = t + 150; const q = Math.min(10, 3 + i++); m.strike([...many('bandit', q * 0.5 * k), ...many('spearman', q * 0.4 * k), ...many('archer', (q - 3) * 0.4 * k)], i % 3 ? clock : undefined, i === 1 ? 'Ломы, пилы, серые плащи. Это к часам!' : undefined); }
    },
    third: () => w.time <= 24 * 60,
  };
}

// ---------- 2б. Где Торт? ----------
function whereIsTort(m: Mission): Script {
  const w = m.w, k = m.force, s = w.map.starts[0]; Object.assign(w.players[0].res, { wood: 0, food: 0, stone: 0, gold: 0 }); w.players[0].age = 2; m.hero(s.x + 1, s.z + 2, { pets: false }); const men = m.squad(0, [...many('spearman', 5), ...many('archer', 5), ...many('swordsman', 2)], s.x, s.z);
  const P = [m.rel(0.4, 0.35), m.rel(0.65, -0.5), m.rel(0.85, 0.45), m.rel(1.05, -0.35), m.rel(1.3, -0.6), m.rel(1.25, 0.5)], den = m.rel(1.75, 0.1);
  const trail = [
    { place: 'Опрокинутая телега', say: 'Клок белой шерсти. Вот здесь он лежал и ждал. А потом кого-то увидел и пошёл следом.', us: many('wolf', 2 * k) },
    { place: 'Разрытая поляна', say: 'Ямы. Восемь штук. Торт, ну кто же так копает! Но между ямами следы сапог, и сапоги с железным носком.', us: [...many('bandit', 3 * k), ...many('archer', 2 * k)] },
    { place: 'Пустой хутор', say: 'Хозяйка видела белого пса. Он съел у неё пирог, извинился хвостом и ушёл с людьми в сером.', us: [...many('bandit', 4 * k), ...many('archer', 2 * k)] },
    { place: 'Брошенная кузня', say: 'Миска с водой. Его здесь поили. Значит, жив, а тот, кто его увёл, не совсем пропащий.', us: [...many('spearman', 3 * k), ...many('wolf', 2 * k)] },
    { place: 'Волчий овраг', say: 'Здесь дрались. Волки ушли сами, а белой шерсти почти нет. Торт, ты что, их прогнал?', us: many('wolf', 5 * k) },
    { place: 'Каменный мост', say: 'Слышите лай? Это он! Басом, с хрипотцой, сразу за хребтом.', us: [...many('swordsman', 2 * k), ...many('archer', 2 * k)] },
  ].map((q, i) => ({ ...q, ...P[i], i, left: 14, done: false, foes: m.greys(q.us, P[i].x + 2, P[i].z + 2) })); for (const q of trail) m.landmark(q.i === 3 ? 'blacksmith' : 'house', q, q.place, 'Андрей хочет осмотреть это место.');
  const nest = m.lair(den, [...many('swordsman', 2 * k), ...many('archer', 2.5 * k), ...many('spearman', 2 * k)], 'Лагерь мастера Ржи', true); let n = 0, tort: Unit | null = null, hunt = 260; const chests = w.nodes.filter((q) => q.type === 'chest').length, want = Math.min(2, chests);
  m.goal('trail', 'Пройдите по следам Торта', { need: 6, have: 0 }); m.goal('tort', 'Верните Торта: разгромите лагерь мастера Ржи'); if (want) m.goal('chests', 'Найдите сундуки', { optional: true, need: want, have: 0 });
  m.say('andrey', 'Торт! То-орт! Белый, лохматый, глаз не видно. Не мог он сам уйти: у нас сегодня каша с мясом.', s); m.scout(P[0].x, P[0].z, 5); m.say('elder', 'У поворота лежит чья-то телега, и вокруг следы. Начните оттуда.', P[0]);
  return {
    update() {
      if (m.downed('Андрей пал, а Торт пойдёт только к нему. Берегите мастера.')) return; if (want) m.count('chests', chests - w.nodes.filter((q) => q.type === 'chest').length);
      const q = trail[n]; if (q && work(m, q, 7, { g: m.get('trail') })) { n++; q.done = true; m.count('trail', n); m.say('andrey', q.say, q); if (n < 6) { m.scout(trail[n].x, trail[n].z, 5); m.say('elder', ['Следы ведут к поляне. Там кто-то есть.', 'За поляной хутор. Ставни закрыты, а собака не лает.', 'Дальше старая кузня. Дым идёт, а кузнеца давно нет.', 'Следы свернули в овраг. Там воют.', 'Они перешли мост. Стража серьёзная, идите все вместе.'][n - 1], trail[n]); if (n === 2 || n === 4) { m.squad(0, many(n === 2 ? 'archer' : 'spearman', 4), q.x, q.z + 3); w.recount(); m.say('elder', 'Четверо охотников искали своих собак. Теперь ищут вместе с вами.', q); } } else { m.scout(nest.x, nest.z, 7); m.say('andrey', 'Вон тот лагерь. Башню обходите, она с левого бока слепая. Я бы так не поставил.', nest); } }
      if (n === 6 && nest.b.dead && !m.danger(nest, 9) && !tort) { const [u] = m.squad(0, ['tort'], nest.x, nest.z); tort = u ?? null; if (u) w.recount(); m.say('andrey', 'Торт! Живой! Кто хороший пёс? Кто накопал восемь ям? Дай обниму.', nest); m.say('wedge', 'Не бейте. Это я его кормил. Меня зовут Клин, я подмастерье Ржи. Был.', nest); m.done('trail'); m.done('tort'); m.win(); return; }
      if (w.time >= hunt) { hunt = w.time + 170; const h = m.lead()!; m.strike(many('wolf', 2 * k), { x: h.x, z: h.z }, hunt < 500 ? 'Волки! Держитесь вместе.' : undefined); }
    },
    third: () => men.filter((u) => !u.dead).length >= 8,
  };
}

// ---------- 3. Стена за одну ночь ----------
const NIGHT = 360;
function oneNight(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; w.setClock({ hour: 23, nights: true, hold: true }); m.settle(20, 5, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery']); m.hero(c.x - 6, c.z - 5); m.squad(0, [...many('spearman', 6), ...many('archer', 6)], c.x - 7, c.z - 8); Object.assign(me.res, { wood: 900, food: 600, stone: 1100, gold: 350 }); me.age = 2; me.techs.add('age2');
  const L = Math.hypot(w.n / 2 - c.x, w.n / 2 - c.z), front = { x: c.x + ((w.n / 2 - c.x) / L) * 14, z: c.z + ((w.n / 2 - c.z) / L) * 14 }, all = new Set<Building>(); let asked = false, told = false, i = 0, next = NIGHT; if (m.flags.mercyfort !== undefined || m.flags['won:r-winds']) { m.squad(0, m.flags['won:r-winds'] ? many('spearman', 5) : many('archer', 5), c.x - 8, c.z - 9); w.recount(); m.say('elder', m.flags['won:r-winds'] ? 'Из Семи Ветров пришли соседи. Говорят, вы строили им, теперь они вам.' : 'Каменщики из фортов Коршуна пришли сами. Вы их помните. Они вас тоже.', c); } const last: Unit[] = [];
  const g = m.goal('towers', 'Постройте пять башен до прихода врага', { need: 5, have: 0, left: NIGHT }); m.goal('waves', 'Отбейте девять атак мастера Ржи', { need: 9, have: 0 }); m.goal('keep', 'Не потеряйте ни одной башни', { optional: true, keep: true });
  m.say('andrey', 'Ржа идёт через перевал. У нас шесть минут, тысяча камня и двадцать человек. Бывало и хуже: однажды мне дали три дня и свёкра.', front); m.say('elder', 'Башни лучше ставить здесь, со стороны перевала, а между ними стены. И оставьте ворота, а то сами не выйдем.', front);
  return {
    update() {
      const t = w.time; for (const b of w.buildings) if (b.owner === 0 && b.type === 'tower' && b.done) all.add(b); for (const b of all) if (b.dead && b.hp <= 0) m.fail('keep');
      if (g.state === 'open') { g.left = Math.max(0, NIGHT - t) || undefined; if (m.count('towers', m.mine('tower'))) { m.give({ stone: 300, wood: 200 }); m.say('andrey', 'Пять. Ровные. Можно смотреть, но не облокачиваться, раствор сохнет.', front); } }
      if (!asked && t >= 150) { asked = true; m.ask({ who: 'wedge', title: 'Перебежчик', text: `${m.flags['won:r-tort'] ? 'Клин, тот самый, что кормил Торта, пришёл через снег с узлом инструментов.' : 'Через снег пришёл парень с узлом инструментов. «Я Клин, подмастерье мастера Ржи».'} «Он велел мне сделать машину, которая ломает дома вместе с людьми. Я сделал. А ночью вынул из неё одну деталь. Возьмите меня. Я умею строить, меня просто никто не просил».`, options: [{ label: 'Дать ему молоток', note: 'Камнемётов у врага не будет, а в последней битве Клин поможет со стройкой.' }, { label: 'Отправить обратно', note: 'Вдруг это хитрость? Зато узел с инструментами продадут: 300 камня и 200 золота.' }] }); return; }
      if (!told && t >= NIGHT - 30) { told = true; m.say('andrey', 'Всё, инструменты в ящик. Кто не строил, тот копьё в руки.', front); }
      if (i < 9 && t >= next) { next = t + 100; i++; const n = Math.min(12, 4 + i); last.push(...m.strike([...many('spearman', n * 0.45 * k), ...many('swordsman', (n - 5) * 0.35 * k), ...many('archer', n * 0.4 * k), ...(m.flags.wedge ? [] : many('catapult', i % 3 === 0 ? Math.max(1, k) : 0))], undefined, i === 1 ? 'Первые факелы на перевале!' : i === 9 ? 'Это последние. Упрутся в стену и уйдут.' : undefined)); }
      const left = m.standing(last), v = m.get('waves')!; v.have = Math.max(v.have ?? 0, left ? Math.max(0, i - 1) : i); if (i === 9 && !left) { m.done('waves'); w.setClock({ hour: 8 }); if (g.state !== 'open') m.win(); else g.text = 'Достройте пять башен'; }
    },
    choose(n) { m.flags.wedge = n === 0; if (n) m.give({ stone: 300, gold: 200 }); else m.say('wedge', 'Спасибо. Где у вас кривее всего? Начну оттуда.', c); },
    third: () => { const b = w.castle(0); return !!b && b.hp >= b.maxHp * 0.95; },
  };
}

// ---------- 4. Спор мастеров ----------
const BLACK = 1950;
function contest(m: Mission): Script {
  const w = m.w, c = w.castle(0)!, k = m.force, me = w.players[0]; m.settle(20, 6, ['lumbermill', 'windmill', 'mine', 'barracks', 'archery', 'blacksmith', 'market']); m.hero(c.x - 6, c.z - 5); m.squad(0, [...many('spearman', 5), ...many('swordsman', 5), ...many('archer', 6)], c.x - 7, c.z - 8); Object.assign(me.res, { wood: 500, food: 600, stone: 350, gold: 300 }); if (m.flags['won:r-clock']) m.give({ gold: 400, stone: 300 }); me.age = 2; me.techs.add('age2');
  const site = m.rel(1.8), black = m.put('column', 7, site.x, site.z)!; black.def = { ...black.def, name: 'Чёрная башня', desc: 'Её строит мастер Ржа. Когда закончит, солнце над королевством погаснет.' }; m.greys([...many('swordsman', 4 * k), ...many('archer', 5 * k), ...many('spearman', 4 * k)], site.x + 3, site.z + 4); m.put('tower', 8, site.x + 5, site.z - 4);
  const pits = [m.rel(1.1, -0.6), m.rel(1.1, 0.6)].map((p, i) => ({ ...m.lair(p, [...many('spearman', 4 * k), ...many('archer', 3 * k)], 'Каменоломня Ржи', true), i, down: false })); for (const p of pits) m.scout(p.x, p.z, 5); m.scout(site.x, site.z, 6);
  let built = 0, i = 0, next = 300, late = false, gift = false, glow = 0; m.goal('age', 'Изучите в замке эпоху «Королевство»'); m.goal('fine', 'Улучшите десять зданий до второго уровня', { need: 10, have: 0 }); m.goal('column', 'Поставьте маяк: колонну победы (вкладка «Город»)'); const r = m.goal('rival', 'Чёрная башня', { rival: true, need: 100, have: 0 }); m.goal('pits', 'Разрушьте две каменоломни Ржи, чтобы он строил медленнее', { optional: true, need: 2, have: 0 });
  m.say('andrey', 'Он строит башню, чтобы погасить солнце. Я построю маяк, чтобы его вернуть. Спор мастеров, всё честно. Кроме него.', c); m.say('rzha', 'Рыжий! Снова ты. Помнишь тринадцать заказов и молоток? Я быстрее, Андрей. Я всегда был быстрее.', site); m.say('elder', 'Камень Ржа берёт из двух каменоломен. Разрушьте их, и работа у него встанет почти вдвое.', pits[0]);
  return {
    update() {
      const t = w.time, down = pits.filter((p) => p.b.dead); for (const p of down) if (!p.down) { p.down = true; m.give({ stone: 250 }); m.say('andrey', 'Каменоломня наша. Камень хороший, а сложен как попало.', p); } m.count('pits', down.length);
      if (!gift && t >= 60) { gift = true; if (m.flags.wedge) { m.give({ wood: 300, stone: 300 }); m.say('wedge', 'Я знаю его чертёж. Там ошибка в основании, и я её не исправил. Он потеряет время. А камень я прихватил с собой.', c); } if (m.flags['won:r-tort']) { m.squad(0, [...many('archer', 5), ...many('swordsman', 3)], c.x - 7, c.z - 7); w.recount(); m.say('elder', 'Охотники, что искали с вами Торта, пришли на подмогу. Псы с ними.', c); } if (m.flags['won:r-clock']) m.say('elder', 'Город с башенными часами прислал мастеру плату: 400 золота и 300 камня.', c); }
      const slow = [1, 0.72, 0.5][down.length] * (m.flags.wedge ? 0.85 : 1) * (0.7 + 0.3 * Math.min(1.2, k)); built += 0.5 * slow; r.have = Math.min(100, Math.floor((built / BLACK) * 100)); if (!late && built > BLACK * 0.7) { late = true; m.say('andrey', 'Слышите, как стучат? Осталось немного. Не отвлекаемся на красоту, маяк важнее!', c); }
      if (me.age >= 3) m.done('age'); m.count('fine', w.buildings.filter((b) => b.owner === 0 && b.lvl >= 2).length); if (m.mine('column')) m.done('column'); if (!glow && m.isDone('age') && m.isDone('fine') && m.isDone('column')) { glow = t + 150; next = t + 15; m.goal('glow', 'Маяк разгорается: защитите город и его', { left: 150 }); m.say('rzha', 'Ты закончил первым? Не может быть. Все сюда! Ломать! Ломать, я сказал!', site); m.say('andrey', 'Маслу нужно время, чтобы разгореться. Две с половиной минуты, и свет увидят все.', c); }
      if (glow) { m.get('glow')!.left = Math.max(0, glow - t); if (t >= next && glow - t > 30) { next = t + 38; i++; m.strike([...many('swordsman', 3 * k), ...many('spearman', 4 * k), ...many('archer', 4 * k), ...many('catapult', i % 2 ? k : 0)], undefined); } if (!m.mine('column')) { m.lose('Маяк разрушен, пока разгорался. Держите войско рядом с ним.'); return; } if (t >= glow) { m.done('glow'); m.win(); } return; }
      if (built >= BLACK) { m.lose('Чёрная башня достроена, и солнце погасло. Раньше разрушайте каменоломни и не копите ресурсы: сразу вкладывайте их в дело.'); return; }
      if (t >= next) { next = t + 160; const n = Math.min(10, 4 + i++); m.strike([...many('spearman', n * 0.4 * k), ...many('swordsman', (n - 3) * 0.3 * k), ...many('archer', n * 0.35 * k), ...many('catapult', i % 4 === 0 && !m.flags.wedge ? k : 0)], undefined, i === 1 ? 'Ржа решил, что ломать быстрее, чем строить. Его люди идут сюда.' : undefined); }
    },
    third: () => w.time <= 27 * 60,
  };
}

const R3 = 'Глава III. Мастер Ржа', R4 = 'Глава IV. Спор мастеров';
export const ANDREY: MissionDef[] = [
  ...ANDREY_YOUTH,
  { id: 'r-forge', n: 5, act: R3, title: 'Мастерская на пепелище', place: 'Каменный Брод, осень', map: 'valley', seed: 8, opponents: 0, minutes: 16, from: 'elder', hero: 'andrey', at: [17, 32], after: ['r-snow'], allow: TOWN, script: forge,
    letter: ['Мастер, у нас беда странная. Ночью кто-то разобрал деревню. Не сжёг, а именно разобрал, по досочке.', 'Приходите с инструментами. И пса берите, дети его очень ждут.'],
    goals: ['Восстановите лесопилку, рудник и мельницу', 'Улучшите восемь зданий и отбейте два набега'], bonus: 'Не потерять ни одного здания', third: 'Победить за 18 минут',
    win: 'Деревня стоит крепче прежнего. А под порогом нашли клеймо: шестерня, изъеденная ржавчиной. Мастер Ржа. Гвозди, сложенные кучкой, Андрей помнил с юности: так делал Ерёма. Наутро у Андрея два письма: в городе встали башенные часы, а в мастерской пуста лежанка Торта.' },
  { id: 'r-clock', n: 6, act: R3, title: 'Башенные часы', place: 'Озёрный край, осень', map: 'lakes', seed: 9, opponents: 0, minutes: 24, from: 'elder', hero: 'andrey', at: [50, 33.5], after: ['r-forge'], twin: 'r-tort', road: 'Чинить часы, а пса пусть ищут охотники', allow: SANDS, script: clocks,
    letter: ['Часы встали, и город встал вместе с ними. Люди сидят и смотрят в туман.', 'Нам нужен мастер. Материалы соберём сами, только скажите сколько.'],
    goals: ['Соберите материалы на пять частей часов', 'Не дайте разрушить часы'], bonus: 'Не дать часам потерять половину прочности', third: 'Победить за 24 минуты',
    win: 'Часы пошли, и туман над городом разошёлся. А вечером в дверь поскреблись: Торт пришёл сам, весь в репьях, и привёл по следу известие. Ржа идёт к перевалу.' },
  { id: 'r-tort', n: 6, act: R3, title: 'Где Торт?', place: 'Северные перевалы, первый снег', map: 'passes', seed: 6, wide: true, opponents: 0, minutes: 15, from: 'andrey', hero: 'andrey', at: [55.5, 14.5], after: ['r-forge'], twin: 'r-clock', road: 'Искать пса, а часы подождут', camp: true, allow: HUNT, script: trek(whereIsTort, 5),
    letter: ['Часы починю потом. Пропал Торт. Белый, лохматый, откликается на имя и на колбасу.', 'Кто со мной, берите копья. Следы ведут на север.'],
    goals: ['Пройдите по следам', 'Разгромите лагерь мастера Ржи'], bonus: 'Найти сундуки в тумане', third: 'Сберечь восемь воинов отряда',
    win: 'Торт дома, спит поперёк двери. В лагере нашли чертежи: мастер Ржа ведёт войско через перевал, и на пути у него только один город без стен.' },
  { id: 'r-wall', n: 7, act: R4, title: 'Стена за одну ночь', place: 'Северные перевалы, зима', map: 'passes', seed: 7, opponents: 0, minutes: 21, from: 'andrey', hero: 'andrey', at: [67.3, 27], after: ['r-clock', 'r-tort'], allow: TOWN.concat('bonfire', 'outpost'), script: oneNight,
    letter: ['Город у перевала никогда не строил стен: некого было бояться. Теперь есть кого.', 'У нас одна ночь. Камень есть, руки есть, и у Торта хорошее настроение. Начинаем.'],
    goals: ['Постройте пять башен', 'Отбейте девять атак'], bonus: 'Не потерять ни одной башни', third: 'Сохранить замок почти целым (95%)',
    win: 'Утром стену трогали руками и не верили. Ржа ушёл ни с чем. Но с башни видно далеко: на краю гор растёт другая постройка, чёрная, и с каждым ярусом солнце садится раньше.' },
  { id: 'r-contest', n: 8, act: R4, title: 'Спор мастеров', place: 'Озёрный край, начало зимы', map: 'lakes', seed: 10, opponents: 0, minutes: 22, from: 'wedge', hero: 'andrey', at: [83, 50], after: ['r-wall'], allow: REALM, script: contest,
    letter: ['Мастер Андрей, башня Ржи почти закончена. Когда ляжет последний камень, солнце не взойдёт.', 'Он говорит, что ломать легче, чем строить. Докажите, что он неправ. Пожалуйста.'],
    goals: ['Дойдите до эпохи «Королевство»', 'Улучшите десять зданий, поставьте маяк и защитите его'], bonus: 'Разрушить обе каменоломни', third: 'Победить за 27 минут',
    win: 'Маяк загорелся на минуту раньше. Чёрная башня постояла, подумала и осыпалась: в основании не хватало одной детали. Ржа долго смотрел на свет, потом молча снял перчатки. «Ты всегда думал долго, рыжий», сказал Ерёма. Андрей протянул ему старый молоток Елисея. Третий из четырёх огней горит.',
    epilogue: (f) => `${f.wedge ? 'Клин открыл свою мастерскую. На вывеске два слова: «Чиню. Не ломаю».' : 'Клина нашли весной: он один чинил мост через ущелье. Андрей постоял рядом и подал ему молоток.'} ${f['won:r-tort'] ? 'Торт получил медаль, погрыз её и закопал. Девятая яма вышла лучшей.' : 'Башенные часы идут до сих пор, и ровно в полдень Торт на них лает.'}` },
];
