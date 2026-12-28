import { describe, expect, it } from 'vitest';
import type { TechId, UnitId } from '../src/sim/defs';
import { World } from '../src/sim/world';

const run = (w: World, sec: number) => { for (let i = 0; i < sec * 20 && !w.over; i++) { w.tick(); w.events.length = 0; } };
/** Мир без вражеских бойцов, замки не стреляют: видно, что делают сами крестьяне. */
const make = () => { const w = new World({ map: 'valley', seed: 5, opponents: 1, difficulty: 'easy' }); w.players[1].ai = null; w.reveal = true; w.players[0].age = 3; for (const u of w.units.filter((q) => q.owner !== 0)) w.leave(u); for (const b of w.buildings) b.def = { ...b.def, atk: 0 }; return w; };
const men = (w: World) => w.units.filter((u) => u.owner === 0 && u.type === 'worker');
const learn = (w: World, ...t: TechId[]) => t.forEach((k) => w.learn(w.players[0], k));
const foe = (w: World, x: number, z: number, t: UnitId = 'spearman') => { const s = w.nearestFree(x, z, 1)!; return w.addUnit(t, 1, s.x, s.z); };
const dummy = (w: World, x: number, z: number) => { const f = foe(w, x, z); f.def = { ...f.def, atk: 0, speed: 0, armor: 0 }; f.hp = f.maxHp = 1e5; return f; };
/** Поединок вдали от замка. @returns победил ли ополченец. */
const duel = (type: UnitId, ...t: TechId[]) => { const w = make(); learn(w, ...t); const s = w.nearestFree(w.n / 2, w.n / 2, 0)!, u = w.addUnit('worker', 0, s.x, s.z); w.arm([u]); const f = foe(w, s.x + 2, s.z, type); w.give(f, { t: 'attack', id: u.id }); run(w, 60); expect(u.dead).not.toBe(f.dead); return f.dead; };

describe('ополчение', () => {
  it('крестьянин слабее копейщика, пока его не обучат', () => { expect(duel('spearman')).toBe(false); expect(duel('spearman', 'militia1')).toBe(false); expect(duel('swordsman', 'militia1', 'militia2')).toBe(false); expect(duel('spearman', 'militia1', 'militia2')).toBe(true); });
  it('вооружённый сам нападает, безоружный продолжает работать', () => {
    for (const armed of [true, false]) { const w = make(), u = men(w)[0]; if (armed) w.arm([u]); const f = dummy(w, u.x + 4, u.z + 1); run(w, 6); expect(f.hp < f.maxHp).toBe(armed); }
  });
  it('науки поднимают урон и здоровье и нынешним, и новым крестьянам, соперник их не получает', () => {
    const w = make(), u = men(w)[0]; u.hp = 30; learn(w, 'militia1'); expect([w.atkOf(u), u.hp, u.maxHp]).toEqual([7, 50, 65]); learn(w, 'militia2'); expect([w.atkOf(u), u.maxHp]).toEqual([10, 90]); expect(w.addUnit('worker', 0, u.x, u.z).maxHp).toBe(90); expect(w.addUnit('worker', 1, u.x, u.z).maxHp).toBe(45); learn(w, 'blades1', 'armor1'); expect([w.atkOf(u), w.armorOf(u, false)]).toEqual([10, 0]);
  });
  it('после отбоя возвращается к той же залежи, приказ работать тоже складывает оружие', () => {
    const w = make(), u = men(w)[0], c = w.castle(0)!, q = w.findNode(0, c.x, c.z, 'wood', 40, u)!; w.give(u, { t: 'gather', id: q.id }); run(w, 5); w.arm([u]); expect(u.order).toBeNull(); w.orderMove([u], c.x, c.z + 5, true); expect(u.order!.t).toBe('amove'); run(w, 8); w.disarm([u]); expect(u.order).toEqual({ t: 'gather', id: q.id });
    w.arm([u]); w.give(u, { t: 'gather', id: q.id }); expect(u.armed).toBe(false);
  });
  it('«Отпор»: работающий даёт сдачи только после науки и возвращается к делу', () => {
    for (const known of [false, true]) {
      const w = make(), u = men(w)[0], c = w.castle(0)!, q = w.findNode(0, c.x, c.z, 'wood', 40, u)!; if (known) learn(w, 'militia1'); w.give(u, { t: 'gather', id: q.id }); run(w, 12); u.hp = u.maxHp = 1e4; const f = foe(w, u.x + 1, u.z); f.hp = 25; w.give(f, { t: 'attack', id: u.id }); run(w, 14); expect(f.dead).toBe(known); expect(u.order!.t === 'gather' || u.order!.t === 'return').toBe(true); const got = w.players[0].stats.gathered; if (known) { run(w, 40); expect(w.players[0].stats.gathered).toBeGreaterThan(got); }
    }
  });
  it('без дела отвечает и без науки, но не гонится далеко', () => {
    const w = make(), u = men(w)[0]; u.hp = u.maxHp = 1e4; const x = u.x, z = u.z, f = foe(w, u.x + 1, u.z); f.hp = f.maxHp = 1e4; w.give(f, { t: 'attack', id: u.id }); run(w, 6); expect(f.hp).toBeLessThan(1e4); w.give(f, { t: 'move', x: w.n / 2, z: w.n / 2 }); run(w, 25); expect(Math.hypot(u.x - x, u.z - z)).toBeLessThan(12); expect(u.target).toBe(0);
  });
  it('«Плечом к плечу» требует третьего уровня и двух товарищей рядом', () => {
    const w = make(), l = men(w).slice(0, 3); l.forEach((u, i) => { u.x = l[0].x + i * 0.6; u.z = l[0].z; }); w.arm(l); learn(w, 'militia1'); w.tick(); expect(w.armorOf(l[0], false)).toBe(0); learn(w, 'militia2'); expect(w.armorOf(l[0], false)).toBe(2); w.disarm([l[2]]); expect(w.armorOf(l[0], false)).toBe(0);
  });
  it('«Град камней»: нужна наука, оружие и враг рядом; потом перезарядка', () => {
    const w = make(), l = men(w).slice(0, 3); w.arm(l); expect(w.sling(l)).toContain('пращи'); learn(w, 'slings'); w.tick(); expect(w.sling(l)).toBe('Рядом нет врагов'); const s = l[0], f = dummy(w, s.x + 4, s.z); f.def = { ...f.def, pierce: 0 }; l.forEach((u) => { u.x = s.x; u.z = s.z; u.hold = true; }); w.tick(); expect(w.sling(l)).toBeNull(); run(w, 0.7); expect(f.maxHp - f.hp).toBe(42); expect(w.sling(l)).toContain('Готово через');
  });
  it('набат собирает всех у замка, место находки может держать и ополчение', () => {
    const w = make(); expect(w.alarm(0)).toBe(6); expect(men(w).every((u) => u.armed && u.order?.t === 'amove')).toBe(true); w.disarm(men(w)); const q = w.sites.find((s) => s.type === 'library')!, s = w.nearestFree(q.x, q.z + q.size / 2 + 1, 0)!, u = men(w)[0]; u.x = s.x; u.z = s.z; w.give(u, null); run(w, 10); expect(w.offer).toBeNull(); w.arm([u]); run(w, 10); expect(w.offer).not.toBeNull();
  });
});
