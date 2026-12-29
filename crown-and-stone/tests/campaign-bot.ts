import { MISSIONS } from '../src/sim/campaign';
import { Ai } from '../src/sim/ai';
import { type BuildingId, DIFF, type Difficulty, isCivil } from '../src/sim/defs';
import { BANDIT, type Building, World } from '../src/sim/world';

/** Миссия, где деревней управляет компьютер, а войском, если нужно, проверка. */
export function start(id: string, difficulty: Difficulty = 'normal', o: { bot?: boolean; spared?: boolean; union?: boolean; flags?: Record<string, boolean>; war?: (w: World) => void } = {}) {
  const d = MISSIONS.find((m) => m.id === id)!; const w = new World({ map: d.map, seed: d.seed, opponents: d.opponents, difficulty, humanAi: o.bot ?? true, mission: { id, stars: 0, flags: { ...(o.spared === undefined ? {} : { spared: o.spared }), ...(o.union === undefined ? {} : { union: o.union }), ...o.flags } } });
  if (d.camp && o.bot !== false && w.castle(0)) { const a = (w.players[0].ai = new Ai(w, 0, DIFF[difficulty])); a.raids = false; }
  /* человек набирает войско по нужде, а не по часам уровня сложности */ const ai = w.players[0].ai as unknown as { d: typeof DIFF.normal } | null; if (ai) ai.d = { ...ai.d, army: Math.min(ai.d.army, 14), workers: Math.max(ai.d.workers, 22), think: 1.2 };
  if (o.war && w.players[0].ai) Object.assign(w.players[0].ai, { war: () => o.war!(w) }); return w;
}
export const run = (w: World, min: number, step?: (w: World) => void) => { const log: string[] = []; for (let i = 0; i < min * 1200 && !w.over && !w.mission!.choice; i++) { if (step && i % 20 === 0) step(w); w.tick(); for (const e of w.events) { if (e.t === 'goal') log.push(`${w.time | 0} с: ${e.ok ? '+' : '-'} ${e.text.slice(0, 40)}`); } w.events.length = 0; } return log; };
export const army = (w: World) => w.units.filter((u) => u.owner === 0 && !isCivil(u.def));
export const sum = (w: World, log: string[]) => console.log(`${w.mission!.def.title}, ${w.opt.difficulty}: ${w.over} за ${(w.time / 60).toFixed(1)} мин, звёзд ${w.mission!.stars}, войско ${army(w).length}, потери ${w.players[0].stats.lost}, замок ${((w.castle(0)?.hp ?? 0) / 36) | 0}%\n  ${log.join('\n  ')}`);
/** Собрать отряд и идти на ближайшее неразрушенное логово. */
export const hunt = (w: World) => {
  const us = army(w), c = w.castle(0)!; if (us.length < 10) return; const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z);
  const lair = w.buildings.filter((b) => b.type === 'camp').sort(near)[0], left = w.units.find((u) => u.owner === BANDIT && u.camp), t = lair ?? left; if (!t) return; const lazy = us.filter((u) => !u.order && !u.target); if (!lazy.length) return;
  if (lazy.some((u) => Math.hypot(u.x - t.x, u.z - t.z) > 9)) w.orderMove(lazy, t.x, t.z + 3, true); else for (const u of lazy) w.give(u, { t: 'attack', id: t.id });
};
/** Собрать отряд у замка, занять место и стоять там; новобранцы подходят группами. */
export const post = (w: World, at: { x: number; z: number }, need: number) => {
  const h = w.castle(0); if (!h) return; const L = Math.hypot(at.x - h.x, at.z - h.z), camp = { x: h.x + ((at.x - h.x) / L) * 13, z: h.z + ((at.z - h.z) / L) * 13 }, near = (u: { x: number; z: number }, p: { x: number; z: number }, r: number) => Math.hypot(u.x - p.x, u.z - p.z) < r;
  const us = army(w), home = us.filter((u) => near(u, camp, 13)), there = us.filter((u) => near(u, at, 14)).length, go = home.length >= (there >= 6 ? 6 : need);
  for (const u of us) if (!u.order && !u.target && !near(u, at, 8)) { if (home.includes(u) && !go) continue; const p = go || !near(u, h, 30) ? at : camp; w.orderMove([u], p.x + ((u.id % 5) - 2), p.z + ((u.id % 7) - 3), true); }
};
type P = { x: number; z: number }; const gap = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
/** Беречь замок, а собрав need бойцов, идти на цель и бить её; врага рядом с замком встречать. */
export const drive = (w: World, target: Building | P | undefined, need: number, rally = 8) => {
  const h = w.castle(0); if (!h) return; const us = army(w).filter((u) => !u.def.naval), mid = w.n / 2, L = gap(h, { x: mid, z: mid }) || 1, camp = { x: h.x + ((mid - h.x) / L) * rally, z: h.z + ((mid - h.z) / L) * rally }, home = us.filter((u) => gap(u, camp) < 15), out = us.filter((u) => gap(u, camp) >= 15);
  const foe = w.units.filter((e) => w.hostile(0, e.owner) && !e.def.naval && !isCivil(e.def) && gap(e, h) < 24).sort((a, b) => gap(a, h) - gap(b, h))[0], go = target && (home.length >= need || (out.length >= Math.max(5, need / 3)));
  /* отставших ждут, чтобы не идти в бой по одному */ const cx = out.reduce((s, u) => s + u.x, 0) / (out.length || 1), cz = out.reduce((s, u) => s + u.z, 0) / (out.length || 1); if (target && out.length >= need / 3 && w.tickNo % 200 < 20 && !out.some((u) => u.target) && out.filter((u) => gap(u, { x: cx, z: cz }) > 11).length > out.length * 0.4) { w.orderMove(out, cx, cz, true); return; }
  for (const u of us) { if (u.target) continue; const o = u.order; if (home.includes(u) && foe && !(go && home.length >= need)) { if (!o) w.orderMove([u], foe.x, foe.z, true); continue; } if (o) continue; if (go && (home.length >= need || !home.includes(u))) { const b = 'kind' in target ? (target as Building) : null, e = w.units.filter((q) => w.hostile(0, q.owner) && !isCivil(q.def) && !q.def.naval && gap(q, u) < 14).sort((p, q) => gap(p, u) - gap(q, u))[0]; if (e) w.orderMove([u], e.x, e.z, true); else if (gap(u, target) > 9 || !b) { if (gap(u, target) > 4) w.orderMove([u], target.x + (u.id % 5) - 2, target.z + 3 + (u.id % 3), true); } else w.give(u, { t: 'attack', id: b.id }); } else if (!home.includes(u) && gap(u, camp) > 9) w.orderMove([u], camp.x, camp.z, true); }
};
/** Поставить здание рядом с точкой силами ближайшего крестьянина. */
export const raise = (w: World, id: BuildingId, at: P, r = 6) => { const men = w.units.filter((u) => u.owner === 0 && u.type === 'worker').sort((a, b) => gap(a, at) - gap(b, at)).slice(0, 2); if (!men.length || w.buildings.some((b) => b.owner === 0 && b.type === id && gap(b, at) < r + 3)) return; const s = w.mission!.spot(id, at.x, at.z, 1, r); if (s) w.place(0, id, s.x, s.z, men); };
