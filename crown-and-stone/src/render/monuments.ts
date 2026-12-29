// Памятники: фонтан, мастер с молотом и колонна победы. Лепятся в коде из простых форм.
import * as THREE from 'three';
import { mergeGeos, paint } from './assets';
import type { C3 } from './models';

const PALE: C3 = [0.8, 0.79, 0.75], STONE: C3 = [0.64, 0.66, 0.68], DEEP: C3 = [0.5, 0.52, 0.55], GOLD: C3 = [0.95, 0.72, 0.25], BRONZE: C3 = [0.38, 0.58, 0.52], DARK: C3 = [0.2, 0.33, 0.33], WATER: C3 = [0.3, 0.62, 0.82], FOAM: C3 = [0.8, 0.93, 1], WHITE: C3 = [0.95, 0.95, 0.95];
// Бронза с зелёной патиной: коричневую шейдер принял бы за доски.
type P3 = [number, number, number];
const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: C3, n = 12, team = 0) => paint(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), c, team);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: C3, team = 0) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c, team);
const ball = (r: number, x: number, y: number, z: number, c: C3, sx = 1, sy = 1, sz = 1) => paint(new THREE.SphereGeometry(r, 12, 8).scale(sx, sy, sz).translate(x, y, z), c);
/** Тело вращения по точкам профиля [радиус, высота]. */
const lathe = (pts: [number, number][], c: C3, n = 20) => paint(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), c);
/** Сужающийся стержень от точки к точке: руки, ноги, рукояти. */
export function limb(a: P3, b: P3, r0: number, r1: number, c: C3, n = 8) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const m = A.addScaledVector(d, 0.5); return paint(g.translate(m.x, m.y, m.z), c);
}
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, s = 1, r = 0) => g.rotateY(r).scale(s, s, s).translate(x, y, z);
/** Туловище с головой и ногами, рост 1. Руки у каждой статуи свои. */
export function body(c: C3, trim: C3) {
  return [limb([-0.08, 0, 0.02], [-0.07, 0.46, 0], 0.062, 0.078, c), limb([0.1, 0, -0.04], [0.07, 0.46, 0], 0.062, 0.078, c), box(0.1, 0.06, 0.18, -0.08, 0.03, 0.05, c), box(0.1, 0.06, 0.18, 0.1, 0.03, -0.01, c),
    lathe([[0, 0.34], [0.2, 0.34], [0.15, 0.52], [0.14, 0.56], [0.19, 0.76], [0.13, 0.82], [0, 0.84]], c, 10).scale(1, 1, 0.72), cyl(0.155, 0.16, 0.045, 0, 0.545, 0, trim, 10).scale(1, 1, 0.76), limb([0, 0.8, 0], [0, 0.88, 0], 0.055, 0.05, c), ball(0.095, 0, 0.94, 0.01, c, 0.92, 1.1, 1)];
}

/** Чаша на ножке, вода через край и струи. */
export function fountainGeo(): THREE.BufferGeometry {
  const L = [cyl(0.97, 0.99, 0.1, 0, 0.04, 0, DEEP, 8), lathe([[0.7, 0.09], [0.86, 0.09], [0.84, 0.16], [0.8, 0.3], [0.9, 0.36], [0.9, 0.42], [0.76, 0.42], [0.74, 0.3], [0.7, 0.16]], PALE, 24), cyl(0.76, 0.76, 0.03, 0, 0.32, 0, WATER, 24)];
  for (let i = 0; i < 8; i++) L.push(at(box(0.12, 0.3, 0.07, 0, 0.24, 0.84, STONE), 0, 0, 0, 1, i * 0.7854));
  L.push(lathe([[0, 0.3], [0.25, 0.32], [0.2, 0.42], [0.1, 0.52], [0.13, 0.66], [0.09, 0.8], [0.16, 0.92], [0.4, 1.04], [0.45, 1.12], [0.4, 1.13], [0.36, 1.08], [0, 1.08]], PALE, 20), cyl(0.38, 0.38, 0.02, 0, 1.1, 0, WATER, 20));
  L.push(lathe([[0, 1.08], [0.09, 1.1], [0.06, 1.24], [0.08, 1.32], [0.17, 1.39], [0.19, 1.44], [0.05, 1.45], [0, 1.45]], PALE, 14), ball(0.085, 0, 1.54, 0, GOLD), limb([0, 1.6, 0], [0, 1.74, 0], 0.035, 0.005, GOLD));
  for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.39, up = i % 2 === 0, r0 = up ? 0.1 : 0.42, y0 = up ? 1.46 : 1.13, r1 = up ? 0.3 : 0.62, y1 = up ? 1.1 : 0.33, h = up ? 0.12 : 0.05; const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(Math.cos(a) * r0, y0, Math.sin(a) * r0), new THREE.Vector3(Math.cos(a) * r1, y0 + h, Math.sin(a) * r1), new THREE.Vector3(Math.cos(a) * r1, y1, Math.sin(a) * r1)); L.push(paint(new THREE.TubeGeometry(c, 8, up ? 0.018 : 0.026, 5), FOAM), cyl(0.06, 0.075, 0.012, Math.cos(a) * r1, y1 + 0.012, Math.sin(a) * r1, FOAM, 8)); }
  return mergeGeos(L);
}

/** Бронзовый мастер поднял молот над наковальней. */
export function mastersGeo(): THREE.BufferGeometry {
  const L = [box(1.86, 0.12, 1.86, 0, 0.04, 0, DEEP), box(1.56, 0.12, 1.56, 0, 0.16, 0, STONE), box(1.16, 0.62, 1.04, 0, 0.52, 0, PALE), box(1.28, 0.1, 1.16, 0, 0.25, 0, STONE), box(1.3, 0.11, 1.18, 0, 0.87, 0, STONE), box(0.66, 0.34, 0.03, 0, 0.55, 0.525, GOLD), box(0.58, 0.26, 0.03, 0, 0.55, 0.535, BRONZE)];
  // на табличке скрещены молот и резец
  for (const s of [-1, 1]) L.push(paint(new THREE.BoxGeometry(0.32, 0.03, 0.02).rotateZ(s * 0.62).translate(0, 0.55, 0.555), GOLD)); for (const [x, y] of [[0.12, 0.64], [-0.12, 0.64]]) L.push(box(0.09, 0.05, 0.02, x, y, 0.556, GOLD));
  const B = body(BRONZE, DARK); B.push(box(0.2, 0.34, 0.03, 0, 0.4, 0.125, DARK), ball(0.085, 0, 0.885, 0.045, DARK, 0.85, 0.75, 0.7), cyl(0.1, 0.1, 0.035, 0, 0.985, 0, DARK, 10));
  B.push(limb([-0.18, 0.74, 0], [-0.3, 0.9, 0.08], 0.062, 0.05, BRONZE), limb([-0.3, 0.9, 0.08], [-0.24, 1.12, 0.16], 0.05, 0.042, BRONZE), limb([-0.17, 1.02, 0.16], [-0.42, 1.38, 0.16], 0.022, 0.022, DARK), paint(new THREE.BoxGeometry(0.3, 0.13, 0.13).rotateZ(0.6).translate(-0.42, 1.38, 0.16), GOLD));
  B.push(limb([0.18, 0.74, 0], [0.27, 0.56, 0.1], 0.062, 0.05, BRONZE), limb([0.27, 0.56, 0.1], [0.24, 0.46, 0.27], 0.05, 0.042, BRONZE)); L.push(at(mergeGeos(B), -0.16, 0.92, -0.08, 1.2, 0.12));
  L.push(box(0.2, 0.1, 0.18, 0.28, 0.97, 0.26, DARK), box(0.13, 0.17, 0.12, 0.28, 1.08, 0.26, DARK), box(0.42, 0.12, 0.18, 0.28, 1.21, 0.26, DARK), paint(new THREE.ConeGeometry(0.075, 0.22, 8).rotateZ(-Math.PI / 2).translate(0.59, 1.22, 0.26), DARK));
  // тёсаный камень и инструмент у подножия
  L.push(paint(new THREE.BoxGeometry(0.3, 0.2, 0.24).rotateY(0.5).translate(-0.62, 0.3, 0.6), PALE), paint(new THREE.BoxGeometry(0.22, 0.16, 0.2).rotateY(-0.3).translate(0.66, 0.29, 0.62), STONE)); return mergeGeos(L);
}

/** Высокая колонна с лентой побед, наверху король с поднятым мечом. */
export function columnGeo(): THREE.BufferGeometry {
  const L = [box(1.9, 0.12, 1.9, 0, 0.04, 0, DEEP), box(1.62, 0.13, 1.62, 0, 0.16, 0, STONE), box(1.34, 0.13, 1.34, 0, 0.28, 0, STONE), box(0.98, 0.6, 0.98, 0, 0.62, 0, PALE), box(1.1, 0.09, 1.1, 0, 0.96, 0, STONE)], H0 = 1.0, H1 = 3.0;
  for (let i = 0; i < 4; i++) { L.push(at(box(0.5, 0.4, 0.03, 0, 0.62, 0.495, WHITE, 1), 0, 0, 0, 1, i * 1.5708), at(lathe([[0, 0], [0.11, 0.03], [0.12, 0.08], [0, 0.09]], GOLD, 10).rotateX(Math.PI / 2), 0, 0, 0, 1), box(0.16, 0.16, 0.16, (i % 2 ? 1 : -1) * 0.74, 0.42, (i > 1 ? 1 : -1) * 0.74, STONE), ball(0.1, (i % 2 ? 1 : -1) * 0.74, 0.57, (i > 1 ? 1 : -1) * 0.74, GOLD)); L.splice(L.length - 3, 1, paint(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 12).rotateX(Math.PI / 2).translate(0, 0.62, 0.52).rotateY(i * 1.5708), GOLD)); }
  L.push(cyl(0.36, 0.4, 0.1, 0, H0 + 0.05, 0, STONE, 18), cyl(0.25, 0.3, H1 - H0, 0, (H0 + H1) / 2, 0, PALE, 18), cyl(0.33, 0.27, 0.08, 0, H1 + 0.02, 0, GOLD, 18), cyl(0.42, 0.3, 0.12, 0, H1 + 0.11, 0, PALE, 18), box(0.8, 0.09, 0.8, 0, H1 + 0.21, 0, STONE), cyl(0.27, 0.32, 0.12, 0, H1 + 0.31, 0, PALE, 14));
  class Coil extends THREE.Curve<THREE.Vector3> { getPoint(t: number) { const a = t * 6.2832 * 3.5, y = H0 + 0.22 + t * (H1 - H0 - 0.42), r = 0.3 - 0.05 * ((y - H0) / (H1 - H0)); return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); } }
  const ribbon = new THREE.TubeGeometry(new Coil(), 110, 0.035, 5), n = 16; L.push(paint(ribbon, GOLD));
  for (let i = 0; i < n; i++) { const p = new Coil().getPoint((i + 0.5) / n), a = Math.atan2(p.z, p.x); L.push(paint(new THREE.BoxGeometry(0.03, 0.15, 0.055).translate(0.015, 0.12, 0).rotateY(-a).translate(p.x * 0.92, p.y, p.z * 0.92), BRONZE)); }
  const K = body(WHITE, GOLD); for (let i = 0; i < 6; i++) { const a = i * 1.0472; K.push(paint(new THREE.ConeGeometry(0.028, 0.09, 4).translate(Math.cos(a) * 0.082, 1.075, Math.sin(a) * 0.082), GOLD)); } K.push(cyl(0.1, 0.1, 0.05, 0, 1.02, 0, GOLD, 12));
  K.push(limb([0.18, 0.74, 0], [0.28, 0.93, 0.05], 0.06, 0.05, WHITE), limb([0.28, 0.93, 0.05], [0.25, 1.15, 0.08], 0.05, 0.04, WHITE), paint(new THREE.BoxGeometry(0.055, 0.55, 0.02).translate(0.25, 1.5, 0.08), GOLD), box(0.2, 0.035, 0.05, 0.25, 1.22, 0.08, BRONZE), limb([0.25, 1.08, 0.08], [0.25, 1.22, 0.08], 0.02, 0.02, BRONZE), limb([-0.18, 0.74, 0], [-0.29, 0.56, 0.06], 0.06, 0.05, WHITE));
  K.push(paint(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 14).rotateX(Math.PI / 2).rotateY(-0.4).translate(-0.29, 0.52, 0.14), WHITE, 1), ball(0.05, -0.31, 0.52, 0.17, BRONZE)); K.push(paint(new THREE.CylinderGeometry(0.14, 0.27, 0.72, 10, 1, false, Math.PI * 0.62, Math.PI * 0.76).scale(1, 1, 0.72).translate(0, 0.42, -0.03), WHITE, 1));
  L.push(at(mergeGeos(K), 0, H1 + 0.36, 0, 0.9, 0.2)); return mergeGeos(L);
}
