// Облик вооружённых башен и стен: открытая площадка вместо крыши, баллиста, котёл с маслом и горящая стрела для кнопки.
import * as THREE from 'three';
import { mergeGeos, paint } from './assets';
import type { Assets } from './assets';
import { AU, DARK, IRON, Kit, LOG, PALE, TIMBER } from './kit';
import { LAND } from './land';
import { C3, STONE } from './models';

const EMBER: C3 = [1, 0.5, 0.14], OIL: C3 = [0.78, 0.5, 0.12], kit = (lvl = 1) => new Kit(null as unknown as Assets, lvl);
/** На какой высоте срезана крыша и где стоит оружие, без учёта цоколя. */
export const DECK = { cut: 2.15, floor: 2.4 };

/** Срезать всё, что выше площадки: крыша исчезает, стены кончаются ровно под настилом. */
export function openTop(g: THREE.BufferGeometry, y: number): THREE.BufferGeometry {
  const q = g.clone(), P = q.attributes.position, ix = q.index, n = ix ? ix.count : P.count, at = (i: number) => (ix ? ix.getX(i) : i), keep: number[] = [];
  for (let i = 0; i < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (Math.min(...t.map((k) => P.getY(k))) < y - 0.01) keep.push(...t); }
  for (let i = 0; i < P.count; i++) if (P.getY(i) > y) P.setY(i, y); q.setIndex(keep); q.computeBoundingSphere(); q.computeBoundingBox(); return q;
}
/** Площадка с зубцами на месте крыши. */
export function deckGeo(lvl: number, lift: number): THREE.BufferGeometry {
  const k = kit(lvl), y = DECK.cut + lift, wood = LAND.id === 'lakes', body = wood ? LOG : STONE, rim = wood ? DARK : PALE, R = 0.86;
  k.box(1.62, 0.14, 1.62, 0, y, 0, rim).box(1.78, 0.12, 1.78, 0, y + 0.12, 0, body).box(1.5, 0.06, 1.5, 0, y + 0.2, 0, TIMBER);
  for (const s of [-1, 1]) { for (const t of [-1, 0, 1]) { const w = t ? 0.36 : 0.34; k.box(w, 0.3, 0.17, t * 0.68, y + 0.32, s * (R - 0.06), body); if (t < 1) k.box(0.17, 0.3, w, s * (R - 0.06), y + 0.32, t * 0.68 + 0.0, body); } k.box(1.7, 0.12, 0.14, 0, y + 0.22, s * (R - 0.06), body).box(0.14, 0.12, 1.7, s * (R - 0.06), y + 0.22, 0, body); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.beam([x * 0.56, y - 0.5, z * 0.56], [x * 0.8, y - 0.04, z * 0.8], 0.1, wood ? DARK : TIMBER);
  if (lvl > 3) for (const x of [-1, 1]) for (const z of [-1, 1]) k.ball(0.09, x * 0.8, y + 0.54, z * 0.8, lvl > 4 ? AU : IRON); if (lvl > 4) for (const s of [-1, 1]) k.box(1.82, 0.05, 0.04, 0, y + 0.12, s * 0.9, AU).box(0.04, 0.05, 1.82, s * 0.9, y + 0.12, 0, AU);
  k.flag(-0.78, y + 0.4, -0.78, 1.1).pennant(0, y + 0.02, 0.92, 1.1); return mergeGeos(k.L);
}
/** Баллиста: ложе, плечи с тетивой и болт. Смотрит на +z, поворачивается вокруг стойки. */
export function ballistaGeo(): THREE.BufferGeometry {
  const k = kit(); k.cyl(0.09, 0.2, 0.34, 0, -0.18, 0, TIMBER, 8).box(0.17, 0.12, 1.25, 0, 0.06, 0.05, TIMBER).box(0.62, 0.2, 0.16, 0, 0.1, 0.48, DARK).box(0.66, 0.05, 0.18, 0, 0.22, 0.48, IRON);
  for (const s of [-1, 1]) { k.cyl(0.08, 0.08, 0.32, s * 0.24, 0.12, 0.48, IRON, 8).beam([s * 0.24, 0.13, 0.5], [s * 0.6, 0.13, 0.42], 0.09, TIMBER).beam([s * 0.6, 0.13, 0.42], [s * 0.84, 0.13, 0.2], 0.07, TIMBER).beam([s * 0.84, 0.13, 0.2], [0, 0.13, -0.28], 0.022, [0.92, 0.88, 0.76]).beam([s * 0.18, 0.02, -0.42], [s * 0.3, 0.02, -0.42], 0.04, IRON); }
  k.beam([0, 0.17, -0.28], [0, 0.17, 0.8], 0.05, [0.78, 0.6, 0.36]); k.L.push(paint(new THREE.ConeGeometry(0.075, 0.24, 4).rotateX(Math.PI / 2).translate(0, 0.17, 0.9), IRON)); for (const s of [-1, 1]) k.box(0.1, 0.02, 0.16, s * 0.05, 0.17, -0.2, [0.75, 0.2, 0.16]); return mergeGeos(k.L);
}
/** Котёл с маслом на перекладине над углями. Стоит на дощатом помосте поверх стены. */
export function potGeo(): THREE.BufferGeometry {
  const k = kit(); k.box(0.86, 0.1, 0.78, 0, 0.0, 0, TIMBER).box(0.5, 0.07, 0.5, 0, 0.08, 0, IRON); for (let i = 0; i < 7; i++) k.ball(0.075, Math.cos(i * 0.9) * 0.14, 0.14, Math.sin(i * 0.9) * 0.14, i % 2 ? EMBER : [0.85, 0.28, 0.08]);
  for (const s of [-1, 1]) k.beam([s * 0.4, 0, 0.2], [s * 0.36, 0.72, 0], 0.07, TIMBER).beam([s * 0.4, 0, -0.2], [s * 0.36, 0.72, 0], 0.07, TIMBER); k.box(0.86, 0.06, 0.06, 0, 0.72, 0, DARK);
  k.cyl(0.28, 0.17, 0.3, 0, 0.42, 0, IRON, 12).cyl(0.31, 0.31, 0.06, 0, 0.57, 0, IRON, 12).cyl(0.26, 0.26, 0.03, 0, 0.6, 0, OIL, 12); for (const s of [-1, 1]) k.beam([s * 0.29, 0.56, 0], [s * 0.2, 0.72, 0], 0.03, IRON); return mergeGeos(k.L);
}
/** Горящая стрела: только для кнопки. */
export function fireArrowGeo(): THREE.BufferGeometry {
  const k = kit(); k.cyl(0.03, 0.03, 1.1, 0, 0, 0, [0.72, 0.52, 0.3], 6); for (const s of [-1, 1]) k.box(0.14, 0.24, 0.02, s * 0.08, -0.44, 0, [0.85, 0.25, 0.2]); k.cyl(0.07, 0.07, 0.16, 0, 0.46, 0, DARK, 7);
  k.L.push(paint(new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1.25, 1).translate(0, 0.52, 0), [1, 0.45, 0.1]), paint(new THREE.ConeGeometry(0.17, 0.5, 8).translate(0, 0.82, 0), [1, 0.5, 0.12]), paint(new THREE.SphereGeometry(0.13, 8, 6).translate(0.02, 0.5, 0.12), [1, 0.86, 0.32])); return mergeGeos(k.L).rotateZ(-0.7);
}
