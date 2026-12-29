// Уровни IV и V: здания тянутся вверх, а в эпоху «Империя» получают золотые главы, ограды и статуи.
import * as THREE from 'three';
import { BuildingId, isShore } from '../sim/defs';
import { Assets, mergeGeos, paint } from './assets';
import { AU, DARK, GLASS, IRON, Kit, LEAF, PALE, PAPER, PLASTER, TIMBER } from './kit';
import { LAND } from './land';
import { STONE } from './models';

/** Золотая глава на барабане с окнами. y это низ барабана. */
export function crown(k: Kit, x: number, z: number, y: number, r: number, h = r * 1.1) {
  const t = LAND.id === 'lakes' ? PALE : PLASTER; k.cyl(r * 1.16, r * 1.2, 0.09, x, y + 0.04, z, PALE, 12).cyl(r, r, h, x, y + h / 2, z, t, 12); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; k.arch(x + Math.sin(a) * r * 0.99, y + h * 0.2, z + Math.cos(a) * r * 0.99, r * 0.36, h * 0.62, a, GLASS); }
  if (LAND.id === 'lakes') return k.cyl(r * 1.14, r * 1.06, 0.07, x, y + h, z, AU, 12).onion(x, y + h, z, r * 0.95, AU, 0); if (LAND.id === 'passes') return k.cyl(r * 1.16, r * 1.06, 0.08, x, y + h, z, AU, 12).tent(x, y + h + 0.03, z, r * 1.2, r * 2.6, 8, AU, 0).tip(x, y + h + r * 2.6, z, 0.9);
  return k.cyl(r * 1.14, r * 1.06, 0.07, x, y + h, z, AU, 12).dome(x, y + h, z, r * 0.98, AU, 0);
}
/** Золотая статуя: витязь с поднятым мечом или мастер со свитком. */
export function statue(k: Kit, x: number, z: number, y: number, s: number, sword = true) {
  k.lathe([[0.15, 0], [0.13, 0.12], [0.085, 0.34], [0.12, 0.52], [0.1, 0.6], [0.035, 0.64]].map(([a, b]) => [a * s, b * s] as [number, number]), x, y, z, AU, 0, 10).ball(0.075 * s, x, y + 0.71 * s, z, AU);
  if (sword) k.beam([x + 0.09 * s, y + 0.55 * s, z], [x + 0.2 * s, y + 0.72 * s, z + 0.03 * s], 0.05 * s, AU).beam([x + 0.2 * s, y + 0.68 * s, z + 0.03 * s], [x + 0.17 * s, y + 1.16 * s, z + 0.02 * s], 0.032 * s, AU).box(0.12 * s, 0.03 * s, 0.03 * s, x + 0.195 * s, y + 0.77 * s, z + 0.03 * s, AU); else k.beam([x + 0.08 * s, y + 0.5 * s, z], [x + 0.13 * s, y + 0.42 * s, z + 0.14 * s], 0.05 * s, AU).box(0.12 * s, 0.03 * s, 0.1 * s, x + 0.08 * s, y + 0.42 * s, z + 0.17 * s, PAPER);
  return k.beam([x - 0.09 * s, y + 0.55 * s, z], [x - 0.14 * s, y + 0.34 * s, z + 0.05 * s], 0.05 * s, AU);
}
/** Основание: на четвёртом уровне фонари по углам, на пятом золотая ограда с трёх сторон и статуи у входа. */
export function court(k: Kit, l: number, h: number) {
  const q = h - 0.13; if (l < 5) { for (const s of [-1, 1]) k.lantern(s * q, q, 0.85); return; }
  const rail = (x0: number, z0: number, x1: number, z1: number) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.24); k.beam([x0, 0.36, z0], [x1, 0.36, z1], 0.045, AU).beam([x0, 0.12, z0], [x1, 0.12, z1], 0.05, PALE); for (let i = 1; i < n; i++) k.cyl(0.016, 0.022, 0.24, x0 + ((x1 - x0) * i) / n, 0.24, z0 + ((z1 - z0) * i) / n, AU, 5); };
  rail(-q, -q, q, -q); rail(-q, -q, -q, q); rail(q, -q, q, q); for (const s of [-1, 1]) { k.box(0.26, 0.42, 0.26, s * q, 0.2, q, PALE).box(0.31, 0.05, 0.31, s * q, 0.42, q, STONE); statue(k, s * q, q, 0.44, 0.62); }
}

/** Золотой поясок по краю основания. */
function rim(k: Kit, r: number, y: number) { for (const s of [-1, 1]) k.box(r * 2, 0.08, 0.07, 0, y, s * r, AU).box(0.07, 0.08, r * 2, s * r, y, 0, AU); }
/** Золотая маковка на самой верхней точке башни. */
export function finial(y: number): THREE.BufferGeometry { const k = new Kit(null as unknown as Assets, 5); crown(k, 0, 0, y - 0.28, 0.27, 0.18); return mergeGeos(k.L); }
type Grow = (k: Kit, l: number, cannon: boolean) => unknown;
const TOP: Partial<Record<BuildingId, Grow>> = {
  lumbermill: (k, l) => { k.storey(-1.05, -1.02, 0.56, 2.0, 0.85, false, 0.6).wing(0.55, 1.45, -1.42, -0.5, 1.7, 0.5); if (l > 4) crown(k, -1.05, -1.02, 2.85, 0.3); },
  mine: (k, l) => { k.tower(-1.02, -0.95, 0.36, 2.2).put('goldLarge', 1.4, -1.25, 0.0, 0.75, 0.6).put('goldLarge', 1.2, 1.3, 0.0, 0.45, 0.2); if (l > 4) { crown(k, 1.02, -0.95, 1.9, 0.4); crown(k, -1.02, -0.95, 2.35, 0.4); } },
  windmill: (k, l) => { k.tower(1.1, -1.05, 0.34, 2.1).put('haybale', 1.2, 1.15, 0.05, 0.35); if (l > 4) { crown(k, -1.02, -1.0, 1.7, 0.42); crown(k, 1.1, -1.05, 2.25, 0.36); } },
  granary: (k, l) => { k.storey(0, -0.45, 0.62, 2.35, 0.75, false, 0.5).put('sack', 3, 0.5, 0.05, 1.15).put('sack', 3, 0.3, 0.05, 1.25, 1); if (l > 4) { crown(k, 0, -0.45, 3.05, 0.34); for (const s of [-1, 1]) crown(k, s * 1.1, -1.08, 1.9, 0.38); } },
  tavern: (k, l) => { k.storey(0.98, -0.98, 0.62, 2.55, 0.9, false, 0.6).lantern(-0.3, 1.38).lantern(0.3, 1.38).bed(0, 1.42, 0.4, 0.14); if (l > 4) { crown(k, 0.98, -0.98, 3.4, 0.33); k.tower(-1.18, -1.1, 0.32, 2.1); crown(k, -1.18, -1.1, 2.2, 0.36); } },
  church: (k, l) => { k.tower(0, -1.12, 0.42, 3.1); for (const s of [-1, 1]) k.arch(s * 1.46, 0.3, -0.28, 0.4, 0.6, (s * Math.PI) / 2, AU, 0.3); if (l > 4) { crown(k, 0, -1.12, 3.2, 0.5); for (const s of [-1, 1]) crown(k, s * 1.08, 0.72, 2.0, 0.34); } },
  blacksmith: (k, l) => { k.storey(1.02, -1.0, 0.6, 1.85, 0.75, true, 0.55).chimney(0.25, -1.12, 1.2, 1.35, 0.34).put('goldBars', 0.3, -0.75, 0.05, 1.25, -0.3); if (l > 4) { crown(k, 1.02, -1.0, 2.55, 0.34); k.cyl(0.24, 0.2, 0.12, -0.95, 2.55, -1.1, AU, 10); } },
  barracks: (k, l) => { k.storey(0, -0.3, 1.05, 3.95, 0.95, true, 0.8); for (const s of [-1, 1]) k.tower(s * 1.62, -1.6, 0.36, 3.0); if (l > 4) { crown(k, 0, -0.3, 4.9, 0.52); for (const s of [-1, 1]) crown(k, s * 1.62, -1.6, 3.1, 0.4); } },
  archery: (k, l) => { k.tower(1.45, -1.3, 0.46, 2.9).wing(-0.95, 1.05, -1.9, -1.25, 2.1, 0.55); if (l > 4) { crown(k, -1.32, -1.25, 2.5, 0.52); crown(k, 1.45, -1.3, 3.05, 0.52); } },
  stables: (k, l) => { k.storey(0.6, -1.55, 0.62, 2.15, 0.7, false, 0.5).tower(1.6, -1.5, 0.38, 2.7); if (l > 4) { crown(k, 0.6, -1.55, 2.8, 0.34); crown(k, -1.5, -1.5, 2.6, 0.48); k.box(0.5, 0.3, 0.5, 1.4, 0.12, 1.4, PALE); statue(k, 1.4, 1.4, 0.27, 1); } },
  workshop: (k, l) => { k.storey(-0.95, -1.15, 0.72, 2.5, 0.85, false, 0.6).tower(1.4, -1.4, 0.4, 2.6); if (l > 4) { crown(k, -0.95, -1.15, 3.3, 0.38); crown(k, 1.4, -1.4, 2.75, 0.45); k.ball(0.11, -1.62, 3.2, 0.75, AU); } },
  market: (k, l) => { k.storey(-1.38, -1.35, 0.68, 2.25, 0.85, false, 0.6).stall(1.4, 0.25, -1.2, 1).storey(1.38, -1.42, 0.8, 1.5, 0.95, false, 0.6); if (l > 4) { crown(k, -1.38, -1.35, 3.05, 0.38); crown(k, 1.38, -1.42, 2.4, 0.42); } },
  academy: (k, l) => { k.wing(-1.2, 1.2, -1.92, -1.35, 2.3, 0.55).tower(0, -1.7, 0.4, 3.6); if (l > 4) { crown(k, 0, -1.7, 3.75, 0.48); for (const s of [-1, 1]) crown(k, s * 1.45, -0.9, 2.42, 0.42); k.box(0.36, 0.5, 0.36, 0, 0.2, 1.72, PALE); statue(k, 0, 1.72, 0.45, 1, false); } },
  townhall: (k, l, cannon) => { k.tower(1.5, -1.45, 0.52, 3.7).storey(-1.5, -1.3, 0.8, 1.9, 1.1, false, 0.7); if (l > 4) { crown(k, 1.5, -1.45, 3.85, 0.6); crown(k, -1.5, -1.3, 2.95, 0.46); if (!cannon) crown(k, -1.6, 0.55, 2.0, 0.38); k.cyl(0.24, 0.24, 0.06, 0.68, 3.1, 1.02, AU, 14); } },
  school: (k, l) => { k.tower(-0.85, -1.0, 0.36, 2.7).pennant(-1.15, 1.05, 0.24, 0.8); if (l > 4) { crown(k, -0.85, -1.0, 2.8, 0.42); crown(k, 0.78, -0.62, 2.7, 0.36); k.box(0.3, 0.4, 0.3, 0, 0.18, 1.28, PALE); statue(k, 0, 1.28, 0.38, 0.8); } },
  kennel: (k, l) => { k.tower(0, -1.45, 0.42, 2.7).flag(-1.8, 1.0, -0.6, 0.8).flag(1.8, 1.0, -0.6, 0.8); if (l > 4) { crown(k, 0, -1.45, 2.8, 0.48); for (const s of [-1, 1]) crown(k, s * 1.35, -1.35, 1.95, 0.34); } },
  nomads: (k, l) => { k.put('tent', 1.05, 1.35, 0, -1.3, 0.7); for (const s of [-1, 1]) k.put('banner', 3.4, s * 1.75, 0, 1.6); if (l > 4) { crown(k, 0, 0, 1.72, 0.36); k.cyl(0.62, 0.68, 0.1, 0, 1.5, 0, AU, 12); for (const s of [-1, 1]) { k.box(0.3, 0.3, 0.3, s * 0.95, 0.12, 1.75, PALE); statue(k, s * 0.95, 1.75, 0.27, 0.8); } } },
  outpost: (k, l) => { const y = 1.1; k.box(1.72, 0.5, 1.72, 0, 0.0, 0, STONE); for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.13, 0.16, y + 0.55, x * 0.74, y / 2 + 0.05, z * 0.74, PALE, 8).cyl(0.01, 0.2, 0.34, x * 0.74, y + 0.5, z * 0.74, l > 4 ? AU : IRON, 8); if (l > 4) { rim(k, 0.85, y + 0.03); crown(k, 0, 0, y + 2.95, 0.24, 0.2); } },
  tower: (k, l) => { const y = 0.75; for (const s of [-1, 1]) k.pennant(s * 0.45, y + 0.02, 0.88, 0.9).box(0.05, 0.05, 0.2, s * 0.8, y + 0.5, 0.5, IRON); for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.12, 0.15, y + 0.3, x * 0.82, y / 2, z * 0.82, PALE, 8).ball(0.12, x * 0.82, y + 0.24, z * 0.82, l > 4 ? AU : IRON); if (l > 4) rim(k, 0.88, y + 0.02); },
  castle: (k, l, cannon) => { // донжоны за дворцом, сверху золото
    for (const s of [-1, 1]) k.tower(s * 1.28, -1.55, 0.44, 4.3); k.arch(0, 0.0, 2.36, 0.78, 1.25, 0, AU, 0.2).arch(0, 0.0, 2.4, 0.62, 1.08, 0, DARK, 0.2); for (const s of [-1, 1]) k.lantern(s * 0.55, 2.42, 0.95);
    if (l > 4) { for (const s of [-1, 1]) { crown(k, s * 1.28, -1.55, 4.4, 0.56); crown(k, s * 2.08, -2.08, 2.6, 0.48); if (!(cannon && s < 0)) crown(k, s * 2.08, 2.08, 2.6, 0.48); k.box(0.06, 0.07, 3.6, s * 2.39, 1.1, 0, AU); } k.tower(0, -1.75, 0.5, 5.6); crown(k, 0, -1.75, 5.7, 0.64); }
  },
  port: (k, l) => { k.storey(-1.45, -1.3, 0.75, 1.35, 0.95, false, 0.6).lantern(0.9, 1.6, 1.1).lantern(0.9, 0.2, 1.1); if (l > 4) { crown(k, -1.45, -1.3, 2.3, 0.4); k.cyl(0.56, 0.5, 0.1, -1.5, 3.1, 1.4, AU, 12).cyl(0.01, 0.46, 0.44, -1.5, 3.73, 1.4, AU, 12); } },
  shipyard: (k, l) => { k.storey(-1.3, -1.3, 0.6, 2.3, 0.75, false, 0.5).lantern(0.35, 1.7, 1.1); if (l > 4) { crown(k, -1.3, -1.3, 3.05, 0.34); crown(k, -0.15, -1.6, 2.2, 0.4); } },
  bonfire: (k, l) => { for (const [x, z] of [[-0.44, -0.46], [0.44, -0.46], [-0.44, 0.46], [0.44, 0.46]]) k.cyl(0.03, 0.04, 0.5, x, 0.55, z, IRON, 6).cyl(0.1, 0.05, 0.1, x, 0.83, z, l > 4 ? AU : IRON, 7).cyl(0.075, 0.075, 0.03, x, 0.89, z, [1, 0.6, 0.2], 7); if (l > 4) for (const s of [-1, 1]) k.box(0.9, 0.04, 0.04, 0, 0.34, s * 0.46, AU).box(0.04, 0.04, 0.9, s * 0.44, 0.34, 0, AU); },
  fountain: (k, l) => monument(k, l), masters: (k, l) => monument(k, l), column: (k, l) => monument(k, l),
};
/** Памятник: клумбы вдоль ограды, на пятом уровне четыре золотых статуи . */
function monument(k: Kit, l: number) {
  for (const s of [-1, 1]) k.bed(s * 0.72, 0, 0.16, 0.9); k.bed(0, -0.72, 0.9, 0.16); if (l < 5) return;
  for (const x of [-1, 1]) { k.box(0.24, 0.5, 0.24, x * 0.62, 0.22, 0.86, PALE); statue(k, x * 0.62, 0.86, 0.46, 0.62, x > 0); k.box(0.24, 0.5, 0.24, x * 0.62, 0.22, -0.86, PALE); statue(k, x * 0.62, -0.86, 0.46, 0.62, x < 0); }
}
/** Дома: на четвёртом уровне кованые фонари и сад на окнах, на пятом золотая башенка у конька. top это высота конька. */
export function homeTop(k: Kit, l: number, x0: number, x1: number, zf: number, z0: number, cx: number, cz: number, top: number, open: boolean) {
  if (open) { for (const x of [x0 + 0.1, x1 - 0.1]) k.lantern(x, zf + 0.1, 0.55); k.bed((x0 + x1) / 2 + (x1 - x0) * 0.22, zf + 0.12, (x1 - x0) * 0.3, 0.12); k.ball(0.1, x1 - 0.28, 0.3, zf + 0.12, LEAF); }
  const x = cx, z = cz - (cz - z0) * 0.12, w = 0.34; k.box(w, 0.5, w, x, top + 0.02, z, LAND.id === 'lakes' ? TIMBER : PLASTER).box(w + 0.08, 0.05, w + 0.08, x, top + 0.27, z, PALE); for (let i = 0; i < 4; i++) k.arch(x + Math.sin(i * 1.5708) * (w / 2), top + 0.02, z + Math.cos(i * 1.5708) * (w / 2), 0.14, 0.2, i * 1.5708, GLASS);
  if (l < 5) k.tent(x, top + 0.28, z, 0.32, 0.36, 4).tip(x, top + 0.6, z, 0.6); else { if (LAND.id === 'lakes') k.onion(x, top + 0.28, z, 0.17, AU, 0); else k.dome(x, top + 0.29, z, 0.18, AU, 0); if (open) k.box(x1 - x0, 0.035, 0.035, (x0 + x1) / 2, 0.1, zf + 0.05, AU); }
}
/** Всё, что добавляют уровни IV и V. h это половина участка, open: участок без каменного основания. */
export function splendor(k: Kit, type: BuildingId, l: number, h: number, open: boolean, cannon: boolean) { if (l < 4) return; if (h > 1 && !open && !isShore(type) && type !== 'castle') court(k, l, h); TOP[type]?.(k, l, cannon); }
