// Карта сверху, нарисованная на холсте: подложка миникарты и старинная карта местности для меню.
import type { MapData } from '../sim/maps';
import { fbm, hash2, vnoise } from '../sim/rng';
import { glyphs } from './glyphs';
import { Sheet, blur, finish, sampler, sheet, step } from './parchment';
import { LandId, landOf } from './land';
import { lookOf } from './terrain';

type RGB = readonly number[];
/** Цвета сторон, какими их дали бы старые краски. */
export const OLD = ['#3f5f96', '#b23a26', '#d39a2c', '#5f7d3c'];
/** Рельеф, берега и вода. `crop` срезает по краю карты столько клеток. */
export function paintGround(cv: HTMLCanvasElement, d: MapData, size: number, crop = 0, woods = true) {
  const n = d.n, look = lookOf(d.info), seed = d.seed; cv.width = cv.height = size; const x = cv.getContext('2d')!, im = x.createImageData(size, size), px = im.data;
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

/** Краски старинной карты для каждого края: земля, луг, лес, скалы, листва. */
export const TINT: Record<LandId, { land: RGB; lush: RGB; wood: RGB; rock: RGB; leaf: RGB[] }> = {
  valley: { land: [0.8, 0.76, 0.5], lush: [0.62, 0.68, 0.4], wood: [0.47, 0.56, 0.32], rock: [0.58, 0.45, 0.31], leaf: [[0.45, 0.54, 0.27], [0.54, 0.6, 0.31], [0.38, 0.48, 0.27]] },
  lakes: { land: [0.85, 0.7, 0.42], lush: [0.76, 0.66, 0.38], wood: [0.72, 0.47, 0.24], rock: [0.55, 0.42, 0.32], leaf: [[0.76, 0.42, 0.18], [0.82, 0.58, 0.22], [0.62, 0.32, 0.17], [0.6, 0.55, 0.27]] },
  passes: { land: [0.9, 0.89, 0.84], lush: [0.8, 0.84, 0.84], wood: [0.62, 0.69, 0.67], rock: [0.47, 0.5, 0.55], leaf: [[0.36, 0.48, 0.45], [0.42, 0.52, 0.47]] },
  sea: { land: [0.9, 0.83, 0.6], lush: [0.76, 0.75, 0.47], wood: [0.58, 0.61, 0.38], rock: [0.8, 0.73, 0.6], leaf: [[0.32, 0.43, 0.27], [0.55, 0.6, 0.42]] },
  isles: { land: [0.78, 0.8, 0.5], lush: [0.52, 0.68, 0.36], wood: [0.32, 0.52, 0.28], rock: [0.38, 0.36, 0.36], leaf: [[0.3, 0.52, 0.24], [0.4, 0.58, 0.28]] },
  dunes: { land: [0.92, 0.76, 0.47], lush: [0.88, 0.68, 0.38], wood: [0.68, 0.64, 0.36], rock: [0.7, 0.44, 0.27], leaf: [[0.55, 0.6, 0.31]] },
};

/** Сторона карты местности в условных точках. */
const SIDE = 480;
/** Старинная карта для меню: настоящая местность, рощи, залежи и замки игроков. */
export function paintPreview(cv: HTMLCanvasElement, d: MapData, players: number, scale = 1.7) {
  const n = d.n, crop = 2, pad = 17, k = (SIDE - pad * 2) / (n - crop * 2), X = (v: number) => pad + (v - crop) * k, C = (v: number) => (v - pad) / k + crop, id = landOf(d.info), t = TINT[id], seed = d.seed;
  const H = sampler(blur(d.height, n + 1, 1), n + 1), rocks = new Float32Array(n * n), trees = new Float32Array(n * n); for (let i = 0; i < n * n; i++) rocks[i] = d.terrain[i] === 2 ? 1 : 0; for (const q of d.nodes) if (q.type === 'tree') trees[q.z * n + q.x] = 1;
  const R = sampler(blur(rocks, n, 2), n), T = sampler(blur(trees, n, 3), n), inner = sampler(blur(rocks, n, 9), n), rock = (a: number, b: number) => R(C(a) - 0.5, C(b) - 0.5);
  const s: Sheet = {
    w: SIDE, h: SIDE, k: scale, seed, wet: (a, b) => H(C(a), C(b)) + (vnoise(a * 0.13, b * 0.13, seed + 1) - 0.5) * 0.16 < -0.08 && rock(a, b) < 0.45,
    wash: (a, b, c) => { const lush = step(0.42, 0.66, fbm(a * 0.018, b * 0.018, 3, seed + 90)), w = step(0.05, 0.4, T(C(a) - 0.5, C(b) - 0.5)), r = step(0.3, 0.65, rock(a, b)), low = step(0.34, 0.08, H(C(a), C(b))) * (1 - r); for (let q = 0; q < 3; q++) { let v = t.land[q] + (t.lush[q] - t.land[q]) * lush; v += (t.wood[q] - v) * w * 0.8; v += (t.rock[q] - v) * r * 0.8; c[q] = v + ([0.46, 0.64, 0.66][q] - v) * low; } return 0.62 + 0.2 * w + 0.2 * low; },
  };
  const { x, shore } = sheet(cv, s), g = glyphs(x), things: { y: number; draw: () => void }[] = [], castles = d.starts.slice(0, players).map((q) => ({ x: X(q.x + 0.5), y: X(q.z + 0.5) })), ore = { gold: spots(d, 'gold'), stone: spots(d, 'stone') }, piles = [...ore.gold, ...ore.stone];
  // роза ветров в углу, где нет замка
  const spot = [[SIDE - 62, SIDE - 62], [62, SIDE - 62], [SIDE - 62, 62], [62, 62]].find(([a, b]) => castles.every((q) => Math.hypot(q.x - a, q.y - b) > 88)), far = (a: number, b: number, r: number) => !spot || Math.hypot(a - spot[0], b - spot[1]) > r;
  const busy = (a: number, b: number, up: number) => castles.some((q) => Math.abs(q.x - a) < 40 && b > q.y - 46 && b < q.y + 24 + up) || !far(a, b - up * 0.4, 46);
  // хребты: чем дальше от подножия, тем выше гора
  const G = 13; for (let j = 0; j < SIDE / G; j++) for (let i = 0; i < SIDE / G; i++) {
    const v = hash2(i, j, seed + 40), a = (i + 0.5 + (v - 0.5) * 0.9 + (j % 2) * 0.5) * G, b = (j + 0.5 + (hash2(j, i, seed + 41) - 0.5) * 0.8) * G + 5; if (a < pad + 12 || a > SIDE - pad - 12 || b > SIDE - pad - 3 || rock(a, b) < 0.55) continue;
    const m = inner(C(a) - 0.5, C(b) - 0.5), w = 9 + 11 * m * (0.55 + v * 0.7), h = w * (1.15 + v * 0.75); if (b - h < pad + 9 || busy(a, b, h)) continue; things.push({ y: b, draw: () => g.peak(a, b, w, h, t.rock, id === 'passes' ? 1 : 0, 0.1 + v * 0.9) });
  }
  // деревья крупнее клетки и прорежены: роща читается рощей, а не рябью
  const kept: { x: number; z: number }[] = [], sx = 10.5 / k, sz = 7.5 / k;
  for (const q of d.nodes) {
    if (q.type !== 'tree' || kept.some((p) => Math.abs(p.x - q.x) < sx && Math.abs(p.z - q.z) < sz)) continue; const a = X(q.x + 0.5 + (q.v - 0.5) * 0.9), b = X(q.z + 0.5) + 3, r = 6.3 + q.v * 1.7;
    if (shore(a, b) > -5 || b < pad + 26 || a < pad + 11 || a > SIDE - pad - 11 || b > SIDE - pad - 5 || busy(a, b, 4) || piles.some((p) => Math.abs(X(p.x) - a) < 23 && b - X(p.z) > -10 && b - X(p.z) < 26)) continue; kept.push(q); const c = t.leaf[Math.floor(vnoise(q.x * 0.13, q.z * 0.13, seed + 4) * 1.9 * t.leaf.length + q.v * 0.9) % t.leaf.length];
    things.push({ y: b, draw: () => (id === 'passes' ? g.pine(a, b, r, c) : id === 'dunes' || (id === 'isles' && q.v > 0.35) ? g.palm(a, b, r / 10) : id === 'sea' && q.v > 0.45 ? g.cypress(a, b, r, t.leaf[0]) : q.v > (id === 'lakes' ? 0.75 : 0.9) && (id === 'valley' || id === 'lakes') ? g.pine(a, b, r, id === 'valley' ? t.leaf[2] : [0.36, 0.44, 0.28], false) : g.tree(a, b, r, c)) });
  }
  const open = (a: number, b: number) => far(a, b, 50) && castles.every((q) => Math.abs(q.x - a) > 44 || b < q.y - 44 || b > q.y + 26) && a > pad + 20 && a < SIDE - pad - 20;
  for (const p of ore.gold) if (open(X(p.x), X(p.z))) things.push({ y: X(p.z) + 4, draw: () => g.gold(X(p.x), X(p.z)) }); for (const p of ore.stone) if (open(X(p.x), X(p.z))) things.push({ y: X(p.z) + 4, draw: () => g.stone(X(p.x), X(p.z)) });
  castles.forEach((q, i) => things.push({ y: q.y + 15, draw: () => g.castle(q.x, q.y + 17, OLD[i], 0.98, id) }));
  things.sort((p, q) => p.y - q.y).forEach((p) => p.draw()); if (spot) g.compass(spot[0], spot[1], 33); finish(x, s);
}
