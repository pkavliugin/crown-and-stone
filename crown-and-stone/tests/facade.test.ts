import * as THREE from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { houseGeo } from '../src/render/houses';
import { LAND, LandId } from '../src/render/land';
import { FORMS, HousePlan, WALLS } from '../src/render/streets';

// Кнопки «фасад» и «цвет» должны заметно менять дом на экране, поэтому дом рисуется так, как его видит камера: спереди и сверху.
const N = 40, TILT = 0.92;
/** Маленькая картинка дома: цвет каждой точки, 0 это пусто. side: каким боком дом стоит к камере. */
function shot(g: THREE.BufferGeometry, side: number): Float32Array {
  const pos = g.getAttribute('position'), col = g.getAttribute('acol'), ix = g.index, n = ix ? ix.count : pos.count, img = new Float32Array(N * N * 3), zb = new Float32Array(N * N).fill(-1e9), a = (side * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(TILT), st = Math.sin(TILT); const P: number[][] = [];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) * ca + pos.getZ(i) * sa, z = -pos.getX(i) * sa + pos.getZ(i) * ca, y = pos.getY(i); P.push([(x / 3.2 + 0.5) * N, ((z * st - y * ct) / 3.2 + 0.62) * N, y * st + z * ct]); }
  for (let t = 0; t < n; t += 3) {
    const [i, j, k] = [0, 1, 2].map((q) => (ix ? ix.getX(t + q) : t + q)), [A, B, D] = [P[i], P[j], P[k]], ar = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); if (Math.abs(ar) < 1e-6) continue;
    const e1 = [0, 1, 2].map((q) => B[q] - A[q]), e2 = [0, 1, 2].map((q) => D[q] - A[q]), nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], shade = 0.72 + (0.28 * (nx * 0.5 + ny * 0.5)) / Math.hypot(nx, ny, nz), al = col.itemSize > 3 ? col.getW(i) : 0, m = Math.min(1, Math.max(0, (al - 0.4) / 0.2)), c = [col.getX(i), col.getY(i), col.getZ(i)], tc = [0.15, 0.32, 0.8].map((v) => v * Math.pow(c[0], 1.7)), out = c.map((v, q) => (v * (1 - m) + tc[q] * m) * shade);
    for (let y = Math.max(0, Math.floor(Math.min(A[1], B[1], D[1]))); y <= Math.min(N - 1, Math.max(A[1], B[1], D[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(A[0], B[0], D[0]))); x <= Math.min(N - 1, Math.max(A[0], B[0], D[0])); x++) {
      const px = x + 0.5, py = y + 0.5, u = ((px - A[0]) * (D[1] - A[1]) - (py - A[1]) * (D[0] - A[0])) / ar, v = ((B[0] - A[0]) * (py - A[1]) - (B[1] - A[1]) * (px - A[0])) / ar; if (u < 0 || v < 0 || u + v > 1) continue; const z = A[2] + u * e1[2] + v * e2[2], o = y * N + x; if (z > zb[o]) { zb[o] = z; img.set(out, o * 3); } }
  }
  return img;
}
/** Доля точек дома, которые заметно поменялись. */
function changed(a: Float32Array, b: Float32Array) { let used = 0, diff = 0; for (let i = 0; i < a.length; i += 3) { const s = a[i] + a[i + 1] + a[i + 2], q = b[i] + b[i + 1] + b[i + 2]; if (!s && !q) continue; used++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 0.12) diff++; } return diff / used; }

const plan = (form: number, wall: number, row: number, seed = 77): HousePlan => ({ form, wall, seed, side: 0, left: !!(row & 1), right: !!(row & 2), back: false, front: false, leftAt: 0, rightAt: 0, row: row ? 2 : 1 });
describe('кнопки «фасад» и «цвет» меняют дом на глазах', () => {
  afterAll(() => { LAND.id = 'valley'; });
  for (const land of ['valley', 'lakes', 'passes', 'dunes', 'sea', 'isles'] as LandId[]) it(land, () => {
    LAND.id = land; const weak: string[] = [];
    for (const lvl of [1, 3, 5]) for (const row of [0, 1, 2, 3]) for (const side of [0, 2]) {
      const look = (f: number, w: number) => shot(houseGeo(plan(f, w, row), lvl).geo, side), forms = Array.from({ length: FORMS }, (_, f) => look(f, 0)), walls = Array.from({ length: WALLS }, (_, w) => look(2, w));
      forms.forEach((a, f) => { const d = changed(a, forms[(f + 1) % FORMS]); if (d < (side ? 0.15 : 0.18)) weak.push(`фасад ${f} ур.${lvl} ряд ${row} бок ${side}: ${d.toFixed(2)}`); }); walls.forEach((a, w) => { const d = changed(a, walls[(w + 1) % WALLS]); if (d < 0.35) weak.push(`цвет ${w} ур.${lvl} ряд ${row} бок ${side}: ${d.toFixed(2)}`); });
    }
    expect(weak).toEqual([]);
  });
});
