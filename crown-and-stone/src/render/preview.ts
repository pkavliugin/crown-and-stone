// Карта сверху, нарисованная на холсте: превью в меню и подложка миникарты.
import { PLAYER_COLORS } from '../sim/defs';
import type { MapData } from '../sim/maps';
import { fbm, vnoise } from '../sim/rng';
import { glyphs } from './glyphs';
import { LOOK } from './terrain';

type RGB = readonly number[];
export const step = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Сглаживает поле w×w соседями, чтобы границы клеток не проступали ступеньками. */
export function blur(src: ArrayLike<number>, w: number, times: number, hgt = w): Float32Array {
  let a = Float32Array.from(src);
  for (let t = 0; t < times; t++) {
    const b = new Float32Array(a.length);
    for (let j = 0; j < hgt; j++) for (let i = 0; i < w; i++) {
      let s = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) s += a[Math.max(0, Math.min(hgt - 1, j + v)) * w + Math.max(0, Math.min(w - 1, i + u))] * (u && v ? 1 : u || v ? 2 : 4);
      b[j * w + i] = s / 16;
    }
    a = b;
  }
  return a;
}
export function sampler(f: Float32Array, w: number, hgt = w) {
  return (x: number, y: number) => {
    x = Math.max(0, Math.min(w - 1.001, x)); y = Math.max(0, Math.min(hgt - 1.001, y)); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * w + i;
    return (f[o] * (1 - u) + f[o + 1] * u) * (1 - v) + (f[o + w] * (1 - u) + f[o + w + 1] * u) * v;
  };
}

/** Рельеф, берега и вода. `crop` срезает по краю карты столько клеток. */
export function paintGround(cv: HTMLCanvasElement, d: MapData, size: number, crop = 0, woods = true) {
  const n = d.n, look = LOOK[d.info.biome], seed = d.seed; cv.width = cv.height = size; const x = cv.getContext('2d')!, im = x.createImageData(size, size), px = im.data;
  const H = sampler(blur(d.height, n + 1, 1), n + 1), rocks = new Float32Array(n * n), trees = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) rocks[i] = d.terrain[i] === 2 ? 1 : 0; if (woods) for (const q of d.nodes) if (q.type === 'tree') trees[q.z * n + q.x] = 1;
  const R = sampler(blur(rocks, n, 1), n), T = sampler(blur(trees, n, 3), n), k = (n - crop * 2) / size, c = [0, 0, 0];
  const mix = (to: RGB, t: number) => { if (t > 0) for (let q = 0; q < 3; q++) c[q] += (to[q] - c[q]) * t; };
  // высота с мелкими складками на скалах
  const relief = (mx: number, my: number, r: number) => H(mx, my) + (r > 0.05 ? r * (1.9 * (1 - Math.abs(vnoise(mx * 0.42, my * 0.42, seed + 5) * 2 - 1)) + 0.8 * vnoise(mx * 1.1, my * 1.1, seed + 6)) : 0);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const mx = crop + (i + 0.5) * k, my = crop + (j + 0.5) * k, wob = vnoise(mx * 0.7, my * 0.7, seed + 1) - 0.5, h = H(mx, my) + wob * 0.12;
    const r = step(0.34, 0.62, R(mx - 0.5, my - 0.5) + wob * 0.35), wet = step(0.02, -0.12, h) * (1 - r);
    c[0] = look.grassA[0]; c[1] = look.grassA[1]; c[2] = look.grassA[2];
    mix(look.grassB, step(0.42, 0.68, fbm(mx * 0.07, my * 0.07, 3, seed + 90))); mix(look.dry, step(0.6, 0.78, fbm(mx * 0.1, my * 0.1, 3, seed + 33)) * 0.5); mix(look.forest, step(0.06, 0.4, T(mx - 0.5, my - 0.5)) * 0.75); mix(look.sand, step(0.42, 0.12, h));
    const e = 0.7, dz = (relief(mx + e, my, r) - relief(mx - e, my, r) + relief(mx, my + e, r) - relief(mx, my - e, r)) / (2 * e); let light = 1 + Math.max(-0.16, Math.min(0.12, dz * 0.12));
    if (r > 0) { const top = relief(mx, my, r); mix(look.rock, r); mix([1, 1, 1], r * (0.1 + 0.42 * look.snow) * step(3.6, 6.4, top)); light = light * (1 - r) + r * (1.06 + Math.max(-0.5, Math.min(0.42, dz * 0.24))); }
    // под обрывом тень, у берега светлая кромка
    const sh = R(mx - 1.5, my - 1.7); light *= 1 - 0.3 * step(0.35, 0.8, sh) * (1 - r);
    if (wet > 0) { const deep = step(-0.15, -1.1, h); const w = look.water.map((v, q) => v + (look.deep[q] - v) * deep); mix(w, wet); mix([1, 1, 1], wet * 0.5 * step(-0.34, -0.14, h)); mix([1, 1, 1], wet * 0.12 * step(0.62, 0.72, vnoise(mx * 0.5, my * 1.7, seed + 8))); light = light * (1 - wet) + wet; }
    const o = (j * size + i) * 4; for (let q = 0; q < 3; q++) px[o + q] = Math.min(255, c[q] * light * 262); px[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
}

/** Соседние залежи сливаются в одну: в превью важны места, а не отдельные камни. */
function spots(d: MapData, type: 'gold' | 'stone') {
  const out: { x: number; z: number; k: number }[] = [];
  for (const q of d.nodes) { if (q.type !== type) continue; const s = out.find((p) => Math.hypot(p.x / p.k - q.x, p.z / p.k - q.z) < 7); if (s) { s.x += q.x + 1; s.z += q.z + 1; s.k++; } else out.push({ x: q.x + 1, z: q.z + 1, k: 1 }); }
  return out.map((p) => ({ x: p.x / p.k, z: p.z / p.k }));
}

/** Превью для меню: местность, рощи, залежи и замки игроков. */
export function paintPreview(cv: HTMLCanvasElement, d: MapData, players: number) {
  const S = 480, crop = 2.5; paintGround(cv, d, S, crop); const x = cv.getContext('2d')!, k = S / (d.n - crop * 2), look = LOOK[d.info.biome], tint = look.trees.tint, X = (v: number) => (v - crop) * k;
  const g = glyphs(x);
  const things: { y: number; draw: () => void }[] = [], castles = d.starts.slice(0, players).map((s) => ({ x: X(s.x), y: X(s.z) }));
  // деревья крупнее клетки и прорежены: роща читается рощей, а не рябью
  const kept: { x: number; z: number }[] = [], ore = { gold: spots(d, 'gold'), stone: spots(d, 'stone') }, piles = [...ore.gold, ...ore.stone];
  for (const q of d.nodes) {
    if (q.type !== 'tree' || kept.some((p) => Math.abs(p.x - q.x) < 2.4 && Math.abs(p.z - q.z) < 1.9)) continue; kept.push(q); const a = X(q.x + 0.5 + (q.v - 0.5) * 0.8), b = X(q.z + 0.5), r = 7.6 + q.v * 2.6, lit = 0.9 + ((q.v * 31) % 1) * 0.2, c = tint[Math.floor(vnoise(q.x * 0.13, q.z * 0.13, d.seed + 4) * 2.2 * tint.length + q.v * 0.8) % tint.length].map((v) => v * lit);
    if (piles.some((p) => Math.abs(p.x - q.x - 0.5) < 3.4 && q.z - p.z > -1.5 && q.z - p.z < 4.2)) continue;
    if (castles.some((s) => Math.abs(s.x - a) < 34 && b > s.y - 44 && b < s.y + 26)) continue;
    things.push({ y: b, draw: () => (d.info.biome === 'winter' ? g.pine : g.tree)(a, b, r, c) });
  }
  for (const p of ore.gold) things.push({ y: X(p.z), draw: () => g.gold(X(p.x), X(p.z)) });
  for (const p of ore.stone) things.push({ y: X(p.z), draw: () => g.stone(X(p.x), X(p.z)) });
  castles.forEach((s, i) => things.push({ y: s.y + 14, draw: () => g.castle(s.x, s.y + 16, PLAYER_COLORS[i].css) }));
  things.sort((p, q) => p.y - q.y).forEach((t) => t.draw());
}
