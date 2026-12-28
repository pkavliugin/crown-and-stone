// Модели редких находок: места на карте, золотые знаки над ними, пушка, жаровни и механизм для зданий.
import * as THREE from 'three';
import { hash2 } from '../sim/rng';
import { Assets, mergeGeos, paint } from './assets';

type C3 = [number, number, number];
const STONE: C3 = [0.6, 0.63, 0.66], PALE: C3 = [0.74, 0.74, 0.72], DARK: C3 = [0.36, 0.38, 0.42], WOOD: C3 = [0.45, 0.28, 0.18], IRON: C3 = [0.2, 0.22, 0.26], GOLD: C3 = [0.98, 0.76, 0.24], PAPER: C3 = [0.95, 0.88, 0.7], WAX: C3 = [0.72, 0.2, 0.15];
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: C3, r = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(r).translate(x, y, z), c);
const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: C3, n = 10) => paint(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), c);
const put = (a: Assets, n: string, s: number, x: number, y: number, z: number, r = 0) => a.merged(n).clone().rotateY(r).scale(s, s, s).translate(x, y, z);

/** Алтарь: ступени, жертвенник и четыре обломанных столба по углам. */
function altar(): THREE.BufferGeometry {
  const L = [cyl(0.95, 1.05, 0.16, 0, 0.06, 0, DARK, 8), cyl(0.72, 0.8, 0.16, 0, 0.2, 0, STONE, 8), cyl(0.24, 0.32, 0.5, 0, 0.5, 0, PALE, 8), cyl(0.42, 0.3, 0.14, 0, 0.8, 0, STONE, 8)];
  for (let i = 0; i < 4; i++) { const t = i * 1.5708 + 0.785, h = 0.55 + hash2(i, 3) * 0.75, x = Math.cos(t) * 0.86, z = Math.sin(t) * 0.86; L.push(cyl(0.1, 0.12, h, x, h / 2 + 0.1, z, PALE, 7), box(0.28, 0.1, 0.28, x, 0.17, z, STONE)); if (i % 2) L.push(box(0.26, 0.09, 0.26, x, h + 0.12, z, STONE, 0.3)); }
  return mergeGeos(L);
}
/** Библиотека: разрушенный зал с колоннами, полки с книгами и свитки. */
function library(a: Assets): THREE.BufferGeometry {
  const L = [box(3.1, 0.18, 3.1, 0, 0.06, 0, DARK), box(2.8, 0.14, 2.8, 0, 0.2, 0, STONE), box(2.7, 1.5, 0.26, 0, 0.95, -1.2, PALE), box(0.9, 0.55, 0.26, -0.7, 1.9, -1.2, PALE), box(0.26, 1.05, 1.5, -1.2, 0.75, -0.5, PALE), box(0.26, 0.6, 0.7, 1.2, 0.55, -0.85, PALE)];
  [[-1.1, 1.1, 1.5], [-0.38, 1.15, 0.7], [0.4, 1.15, 1.7], [1.12, 1.1, 1.65], [1.12, 0.2, 0.55]].forEach(([x, z, h]) => L.push(cyl(0.13, 0.16, h, x, h / 2 + 0.25, z, PALE, 8), box(0.4, 0.1, 0.4, x, 0.3, z, STONE), box(0.38, 0.1, 0.38, x, h + 0.28, z, STONE)));
  L.push(box(1.05, 0.2, 0.4, 0.76, 2.1, 1.13, PALE)); const BOOK: C3[] = [WAX, [0.24, 0.32, 0.55], [0.6, 0.45, 0.2], [0.45, 0.25, 0.4]];
  for (const [x, z, r] of [[-0.55, -0.92, 0], [0.55, -0.92, 0]] as const) { L.push(box(0.95, 0.08, 0.32, x, 0.32, z, WOOD, r), box(0.95, 0.08, 0.32, x, 0.82, z, WOOD), box(0.95, 0.08, 0.32, x, 1.3, z, WOOD), box(0.07, 1.05, 0.34, x - 0.48, 0.8, z, WOOD), box(0.07, 1.05, 0.34, x + 0.48, 0.8, z, WOOD)); for (let i = 0; i < 14; i++) { const h = 0.26 + hash2(i, 7) * 0.1; if (hash2(i, 11) > 0.12) L.push(box(0.09, h, 0.22, x - 0.38 + (i % 7) * 0.125, (i < 7 ? 0.36 : 0.86) + h / 2, z + 0.02, BOOK[(hash2(i, 5) * 4) | 0])); } }
  for (let i = 0; i < 6; i++) L.push(paint(new THREE.CylinderGeometry(0.055, 0.055, 0.4, 7).rotateZ(Math.PI / 2).rotateY(i * 1.3).translate(-0.62 + hash2(i, 2) * 0.5, 0.33 + (i % 2) * 0.1, 0.25 + hash2(i, 8) * 0.4), PAPER));
  L.push(put(a, 'rock3g', 0.5, 0.95, 0.2, -0.3, 1)); return mergeGeos(L);
}
/** Темница: бревенчатая клеть на каменном основании, цепи и бочки стражи. */
function prison(a: Assets): THREE.BufferGeometry {
  const L = [box(2.5, 0.3, 2.3, -0.1, 0.1, -0.15, DARK), box(2.2, 0.08, 2.0, -0.1, 0.28, -0.15, WOOD), box(2.5, 0.16, 2.3, -0.1, 1.95, -0.15, WOOD)];
  for (const x of [-1.15, 0.95]) for (const z of [-1.1, 0.8]) L.push(box(0.2, 1.95, 0.2, x, 1.0, z, WOOD)); for (let i = 1; i < 7; i++) { const x = -1.15 + i * 0.3; for (const z of [0.8, -1.1]) L.push(cyl(0.035, 0.035, 1.65, x, 1.1, z, IRON, 5)); const z = -1.1 + i * 0.272; for (const X of [-1.15, 0.95]) L.push(cyl(0.035, 0.035, 1.65, X, 1.1, z, IRON, 5)); }
  for (const y of [0.75, 1.45]) L.push(box(2.1, 0.06, 0.06, -0.1, y, 0.8, IRON), box(0.06, 0.06, 1.9, 0.95, y, -0.15, IRON)); L.push(box(0.26, 0.3, 0.12, 0.2, 1.1, 0.88, GOLD), paint(new THREE.TorusGeometry(0.1, 0.03, 5, 10, Math.PI).translate(0.2, 1.25, 0.88), IRON));
  const roof = (s: number) => paint(new THREE.BoxGeometry(1.45, 0.1, 2.5).rotateZ(-0.42 * s).translate(-0.1 + 0.6 * s, 2.28, -0.15), [0.42, 0.3, 0.2]); L.push(roof(1), roof(-1));
  L.push(put(a, 'barrel', 1.6, 1.3, 0, 0.9), put(a, 'crate', 1.5, 1.28, 0, 0.3, 0.4), put(a, 'weaponrack', 1.5, -0.9, 0, 1.25, 0.1)); return mergeGeos(L);
}
/** Золотые знаки парят над местом, пока находка не взята: чаша, раскрытая книга, корона. */
const cup = () => mergeGeos([cyl(0.3, 0.12, 0.32, 0, 0.18, 0, GOLD, 12), cyl(0.05, 0.05, 0.2, 0, -0.06, 0, GOLD, 8), cyl(0.09, 0.2, 0.07, 0, -0.18, 0, GOLD, 12), paint(new THREE.IcosahedronGeometry(0.07, 0).translate(0, 0.18, 0.25), WAX)]);
const book = () => mergeGeos([-1, 1].flatMap((s) => [paint(new THREE.BoxGeometry(0.42, 0.05, 0.56).translate(0.21 * s, 0, 0).rotateZ(0.32 * s), WAX), paint(new THREE.BoxGeometry(0.38, 0.09, 0.5).translate(0.19 * s, 0.06, 0).rotateZ(0.32 * s), PAPER), paint(new THREE.BoxGeometry(0.05, 0.1, 0.57).translate(0.4 * s, 0.03, 0).rotateZ(0.32 * s), GOLD)]));
export const crown = () => { const L = [cyl(0.24, 0.22, 0.1, 0, 0, 0, GOLD, 12)]; for (let i = 0; i < 6; i++) { const t = i * 1.0472; L.push(paint(new THREE.ConeGeometry(0.08, 0.22, 4).translate(Math.cos(t) * 0.2, 0.14, Math.sin(t) * 0.2), GOLD), paint(new THREE.IcosahedronGeometry(0.035, 0).translate(Math.cos(t) * 0.2, 0.27, Math.sin(t) * 0.2), i % 2 ? WAX : [0.3, 0.5, 0.9])); } return mergeGeos(L); };
/** Печать: золотой диск с сургучом. */
export const sealGeo = () => mergeGeos([cyl(0.42, 0.42, 0.1, 0, 0, 0, GOLD, 16), cyl(0.3, 0.32, 0.08, 0, 0.08, 0, WAX, 12), cyl(0.1, 0.1, 0.06, 0, 0.14, 0, GOLD, 5)]);
export const siteGeos = (a: Assets) => ({ altar: altar(), library: library(a), prison: prison(a) });
export const signGeos = () => ({ altar: cup(), library: book(), prison: crown() });
/** Тот же светильник с пламенем: только для портрета в интерфейсе. */
export const flameGeo = () => mergeGeos([brazierGeo(), paint(new THREE.ConeGeometry(0.17, 0.5, 7).translate(0, 0.3, 0), [1, 0.5, 0.12]), paint(new THREE.ConeGeometry(0.1, 0.32, 6).translate(0.04, 0.24, 0.1), [1, 0.85, 0.3])]);
/** Высота знака над землёй. */
export const SIGN_Y = { altar: 1.35, library: 2.55, prison: 3.1 };

/** Каменная башенка с площадкой под пушку; ствол отдельно, он поворачивается к врагу. */
export function cannonGeos(): { base: THREE.BufferGeometry; gun: THREE.BufferGeometry } {
  const B = [cyl(0.52, 0.62, 1.9, 0, 0.95, 0, STONE, 10), cyl(0.7, 0.55, 0.22, 0, 1.95, 0, PALE, 10), cyl(0.66, 0.66, 0.08, 0, 2.08, 0, WOOD, 10)]; for (let i = 0; i < 8; i++) { const t = i * 0.7854; B.push(paint(new THREE.BoxGeometry(0.22, 0.2, 0.14).rotateY(-t + Math.PI / 2).translate(Math.cos(t) * 0.64, 2.17, Math.sin(t) * 0.64), PALE)); }
  const tube = (r0: number, r1: number, l: number, z: number, c: C3) => paint(new THREE.CylinderGeometry(r0, r1, l, 12).rotateX(Math.PI / 2).translate(0, 0, z), c); const G = [tube(0.13, 0.18, 1.0, 0.28, IRON), tube(0.17, 0.17, 0.09, 0.76, GOLD), tube(0.19, 0.19, 0.08, 0.1, GOLD), paint(new THREE.SphereGeometry(0.18, 10, 6).translate(0, 0, -0.22), IRON)].map((g) => g.rotateX(-0.12));
  G.push(box(0.1, 0.26, 0.6, -0.22, -0.14, 0, WOOD), box(0.1, 0.26, 0.6, 0.22, -0.14, 0, WOOD)); for (const x of [-0.31, 0.31]) G.push(paint(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 10).rotateZ(Math.PI / 2).translate(x, -0.16, 0.08), WOOD)); return { base: mergeGeos(B), gun: mergeGeos(G) };
}
/** Зубчатое колесо со спицами, ось вдоль z. */
export function gearGeo(): THREE.BufferGeometry {
  const L = [paint(new THREE.TorusGeometry(0.52, 0.08, 5, 18), WOOD), paint(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 8).rotateX(Math.PI / 2), GOLD)]; for (let i = 0; i < 10; i++) { const t = i * 0.6283; L.push(paint(new THREE.BoxGeometry(0.16, 0.16, 0.15).translate(0.65, 0, 0).rotateZ(t), GOLD)); if (i < 6) L.push(paint(new THREE.BoxGeometry(0.5, 0.07, 0.07).translate(0.27, 0, 0).rotateZ(i * 1.0472), WOOD)); } return mergeGeos(L);
}
/** Жаровня на кронштейне у башни. */
export const brazierGeo = () => mergeGeos([cyl(0.17, 0.09, 0.16, 0, 0, 0, IRON, 8), cyl(0.03, 0.03, 0.35, 0, -0.2, 0, IRON, 5), box(0.05, 0.05, 0.4, 0, -0.32, -0.18, IRON)]);
