// Скалы и придорожная зелень разных краёв. Долина обходится готовыми моделями.
import * as THREE from 'three';
import { hash2, vnoise } from '../sim/rng';
import { mergeGeos, paint } from './assets';
import { LAND } from './land';

type C3 = [number, number, number];
const GREY: C3 = [0.62, 0.62, 0.62], GREEN: C3 = [0.38, 0.6, 0.28];
/** Грани без сглаживания: камень читается сколами. */
const facet = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };
/** Валун: неровный шар. */
function boulder(s: number, r: number, h: number, rough: number, smooth: boolean) { const g = new THREE.IcosahedronGeometry(1, smooth ? 3 : 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (vnoise(x * 1.7 + 9 + s, z * 1.7 + y * 1.3 + 9, s) - 0.5) * rough; p.setXYZ(i, x * k * r, (y * k * 0.5 + 0.38) * h, z * k * r); } if (smooth) { g.computeVertexNormals(); const n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i) / (r * r), (p.getY(i) - 0.38 * h) / (h * h * 0.25), p.getZ(i) / (r * r)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; } return facet(g); }
/** Столб из неровных колец: [радиус, высота] снизу вверх. */
function stack(s: number, rings: [number, number][], n = 9, wob = 0.22) { const g = new THREE.LatheGeometry(rings.map(([a, b]) => new THREE.Vector2(Math.max(0.01, a), b)), n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.round(((Math.atan2(z, x) + 6.2832) / 6.2832) * n) % n, k = 1 + (hash2(a, s, 7) - 0.5) * wob * 2; p.setX(i, x * k); p.setZ(i, z * k); } return facet(g); }

const CRAG: Record<string, (s: number) => THREE.BufferGeometry[]> = {
  // острые зубцы
  passes: (s) => [0, 1, 2, 3].map((i) => { const h = (i ? 1.7 : 3.9) + hash2(i, s) * 1.3, r = (i ? 0.62 : 1.0) + hash2(i, s, 2) * 0.25, a = i * 2.1 + s; return stack(s * 9 + i, [[r * 1.25, -0.4], [r * 0.98, h * 0.24], [r * 0.7, h * 0.5], [r * 0.34, h * 0.76], [0, h * 0.95]], 6, 0.26).rotateZ((hash2(i, s, 4) - 0.5) * 0.4).translate(i ? Math.cos(a) * 1.0 : 0, 0, i ? Math.sin(a) * 0.9 : 0); }),
  // бараньи лбы: гладкие валуны, обкатанные ледником
  lakes: (s) => [0, 1, 2].map((i) => { const a = i * 2.3 + s * 1.7, r = i ? 0.75 + hash2(i, s) * 0.35 : 1.35; return boulder(s * 5 + i, r, r * (1.35 + hash2(i, s, 2) * 0.4), 0.34, true).translate(i ? Math.cos(a) * 1.35 : 0, 0, i ? Math.sin(a) * 1.25 : 0); }),
  // столбы выветривания и каменная арка
  dunes: (s) => { const hoodoo = (k: number, h: number, r: number) => stack(k, [[r * 1.25, -0.3], [r * 1.1, h * 0.14], [r * 0.8, h * 0.2], [r * 0.86, h * 0.42], [r * 1.05, h * 0.46], [r * 0.7, h * 0.56], [r * 0.62, h * 0.74], [r * 1.12, h * 0.8], [r * 1.06, h * 0.95], [0, h]], 9, 0.12); if (s % 4 === 3) return [hoodoo(5, 2.6, 0.55).translate(-1.3, 0, 0), hoodoo(6, 2.6, 0.62).translate(1.25, 0, 0.1), facet(new THREE.TorusGeometry(1.28, 0.42, 6, 9, Math.PI).scale(1, 0.8, 1).translate(0, 2.05, 0.05))]; return [hoodoo(s * 3, 3.6, 0.78), hoodoo(s * 3 + 1, 2.3, 0.6).translate(1.25, 0, 0.55), stack(s * 3 + 2, [[1.1, -0.3], [1.0, 0.7], [0.92, 0.75], [0, 0.8]], 8, 0.2).translate(-0.9, 0, 0.7)]; },
  // обломки белого известняка
  sea: (s) => [0, 1, 2, 3].map((i) => { const a = i * 1.9 + s * 1.3, r = i ? 0.55 + hash2(i, s) * 0.45 : 1.15, h = i ? 0.8 + hash2(i, s, 2) * 0.7 : 1.9 + hash2(i, s, 2) * 0.7; return boulder(s * 11 + i, r, h, 0.7, false).rotateY(a).rotateZ((hash2(i, s, 3) - 0.5) * 0.35).translate(i ? Math.cos(a) * 1.2 : 0, 0, i ? Math.sin(a) * 1.1 : 0); }),
  // чёрный базальт: шестигранные столбы
  isles: (s) => { const L: THREE.BufferGeometry[] = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = (i + (j % 2) * 0.5) * 0.62, z = j * 0.54, d = Math.hypot(x, z); if (d > 1.45) continue; const h = Math.max(0.35, 3.3 - d * 1.6 + (hash2(i, j, s) - 0.5) * 1.4); L.push(facet(new THREE.CylinderGeometry(0.33, 0.35, h + 0.4, 6).translate(x, h / 2 - 0.2, z))); } return L; },
};
/** Скала вместо готовой модели crag1..crag4. null: край обходится готовой. */
export function regionCrag(i: number): THREE.BufferGeometry | null { const f = CRAG[LAND.id]; return f ? mergeGeos(f(i + 1).map((g) => paint(LAND.id === 'dunes' ? g.scale(0.78, 0.72, 0.78) : g, GREY))) : null; }

/** Кусты у дороги: кактусы и агавы в песках, лаванда у моря, папоротники на островах, ёлочки на перевалах. */
export function regionBush(i: number): THREE.BufferGeometry | null {
  const L: THREE.BufferGeometry[] = [], id = LAND.id, put = (g: THREE.BufferGeometry, c: C3) => L.push(paint(g, c));
  if (id === 'dunes' && i === 0) { const col = (x: number, z: number, y0: number, h: number, r: number) => { put(new THREE.CapsuleGeometry(r, h, 3, 8).translate(x, y0 + h / 2, z), GREEN); for (let k = 0; k < 8; k++) put(new THREE.BoxGeometry(0.035, h, 0.035).rotateY(k * 0.785).translate(x + Math.cos(k * 0.785) * r, y0 + h / 2, z + Math.sin(k * 0.785) * r), [0.34, 0.5, 0.26]); }; col(0, 0, 0, 2.6, 0.27); col(0.72, 0.05, 1.15, 0.95, 0.18); col(-0.68, -0.05, 0.85, 1.15, 0.18); for (const [x, y] of [[0.4, 1.12], [-0.36, 0.84]]) put(new THREE.CapsuleGeometry(0.15, 0.5, 3, 7).rotateZ(1.57).translate(x, y, 0), GREEN); for (const [x, y] of [[0, 2.95], [0.72, 2.35]]) put(new THREE.IcosahedronGeometry(0.13, 0).translate(x, y, 0), [0.92, 0.35, 0.5]); }
  else if (id === 'dunes' || id === 'isles') { const n = id === 'dunes' ? 15 : 13; for (let k = 0; k < n; k++) { const a = k * 2.4, t = k / n, l = id === 'dunes' ? 1.0 : 1.35, w = id === 'dunes' ? 0.13 : 0.3; const g = new THREE.PlaneGeometry(w, l, 2, 4), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const v = p.getY(q) / l + 0.5, u = p.getX(q) * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.14)) * (v > 0.98 ? 0 : 1), out = v * l * (0.35 + 0.6 * t), up = v * l * (0.95 - 0.5 * t) - (id === 'isles' ? v * v * 0.55 * t * l : 0); p.setXYZ(q, u, up + Math.abs(u) * 0.35, out); } g.rotateY(a); g.computeVertexNormals(); const nn = g.attributes.normal; for (let q = 0; q < nn.count; q++) if (nn.getY(q) < 0) nn.setXYZ(q, -nn.getX(q), -nn.getY(q), -nn.getZ(q)); const back = g.clone(); if (back.index) { const I = back.index.array; for (let q = 0; q < I.length; q += 3) { const o = I[q]; I[q] = I[q + 1]; I[q + 1] = o; } } const c = 0.8 + 0.3 * hash2(k, i); put(g, [GREEN[0] * c, GREEN[1] * c, GREEN[2] * c]); put(back, [GREEN[0] * c, GREEN[1] * c, GREEN[2] * c]); } if (id === 'isles' && i) for (let k = 0; k < 4; k++) put(new THREE.IcosahedronGeometry(0.12, 0).translate(Math.cos(k * 1.7) * 0.4, 0.95 + k * 0.08, Math.sin(k * 1.7) * 0.4), k % 2 ? [0.95, 0.3, 0.35] : [1, 0.7, 0.25]); }
  else if (id === 'sea' && i) for (let k = 0; k < 34; k++) { const a = k * 2.4, r = 0.62 * Math.sqrt(k / 34), h = 0.62 + 0.3 * hash2(k, 3); put(new THREE.ConeGeometry(0.045, h, 4).translate(0, h / 2, 0).rotateZ(-r * 0.55).rotateY(a).translate(Math.cos(a) * r * 0.6, 0, -Math.sin(a) * r * 0.6), GREEN); put(new THREE.CapsuleGeometry(0.055, 0.22, 2, 5).translate(0, h, 0).rotateZ(-r * 0.55).rotateY(a).translate(Math.cos(a) * r * 0.6, 0, -Math.sin(a) * r * 0.6), k % 3 ? [0.58, 0.42, 0.82] : [0.68, 0.52, 0.9]); }
  else return null; return mergeGeos(L);
}
