// Антон: юность. Лавка дяди Луки, два котёнка, театр или контора и турнир лентяев.
import type { Mission, MissionDef, Script, Spot } from '../campaign';
import type { Res, UnitId } from '../defs';
import type { Unit } from '../world';
import { NEUTRAL } from '../world';
import { HUNT, SANDS, many } from '../saga-kit';
import { D, beasts, camp, city, side, trek, work } from './craft';

const rogues = (m: Mission, l: UnitId[], p: Spot, name = 'Прохвост') => m.greys(l, p.x, p.z, name);

// ---------- 1. Срочная доставка ----------
function parcels(m: Mission): Script {
  const { w, me, k, s, men } = camp(m, [...many('spearman', 5), ...many('archer', 5)], { pets: false }); m.put('house', 0, s.x - 5, s.z - 4); m.put('market', 0, s.x + 4, s.z - 6);
  const who = [['Мельник Фома', 'Наконец-то! Без табака мельница мелет через раз.'], ['Вдова Аглая', 'Какой вежливый юноша. Передайте дяде, что я всё ещё сержусь.'], ['Кузнец Гром', 'Успел! А вчерашний посыльный шёл три дня. И съел половину.'], ['Отшельник', 'Я сорок лет ни с кем не говорил. Мог бы и дальше. Но табак хороший.'], ['Рыбачки с косы', 'Ой, какой! А завтра придёшь? А послезавтра?'], ['Лесник Пень', 'Положи и отойди. Нет, стой. Спасибо. Всё, теперь отойди.'], ['Смотритель маяка', 'Маяк погас, пока я искал трубку. Теперь зажгу оба.'], ['Барский дом', 'Хм. Прислали мальчишку. Впрочем, мальчишка успел, а мой управляющий нет.']];
  const spots = [m.rel(0.45, -0.5), m.rel(0.5, 0.5), m.rel(0.95, -0.55), m.rel(1, 0.15), m.rel(1.05, 0.65), m.rel(1.45, -0.35), m.rel(1.5, 0.4), m.rel(1.85, 0)].map((p, i) => ({ ...p, i, name: who[i][0], thanks: who[i][1], state: 'wait' as 'wait' | 'on' | 'done' | 'late', till: 0, b: m.landmark(i === 6 ? 'outpost' : 'house', { x: p.x + 3, z: p.z }, who[i][0], 'Здесь ждут посылку из лавки дяди Луки.'), us: rogues(m, [...many('bandit', (1 + i * 0.4) * k), ...many('archer', i * 0.35 * k)], { x: p.x - 3, z: p.z + 3 }) }));
  let given = 0, late = 0, hired = false, i = 0, next = 240, thief: Unit | null = null, last = false; const order = [0, 1, 3, 2, 4, 6, 5, 7];
  const g = m.goal('box', 'Доставьте восемь посылок', { need: 8, have: 0 }), a = m.goal('one', '…'), b = m.goal('two', '…'), slot: (typeof spots[number] | null)[] = [null, null]; m.goal('none', 'Не опоздайте ни разу', { optional: true, keep: true });
  m.say('luka', 'Антоша, лавка горит! Не пугайся, я про сроки. Восемь посылок, и каждая «ещё вчера». Отнесёшь все, прощу тебе разбитую витрину.', s); m.say('anton', 'Дядя, витрину разбил ветер.'); m.say('luka', 'Ветер по имени Антон. Две посылки сразу, решай сам, кому нести первым. На дорогах шалят, так что возьми ребят с пристани.');
  return {
    update() {
      const t = w.time; if (m.downed('Посыльный пал, посылки растащили. Пускайте вперёд копейщиков.')) return;
      [a, b].forEach((q, j) => {
        let p = slot[j]; if (!p) { const id = order.shift(); if (id === undefined) { if (q.state === 'open') m.done(q.id); return; } p = slot[j] = spots[id]; p.state = 'on'; const h = m.lead() ?? s; p.till = t + 95 + D(h, p) * 1.5; m.scout(p.x, p.z, 5); q.text = `${p.name}: ${side(m, p)}`; if (id !== 0 && id !== 1) m.say('luka', `Новая посылка! ${p.name}. Сторона: ${side(m, p)}.`, p); }
        q.left = Math.max(0, p.till - t);
        if (m.heroNear(p, 6) && !m.danger(p, 7)) { p.state = 'done'; given++; m.give({ gold: 60 }); m.say('elder', `${p.name}: «${p.thanks}»`, p); slot[j] = null; m.count('box', given); }
        else if (t >= p.till) { p.state = 'late'; late++; m.fail('none'); m.say('luka', `${p.name} не дождался и закурил солому. Ох, Антоша.`, p); slot[j] = null; g.need = 8 - late; }
      });
      if (late > 2) { m.lose('Три посылки не дошли, и дядя Лука закрыл лавку. Сначала несите ту, у которой меньше времени.'); return; }
      if (given >= 3 && !hired) { hired = true; m.ask({ who: 'luka', title: 'Подмога на чаевые', text: 'Чаевых накопилось на небольшую артель. «Бери кого хочешь, Антоша. Только не циркачей. Хотя циркачи дешевле».', options: [{ label: 'Четверо грузчиков в латах', note: 'Крепкие мечники: хорошо держат удар на дороге.' }, { label: 'Шестеро стрелков с пристани', note: 'Лучники: бьют издалека, но не любят, когда их догоняют.' }, { label: 'Трое ямщиков', note: 'Всадники: успеют раньше всех.' }] }); return; }
      if (t >= next && !last) { next = t + 150; const h = m.lead(); i++; if (h) { const at = m.ambush(h); m.raid(rogues(m, [...many('bandit', (2 + i * 0.6) * k), ...many('cavalry', i * 0.3 * k)], at), undefined, { x: h.x, z: h.z }); if (i === 1) m.say('anton', 'Какие люди! И все ко мне. И все с дубинами.', h); } }
      if (given + late === 8 && !last) { last = true; const p = m.rel(0.8, 0), h = m.lead() ?? s; thief = m.boss('cavalry', 'Гришка Перехват', 'Держит в страхе всю дорогу и очень хочет попробовать вишнёвый табак.', p.x, p.z, 620, 20); m.raid([thief, ...rogues(m, [...many('bandit', 5 * k), ...many('archer', 3 * k)], p)], undefined, { x: h.x, z: h.z }); m.done('box'); m.goal('thief', 'Отбейте выручку у Гришки Перехвата'); m.say('anton', 'Все посылки у хозяев, выручка у меня. И, кажется, об этом уже знают.', p); }
      if (thief?.dead) { m.done('thief'); m.win(); }
    },
    choose(n) { m.squad(0, n === 0 ? many('swordsman', 4) : n === 1 ? many('archer', 6) : many('cavalry', 3), m.lead()?.x ?? s.x, m.lead()?.z ?? s.z); me.res.gold = Math.max(0, me.res.gold - 100); w.recount(); },
    third: () => men.filter((u) => !u.dead).length >= 7,
  };
}

// ---------- 2. Двое из мешка ----------
function kittens(m: Mission): Script {
  const w = m.w; w.setClock({ weekday: 5, hour: 23, nights: true, hold: true }); const { k, s } = camp(m, [...many('spearman', 6), ...many('archer', 6)], { pets: false }), shop = { x: s.x, z: s.z }; m.put('house', 0, s.x - 5, s.z - 4); m.put('bonfire', 0, s.x + 3, s.z + 3);
  const P = [m.rel(0.5, -0.4), m.rel(0.5, 0.45), m.rel(0.95, -0.6), m.rel(1, 0.05), m.rel(0.95, 0.65), m.rel(1.4, -0.4), m.rel(1.45, 0.35), m.rel(1.8, 0)], what = ['Пустая бочка', 'Дырявый сарай', 'Старый колодец', 'Перевёрнутая лодка', 'Стог сена', 'Заброшенная баня', 'Кривая голубятня', 'Телега старьёвщика'];
  const holes = P.map((p, i) => ({ ...p, i, name: what[i], b: m.landmark('house', { x: p.x + 3, z: p.z - 1 }, what[i], 'Под ней темно, сухо и кто-то шуршит.'), us: rogues(m, [...many('bandit', (1.5 + i * 0.45) * k), ...many('archer', i * 0.4 * k)], { x: p.x - 3, z: p.z + 3 }, 'Подручный старьёвщика') })); for (const q of holes) m.scout(q.x, q.z, 4);
  const cat = (name: string, way: number[]) => { const p = holes[way[0]], [u] = m.squad(NEUTRAL, ['blackcat'], p.x, p.z); u.def = { ...u.def, name, desc: 'Размером с варежку. Шипит как чайник.', speed: 5 }; u.hp = u.maxHp = 9999; return { u, name, way, at: 0, home: false, told: false }; }, cats = [cat('Уголёк', [0, 2, 3, 5, 7]), cat('Сажа', [1, 4, 3, 6, 2])];
  const milk = [m.rel(0.75, -0.1), m.rel(1.2, 0.2), m.rel(1.2, -0.15)].map((p, i) => ({ ...p, i, left: 8, b: m.landmark('column', p, 'Крынка с молоком', 'Кто-то выставил на ночь. С крынкой котята подпустят ближе.') })); let jugs = 0, next = 250, i = 0, boss: Unit | null = null, end = false;
  m.goal('cats', 'Поймайте двух котят', { need: 2, have: 0 }); m.goal('milk', 'Найдите три крынки молока: с ними котята убегают меньше', { optional: true, need: 3, have: 0 });
  m.say('anton', 'Суббота, полночь. Из мешка старьёвщика кто-то сказал «мяу». Дважды и на разные голоса. А потом мешок порвался.', s); m.say('luka', 'Кот в табачной лавке к прибыли. Два кота к двум прибылям. Лови, Антоша!'); m.say('anton', 'Один шмыгнул в бочку, другой в сарай. Подойду тихо, скажу «кис-кис». Что может пойти не так?', holes[0]);
  return {
    update() {
      const t = w.time; if (m.downed('Антон пал, а котята остались в темноте одни. Держитесь вместе и не гонитесь за двумя сразу.')) return;
      for (const q of milk) if (work(m, q, 5)) { jugs++; m.count('milk', jugs); if (q.b) w.removeBuilding(q.b); m.say('anton', ['Крынка. Тёплая. Кому-то завтра не хватит на кашу. Оставлю монету.', 'Вторая. Если котята не придут, выпью сам.', 'Третья! Теперь я самый желанный человек в округе.'][jugs - 1], q); for (const c of cats) if (!c.home && c.at < c.way.length - 1 && jugs >= 2) c.way = c.way.slice(0, Math.max(c.at + 2, c.way.length - 1)); }
      for (const c of cats) {
        if (c.home) continue; const p = holes[c.way[c.at]]; if (D(c.u, p) > 3) { if (!c.u.order) w.orderMove([c.u], p.x, p.z); continue; } if (!m.heroNear(p, 5) || m.danger(p, 8)) continue;
        if (c.at < c.way.length - 1) { c.at++; const q = holes[c.way[c.at]]; w.orderMove([c.u], q.x, q.z); m.scout(q.x, q.z, 5); m.say('anton', c.at === 1 ? `${c.name} шипит, царапается и бежит. Характер есть. Сторона: ${side(m, q)}, ${q.name.toLowerCase()}.` : `Почти! Держал за хвост. ${c.name} теперь там: ${q.name.toLowerCase()}, ${side(m, q)}.`, q); if (c.at === 2) { m.squad(0, many(c === cats[0] ? 'archer' : 'spearman', 3), p.x, p.z + 2); w.recount(); m.say('elder', 'Ночные сторожа. Говорят, скучно, и просятся ловить котов.', p); } }
        else { c.home = true; w.leave(c.u); const [u] = m.squad(0, ['blackcat'], p.x, p.z); if (u) u.def = { ...u.def, name: c.name }; w.recount(); m.say('anton', c === cats[0] ? 'Чёрный как уголёк и такой же тёплый. Всё, Уголёк, ты дома. Дом у меня в рукаве.' : 'А ты вся в саже. Значит, Сажа. Не спорь, я старше.', p); m.count('cats', cats.filter((q) => q.home).length); }
      }
      if (!end && cats.every((c) => c.home)) { end = true; const p = m.rel(0.6, 0), h = m.lead() ?? s; boss = m.boss('swordsman', 'Старьёвщик Хмарь', 'Продаёт шапки. Лучше не спрашивать, из чего.', p.x, p.z, 850, 22); m.raid([boss, ...rogues(m, [...many('bandit', 5 * k), ...many('archer', 4 * k)], p, 'Подручный старьёвщика')], undefined, { x: h.x, z: h.z }); m.goal('home', 'Донесите котят до лавки'); m.goal('rag', 'Прогоните старьёвщика Хмаря'); m.say('anton', 'Хозяин мешка. Сударь, коты не продаются. Они даже не покупаются.', p); }
      if (boss?.dead) m.done('rag'); if (end && boss?.dead && m.heroNear(shop, 9)) { m.done('home'); m.win(); return; }
      if (t >= next && !end) { next = t + 150; i++; const h = m.lead(); if (h) m.raid(i % 2 ? rogues(m, many('bandit', (2 + i * 0.6) * k), m.ambush(h), 'Подручный старьёвщика') : beasts(m, many('wolf', (2 + i * 0.4) * k), m.ambush(h)), undefined, { x: h.x, z: h.z }); if (i === 1) m.say('elder', 'По следу идут люди с мешками. Пустыми.'); }
    },
    third: () => w.time <= 20 * 60,
  };
}

// ---------- 3а. Бродячий театр ----------
function theatre(m: Mission): Script {
  const { w, k, me, men, s } = camp(m, [...many('spearman', 6), ...many('archer', 6), ...many('swordsman', 2)], { gold: 60 }), vans = new Set(m.squad(0, many('cart', 3), s.x + 4, s.z + 3)); [...vans].forEach((u, i) => (u.def = { ...u.def, name: ['Фургон с декорациями', 'Фургон с костюмами', 'Фургон с актёрами'][i], speed: 1.9, desc: 'Без него представления не будет. Ведите его вместе с отрядом.' })); w.recount();
  const names = ['Кривой Рог', 'Малые Пески', 'Солёный Ключ', 'Верблюжий Брод', 'Большой Базар'], towns = [m.rel(0.5, 0.15), m.rel(0.85, -0.45), m.rel(1.1, 0.4), m.rel(1.5, -0.25), m.rel(1.9, 0)].map((p, i) => { m.hamlet(p, i === 4 ? 4 : 2); m.scout(p.x, p.z, 6); return { ...p, i, name: names[i], left: 40 + i * 8, on: false, boo: false }; });
  let n = 0, lost = 0, sharp = false, hunt = 130, i = 0; const main = m.goal('show', 'Дайте представление в пяти городках', { need: 5, have: 0 }); m.goal('vans', 'Сберегите все три фургона', { optional: true, keep: true });
  m.say('anton', 'Дядя сказал: «Иди в люди». Я нашёл самых интересных. Они едят огонь, спорят о Сократе и должны всем кузнецам юга.', towns[0]); m.say('elder', 'Поставьте фургоны и Антона на площади, и начнём. Главное, чтобы зрители не дошли до сцены с дубинами.', towns[0]);
  return {
    update() {
      const t = w.time; if (m.downed('Главный актёр пал в первом акте. Держите Антона за копейщиками.')) return;
      for (const u of [...vans]) if (u.dead) { vans.delete(u); lost++; m.fail('vans'); m.say('anton', 'Наш фургон! Там были все парики!', u); } if (lost > 1) { m.lose('Без фургонов нет и театра. Ставьте их за спину отряду и не отпускайте вперёд.'); return; }
      const p = towns[n]; if (p) {
        const ready = m.heroNear(p, 8) && [...vans].every((u) => D(u, p) < 11); if (ready && !p.on) { p.on = true; m.say('anton', ['Почтенная публика! «Король, который проспал». Комедия в одном похищении.', 'Сегодня без похищения: реквизит съел верблюд.', 'Третий городок. Уже подпевают. Не в ноты, но от души.', 'Здесь смеются только глазами. Зато какими!', 'Большой Базар. Тысяча человек. Коты, не подведите, ваш выход во втором акте.'][n], p); }
        if (ready && !m.danger(p, 9)) { p.left -= 0.5; main.left = Math.max(0, p.left); if (!p.boo && p.left < 28 + n * 4) { p.boo = true; const at = m.ambush(p); m.raid(rogues(m, [...many('bandit', (3 + n) * k), ...many('archer', (1 + n * 0.6) * k), ...many('swordsman', (sharp ? 1 + n * 0.5 : n * 0.3) * k)], at, sharp ? 'Стражник барона' : 'Свистун'), undefined, p); m.say('elder', sharp ? 'Стража! Им велели закрыть представление.' : 'Свистуны с задних рядов лезут на сцену!', p); } if (p.left <= 0) { n++; main.left = undefined; m.count('show', n); const pay = sharp ? 160 : 100; m.give({ gold: pay }); if (n < 5) m.squad(0, n % 2 ? many('archer', 3) : many('spearman', 3), p.x, p.z + 3); w.recount(); w.events.push({ t: 'loot', x: p.x, z: p.z, owner: 0, text: `Шляпа полна: +${pay} золота` }); if (n === 5) { m.win(); return; } m.say('elder', `Аплодисменты! Дальше ${towns[n].name}, ${side(m, towns[n])}.`, towns[n]); if (n === 2) { m.ask({ who: 'anton', title: 'Новая пьеса', text: 'Директор труппы принёс рукопись: «Барон, который боялся субботы». Смешно до слёз, и имя барона угадает даже верблюд. «Ставим? Нас запомнят. Возможно, в тюремной книге».', options: [{ label: 'Ставим сатиру', note: 'В шляпе будет больше золота, и народ её запомнит. Но барон Понедельник пришлёт стражу.' }, { label: 'Лучше про любовь', note: 'Барон спит спокойно, на представлениях тише, а трое влюблённых мечников поедут с вами.' }] }); return; } } }
      }
      const one = [...vans][0]; if (t >= hunt && one && !p?.on) { hunt = t + 120; i++; m.strike([...many('bandit', (2 + i * 0.5) * k), ...many('cavalry', (i > 2 ? 1.5 : 0) * k)], { x: one.x, z: one.z }, i === 1 ? 'Разбойники! Им нужны фургоны, а не билеты.' : undefined, 'elder'); } else if (t >= hunt) hunt = t + 40;
    },
    choose(q) { m.flags.satire = sharp = q === 0; if (q) { const h = m.lead() ?? s; m.squad(0, many('swordsman', 3), h.x, h.z); w.recount(); } void me; },
    third: () => men.filter((u) => !u.dead).length >= 9,
  };
}

// ---------- 3б. Писарь барона ----------
function quota(m: Mission): Script {
  const { w, c, k, me } = city(m, { workers: 15, houses: 4, army: [...many('spearman', 6), ...many('archer', 5)], res: { wood: 300, food: 350, stone: 150, gold: 100 }, age: 2 });
  const RU: Record<Res, string> = { wood: 'дерева', food: 'еды', stone: 'камня', gold: 'золота' }, plan: Partial<Record<Res, number>>[] = [{ wood: 200 }, { food: 250, wood: 150 }, { wood: 250, stone: 100 }, { food: 300, gold: 100 }, { gold: 180, wood: 250 }, { food: 350, stone: 180 }, { gold: 260, food: 300 }, { wood: 400, gold: 260 }], text = (n: number) => `Отчёт ${n + 1}: ${(Object.keys(plan[n]) as Res[]).map((r) => `${plan[n][r]} ${RU[r]}`).join(' и ')}`, SPAN = 115;
  let n = 0, till = 150, blame = 0, asked = false, raid = 190, i = 0, extra = 0; m.goal('plan', 'Сдайте восемь отчётов барону', { need: 8, have: 0 }); const g = m.goal('now', text(0), { left: till }), b = m.goal('blame', 'Выговоров', { rival: true, need: 3, have: 0 }); m.goal('clean', 'Ни одного выговора', { optional: true, keep: true });
  m.say('monday', 'Антон? Мы же вместе в школе учились! Ты списывал. Я помню. Теперь ты мой писарь. Восемь отчётов, без опозданий и без улыбок.', c); m.say('anton', 'Паша Понедельник. Вырос, а нос такой же недовольный. Ладно, полгода потерплю. Дяде нужно вылечить спину.'); m.say('elder', 'Отчёт забирают сами, как выйдет время. Главное, чтобы нужное лежало в замке. Не тратьте всё подряд!');
  return {
    update() {
      const t = w.time; if (n < 8) { g.left = Math.max(0, till - t); if (t >= till) {
        const p = plan[n], ok = (Object.keys(p) as Res[]).every((r) => me.res[r] >= p[r]! + (extra && r === 'food' ? 0 : 0)); for (const r of Object.keys(p) as Res[]) me.res[r] = Math.max(0, me.res[r] - p[r]!); n++; till = t + SPAN + (k < 0.9 ? 25 : 0);
        if (!ok) { blame++; b.have = blame; m.fail('clean'); m.say('monday', ['Недостача! Первый выговор. Я записал его красным.', 'Второй выговор. Красные чернила кончаются, Антон.', 'Третий. Собирай вещи. Котов тоже.'][Math.min(2, blame - 1)], c); if (blame >= 3) { m.lose('Три выговора, и Антона уволили без жалованья. Перед концом срока держите нужное в замке и поставьте больше крестьян на добычу.'); return; } } else m.say(n % 3 === 0 ? 'anton' : 'monday', ['Сошлось. Подозрительно.', 'Принято. Не улыбайся.', 'Сошлось до последнего мешка. Я сам удивлён.', 'Принято. Почему в графе «погода» написано «прекрасная»?', 'Хм. Опять верно. Ты что-то замышляешь.', 'Шестой. Уголёк поставил на нём печать лапой, и её приняли.', 'Седьмой. Остался последний, самый жирный.', 'Всё?'][n - 1], c);
        if (m.count('plan', n)) { m.done('now'); m.win(); return; } g.text = text(n); if (n === 3 && !asked) { asked = true; m.ask({ who: 'clerk', title: 'Две книги', text: 'Младший писарь, тихий, с чернильными пальцами, задержался у стола. «В отчётах барона всё сходится. А в деревнях нечего есть. Если вести две книги, одну для барона, другую честную, разница уйдёт людям. Нас повесят. Но арифметика красивая».', options: [{ label: 'Вести две книги', note: 'Вы отдадите 150 еды сейчас. Люди придут помогать: шесть крестьян и четыре лучника.' }, { label: 'Не рисковать', note: 'Барон доволен и даст к сроку следующего отчёта лишнюю минуту. А тихий писарь вздохнёт.' }] }); return; } }
      }
      if (t >= raid) { raid = t + 140; i++; const q = Math.min(10, 3 + i); m.raid(rogues(m, [...many('bandit', q * 0.5 * k), ...many('spearman', q * 0.35 * k), ...many('archer', q * 0.3 * k)], m.ambush(c), 'Налётчик')); if (i === 1) m.say('elder', 'Налётчики! Им тоже нужен отчёт, и тоже мешками.', c); }
    },
    choose(q) { m.flags.ledger = q === 0; if (!q) { me.res.food = Math.max(0, me.res.food - 150); extra = 1; m.squad(0, [...many('worker', 6), ...many('archer', 4)], c.x + 2, c.z + 5); w.recount(); m.say('clerk', 'Меня зовут Вторник. Никто раньше не спрашивал. Вы, впрочем, тоже не спросили, но я решил сказать.', c); } else till += 60; },
    third: () => { const h = w.castle(0); return !!h && h.hp >= h.maxHp * 0.85; },
  };
}

// ---------- 4. Турнир лентяев ----------
function cup(m: Mission): Script {
  const { w, k, s, men } = camp(m, [...many('spearman', 6), ...many('archer', 5), ...many('swordsman', 2)]), ring = m.rel(0.55); m.landmark('fountain', ring, 'Арена', 'Здесь дерутся, мирятся и едят пироги.'); m.scout(ring.x, ring.z, 14); const doors = [m.rel(1.05, -0.45), m.rel(1.15, 0), m.rel(1.05, 0.45)];
  const rounds: { name: string; say: string; who: UnitId[] }[] = [
    { name: 'Копейщики с ярмарки', say: 'Первый выход! Копейщики с ярмарки. Копья взяли, храбрость забыли в телеге.', who: many('spearman', 7 * k) }, { name: 'Стрелки барона', say: 'Второй! Стрелки барона. Мечниками их, пока они поправляют шляпы.', who: many('archer', 8 * k) },
    { name: 'Дрессировщик и его друзья', say: 'Третий! Господин дрессировщик и его друзья. Друзья не ужинали.', who: [...many('wolf', 6 * k), ...many('bear', 1.6 * k)] }, { name: 'Железный ряд', say: 'Четвёртый! Железный ряд. Двигаются медленно, бьют больно, спят в доспехах.', who: many('swordsman', 7 * k) },
    { name: 'Конная артель', say: 'Пятый! Всадники. Копья вперёд, господа, и не бегать!', who: [...many('cavalry', 5 * k), ...many('horsearcher', 2 * k)] }, { name: 'Лесная братия', say: 'Шестой! Лесная братия на кабанах. Точнее, сами кабаны. Братия опаздывает.', who: [...many('boar', 5 * k), ...many('bandit', 6 * k)] },
    { name: 'Ночные охотники', say: 'Седьмой! Ночные охотники с волками. Факелы не гасить, детей не выпускать.', who: [...many('archer', 6 * k), ...many('wolf', 5 * k), ...many('spearman', 2 * k)] }, { name: 'Сборная всего юга', say: 'Восьмой! Сборная юга, прошлогодние победители. Очень обиделись, что их позвали на афишу мелким шрифтом.', who: [...many('spearman', 4 * k), ...many('swordsman', 4 * k), ...many('archer', 5 * k)] },
    { name: 'Чемпион барона', say: 'Последний! Чемпион самого барона Понедельника. Прошу тишины. И носилки.', who: [...many('swordsman', 3 * k), ...many('cavalry', 2 * k), ...many('archer', 3 * k)] }];
  let r = 0, foes: Unit[] = [], begin = 0, open = false, idle = 0; const g = m.goal('cup', 'Выиграйте девять поединков', { need: 9, have: 0 }); m.goal('go', 'Приведите Антона на арену'); m.goal('fast', 'Выиграйте каждый поединок быстрее чем за две с половиной минуты', { optional: true, keep: true });
  m.say('anton', 'Условия такие. Выиграю турнир, и суббота становится выходным во всём краю. Проиграю, работаю у Понедельника до старости. Без обеда.', ring); m.say('monday', 'Подписано! Девять поединков подряд. Ты и одного стула подряд не починил.'); m.say('luka', 'Между поединками отдыхай, Антоша, и набирай новых ребят. Выбирай под следующего соперника!', ring);
  const hall = [{ label: 'Четыре копейщика', note: 'Против конницы и зверей.', l: many('spearman', 5) }, { label: 'Три мечника', note: 'Против копейщиков, стрелков и всех, кто стоит в ряд.', l: many('swordsman', 3) }, { label: 'Пять лучников', note: 'Против медленных и тяжёлых.', l: many('archer', 5) }]; hall[0].label = 'Пять копейщиков';
  return {
    update() {
      const t = w.time; if (m.downed('Антон пал на арене, и судья засчитал поражение. Держите его за спинами бойцов.')) return;
      if (!m.isDone('go')) { if (m.heroNear(ring, 9)) { m.done('go'); open = true; begin = t + 8; } return; }
      if (foes.length) { if (m.standing(foes)) { if (t - begin > 150) m.fail('fast'); return; } foes = []; r++; m.count('cup', r); if (r === 9) { m.win(); return; } for (const u of m.units(() => true)) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.45); idle = 0; m.ask({ who: 'luka', title: `Победа! Дальше: ${rounds[r].name.toLowerCase()}`, text: ['«Стрелки у барона меткие, но хлипкие. Их бы догнать».', '«Следующие с хвостами. Зверь боится копья, это и я знаю».', '«Железные. Близко не подпускай, расстреливай на ходу».', '«Верхом поедут. Ох, не люблю лошадей. Поставь копья».', '«Кабаны! Нас ими в детстве пугали. Копья и ещё раз копья».', '«Охотники с волками. Стрелков у них много, держи удар и беги к ним».', '«Сборная. У них есть всё. Возьми то, чего у тебя мало».', '«Чемпион. Про него говорят шёпотом. Бери самых крепких».'][r - 1], options: hall.map((h) => ({ label: h.label, note: h.note })) }); return; }
      if (open && t >= begin) { const q = rounds[r], at = doors[r % 3]; foes = rogues(m, q.who.length ? q.who : ['spearman'], at, q.name); if (r === 8) foes.push(m.boss('cavalry', 'Сэр Четверг', 'Чемпион барона. Выиграл сорок турниров и ни разу не был на празднике.', at.x, at.z, 950, 26)); m.raid(foes, undefined, ring); m.say('elder', q.say, at); begin = t; g.text = `Поединок ${r + 1}: ${q.name.toLowerCase()}`; }
      void idle;
    },
    choose(n) { m.squad(0, hall[n].l, ring.x, ring.z + 4); w.recount(); begin = w.time + 18; void s; },
    third: () => men.filter((u) => !u.dead).length >= 6,
  };
}

const A1 = 'Глава I. Табачная лавка', A2 = 'Глава II. Человек свободной профессии';
export const ANTON_YOUTH: MissionDef[] = [
  { id: 'a-parcels', n: 1, act: A1, title: 'Срочная доставка', place: 'Озёрный край, лето. Антону семнадцать', map: 'lakes', seed: 13, wide: true, opponents: 0, minutes: 15, from: 'luka', hero: 'anton', at: [40, 28], camp: true, allow: HUNT, script: trek(parcels, 4),
    letter: ['Антоша, просыпайся, полдень. Лавке нужен посыльный с красивым лицом и быстрыми ногами.', 'Лицо у тебя есть. Ноги проверим сегодня. Восемь посылок. Дядя Лука.'],
    goals: ['Доставьте восемь посылок в срок', 'Отбейте выручку у Гришки Перехвата'], bonus: 'Не опоздать ни разу', third: 'Сберечь семь спутников',
    win: 'Дядя Лука пересчитал выручку дважды и молча протянул Антону старую вишнёвую трубку. «Курить не умеешь, так хоть держи красиво». Антон держал красиво.' },
  { id: 'a-kittens', n: 2, act: A1, title: 'Двое из мешка', place: 'Каменный Брод, субботняя ночь. Антону девятнадцать', map: 'valley', seed: 14, wide: true, opponents: 0, minutes: 17, from: 'anton', hero: 'anton', at: [14, 36], after: ['a-parcels'], camp: true, allow: HUNT, script: trek(kittens, 5),
    letter: ['Ночью мимо лавки шёл старьёвщик с мешком, и мешок мяукал. Я спросил, почём шапки. Он сказал.', 'Я не драчун. Но мешок как-то сам порвался. Теперь ищу двоих. Чёрные, размером с варежку.'],
    goals: ['Поймайте двух котят', 'Прогоните старьёвщика и вернитесь в лавку'], bonus: 'Найти три крынки молока', third: 'Победить за 20 минут',
    win: 'К утру Уголёк спал в шляпе, а Сажа в сапоге. «Суббота, сказал Антон, лучший день недели. По субботам находят своих». Через год дядя слёг, и жить пришлось своим умом.' },
  { id: 'a-theatre', n: 3, act: A2, title: 'Бродячий театр', place: 'Золотые пески, весна. Антону двадцать два', map: 'dunes', seed: 11, wide: true, opponents: 0, minutes: 22, from: 'anton', hero: 'anton', at: [73, 54], after: ['a-kittens'], twin: 'a-quota', road: 'Сбежать с театром', camp: true, allow: HUNT, script: trek(theatre, 4),
    letter: ['Встретил театр. Три фургона, семь актёров и ни одного сапога без дырки. Я играю короля, потому что красивый.', 'Коты играют самих себя и переигрывают всех. Едем на юг, пять городков.'],
    goals: ['Дайте представление в пяти городках', 'Берегите фургоны'], bonus: 'Сберечь все три фургона', third: 'Сберечь девять спутников',
    win: 'На последнем поклоне Большой Базар кидал финики и монеты. Из первого ряда поднялся серый господин с записной книжкой: «Паша Понедельник. Мы вместе учились. Предлагаю пари».' },
  { id: 'a-quota', n: 3, act: A2, title: 'Писарь барона', place: 'Каменный Брод, весна. Антону двадцать два', map: 'valley', seed: 15, opponents: 0, minutes: 17, from: 'monday', hero: 'anton', at: [30, 28], after: ['a-kittens'], twin: 'a-theatre', road: 'Служить у Понедельника', allow: SANDS, script: quota,
    letter: ['Вакансия: писарь. Рабочий день с понедельника по понедельник. Смеяться нельзя, дышать в меру.', 'Жалованье хорошее. Кандидат с котами рассмотрен в виде исключения. П. Понедельник.'],
    goals: ['Сдайте восемь отчётов в срок', 'Отбивайте налётчиков'], bonus: 'Обойтись без выговоров', third: 'Сохранить замок почти целым (85%)',
    win: 'Восьмой отчёт сошёлся, и дяде хватило на лекаря. В субботу Антон положил перо. «Завтра выходной», сказал он. «Выходных нет», сказал барон. «Тогда пари», сказал Антон.' },
  { id: 'a-cup', n: 4, act: A2, title: 'Турнир лентяев', place: 'Предгорья, лето. Антону двадцать пять', map: 'passes', seed: 14, opponents: 0, minutes: 14, from: 'luka', hero: 'anton', at: [64, 24], after: ['a-theatre', 'a-quota'], camp: true, allow: HUNT, script: cup,
    letter: ['Антоша, ты поспорил с Понедельником? На субботу? Перед всем народом? Я тобой горжусь и боюсь.', 'Девять поединков подряд. Пирогов я напёк, артель собрал. Не опаздывай. Хотя бы раз.'],
    goals: ['Выиграйте девять поединков подряд', 'Набирайте бойцов под следующего соперника'], bonus: 'Ни одного поединка дольше двух с половиной минут', third: 'Сберечь шесть бойцов из первого состава',
    win: 'Барон подписал: суббота выходной, на вечные времена. Перо сломалось. Антон зажил как мечтал: лавка, трубка, коты. Но вечные времена у Понедельника оказались короче, чем думали.' },
];
