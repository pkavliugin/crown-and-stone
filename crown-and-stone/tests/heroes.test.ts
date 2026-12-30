import { describe, expect, it } from 'vitest';
import { CHAMPS, CHAMP_IDS, ChampId, ChampState, HERO, LEVEL_XP, SkillId, addXp, canLearn, learnSkill, levelOf, newChamp, pointsOf, readChamp } from '../src/sim/heroes';
import { DAY, MONTH } from '../src/sim/calendar';
import { BUILDINGS } from '../src/sim/defs';
import { DT, World } from '../src/sim/world';

const make = (id: ChampId, skills: SkillId[] = [], xp = 0) => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy', champ: { id, xp, bonus: 9, skills } }); w.players[1].ai = null; for (const u of w.units.filter((q) => q.owner > 3)) w.kill(u); const p = w.players[0]; p.res = { wood: 9999, food: 9999, stone: 9999, gold: 9999 }; return w; };
const run = (w: World, s: number) => { for (let i = 0; i < s / DT; i++) w.tick(); };
const hero = (w: World) => w.units.find((u) => u.def.champ)!;
/** Прожить дни до нужного дня недели. */
const to = (w: World, day: number) => { for (let i = 0; i < 8 && (!i || w.weekday !== day); i++) { if (w.weekday === day) return; w.time += DAY; w.tick(); } };

describe('опыт и навыки', () => {
  it('у каждого героя три ветки по три навыка, и ни один не повторяется', () => { const all = CHAMP_IDS.flatMap((c) => CHAMPS[c].branches.flatMap((b) => b.skills.map((q) => q.id))); expect(all).toHaveLength(36); expect(new Set(all).size).toBe(36); });
  it('уровень даёт очко, ветка учится по порядку', () => {
    const s = newChamp('vlada'); expect([levelOf(s), pointsOf(s), canLearn(s, 'herbs')]).toEqual([1, 0, false]); expect(addXp(s, LEVEL_XP[2])).toBe(2); expect(pointsOf(s)).toBe(2);
    expect(learnSkill(s, 'hope')).toBe(false); expect(learnSkill(s, 'herbs')).toBe(true); expect(learnSkill(s, 'hope')).toBe(true); expect(learnSkill(s, 'fame')).toBe(false); expect(canLearn(s, 'friday')).toBe(false);
  });
  it('из браузера не прочитать лишнего', () => {
    expect(readChamp('anton', null)).toEqual(newChamp('anton')); expect(readChamp('anton', { xp: 'x', skills: ['bath'] })).toEqual(newChamp('anton'));
    const s: ChampState = { id: 'anton', xp: 150, bonus: 1, skills: ['friday', 'charm', 'eyes'] }; expect(readChamp('anton', JSON.parse(JSON.stringify(s)))).toEqual(s); expect(readChamp('anton', { ...s, skills: ['friday', 'charm', 'bath', 'eyes', 'herbs'] }).skills).toEqual(['friday', 'charm', 'bath']);
  });
});
describe('герой в партии', () => {
  it('выходит у замка, растёт в бою, погибшего возвращают', () => {
    const w = make('andrey'), h = hero(w), c = w.castle(0)!; expect(h.type).toBe('andrey'); const hp = h.maxHp, atk = w.atkOf(h); w.gainXp(0, LEVEL_XP[1]); expect(h.maxHp).toBeGreaterThan(hp); expect(w.atkOf(h)).toBe(atk + 1);
    const xp = w.champ(0)!.xp; w.players[0].stats.killed = 0; const foe = w.addUnit('spearman', 1, h.x + 1, h.z); foe.hp = 5; run(w, 4); expect(w.players[0].stats.killed).toBe(1); expect(w.champ(0)!.xp).toBeGreaterThan(xp);
    w.kill(h); run(w, 1); expect(w.fallenAll(0)).toEqual(['andrey']); expect(w.train(c, 'andrey')).toBe(true); expect(w.train(c, 'andrey')).toBe(false); run(w, 41); expect(hero(w).maxHp).toBe(h.maxHp);
  });
  it('без героя всё как раньше, школы нет', () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); expect(w.locked(0, 'school')).toBe(true); expect(w.holiday(0)).toBe(1); expect(w.units.some((u) => u.def.champ)).toBe(false); });
  it('состояние, переданное в свободную игру, не портится: каждая партия с чистого листа', () => { const s = newChamp('vlada'), w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy', champ: s }); w.gainXp(0, 500); expect(s.xp).toBe(0); });
  it('четверо могут сражаться вместе, у каждого свои навыки', () => { const w = make('vlada', ['fame']), c = w.castle(0)!; w.addHero(0, { ...newChamp('anton'), bonus: 3, skills: ['friday'] }, c.x, c.z + 6); w.addHero(0, newChamp('andrey'), c.x, c.z + 6); w.addHero(0, newChamp('yaroslava'), c.x, c.z + 6); expect(w.addHero(0, newChamp('anton'), c.x, c.z)).toBeNull(); expect(w.units.filter((u) => u.def.champ)).toHaveLength(4); expect(w.knows(0, 'fame') && w.knows(0, 'friday')).toBe(true); });
});
describe('школа', () => {
  it('учит по очереди, ступень требует уровня школы', () => {
    const w = make('yaroslava'), c = w.castle(0)!; expect(w.locked(0, 'school')).toBe(false); w.players[0].built.add('house'); expect(w.whyNotBuild(0, 'school')).toBeNull(); const b = w.addBuilding('school', 0, c.cx + 8, c.cz, true);
    expect(w.teach(b, 'extra')).toBe(true); expect(w.whyNotLesson(b, 'dawn')).toContain('уже учится'); run(w, 21); expect(w.knows(0, 'extra')).toBe(true); expect(w.whyNotLesson(b, 'far')).toContain('уровня II'); w.raise(b); expect(w.whyNotLesson(b, 'far')).toBeNull(); expect(w.whyNotLesson(b, 'herbs')).toContain('другого героя');
  });
  it('без очков не учит, отмена возвращает плату', () => { const w = make('anton'), c = w.castle(0)!, b = w.addBuilding('school', 0, c.cx + 8, c.cz, true), s = w.champ(0)!; s.bonus = 1; const g = w.players[0].res.gold; w.teach(b, 'eyes'); expect(w.players[0].res.gold).toBeLessThan(g); w.cancel(b, 0); expect(w.players[0].res.gold).toBe(g); s.bonus = 0; expect(w.whyNotLesson(b, 'eyes')).toContain('очков'); });
});
describe('Влада', () => {
  it('лечит рядом и всех сразу', () => { const w = make('vlada'), h = hero(w), a = w.addUnit('swordsman', 0, h.x + 2, h.z), far = w.addUnit('swordsman', 0, h.x, h.z + 16); a.hp = far.hp = 20; run(w, 3); expect(a.hp).toBeGreaterThan(28); expect(far.hp).toBe(20); expect(w.skill(h)).toBeNull(); expect(a.hp).toBeGreaterThan(100); expect(far.hp).toBe(20); expect(w.skill(h)).toContain('Готово через'); });
  it('большое сердце лечит всё войско', () => { const w = make('vlada', ['herbs', 'hope', 'heart']), h = hero(w), far = w.addUnit('swordsman', 0, h.x, h.z + 16); far.hp = 20; expect(w.skill(h)).toBeNull(); expect(far.hp).toBe(100); });
  it('последняя надежда спасает один раз', () => { const w = make('vlada', ['herbs', 'hope']), h = hero(w), a = w.addUnit('spearman', 0, h.x + 1, h.z); run(w, 1); const foe = w.addUnit('bandit', 1, a.x + 0.8, a.z); foe.hp = foe.maxHp = 9999; a.hp = 1; for (let i = 0; i < 200 && !a.saved; i++) w.tick(); expect(a.saved && !a.dead).toBe(true); a.hp = 1; for (let i = 0; i < 400 && !a.dead; i++) { a.hp = Math.min(a.hp, 1); w.tick(); } expect(a.dead).toBe(true); });
  it('дар и слава поднимают настроение, дар раз в месяц', () => { const w = make('vlada', ['fame']), h = hero(w); w.recount(); const g = w.players[0].moodGoal; expect(g).toBe(50 + HERO.fame); expect(w.monthly(h)).toBeNull(); expect(w.players[0].moodGoal).toBe(g + HERO.gift); expect(w.monthly(h)).toContain('новом месяце'); w.time += MONTH; w.tick(); expect(w.whyNotMonth(h)).toBeNull(); });
  it('за ней идут люди', () => { const w = make('vlada', ['fame', 'bread', 'faith']); const n = () => w.units.filter((u) => u.owner === 0 && u.type === 'worker').length, was = n(); w.setClock({ day: 10, hour: 23.9 }); run(w, 2); expect(n()).toBe(was + 2); });
});
describe('Антон', () => {
  it('по субботам всё быстрее', () => { const w = make('anton'); to(w, 4); expect(w.holiday(0)).toBe(1); to(w, 5); expect(w.holiday(0)).toBeCloseTo(1.15); expect(w.holiday(1)).toBe(1); const v = make('anton', ['friday', 'charm', 'bath']); to(v, 4); expect(v.holiday(0)).toBeCloseTo(1.3); expect(v.unitCost(v.castle(0)!, 'worker').food).toBe(45); });
  it('объявляет субботу посреди недели', () => { const w = make('anton'), h = hero(w); to(w, 1); expect(w.monthly(h)).toBeNull(); expect(w.holiday(0)).toBeGreaterThan(1); to(w, 2); expect(w.holiday(0)).toBe(1); });
  it('в дыму враг промахивается', () => { const take = (smoke: boolean) => { const w = make('anton'), h = hero(w); h.hp = h.maxHp = 1e6; for (let i = 0; i < 4; i++) { const f = w.addUnit('swordsman', 1, h.x + 1, h.z + i * 0.5); f.hp = f.maxHp = 1e6; } run(w, 1); const was = h.hp; if (smoke) w.skill(h); run(w, 7); return was - h.hp; }; expect(take(true)).toBeLessThan(take(false) * 0.7); });
  it('семь жизней', () => { const w = make('anton', ['eyes', 'rings', 'lives']); w.kill(hero(w)); run(w, 10); expect(hero(w)).toBeUndefined(); run(w, 12); expect(hero(w)?.type).toBe('anton'); expect(w.players[0].res.gold).toBe(9999); });
});
describe('Андрей', () => {
  it('настраивает три здания в месяц', () => { const w = make('andrey'), c = w.castle(0)!, l = [0, 1, 2, 3].map((i) => w.addBuilding('barracks', 0, c.cx - 10 + i * 6, c.cz + 14, true)); expect(l.map((b) => w.tune(b)).filter((q) => q === null)).toHaveLength(3); expect(w.pace(l[0])).toBeCloseTo(1.5); expect(w.pace(l[3])).toBe(1); expect(w.tune(w.addBuilding('house', 0, c.cx + 10, c.cz, true))).toContain('незачем'); w.time += MONTH + 1; w.tick(); expect(w.pace(l[0])).toBe(1); expect(w.tune(l[3])).toBeNull(); });
  it('Торт сбивает врагов с толку, без пса не выйдет', () => { const w = make('andrey'), h = hero(w), f = w.addUnit('swordsman', 1, h.x + 3, h.z); expect(w.skill(h)).toBeNull(); expect(f.hp).toBe(f.maxHp - 30); expect(f.stun).toBeGreaterThan(w.time); w.setPets(0, false); h.ready = 0; expect(w.skill(h)).toContain('Торта нет'); });
  it('меткий глаз и починка', () => { const w = make('andrey', ['aim']), c = w.castle(0)!; expect(w.buildCost(0, 'barracks').wood).toBe(Math.round(BUILDINGS.barracks.cost.wood! * 0.9)); c.hp = 1000; run(w, 5); expect(c.hp).toBeGreaterThan(1050); });
});
describe('Ярослава', () => {
  it('карты открывают место под туманом', () => {
    const w = make('yaroslava'), h = hero(w); w.tick(); expect(w.monthly(h)).toBeNull(); const l = w.cards!; expect(l).toHaveLength(3); for (const q of l) expect(w.isExplored(q.x, q.z)).toBe(false); w.draw(1); expect(w.cards).toBeNull(); expect(w.isVisible(l[1].x, l[1].z)).toBe(true); expect(w.isExplored(l[0].x, l[0].z)).toBe(false); run(w, 25); expect(w.isVisible(l[1].x, l[1].z)).toBe(false); expect(w.isExplored(l[1].x, l[1].z)).toBe(true); expect(w.monthly(h)).toContain('новом месяце');
  });
  it('лишняя и счастливая карты', () => { const w = make('yaroslava', ['extra', 'far', 'luck']), h = hero(w); w.monthly(h); w.draw(0); expect(w.players[0].res.gold).toBe(9999 + 150); expect(w.monthly(h)).toBeNull(); w.draw(0); expect(w.monthly(h)).not.toBeNull(); });
  it('карта навыков называет ровно то, чего не хватает для урока', () => {
    for (const lvl of [0, 1, 2, 3]) for (const rich of [true, false]) for (const bonus of [0, 9]) for (const skills of [[], ['herbs'], ['herbs', 'hope']] as SkillId[][]) {
      const w = make('vlada', [...skills]), s = w.champ(0)!, c = w.castle(0)!; s.bonus = bonus; if (!rich) w.players[0].res = { wood: 0, food: 0, stone: 0, gold: 0 };
      const b = lvl ? w.addBuilding('school', 0, c.cx + 8, c.cz + 2, true) : undefined; if (b) b.lvl = lvl;
      for (const br of CHAMPS.vlada.branches) for (const q of br.skills) { const l = w.lessonNeeds(0, q.id); if (s.skills.includes(q.id)) expect(l).toEqual([]); else expect(l.every((n) => n.ok), `${q.id} ${lvl} ${rich} ${bonus}`).toBe(!!b && !w.whyNotLesson(b, q.id)); }
    }
    const w = make('vlada', []), c = w.castle(0)!, b = w.addBuilding('school', 0, c.cx + 8, c.cz + 2, true); expect(w.teach(b, 'herbs')).toBe(true); expect(w.lessonNeeds(0, 'fame').filter((n) => !n.ok).map((n) => n.short)).toEqual(['Идёт другой урок']);
  });
  it('«Ясный свет» освещает всё вокруг Ярославы только ночью', () => {
    const lit = (skills: SkillId[], hour: number) => { const w = make('yaroslava', skills), h = hero(w); w.setClock({ hour, hold: true, nights: true }); run(w, 1); return w.lamps.some((l) => l.at === h && l.r === HERO.shine); };
    expect(lit(['dawn'], 0)).toBe(true); expect(lit([], 0)).toBe(false); expect(lit(['dawn'], 12)).toBe(false);
  });
  it('вспышка и солнечный круг', () => { const w = make('yaroslava', ['dawn', 'noon', 'sunny']), h = hero(w), a = w.addUnit('spearman', 0, h.x + 1, h.z), f = w.addUnit('swordsman', 1, h.x + 6, h.z); expect(w.skill(h)).toBeNull(); expect(f.hp).toBeLessThanOrEqual(f.maxHp - 80); run(w, 0.6); expect(w.atkOf(a)).toBe(12); });
});
