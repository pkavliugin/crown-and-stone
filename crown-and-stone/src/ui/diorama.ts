// Живая сценка в энциклопедии: настоящий кусочек игры на лугу или у моря, где стоит то, о чём статья.
import { type Quality, View } from '../render/view';
import type { Assets } from '../render/assets';
import { LAND, type LandId } from '../render/land';
import { G, LITE } from '../render/materials';
import type { BuildingId } from '../sim/defs';
import { BUILDINGS, NODES } from '../sim/defs';
import type { Scene, Side } from '../sim/guide';
import { isPlace } from '../sim/places';
import { ROAD, pave, unpave } from '../sim/roads';
import { type Building, BANDIT, DT, HERD, NEUTRAL, type ResNode, type Unit, WILD, World } from '../sim/world';

const OWNER: Record<Side, number> = { foe: 1, wild: WILD, herd: HERD, bandit: BANDIT, town: NEUTRAL }, own = (s?: Side) => (s ? OWNER[s] : 0);
/** Общие для всех видов переменные рисования: их надо вернуть, когда под энциклопедией стоит игра. */
function keep() { const g = Object.entries(G).map(([k, v]) => [k, v.value !== null && typeof v.value === 'object' && 'isVector3' in v.value ? v.value.clone() : v.value] as const), land = LAND.id, lite = LITE.on; return () => { for (const [k, v] of g) (G as unknown as Record<string, { value: unknown }>)[k].value = v; LAND.id = land; LITE.on = lite; }; }

export class Diorama {
  private w: World; private v: View; private restore = keep(); private raf = 0; private last = 0; private acc = 0; private t = 0; private s: Scene | null = null; private at = { x: 0, z: 0 }; private far = 9; private live = false; private since = 0; private lvl = 0;
  private mine: { b: Building[]; u: Unit[]; n: ResNode[]; r: { x: number; z: number }[]; folk: Unit[] } = { b: [], u: [], n: [], r: [], folk: [] }; private main: Building | null = null; private meadow: { x: number; z: number }; private coast: { x: number; z: number; px: number; pz: number };
  /** На сколько картинка сдвинута вправо от середины холста, доля ширины. */ shift = 0;
  constructor(assets: Assets, readonly canvas: HTMLCanvasElement, quality: Quality, land: LandId = 'valley') {
    this.w = new World({ map: 'sea', seed: 5, opponents: 1, difficulty: 'easy', size: 'small' }); const w = this.w; for (const p of w.players) { p.ai = null; p.res.stone = 9e5; } w.reveal = true; w.setClock({ hour: 12.5, nights: true, hold: true });
    for (const u of [...w.units]) this.gone(u); this.clear(); for (const q of w.nodes.filter((e) => isPlace(e.type))) w.removeNode(q); for (const b of w.buildings.filter((q) => q.type === 'camp')) w.removeBuilding(b);
    this.meadow = this.findMeadow(); this.coast = this.findCoast(); const { x, z } = this.meadow; for (const q of [...w.nodes]) if (!NODES[q.type].sea && ((Math.abs(q.x - x) < 11 && q.z > z - 7 && q.z < z + 16) || Math.hypot(q.x - this.coast.x, q.z - this.coast.z) < 9)) w.removeNode(q);
    /* опушка за поляной */ for (let i = -13; i <= 13; i++) for (const [j, k] of [[-8, 0.75], [-9, 0.6], [-10, 0.6]]) { const h = (Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1, v = Math.abs(h), cx = x + i, cz = z + j; if (v < k && !w.occ[cz * w.n + cx] && !w.map.terrain[cz * w.n + cx]) w.addNode('tree', cx, cz, v); }
    this.v = new View(w, assets, canvas, quality); this.v.minD = 4; /* постройки того края, где идёт игра; из меню обычные */ LAND.id = land; this.last = performance.now(); const loop = (t: number) => { this.raf = requestAnimationFrame(loop); this.frame(Math.min(0.1, (t - this.last) / 1000)); this.last = t; }; this.raf = requestAnimationFrame(loop);
  }
  private gone(u: Unit) { u.dead = true; this.w.byId.delete(u.id); const i = this.w.units.indexOf(u); if (i >= 0) this.w.units.splice(i, 1); }
  /** Пещеры и хозяева прежней сценки. */
  private clear() { const p = this.w.places; if (p) p.caves.length = p.hosts.length = 0; }
  /** Пещере нужны обитатели, а таверне и вольному замку хозяин: без них игра их не рисует. */
  private settle(q: ResNode) { const p = this.w.places, t = q.type; if (!p) return; if (t === 'cave') p.caves.push({ q, kind: 'gang', lvl: 1, phase: 'closed', foes: null, in: [], since: 0, left: 0, lost: 0 }); else if (t === 'inn' || t === 'keep') p.hosts.push({ id: p.hosts.length, q, kind: t, name: '', who: '', met: false, done: 0, next: 0, offers: [], quest: null, last: null }); }
  /** Сколько клеток вокруг одного вида: 0 суша, 1 вода. */
  private room(cx: number, cz: number, kind: number, most: number) { const { n, map } = this.w; let r = 0; for (; r < most; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = cx + i, z = cz + j; if (x < 3 || z < 3 || x > n - 4 || z > n - 4 || map.terrain[z * n + x] !== kind) return r; } return r; }
  private findMeadow() {
    const { n, map, buildings } = this.w; let best = { x: n >> 1, z: n >> 1 }, top = -1;
    for (let z = 14; z < n - 16; z += 2) for (let x = 14; x < n - 14; x += 2) { const r = this.room(x, z, 0, 13); if (r < 8 || buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 24)) continue; let trees = 0; for (const q of map.nodes) if (q.type === 'tree' && Math.abs(q.x - x) < 16 && q.z < z - 6 && q.z > z - 18) trees++; const v = r * 6 + Math.min(40, trees); if (v > top) { top = v; best = { x, z }; } }
    return best;
  }
  /** Открытая вода у берега и место порта рядом с ней. */
  private findCoast() {
    const w = this.w, n = w.n; let best = { x: n >> 1, z: n >> 1, px: 0, pz: 0 }, top = -1;
    for (let z = 10; z < n - 12; z++) for (let x = 10; x < n - 12; x++) { if (!w.canPlace('port', x, z, 0)) continue; const r = this.room(x + 2, z + 8, 1, 7); if (r > top) { top = r; best = { x: x + 2, z: z + 8, px: x, pz: z }; } }
    return best;
  }
  resize() { this.v.resize(); const c = this.v.cam, w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1; if (this.shift) c.setViewOffset(w, h, -w * this.shift, -h * 0.07, w, h); else c.setViewOffset(w, h, 0, -h * 0.05, w, h); c.updateProjectionMatrix(); }
  /** Поставить сценку заново. */
  show(s: Scene, lvl = 0, snap = true) {
    const w = this.w, m = this.mine; for (const u of w.units.slice()) this.gone(u); for (const b of m.b) if (!b.dead) w.removeBuilding(b); for (const q of m.n) if (!q.dead) w.removeNode(q); unpave(w, 0, m.r); this.mine = { b: [], u: [], n: [], r: [], folk: [] }; this.clear(); w.projectiles.length = 0; w.events.length = 0; this.s = s; this.lvl = lvl; this.since = 0; this.main = null;
    w.setClock({ hour: s.hour ?? 12.5, nights: true, hold: true }); const port = s.shore && s.b?.[0], o = s.shore ? (port ? { x: this.coast.px + 2, z: this.coast.pz + 2 } : this.coast) : this.meadow; this.at = o;
    s.b?.forEach(([type, x, z, l = 1, side], i) => { const size = this.size(type), b = w.addBuilding(type, own(side), i || !port ? Math.round(o.x + x - size / 2) : this.coast.px, i || !port ? Math.round(o.z + z - size / 2) : this.coast.pz, true); if (!i) this.main = b; const to = i ? l : lvl || l; if (to > 1) w.raise(b, to); if (s.arm) b.arm = s.arm === 'oil' ? (type === 'tower' ? null : 'oil') : type === 'tower' ? s.arm : null; if (s.arm === 'ballista' && s.b!.length > 4 && x > 0 && type === 'tower') b.arm = 'gun'; this.mine.b.push(b); });
    for (const [type, x, z, amount] of s.n ?? []) { const size = NODES[type].size; const q = w.addNode(type, Math.round(o.x + x - size / 2), Math.round(o.z + z - size / 2), ((x * 7 + z * 13) % 1 + 1) % 1, amount); this.mine.n.push(q); this.settle(q); }
    if (s.road) { for (const [x, z, a, b] of s.road) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) this.mine.r.push({ x: Math.round(o.x + x + i), z: Math.round(o.z + z + j) }); w.players[0].res.stone = this.mine.r.length * ROAD.stone; pave(w, 0, this.mine.r); }
    for (const [type, x, z, dir = 0, side] of s.u ?? []) { const u = w.addUnit(type, own(side), o.x + x, o.z + z); u.dir = dir; this.mine.u.push(u); }
    const strangers = !!s.u?.some((q) => q[4] && q[4] !== 'herd') && !s.fight, big = s.b?.length ? this.size(s.b[0][0]) : 2; this.live = !strangers;
    if (this.live && !s.shore) for (let i = 0; i < (s.folk ?? 0); i++) { const u = w.addUnit('worker', 0, o.x - 3 + i * 1.7, o.z + big / 2 + 1.6 + (i % 2) * 1.2); this.mine.folk.push(u); }
    if (!s.b?.length) { const l = [...(s.u ?? []), ...(s.n ?? [])], mid = (k: 1 | 2) => (Math.min(...l.map((q) => q[k])) + Math.max(...l.map((q) => q[k]))) / 2; this.at = { x: o.x + mid(1), z: o.z + mid(2) }; }
    this.far = s.far ? s.far * (s.b ? 1.35 : 1) : 7.5 + big * 2.5; w.tick(); w.events.length = 0; for (const u of this.mine.u) if (!this.live) { u.act = 'idle'; } this.v.look(this.at.x, this.at.z + 0.2, this.far, 0.22, snap);
  }
  private size(t: BuildingId) { return BUILDINGS[t].size; }
  /** Перестроить главное здание сценки до другого уровня. */
  level(n: number) { if (this.main && !this.main.dead && this.s) { this.lvl = n; this.w.raise(this.main, n); if (this.s.b!.length > 1 && ['wall', 'gate', 'tower'].includes(this.main.type)) for (const b of this.mine.b) if (b !== this.main) this.w.raise(b, n); } }
  private frame(dt: number) {
    const w = this.w, s = this.s; if (!s || !this.canvas.clientWidth) return; this.t += dt; this.since += dt;
    if (this.live) {
      this.acc += dt; while (this.acc >= DT) { this.acc -= DT; w.tick(); w.over = null; }
      for (const u of this.mine.folk) if (!u.order && !u.dead && Math.random() < dt * 0.6) { const a = Math.random() * Math.PI, r = 2.6 + Math.random() * 2.6; w.orderMove([u], this.at.x + Math.cos(a) * r * 1.3, this.at.z + 1 + Math.sin(a) * r); }
      if (s.fight && (this.since > 22 || w.units.filter((u) => u.owner === 0).length === 0 || !w.units.some((u) => u.owner === 1)) && this.since > 6) this.show(s, this.lvl, false);
    }
    for (const e of w.events) this.v.handle(e); w.events.length = 0; this.v.look(this.at.x, this.at.z + 0.2, this.far, 0.22 + Math.sin(this.t * 0.12) * 0.3, false); this.v.render(dt, this.live ? Math.min(1, this.acc / DT) : 1, NONE, null);
  }
  dispose() { cancelAnimationFrame(this.raf); this.v.dispose(); this.restore(); }
}
const NONE = new Set<number>();
