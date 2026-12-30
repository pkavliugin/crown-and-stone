// Боевые навыки героев на экране: взлёт и приземление Антона, склянка и ядовитый туман Влады, карты Ярославы, молот Андрея.
import * as THREE from 'three';
import type { GameEvent, World } from '../sim/world';
import { Assets, mergeGeos, paint } from './assets';
import type { Fx } from './fx';
import { Batch, makeMaterial } from './materials';

type C3 = [number, number, number];
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), POISON: C3 = [0.42, 0.95, 0.22];
/** Игральная карта с золотой каймой и солнцем. */
const cardGeo = () => mergeGeos([paint(new THREE.BoxGeometry(0.3, 0.02, 0.44), [0.98, 0.72, 0.2]), paint(new THREE.BoxGeometry(0.25, 0.03, 0.39), [1, 0.95, 0.82]), paint(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 10), [0.86, 0.2, 0.14])]);
const vialGeo = () => mergeGeos([paint(new THREE.IcosahedronGeometry(0.15, 1), [0.35, 0.85, 0.25]), paint(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 7).translate(0, 0.18, 0), [0.75, 0.9, 0.8]), paint(new THREE.CylinderGeometry(0.06, 0.05, 0.07, 7).translate(0, 0.27, 0), [0.5, 0.32, 0.18])]);
/** Молот из руки Андрея: та же модель, только сама по себе и серединой в начале координат. */
function hammerGeo(a: Assets): THREE.BufferGeometry {
  const g = a.units.get('andrey')!.geo, t = g.attributes.aTool, src = g.index!, idx: number[] = [], map = new Map<number, number>(), pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (let i = 0; i < src.count; i++) { const v = src.getX(i); if (t.getX(v) !== 1) continue; let n = map.get(v); if (n === undefined) { map.set(v, (n = map.size)); for (let k = 0; k < 3; k++) { pos.push(g.attributes.position.array[v * 3 + k]); nor.push(g.attributes.normal.array[v * 3 + k]); } for (let k = 0; k < 4; k++) col.push(g.attributes.acol.array[v * 4 + k]); } idx.push(n); }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); r.setAttribute('acol', new THREE.BufferAttribute(new Uint8Array(col), 4, true)); r.setIndex(idx); r.center(); return r;
}

export class Strikes {
  private card: Batch; private vial: Batch; private hammer: Batch;
  constructor(scene: THREE.Scene, assets: Assets, private fx: Fx, private h: (x: number, z: number) => number) {
    const m = makeMaterial({ tint: true, snow: 0 }), glow = makeMaterial({ tint: true, snow: 0 }); glow.emissive.set(0xffb63a).multiplyScalar(0.3);
    this.card = new Batch(cardGeo(), glow, null, 60); this.vial = new Batch(vialGeo(), m, null, 8); this.hammer = new Batch(hammerGeo(assets), m, null, 8); scene.add(this.card.mesh, this.vial.mesh, this.hammer.mesh);
  }
  /** Огонь и дым под сапогами в полёте. */
  jets(x: number, y: number, z: number, dir: number, dt: number) {
    for (const s of [-1, 1]) { const X = x + Math.cos(dir) * 0.14 * s, Z = z - Math.sin(dir) * 0.14 * s; for (let i = dt * 60 + Math.random(); i >= 1; i--) this.fx.emit({ x: X, y: y - 0.02, z: Z, vx: (Math.random() - 0.5) * 0.4, vz: (Math.random() - 0.5) * 0.4, vy: -2.6 - Math.random(), life: 0.3, s0: 0.34, s1: 0.08, r: 1.9, g: 0.95, b: 0.3, a: 0.8, add: 1 }); if (Math.random() < dt * 30) this.fx.smoke(X, y - 0.3, Z, 0.6, 0.6); }
  }
  /** Зелёные пузырьки над отравленным. */
  sick(x: number, y: number, z: number, dt: number) { if (Math.random() < dt * 9) this.fx.emit({ x: x + (Math.random() - 0.5) * 0.5, y: y + 0.5 + Math.random() * 0.5, z: z + (Math.random() - 0.5) * 0.5, vy: 0.7, life: 0.8, s0: 0.15, s1: 0.05, r: POISON[0] * 1.3, g: POISON[1] * 1.3, b: POISON[2], a: 0.9, add: 0.6 }); }
  handle(e: Extract<GameEvent, { t: 'blow' }>, y: number, dust: C3) {
    const { x, z } = e, fx = this.fx;
    if (e.k === 'cast' && e.u.type === 'anton') { fx.dust(x, y, z, 16, 1.6, dust, 0.8); for (let i = 0; i < 14; i++) fx.fire(x, y + 0.1, z, 0.7); }
    if (e.k === 'land') { fx.burst(x, y, z, e.r * 1.15, [2.4, 1.2, 0.35]); fx.dust(x, y, z, 46, e.r * 1.3, dust, 1.1); fx.chips(x, y + 0.2, z, [0.42, 0.36, 0.3], 34); fx.sparks(x, y + 0.2, z, 20); }
    if (e.k === 'splash') { fx.burst(x, y, z, e.r * 0.8, [0.5, 1.9, 0.35]); fx.chips(x, y + 0.3, z, [0.7, 0.95, 0.75], 14); }
    if (e.k === 'card') { fx.sparks(x, y + 0.8, z, 7); fx.glint(x, y + 0.5, z); }
    if (e.k === 'smash') { fx.sparks(x, y + 0.7, z, 24); fx.burst(x, y + 0.3, z, 1, [2, 1.4, 0.6]); fx.dust(x, y, z, 12, 1.2, dust, 0.7); }
  }
  draw(w: World, more: number, dt: number) {
    for (const b of [this.card, this.vial, this.hammer]) b.begin();
    for (const m of w.blows.flying) {
      const t = m.t + more; if (t < 0) continue; const k = Math.min(1, t / m.dur), x = m.x0 + (m.x1 - m.x0) * k, z = m.z0 + (m.z1 - m.z0) * k; if (!w.isVisible(x, z)) continue; const D = Math.hypot(m.x1 - m.x0, m.z1 - m.z0), way = Math.atan2(m.x1 - m.x0, m.z1 - m.z0), y = Math.max(this.h(m.x0, m.z0) * (1 - k) + this.h(m.x1, m.z1) * k, this.h(x, z)) + 0.85, arc = 4 * k * (1 - k);
      if (m.kind === 'card') { this.card.add(M.compose(P.set(x, y + arc * 0.25 * (1 + (m.id % 3)), z), Q.setFromEuler(E.set(0.15, way + t * 26, 0.35 * ((m.id % 3) - 1), 'YXZ')), S.setScalar(1.25))); if (Math.random() < dt * 40) this.fx.emit({ x, y: y + arc * 0.25, z, life: 0.3, s0: 0.16, s1: 0.03, r: 2.2, g: 1.6, b: 0.6, a: 0.7, add: 1 }); }
      else if (m.kind === 'vial') { const Y = y + arc * D * 0.22; this.vial.add(M.compose(P.set(x, Y, z), Q.setFromEuler(E.set(t * 11, way, 0, 'YXZ')), S.setScalar(1.5)), 0.25, 0.75, 0.15); if (Math.random() < dt * 40) this.fx.emit({ x, y: Y, z, life: 0.5, s0: 0.12, s1: 0.03, r: 0.4, g: 1.1, b: 0.2, a: 0.6, add: 0.4 }); }
      else { const Y = y + arc * D * 0.06; this.hammer.add(M.compose(P.set(x, Y, z), Q.setFromEuler(E.set((m.back ? -1 : 1) * t * 17, way, 0, 'YXZ')), S.setScalar(1.3))); if (Math.random() < dt * 30) this.fx.emit({ x, y: Y, z, life: 0.3, s0: 0.4, s1: 0.1, r: 0.9, g: 0.85, b: 0.75, a: 0.25 }); }
    }
    for (const b of [this.card, this.vial, this.hammer]) b.end();
    for (const q of w.blows.mists) { if (!w.isVisible(q.x, q.z)) continue; const n = Math.min(1, (q.until - w.time) / 1.2); for (let i = q.r * q.r * 6 * n * dt + Math.random(); i >= 1; i--) { const a = Math.random() * 6.28, r = q.r * Math.sqrt(Math.random()) * 0.95, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; this.fx.emit({ x, y: this.h(x, z) + 0.15 + Math.random() * 0.5, z, vx: -Math.sin(a) * 0.35, vz: Math.cos(a) * 0.35, vy: 0.2, life: 1.3 + Math.random() * 0.6, s0: 0.6, s1: 1.7, r: POISON[0], g: POISON[1], b: POISON[2], a: 0.3, drag: 0.2 }); } }
  }
}
