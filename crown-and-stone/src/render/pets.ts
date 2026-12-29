// Спутники героев: ходят следом, садятся рядом, а Торт по команде бросается на врагов. Только вид, на правила игры не влияют.
import type { Unit, World } from '../sim/world';
import type { PetId } from './beasts';

/** Место спутника рядом с героем: вбок и назад. */
const CREW: Partial<Record<string, [PetId, number, number][]>> = { anton: [['blackcat', -0.62, 0.5], ['blackcat', 0.7, 0.85]], andrey: [['tort', 0.85, 0.45]] };
export interface Pet { kind: PetId; hero: Unit; x: number; z: number; dir: number; anim: 'idle' | 'walk' | 'attack'; /** Время внутри движения. */ clock: number }
interface Walk extends Pet { side: number; back: number; prey: Unit[]; hit: number; seen: number }

export class Pets {
  private list = new Map<string, Walk>(); private last = 0;
  /** По команде пёс обегает всех, до кого дотянулся. */
  bite(from: Unit, to: Unit, now: number) { const p = this.list.get(from.id + ':0'); if (p) { p.prey.push(to); p.seen = now; } }
  step(w: World, T: number, alpha: number): Pet[] {
    const dt = Math.max(0, Math.min(0.2, T - this.last)); this.last = T; const live = new Set<string>();
    for (const u of w.units) {
      const crew = CREW[u.type]; if (!crew || !w.players[u.owner]?.pets) continue; const hx = u.px + (u.x - u.px) * alpha, hz = u.pz + (u.z - u.pz) * alpha, s = Math.sin(u.dir), c = Math.cos(u.dir);
      crew.forEach(([kind, side, back], i) => {
        const key = u.id + ':' + i, tx = hx + side * c - back * s, tz = hz - side * s - back * c; live.add(key); let p = this.list.get(key); if (!p) this.list.set(key, (p = { kind, hero: u, x: tx, z: tz, dir: u.dir, anim: 'idle', clock: i * 1.3, side, back, prey: [], hit: 0, seen: 0 }));
        p.hero = u; p.clock += dt; const foe = p.prey[0]; if (p.hit > 0) { p.hit -= dt; if (p.hit <= 0) p.prey.shift(); return; }
        const gx = foe ? foe.x : tx, gz = foe ? foe.z : tz, dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); if (d > 14) { p.x = tx; p.z = tz; p.prey.length = 0; return; }
        if (foe && d < 0.75) { p.hit = 0.45; p.anim = 'attack'; p.clock = 0.15; p.dir = Math.atan2(dx, dz); return; }
        // пока рядом, лежит спокойно; отстал, догоняет, и тем быстрее, чем дальше
        const go = foe ? 9 : d > (p.anim === 'walk' ? 0.12 : 0.5) ? Math.min(6.5, 1.2 + d * 2.4) : 0;
        if (go) { const k = Math.min(1, (go * dt) / Math.max(d, 1e-4)); p.x += dx * k; p.z += dz * k; if (p.anim !== 'walk') { p.anim = 'walk'; p.clock = i * 0.2; } } else if (p.anim !== 'idle') { p.anim = 'idle'; p.clock = i * 1.7; }
        let turn = (go ? Math.atan2(dx, dz) : u.dir + side * 0.35) - p.dir; while (turn > Math.PI) turn -= 6.28318; while (turn < -Math.PI) turn += 6.28318; p.dir += turn * Math.min(1, dt * (go ? 10 : 3));
      });
    }
    for (const k of this.list.keys()) if (!live.has(k)) this.list.delete(k); return [...this.list.values()];
  }
}
