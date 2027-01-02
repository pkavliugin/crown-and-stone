// Бочонок, пещера, таверна и вольный замок на карте, знаки над ними, хмельные пузыри и пыль боя у входа в пещеру.
import { YANDEX } from '../platform';
import * as THREE from 'three';
import type { ResNode, Unit, World } from '../sim/world';
import { PLACES, PlaceId, isPlace } from '../sim/places';
import { hash2 } from '../sim/rng';
import { Assets, mergeGeos, paint } from './assets';
import type { Fx } from './fx';
import { AU, C, DARK, IRON, Kit, LOG, STRAW, TIMBER, WHITE } from './kit';
import { Batch, makeMaterial } from './materials';

const BLACK: C = [0.015, 0.014, 0.018], GREY: C = [0.52, 0.52, 0.52], BEER: C = YANDEX ? [0.45, 0.2, 0.06] : [0.93, 0.62, 0.16] /* на Яндексе в кружках квас */;
/** Валун: сплюснутый неровный шар. */
const boulder = (r: number, x: number, y: number, z: number, seed: number, sy = 0.8) => { const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = 0.84 + 0.32 * hash2(Math.round((X / r) * 9), Math.round((Y / r) * 9) * 31 + Math.round((Z / r) * 9), seed); p.setXYZ(i, X * k, Y * k * sy, Z * k); } g.computeVertexNormals(); return paint(g.rotateY(seed).translate(x, y, z), GREY); };
/** Скала с тёмным лазом: камень отдельно, он красится в цвет здешних скал. */
function caveRock(): THREE.BufferGeometry {
  const L = [boulder(1.15, -0.72, 0.55, -0.45, 1, 1.05), boulder(1.2, 0.75, 0.5, -0.5, 2, 0.95), boulder(1.1, 0.05, 1.05, -0.75, 3, 0.95), boulder(0.8, -0.25, 1.55, -0.35, 4, 0.7), boulder(0.55, 0.6, 1.4, -0.1, 5, 0.75)];
  // камни вокруг входа
  for (let i = 0; i < 7; i++) { const a = Math.PI * (i / 6), r = 0.42 - (i % 2) * 0.05; L.push(boulder(r, Math.cos(a) * 0.86, 0.12 + Math.sin(a) * 1.0, 0.62 + (i % 3) * 0.06, 10 + i, 0.9)); } L.push(boulder(0.24, -1.2, 0.08, 1.1, 20), boulder(0.17, 1.25, 0.05, 1.15, 21), boulder(0.13, -0.86, 0.04, 1.35, 22)); return mergeGeos(L);
}
/** Чернота за входом, подпорки, факел и забытые кем-то вещи. */
function caveInside(a: Assets): THREE.BufferGeometry {
  const k = new Kit(a, 1); k.L.push(paint(new THREE.CircleGeometry(0.74, 20).scale(1, 1.18, 1).translate(0, 0.2, 0.62), BLACK)); k.box(1.3, 0.05, 0.9, 0, 0.0, 0.9, [0.16, 0.14, 0.13]);
  for (const s of [-1, 1]) k.beam([s * 0.52, 0, 0.98], [s * 0.45, 0.98, 0.92], 0.1, LOG); k.beam([-0.62, 0.98, 0.93], [0.62, 1.03, 0.93], 0.12, TIMBER); k.beam([0.95, 0, 1.15], [0.95, 0.72, 1.12], 0.05, DARK).cyl(0.07, 0.04, 0.12, 0.95, 0.76, 1.12, IRON, 7); k.put('crate', 1.05, -1.0, 0, 1.28, 0.5); return mergeGeos(k.L);
}
/** Бочонок на козлах, кран и две кружки с пеной. */
function kegGeo(): THREE.BufferGeometry {
  const k = new Kit(null as unknown as Assets, 1), b = [[0, -0.36], [0.24, -0.36], [0.3, -0.18], [0.32, 0], [0.3, 0.18], [0.24, 0.36], [0, 0.36]] as [number, number][]; k.lathe(b, 0, 0, 0, [0.6, 0.36, 0.18]); for (const [y, r] of [[-0.27, 0.285], [-0.1, 0.325], [0.1, 0.325], [0.27, 0.285]]) k.cyl(r, r, 0.045, 0, y, 0, IRON, 16);
  for (const g of k.L) g.rotateX(Math.PI / 2).translate(0, 0.46, 0); for (const z of [-0.2, 0.2]) { k.beam([-0.34, 0, z], [0.2, 0.3, z], 0.07, TIMBER); k.beam([0.34, 0, z], [-0.2, 0.3, z], 0.07, TIMBER); } k.cyl(0.025, 0.025, 0.14, 0, 0.33, 0.42, AU, 6).box(0.12, 0.03, 0.03, 0, 0.41, 0.43, AU);
  for (const [x, z, s] of [[0.36, 0.46, 1], [-0.3, 0.52, 0.9]]) k.cyl(0.085 * s, 0.075 * s, 0.17 * s, x, 0.09 * s, z, BEER, 10).cyl(0.092 * s, 0.092 * s, 0.03, x, 0.03, z, IRON, 10).ball(0.08 * s, x, 0.18 * s, z, WHITE).box(0.03, 0.1, 0.05, x + 0.1 * s, 0.09 * s, z, IRON); return mergeGeos(k.L);
}
/** Двор таверны: бочки, стол с кружками, повозка с сеном, вывеска с кружкой. */
function innYard(a: Assets): THREE.BufferGeometry {
  const k = new Kit(a, 2); k.put('barrel', 1.5, -1.28, 0, 1.15).put('barrel', 1.5, -0.98, 0, 1.34).put('haybale', 1.0, 1.25, 0, -1.1, 0.4).lantern(1.38, 1.36, 0.95);
  k.box(0.62, 0.04, 0.3, 0.95, 0.3, 1.28, LOG).box(0.05, 0.3, 0.24, 0.72, 0.15, 1.28, TIMBER).box(0.05, 0.3, 0.24, 1.18, 0.15, 1.28, TIMBER).cyl(0.045, 0.04, 0.09, 0.85, 0.36, 1.28, BEER, 8).cyl(0.045, 0.04, 0.09, 1.05, 0.36, 1.24, BEER, 8).ball(0.04, 0.85, 0.42, 1.28, WHITE).ball(0.04, 1.05, 0.42, 1.24, WHITE);
  const X = -1.42, Z = 1.42; k.box(0.07, 1.5, 0.07, X, 0.75, Z, TIMBER).box(0.62, 0.06, 0.06, X + 0.28, 1.42, Z, TIMBER).box(0.42, 0.4, 0.05, X + 0.34, 1.14, Z, LOG).cyl(0.09, 0.08, 0.19, X + 0.32, 1.1, Z + 0.05, BEER, 10).ball(0.09, X + 0.32, 1.2, Z + 0.05, WHITE).box(0.03, 0.11, 0.04, X + 0.44, 1.1, Z + 0.05, STRAW); return mergeGeos(k.L);
}
/** Знак «здесь есть дело» и стрелка над целью задания. */
const bang = () => mergeGeos([paint(new THREE.CylinderGeometry(0.17, 0.08, 0.55, 10).translate(0, 0.28, 0), AU), paint(new THREE.IcosahedronGeometry(0.12, 1).translate(0, -0.16, 0), AU)]);
const arrow = () => mergeGeos([paint(new THREE.ConeGeometry(0.26, 0.42, 4).rotateX(Math.PI).translate(0, 0, 0), AU), paint(new THREE.BoxGeometry(0.16, 0.36, 0.16).translate(0, 0.36, 0), AU)]);

export interface Deps { w: World; assets: Assets; scene: THREE.Scene; fx: Fx; h: (x: number, z: number) => number; inView: (x: number, z: number, r: number) => boolean; rock: readonly number[]; /** Модель здания здешнего края. */ model: (type: 'tavern' | 'castle', mat: THREE.Material, lvl: number) => THREE.Group }
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
/** Сколько пьяного качает: добавка к повороту и к месту. */
export const sway = (u: Unit, t: number) => { const k = Math.min(1, u.drunk - t), a = t * 4.2 + u.id * 1.7; return { r: Math.sin(a) * 0.5 * k, x: Math.sin(a * 0.7) * 0.1 * k, z: Math.cos(a * 0.9) * 0.08 * k }; };
export class PlaceViews {
  private rock: Batch; private inner: Batch; private keg: Batch; private bangB: Batch; private arrowB: Batch; private halls = new Map<number, THREE.Group>(); private mats: Record<'inn' | 'keep', THREE.Material>; private t = 0; private yard: THREE.BufferGeometry;
  constructor(private d: Deps) {
    const stone = makeMaterial({ tint: true, snow: 0.8 }), gold = makeMaterial({ tint: true, snow: 0 }); gold.emissive.set(0xffb63a).multiplyScalar(0.3); const add = (g: THREE.BufferGeometry, m: THREE.Material, n: number, sh = true) => { const b = new Batch(g, m, null, n, sh); d.scene.add(b.mesh); return b; };
    this.rock = add(caveRock(), stone, 12); this.inner = add(caveInside(d.assets), stone, 12); this.keg = add(kegGeo(), stone, 16); this.bangB = add(bang(), gold, 8, false); this.arrowB = add(arrow(), gold, 8, false); this.yard = innYard(d.assets);
    this.mats = { inn: makeMaterial({ team: new THREE.Color(0xd0722c), snow: 0.75 }), keep: makeMaterial({ team: new THREE.Color(0x7d55b8), snow: 0.75 }) };
  }
  /** Здание таверны или замка. */
  private hall(t: 'inn' | 'keep'): THREE.Group {
    const g = new THREE.Group(), m = this.mats[t], o = this.d.model(t === 'inn' ? 'tavern' : 'castle', m, t === 'inn' ? 2 : 3); if (t === 'inn') { o.scale.setScalar(0.94); o.position.z = -0.18; const y = new THREE.Mesh(this.yard, m); y.castShadow = y.receiveShadow = true; g.add(y); } else o.scale.setScalar(0.62); g.add(o); return g;
  }
  /** Модель для портрета. */
  icon(t: PlaceId): THREE.Object3D { if (t === 'inn' || t === 'keep') return this.hall(t); const g = new THREE.Group(), one = (b: Batch, r = 1, a = 1) => { const q = new Batch(b.mesh.geometry, b.mesh.material as THREE.Material, null, 1); q.begin(); q.add(M.identity(), r, r, r, a); q.end(); g.add(q.mesh); }; if (t === 'keg') one(this.keg); else { one(this.rock, 0.4, 2); one(this.inner); } return g; }
  icons() { return PLACES.map((k) => { const o = this.icon(k), b = new THREE.Box3(); o.updateMatrixWorld(true); o.traverse((q) => { const g = (q as THREE.Mesh).geometry; if (g) { g.computeBoundingBox(); b.union(g.boundingBox!.clone().applyMatrix4(q.matrixWorld)); } }); return { k, o, c: b.getCenter(new THREE.Vector3()), r: b.getSize(new THREE.Vector3()).length() * (k === 'keep' ? 0.42 : 0.44) }; }); }
  private shown(q: ResNode) { return q.seen || this.d.w.reveal; }
  private put(b: Batch, x: number, y: number, z: number, r: number, s: number, c: readonly number[], a: number) { b.add(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, r, 0)), S.setScalar(s)), c[0], c[1], c[2], a); }
  update(dt: number) {
    const { w, fx, h, inView, rock } = this.d, p = w.places; if (!p) return; for (const [id, g] of this.halls) if (!w.byId.has(id)) { this.d.scene.remove(g); this.halls.delete(id); } this.t += dt; const T = this.t, all = [this.rock, this.inner, this.keg, this.bangB, this.arrowB]; for (const b of all) b.begin(); const one = [1, 1, 1];
    for (const q of w.nodes) {
      if (!isPlace(q.type) || q.dead) continue; const see = this.shown(q); if (q.type === 'inn' || q.type === 'keep') { let g = this.halls.get(q.id); if (see && !g) { g = this.hall(q.type); g.position.set(q.x, h(q.x, q.z) + 0.02, q.z); this.d.scene.add(g); this.halls.set(q.id, g); } if (g) g.visible = see && inView(q.x, q.z, 4); }
      if (!see || !inView(q.x, q.z, 3)) continue; const y = h(q.x, q.z), lit = w.isVisible(q.x, q.z);
      if (q.type === 'keg') { this.put(this.keg, q.x, y, q.z, q.v * 1.6 - 0.8, 1.15, one, 1); if (Math.random() < dt * 2) fx.glint(q.x, y + 0.5, q.z); }
      else if (q.type === 'cave') {
        this.put(this.rock, q.x, y - 0.05, q.z, 0, 1, rock, 2); this.put(this.inner, q.x, y, q.z, 0, 1, one, 1); if (Math.random() < dt * 12) fx.fire(q.x + 0.95, y + 0.86, q.z + 1.12, 0.22); const c = p.cave(q.id)!;
        if (c.phase === 'fight' && lit) { if (Math.random() < dt * 5) fx.dust(q.x, y + 0.2, q.z + 1.2, 3, 0.8); if (Math.random() < dt * 3) fx.sparks(q.x + (Math.random() - 0.5) * 0.6, y + 0.5, q.z + 0.9, 4); }
      } else { const o = p.host(q.id)!; if (q.type === 'inn' && Math.random() < dt * 2.5) fx.smoke(q.x + 0.38, y + 2.45, q.z - 0.55, 0.9, 0.42); if (!o.met || (!o.quest && !p.whyNotTalk(o))) this.put(this.bangB, q.x, y + (q.type === 'inn' ? 3.4 : 5.7) + Math.sin(T * 2.2) * 0.1, q.z, T * 1.2, 1.15, one, 1); }
    }
    for (const q of p.quests()) { if (!q.at || (q.id === 'siege' && !q.foes)) continue; const foe = q.id === 'siege' ? null : q.foes?.find((u) => !u.dead && w.isVisible(u.x, u.z)), x = foe?.x ?? q.at.x, z = foe?.z ?? q.at.z; if (q.id !== 'siege' && inView(x, z, 3)) this.put(this.arrowB, x, h(x, z) + (q.cave || q.to !== undefined ? 3.6 : 2.5) + Math.sin(T * 3) * 0.14, z, T * 1.5, 1.2, one, 1); }
    for (const u of w.units) if (u.drunk > w.time && Math.random() < dt * 5 && inView(u.x, u.z, 1)) fx.emit({ x: u.x + (Math.random() - 0.5) * 0.4, y: h(u.x, u.z) + 1.1, z: u.z + (Math.random() - 0.5) * 0.4, vy: 0.5, vx: Math.sin(T * 3) * 0.2, life: 1, s0: 0.09, s1: 0.17, r: 1, g: 0.86, b: 0.5, a: 0.75 });
    for (const b of all) b.end();
  }
}
