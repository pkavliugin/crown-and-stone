// Боевые навыки героев, клавиша W: Антон взлетает и приземляется на врагов, Влада бросает склянку с ядом, Ярослава мечет карты, Андрей бросает молот.
// Все четыре целятся в точку на карте. Числа лежат в HERO.blow, рядом с остальными числами героев.
import { CHAMPS, ChampId, HERO, SkillId, isChamp, levelOf } from './heroes';
import type { Building, Order, Unit, World } from './world';

/** Полёт Антона. */
export interface Leap { u: Unit; x0: number; z0: number; x1: number; z1: number; t: number; dur: number }
/** То, что летит из рук героя: склянка, карта или молот. back: молот уже возвращается. */
export interface Missile { id: number; kind: 'vial' | 'card' | 'hammer'; u: Unit; x: number; z: number; x0: number; z0: number; x1: number; z1: number; t: number; dur: number; target: number; dmg: number; back?: boolean; /** Отскочит ли карта ещё раз. */ hop?: boolean; hit?: Set<number> }
/** Облако яда на земле: только вид. */
export interface Mist { x: number; z: number; r: number; until: number }
interface Sick { until: number; by: number; src: number; slow: boolean; spread: boolean }

const B = HERO.blow, SPEED = { vial: 11, card: 17, hammer: 14 };
/** С какого навыка начинается боевая ветка героя. */
export const firstBlow = (id: ChampId): SkillId => CHAMPS[id].branches[2].skills[0].id;

export class Blows {
  leaps: Leap[] = []; flying: Missile[] = []; mists: Mist[] = []; private sick = new Map<number, Sick>(); private ready = new Map<number, number>(); private going = new Map<number, { x: number; z: number; order: Order | null }>(); private last = 0; private n = 1;
  constructor(private w: World) {}

  knows(u: Unit, id: SkillId) { return this.w.knows(u.owner, id); }
  /** Сколько секунд осталось до следующего удара. */
  left(u: Unit) { return Math.max(0, Math.ceil((this.ready.get(u.id) ?? 0) - this.w.time)); }
  wait(u: Unit) { return u.type === 'anton' && this.knows(u, 'ember') ? B.anton.quick : B.wait; }
  reach(u: Unit) { return isChamp(u.type) ? B[u.type].reach : 0; }
  /** Насколько широко бьёт: круг под прицелом. */
  radius(u: Unit) { return u.type === 'anton' ? (this.knows(u, 'heavy') ? B.anton.wide : B.anton.r) : u.type === 'vlada' ? B.vlada.r : u.type === 'yaroslava' ? B.yaroslava.r : 0.7; }
  /** Причина, по которой удар сейчас нельзя нанести. */
  whyNot(u: Unit): string | null {
    if (u.dead || !isChamp(u.type) || !this.w.champ(u.owner, u.type)) return 'Это умеют только герои'; const q = CHAMPS[u.type].branches[2].skills[0]; if (!this.knows(u, q.id)) return `Сначала изучите навык «${q.name}»`;
    if (this.w.quiet) return 'Здесь не с кем сражаться'; const n = this.left(u); return n ? `Готово через ${n} с` : null;
  }
  /** Высота полёта над землёй. */
  lift(u: Unit, more = 0) { const l = this.leaps.find((q) => q.u === u); if (!l) return 0; const k = Math.min(1, (l.t + more) / l.dur); return B.anton.high * 4 * k * (1 - k); }
  aloft(u: Unit) { return this.leaps.length > 0 && this.leaps.some((l) => l.u === u); }
  poisoned(u: Unit) { return (this.sick.get(u.id)?.until ?? 0) > this.w.time; }
  /** Во сколько раз отравленный ходит медленнее. */
  drag(u: Unit) { const s = this.sick.size ? this.sick.get(u.id) : undefined; return s?.slow && s.until > this.w.time ? B.vlada.slow : 1; }
  /** Молот сейчас не в руке. */
  empty(u: Unit) { return this.flying.some((m) => m.kind === 'hammer' && m.u === u); }

  /** Ударить по точке. Если до неё далеко, герой сам подойдёт. @returns причину, если нельзя. */
  use(u: Unit, x: number, z: number): string | null {
    const why = this.whyNot(u); if (why) return why; const d = Math.hypot(x - u.x, z - u.z);
    if (d > this.reach(u)) { this.w.orderMove([u], x, z, false, false); this.going.set(u.id, { x, z, order: u.order }); return null; }
    return this.cast(u, x, z);
  }
  private cast(u: Unit, x: number, z: number): string | null {
    const no = u.type === 'anton' ? this.leap(u, x, z) : u.type === 'vlada' ? this.vial(u, x, z) : u.type === 'yaroslava' ? this.cards(u, x, z) : this.hammer(u, x, z); if (no) return no;
    this.going.delete(u.id); u.dir = Math.atan2(x - u.x, z - u.z); this.ready.set(u.id, this.w.time + this.wait(u)); this.w.events.push({ t: 'blow', u, k: 'cast', x: u.x, z: u.z, r: 0 }); return null;
  }
  private foes(u: Unit, x: number, z: number, r: number) { const w = this.w, l: { q: Unit; d: number }[] = []; for (const q of w.units) { if (q.dead || !w.hostile(u.owner, q.owner) || w.spared(u, q)) continue; const d = Math.hypot(q.x - x, q.z - z); if (d <= r + q.def.radius) l.push({ q, d }); } return l.sort((a, b) => a.d - b.d).map((e) => e.q); }
  private walls(u: Unit, x: number, z: number, r: number) { const w = this.w; return w.buildings.filter((b) => !b.dead && w.hostile(u.owner, b.owner) && w.rectDist(x, z, b) <= r).sort((a, b) => w.rectDist(x, z, a) - w.rectDist(x, z, b)); }
  private grow(u: Unit) { const c = this.w.champ(u.owner, u.type as ChampId); return c ? 1 + B.grow * (levelOf(c) - 1) : 1; }

  // ---------- Антон ----------
  private leap(u: Unit, x: number, z: number): string | null {
    const w = this.w, s = w.nearestFree(x, z, u.owner, undefined, false, w.land[w.cell(u.x, u.z)]); if (!s || Math.hypot(s.x - x, s.z - z) > 3) return 'Здесь негде приземлиться';
    const d = Math.hypot(s.x - u.x, s.z - u.z); w.give(u, null); u.target = 0; u.swing = -1; u.path = null; this.leaps.push({ u, x0: u.x, z0: u.z, x1: s.x, z1: s.z, t: 0, dur: 0.75 + d * 0.045 }); return null;
  }
  private land(l: Leap) {
    const w = this.w, u = l.u, r = this.radius(u), hard = this.knows(u, 'heavy'), hot = this.knows(u, 'ember'); w.events.push({ t: 'blow', u, k: 'land', x: u.x, z: u.z, r });
    for (const q of this.foes(u, u.x, u.z, r)) {
      if (q.def.naval) continue; q.stun = Math.max(q.stun, w.time + (hard ? B.anton.daze : B.anton.stun)); if (hot) { q.burn = Math.max(q.burn, w.time + B.anton.burn); q.burnBy = u.owner; }
      const d = Math.hypot(q.x - u.x, q.z - u.z) || 1; if (q.def.cls !== 'siege') w.shift(q, ((q.x - u.x) / d) * 0.7, ((q.z - u.z) / d) * 0.7); w.hurt(q, B.anton.dmg * this.grow(u) - w.armorOf(q, false), u.owner, u.id);
    }
    for (const b of this.walls(u, u.x, u.z, r * 0.6)) w.damageB(b, B.anton.wall, u.owner);
  }

  // ---------- Влада ----------
  private throwAt(kind: Missile['kind'], u: Unit, x: number, z: number, more: Partial<Missile> = {}) { const d = Math.hypot(x - u.x, z - u.z), m: Missile = { id: this.n++, kind, u, x: u.x, z: u.z, x0: u.x, z0: u.z, x1: x, z1: z, t: 0, dur: Math.max(0.18, d / SPEED[kind]), target: 0, dmg: 0, ...more }; this.flying.push(m); return m; }
  private vial(u: Unit, x: number, z: number): string | null { this.w.give(u, null); this.throwAt('vial', u, x, z); return null; }
  private poison(q: Unit, by: Unit | Sick, slow: boolean, spread: boolean) { if (q.def.cls === 'siege' || q.def.naval) return; const s = 'type' in by ? { by: by.owner, src: by.id } : { by: by.by, src: by.src }; this.sick.set(q.id, { ...s, until: this.w.time + B.vlada.sec, slow, spread }); }

  // ---------- Ярослава ----------
  private cards(u: Unit, x: number, z: number): string | null {
    const w = this.w, l = this.foes(u, x, z, this.radius(u)).filter((q) => w.friends(u.owner, 0) ? w.isVisible(q.x, q.z) : true); if (!l.length) return 'Здесь нет врагов'; w.give(u, null);
    const n = this.knows(u, 'deck') ? B.yaroslava.more : B.yaroslava.n; for (let i = 0; i < n; i++) { const q = l[i % l.length], m = this.throwAt('card', u, q.x, q.z, { target: q.id, dmg: B.yaroslava.dmg * this.grow(u), hop: this.knows(u, 'trump') }); m.t = -i * 0.07; } return null;
  }

  // ---------- Андрей ----------
  private hammer(u: Unit, x: number, z: number): string | null {
    const w = this.w, q = this.foes(u, x, z, 1.4)[0], b = q ? undefined : this.walls(u, x, z, 0.8)[0]; if (!q && !b) return 'Цельтесь во врага или в его здание'; w.give(u, null);
    const tx = q ? q.x : Math.max(b!.cx + 0.2, Math.min(b!.cx + b!.size - 0.2, u.x)), tz = q ? q.z : Math.max(b!.cz + 0.2, Math.min(b!.cz + b!.size - 0.2, u.z)); this.throwAt('hammer', u, tx, tz, { target: (q ?? b)!.id, hit: new Set() }); return null;
  }

  private arrive(m: Missile): Missile | null {
    const w = this.w, u = m.u, t = m.target ? w.get(m.target) : undefined, live = t && t.kind !== 'node' && !t.dead ? t : undefined;
    if (m.kind === 'vial') { const r = this.radius(u); w.events.push({ t: 'blow', u, k: 'splash', x: m.x1, z: m.z1, r }); this.mists.push({ x: m.x1, z: m.z1, r, until: w.time + 2.5 }); for (const q of this.foes(u, m.x1, m.z1, r)) { this.poison(q, u, this.knows(u, 'mire'), this.knows(u, 'plague')); w.hurt(q, 1, u.owner, u.id); } return null; }
    if (m.kind === 'card') {
      if (live?.kind === 'unit') { w.events.push({ t: 'blow', u, k: 'card', x: live.x, z: live.z, r: 0 }); w.hurt(live, m.dmg - w.armorOf(live, true), u.owner, u.id); }
      if (m.hop) { const next = this.foes(u, m.x1, m.z1, B.yaroslava.hop).filter((q) => q.id !== m.target)[0]; if (next) return { ...m, id: this.n++, x0: m.x1, z0: m.z1, x1: next.x, z1: next.z, t: 0, dur: Math.max(0.15, Math.hypot(next.x - m.x1, next.z - m.z1) / SPEED.card), target: next.id, hop: false }; } return null;
    }
    if (m.back) return null; const sledge = this.knows(u, 'sledge'); w.events.push({ t: 'blow', u, k: 'smash', x: m.x1, z: m.z1, r: 1 });
    if (live?.kind === 'unit') { m.hit!.add(live.id); live.stun = Math.max(live.stun, w.time + B.andrey.stun); w.hurt(live, (sledge ? B.andrey.hard : B.andrey.dmg) * this.grow(u) - w.armorOf(live, false), u.owner, u.id); } else if (live) w.damageB(live as Building, sledge ? B.andrey.breach : B.andrey.wall, u.owner);
    return { ...m, back: true, x0: m.x1, z0: m.z1, x1: u.x, z1: u.z, t: 0, dur: Math.max(0.2, Math.hypot(u.x - m.x1, u.z - m.z1) / SPEED.hammer), hit: new Set(m.hit) };
  }

  /** Каждый шаг: полёты, броски, яд и герои, которые ещё идут на расстояние удара. */
  step(dt: number) {
    const w = this.w;
    for (const [id, g] of this.going) { const u = w.unit(id); if (!u || u.order !== g.order) { this.going.delete(id); continue; } if (Math.hypot(g.x - u.x, g.z - u.z) > this.reach(u)) continue; this.going.delete(id); const no = this.whyNot(u) ?? this.cast(u, g.x, g.z); if (no) { w.give(u, null); w.events.push({ t: 'note', owner: u.owner, text: no }); } }
    for (const l of [...this.leaps]) {
      l.t += dt; const u = l.u, k = Math.min(1, l.t / l.dur); u.px = u.x; u.pz = u.z; u.x = l.x0 + (l.x1 - l.x0) * k; u.z = l.z0 + (l.z1 - l.z0) * k; if (k < 1) continue; this.leaps.splice(this.leaps.indexOf(l), 1); if (!u.dead) { u.homeX = u.x; u.homeZ = u.z; this.land(l); }
    }
    const next: Missile[] = []; for (const m of this.flying) {
      m.t += dt; if (m.t < 0) { next.push(m); continue; } const t = m.back ? (m.u.dead ? undefined : m.u) : m.target ? w.unit(m.target) : undefined; if (t && !t.dead) { m.x1 = t.x; m.z1 = t.z; } const k = Math.min(1, m.t / m.dur); m.x = m.x0 + (m.x1 - m.x0) * k; m.z = m.z0 + (m.z1 - m.z0) * k;
      /* «Туда и обратно»: молот задевает всех на своём пути */
      if (m.kind === 'hammer' && this.knows(m.u, 'boomer')) for (const q of this.foes(m.u, m.x, m.z, B.andrey.path)) if (q.id !== m.target && !m.hit!.has(q.id)) { m.hit!.add(q.id); w.events.push({ t: 'hit', x: q.x, z: q.z, metal: true }); w.hurt(q, B.andrey.pass * this.grow(m.u) - w.armorOf(q, false), m.u.owner, m.u.id); }
      if (k < 1) next.push(m); else { const more = this.arrive(m); if (more) next.push(more); }
    } this.flying = next; if (this.mists.length) this.mists = this.mists.filter((m) => m.until > w.time);
    if (this.sick.size && w.time - this.last >= 0.5) {
      this.last = w.time; for (const [id, s] of [...this.sick]) { const q = w.unit(id); if (!q || s.until <= w.time) { this.sick.delete(id); continue; } const { x, z, owner } = q; w.hurt(q, B.vlada.dps / 2, s.by, 0);
        /* «Зараза»: яд погибшего переходит на его соседей */
        if (q.dead && s.spread) { this.sick.delete(id); for (const o of w.units) if (!o.dead && w.hostile(s.by, o.owner) && o.owner === owner && !this.sick.has(o.id) && Math.hypot(o.x - x, o.z - z) < B.vlada.jump) this.poison(o, s, s.slow, true); } }
    }
  }
}
