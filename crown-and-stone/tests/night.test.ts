import { describe, expect, it } from 'vitest';
import { BUILDINGS, TECHS } from '../src/sim/defs';
import type { Difficulty } from '../src/sim/defs';

import { FIRE_LEVEL, FLARE, GLOW, GLOW_LEVEL, LANTERNS, NIGHT_BLUR } from '../src/sim/light';
import { WILD, World } from '../src/sim/world';

/** Ровное место без зверей и разбойников: на нём видно только то, что проверяем. */
const make = (hour: number, difficulty: Difficulty = 'normal', mission?: string) => {
  const w = new World({ map: 'valley', seed: 2, opponents: 0, difficulty, ...(mission ? { mission: { id: mission, stars: 0, flags: {} } } : {}) });
  w.setClock({ hour, hold: true }); if (!mission) for (const u of w.units) u.dead = true; return w;
};
const run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) w.tick(); };
/** Свободная клетка вдали от замка, вокруг которой r клеток суши без построек и залежей. */
const field = (w: World, r = 3) => {
  const c = w.castle(0)!; let best = { x: 0, z: 0 }, bd = 1e9;
  for (let z = 20; z < w.n - 20; z++) for (let x = 20; x < w.n - 20; x++) { const d = Math.hypot(x - c.x, z - c.z); if (d < 26 || d > bd) continue; let ok = true; for (let j = -r; j <= r && ok; j++) for (let i = -r; i <= r && ok; i++) if (!w.pass[(z + j) * w.n + x + i]) ok = false; if (ok) { bd = d; best = { x: x + 0.5, z: z + 0.5 }; } }
  expect(bd).toBeLessThan(1e9); return best;
};
const seen = (w: World) => w.visible.reduce((s, v) => s + (v ? 1 : 0), 0);

describe('ночь', () => {
  it('ночью боец видит ближе, на лёгком уровне почти как днём', () => {
    const look = (h: number, d: Difficulty) => { const w = make(h, d); const { x, z } = field(w); w.addUnit('spearman', 0, x, z).hold = true; run(w, 1); const u = w.units.find((q) => q.type === 'spearman')!; return { n: seen(w), r: w.dimSight(u), sight: u.def.sight }; };
    const day = look(12, 'normal'), night = look(0, 'normal'), soft = look(0, 'novice');
    expect(day.r).toBe(day.sight); expect(night.r).toBeCloseTo(night.sight * (1 - NIGHT_BLUR.normal)); expect(soft.r).toBeGreaterThan(night.r); expect(night.n).toBeLessThan(day.n);
  });
  it('освещённое место видно ночью так же далеко, как днём', () => {
    const w = make(0); const { x, z } = field(w); const u = w.addUnit('spearman', 0, x, z); u.hold = true; const far = u.def.sight - 0.7; run(w, 1); expect(w.isVisible(x + far, z)).toBe(false);
    const foe = w.addUnit('spearman', 1, x + far, z); foe.hold = true; foe.light = 2; run(w, 0.5); expect(w.isVisible(foe.x, foe.z)).toBe(true); foe.light = 0; run(w, 0.5); expect(w.isVisible(x + far, z)).toBe(false);
  });
  it('стрелок и башня всегда видят цель на расстоянии выстрела', () => {
    const w = make(0, 'hard'); const { x, z } = field(w); const u = w.addUnit('archer', 0, x, z); expect(w.dimSight(u)).toBeGreaterThanOrEqual(Math.min(u.def.sight, u.def.range));
    w.addBuilding('tower', 0, Math.floor(x), Math.floor(z), true); run(w, 1); const t = w.buildings.find((b) => b.type === 'tower')!; expect(w.isVisible(t.x + t.def.range! + t.size / 2 - 0.8, t.z)).toBe(true);
  });
  it('в миссиях ночи нет, и видно как днём', () => { const w = make(0, 'normal', 'ashes'); expect(w.dark).toBe(0); run(w, 1); expect(w.lamps).toEqual([]); const u = w.units.find((q) => q.owner === 0)!; expect(w.dimSight(u)).toBe(u.def.sight); });
  it('сценарий может включить ночь, тогда огни загораются', () => { const w = make(0, 'normal', 'ashes'); w.setClock({ hour: 0, nights: true, hold: true }); run(w, 1); expect(w.dark).toBe(1); expect(w.lamps.length).toBeGreaterThan(0); });
});

describe('огни', () => {
  it('днём огней нет, ночью здание освещает вокруг себя, недостроенное не светит', () => {
    const w = make(0); const { x, z } = field(w); const b = w.addBuilding('bonfire', 0, Math.floor(x), Math.floor(z)); expect(w.glow(b)).toBe(0); b.done = true; b.progress = 1; expect(w.glow(b)).toBe(GLOW.bonfire); run(w, 0.5);
    expect(w.lit[w.cell(b.x + 6, b.z)]).toBe(1); expect(w.lit[w.cell(b.x + 11, b.z)]).toBe(0); w.setClock({ hour: 12, hold: true }); run(w, 0.5); expect(w.lamps).toEqual([]); expect(w.lit.some((v) => v)).toBe(false);
  });
  it('уровень и «Фонари» делают свет сильнее', () => { const w = make(0); const b = w.castle(0)!, g = w.glow(b); b.lvl = 2; expect(w.glow(b)).toBe(g + GLOW_LEVEL); w.players[0].techs.add('lanterns'); expect(w.glow(b)).toBe(g + GLOW_LEVEL + LANTERNS); expect(TECHS.lanterns.branch).toBe('build'); });
  it('костёр на уровнях II и III светит дальше и лечит быстрее', () => { const w = make(0); const { x, z } = field(w); const b = w.addBuilding('bonfire', 0, Math.floor(x), Math.floor(z), true); w.raise(b); w.raise(b); expect(b.lvl).toBe(3); expect(w.glow(b)).toBe(GLOW.bonfire! + 2 * FIRE_LEVEL); expect(b.def.heal).toBe(3); });
  it('у костра затягиваются раны, но не сразу после боя', () => {
    const w = make(12); const { x, z } = field(w); w.addBuilding('bonfire', 0, Math.floor(x), Math.floor(z), true); w.recount(); const a = w.addUnit('spearman', 0, x + 2, z), b = w.addUnit('spearman', 0, x, z + 2); for (const u of [a, b]) { u.hp = 20; u.hold = true; } b.hurtAt = w.time; run(w, 4);
    expect(a.hp).toBeGreaterThan(20); expect(b.hp).toBe(20);
  });
  it('звери не трогают того, кто сидит у костра', () => {
    const hurt = (fire: boolean) => { const w = make(12); const { x, z } = field(w); if (fire) w.addBuilding('bonfire', 0, Math.floor(x), Math.floor(z), true); w.recount(); const u = w.addUnit('worker', 0, x + 1.5, z); u.hold = true; w.addUnit('wolf', WILD, x + 4.5, z); run(w, 8); return u.hp < u.maxHp || u.dead; };
    expect(hurt(false)).toBe(true); expect(hurt(true)).toBe(false);
  });
  it('костёр ставят с первой эпохи, в миссиях только когда он разрешён', () => { expect(BUILDINGS.bonfire.age).toBe(1); expect(make(8).whyNotBuild(0, 'bonfire')).toBeNull(); expect(make(8, 'normal', 'ashes').locked(0, 'bonfire')).toBe(true); });
});

describe('огненная стрела', () => {
  const ready = (hour = 0) => { const w = make(hour); const b = w.castle(0)!; w.explored.fill(1); run(w, 0.1); return { w, b, x: b.x + 18, z: b.z }; };
  it('открывает место на время и потом гаснет', () => {
    const { w, b, x, z } = ready(); expect(w.isVisible(x, z)).toBe(false); expect(w.flareTo(b, x, z)).toBeNull(); expect(w.events.some((e) => e.t === 'flare')).toBe(true); expect(w.isVisible(x, z)).toBe(false);
    run(w, 3); expect(w.isVisible(x, z)).toBe(true); run(w, FLARE.time); expect(w.isVisible(x, z)).toBe(false); expect(w.flares).toEqual([]);
  });
  it('перезаряжается, с «Фонарями» вдвое быстрее', () => {
    const { w, b, x, z } = ready(); w.flareTo(b, x, z); expect(w.flareTo(b, x, z)).toMatch(/^Готово через/); expect(b.flare - w.time).toBeCloseTo(FLARE.wait); b.flare = 0; w.players[0].techs.add('lanterns'); w.flareTo(b, x, z); expect(b.flare - w.time).toBeCloseTo(FLARE.wait / 2);
  });
  it('отказывает днём, слишком далеко, в неразведанное и не из того здания', () => {
    const day = ready(12); expect(day.w.flareTo(day.b, day.x, day.z)).toMatch(/только ночью/); const { w, b, x, z } = ready(); expect(w.flareTo(b, b.x + 40, z)).toMatch(/далеко/);
    w.explored.fill(0); expect(w.flareTo(b, x, z)).toMatch(/разведанное/); expect(w.whyNotFlare(w.addBuilding('house', 0, 30, 30, true))).toMatch(/башни/); expect(b.flare).toBe(0);
  });
});
