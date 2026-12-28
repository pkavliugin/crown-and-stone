// Карта кампании: остров с четырьмя краями, нарисованный на холсте. Координаты те же, что у миссий: 900 × 540.
import { fbm, hash2, vnoise } from '../sim/rng';
import { PLAYER_COLORS } from '../sim/defs';
import { glyphs } from './glyphs';
import { blur, sampler, step } from './preview';
import { LOOK } from './terrain';

type P = readonly [number, number];
export const MAP_W = 900, MAP_H = 540;
const LAND = 'M48 250C40 190 90 150 150 146c60-4 90-40 160-38 70 2 120 30 190 6C570 90 610 40 700 30c80-8 160 10 170 70 8 50-40 80-60 130-16 44 10 90-20 150-34 68-110 130-210 130-70 0-100-50-170-54-80-4-130 20-210 8C130 452 60 360 48 250z';
const RIVER: P[] = [[268, 60], [262, 100], [250, 150], [262, 200], [272, 240], [262, 290], [250, 335], [256, 385], [274, 430], [284, 500]];
const LAKES = [{ x: 432, y: 354, a: 80, b: 50 }, { x: 452, y: 176, a: 25, b: 10 }, { x: 336, y: 172, a: 17, b: 8 }, { x: 372, y: 436, a: 22, b: 9 }, { x: 652, y: 452, a: 19, b: 9 }];
const ISLE = { x: 432, y: 356, a: 39, b: 23 };

/** Гладкая кривая через точки. */
export function curve(p: P[], steps = 10): P[] {
  const o: P[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) { const t = s / steps, f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); o.push([f(0), f(1)]); }
  }
  return [...o, p[p.length - 1]];
}
const oval = (o: { x: number; y: number; a: number; b: number }, x: number, y: number) => Math.hypot((x - o.x) / o.a, (y - o.y) / o.b);

let done: HTMLCanvasElement | null = null;
/** Рисует карту один раз; `stops` это места миссий, где не должно быть деревьев и гор. */
export function campaignMap(stops: readonly { x: number; y: number }[]): HTMLCanvasElement {
  if (done) return done;
  // ---------- суша: поле расстояния до берега ----------
  const Q = 4, w = MAP_W / Q, h = MAP_H / Q, small = document.createElement('canvas'); small.width = w; small.height = h; const s = small.getContext('2d')!; s.scale(1 / Q, 1 / Q); s.fill(new Path2D(LAND));
  const a = s.getImageData(0, 0, w, h).data, mask = new Float32Array(w * h); for (let i = 0; i < mask.length; i++) mask[i] = a[i * 4 + 3] / 255;
  const near = sampler(blur(mask, w, 9, h), w, h), far = sampler(blur(mask, w, 70, h), w, h), river = curve(RIVER, 6);
  /** Больше 0.5 суша; берег изрезан шумом. */
  const land = (x: number, y: number) => { const v = near(x / Q - 0.5, y / Q - 0.5); return v < 0.02 ? v : v + (fbm(x * 0.028, y * 0.028, 4, 21) - 0.5) * 0.62 * step(0.02, 0.3, v); };
  const flow = (x: number, y: number) => { if (x < 225 || x > 312) return 99; let m = 99; for (let i = 1; i < river.length; i++) { const [px, py] = river[i - 1], [qx, qy] = river[i], u = qx - px, v = qy - py, t = Math.max(0, Math.min(1, ((x - px) * u + (y - py) * v) / (u * u + v * v))); m = Math.min(m, Math.hypot(x - px - u * t, y - py - v * t)); } return m; };
  const lake = (x: number, y: number) => { let m = 9; const n = (vnoise(x * 0.06, y * 0.06, 5) - 0.5) * 0.45; for (const l of LAKES) m = Math.min(m, oval(l, x, y) + n); return m; }, isle = (x: number, y: number) => oval(ISLE, x, y) + (vnoise(x * 0.09, y * 0.09, 6) - 0.5) * 0.4;
  /** Доли краёв: осень, пустыня, зима; остальное лето. */
  const zones = (x: number, y: number) => { const n = (fbm(x * 0.017, y * 0.017, 3, 41) - 0.5) * 110; return { autumn: step(292, 338, x + n), desert: step(362, 408, y + n * 0.7) * step(478, 540, x + n), winter: step(536, 590, x + n) * step(338, 288, y + n * 0.7) }; };
  const rise = (x: number, y: number) => fbm(x * 0.022, y * 0.022, 4, 77) * 9 + Math.sin((x * 0.5 + y) * 0.16 + fbm(x * 0.02, y * 0.02, 2, 9) * 9) * zones(x, y).desert * 0.9;
  const hw = MAP_W / 2 + 2, hh = MAP_H / 2 + 2, hills = new Float32Array(hw * hh); for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) hills[j * hw + i] = rise(i * 2, j * 2);
  const hs = sampler(hills, hw, hh), hill = (x: number, y: number) => hs(x / 2, y / 2);

  // ---------- земля и море ----------
  const g0 = document.createElement('canvas'); g0.width = MAP_W; g0.height = MAP_H; const t = g0.getContext('2d')!, im = t.createImageData(MAP_W, MAP_H), px = im.data, c = [0, 0, 0];
  const mix = (to: readonly number[], k: number) => { if (k > 0) for (let q = 0; q < 3; q++) c[q] += (to[q] - c[q]) * k; }, { summer, autumn, winter, desert } = LOOK;
  for (let j = 0; j < MAP_H; j++) for (let i = 0; i < MAP_W; i++) {
    const l = land(i, j), dry = step(0.488, 0.512, l), o = (j * MAP_W + i) * 4; let light = 1; c[0] = 0.1; c[1] = 0.27; c[2] = 0.45;
    if (dry < 1) {
      mix([0.2, 0.5, 0.66], step(0.02, 0.5, far(i / Q, j / Q)) * 0.75); mix([0.42, 0.74, 0.78], step(0.3, 0.5, l) * 0.8); mix([1, 1, 1], step(0.455, 0.485, l) * 0.6);
      mix([1, 1, 1], 0.1 * step(0.7, 0.86, vnoise(i * 0.075, j * 0.36, 8))); mix([0.05, 0.16, 0.32], 0.35 * fbm(i * 0.01, j * 0.014, 3, 15));
    }
    if (dry > 0) {
      const sea = [c[0], c[1], c[2]], z = zones(i, j), big = step(0.4, 0.66, fbm(i * 0.03, j * 0.03, 3, 90)), old = step(0.56, 0.76, fbm(i * 0.05, j * 0.05, 3, 33)) * 0.5;
      const tone = (k: { grassA: readonly number[]; grassB: readonly number[]; dry: readonly number[] }, q: number) => { const b = k.grassA[q] + (k.grassB[q] - k.grassA[q]) * big; return b + (k.dry[q] - b) * old; };
      for (let q = 0; q < 3; q++) { let v = tone(summer, q); if (z.autumn) v += (tone(autumn, q) - v) * z.autumn; if (z.desert) v += (tone(desert, q) - v) * z.desert; if (z.winter) v += (tone(winter, q) - v) * z.winter; c[q] = v; }
      light = 1 + Math.max(-0.2, Math.min(0.16, (hill(i + 1.5, j) - hill(i - 1.5, j) + hill(i, j + 1.5) - hill(i, j - 1.5)) * 0.3)); mix(summer.sand, step(0.56, 0.52, l) * (1 - z.winter * 0.7));
      // реки и озёра с песчаной кромкой
      const fl = flow(i, j) + (vnoise(i * 0.12, j * 0.12, 3) - 0.5) * 3, ford = Math.max(...[262, 338, 410].map((y) => step(9, 4, Math.abs(j - y)))), lk = lake(i, j), is = isle(i, j), wet = Math.max(step(6.4, 5, fl) * (1 - ford * 0.8), step(1.02, 0.96, lk) * step(0.94, 1.02, is));
      mix(summer.sand, Math.max(step(10, 6, fl), step(1.16, 1, lk) * step(0.8, 0.95, is)) * 0.85 * (1 - z.winter * 0.6));
      if (wet > 0) { mix([0.2, 0.52, 0.64], wet); mix([0.09, 0.33, 0.48], wet * Math.max(step(4, 0.5, fl), step(0.92, 0.6, lk) * step(1.1, 1.4, is)) * 0.8); mix([1, 1, 1], wet * 0.13 * step(0.58, 0.72, vnoise(i * 0.06, j * 0.22, 4))); light = light * (1 - wet) + wet; }
      for (let q = 0; q < 3; q++) c[q] = sea[q] + (c[q] * light - sea[q]) * dry;
      mix([0.16, 0.12, 0.08], step(0.532, 0.505, l) * 0.42 * dry);
    }
    const edge = Math.hypot((i - 450) / 560, (j - 270) / 360), v = 262 * (1 - 0.42 * step(0.7, 1.25, edge)); for (let q = 0; q < 3; q++) px[o + q] = Math.min(255, c[q] * v); px[o + 3] = 255;
  }
  t.putImageData(im, 0, 0);

  // ---------- значки ----------
  const cv = document.createElement('canvas'), K = 2; cv.width = MAP_W * K; cv.height = MAP_H * K; const x = cv.getContext('2d')!; x.scale(K, K); x.imageSmoothingQuality = 'high'; x.drawImage(g0, 0, 0, MAP_W, MAP_H); const g = glyphs(x), things: { y: number; draw: () => void }[] = [], add = (y: number, draw: () => void) => things.push({ y, draw });
  const marks: [number, number, number][] = [], mark = (mx: number, my: number, r: number, draw: () => void) => { marks.push([mx, my, r]); add(my, draw); };
  const [blue, red, yellow] = PLAYER_COLORS.map((p) => p.css);
  // места миссий
  mark(154, 308, 17, () => g.house(154, 308, blue, 0.72)); mark(176, 322, 17, () => g.house(176, 322, blue, 0.72)); mark(82, 296, 17, () => g.house(82, 296, blue, 0.72));
  mark(212, 216, 15, () => g.tent(212, 216, '#a8462f', 0.7)); mark(230, 229, 15, () => g.tent(230, 229, '#8a6b3f', 0.7));
  mark(392, 266, 30, () => g.castle(394, 268, red, 0.72)); mark(400, 360, 14, () => g.at(402, 358, 0.62, () => g.gold(0, 0))); mark(464, 360, 14, () => g.at(462, 358, 0.62, () => g.gold(0, 0)));
  mark(560, 284, 17, () => g.cart(560, 284, 0.72)); mark(655, 443, 22, () => {}); mark(634, 450, 8, () => g.palm(632, 450, 0.8)); mark(672, 446, 8, () => g.palm(673, 446, 0.9)); mark(664, 464, 8, () => g.palm(664, 465, 0.75));
  mark(575, 194, 18, () => g.keep(577, 196, yellow, 0.72)); mark(762, 156, 34, () => g.wall(764, 156, blue, 0.7)); mark(846, 96, 30, () => g.castle(847, 100, '#e2b23a', 0.74));
  const clear = (mx: number, my: number, r: number) => marks.every(([p, q, k]) => Math.hypot(p - mx, (q - 6 - my) * 1.2) > k + r) && stops.every((p) => (Math.abs(p.x - mx) > 25 + r || my < p.y - 22 || my > p.y + 24 + r) && (Math.abs(p.x - mx) > 54 + r * 0.6 || my < p.y + 16 || my > p.y + 44 + r));
  // хребты
  const RANGES: [P[], number, number][] = [[[[548, 118], [562, 160], [548, 222], [566, 262]], 25, 1], [[[606, 74], [650, 82], [668, 112], [664, 152]], 31, 1], [[[700, 62], [752, 62], [776, 98]], 27, 1], [[[668, 236], [708, 226], [752, 218], [800, 196], [838, 158]], 30, 1], [[[700, 268], [752, 262]], 21, 0.7], [[[700, 392], [742, 372], [770, 398]], 17, 0], [[[98, 192], [118, 178]], 15, 0], [[[600, 356], [640, 350]], 13, 0]];
  RANGES.forEach(([p, size, snow], ri) => curve(p, 4).forEach(([mx, my], i) => { for (let q = 0; q < 2; q++) { const v = hash2(i * 7 + q, ri, 12), v2 = hash2(i, q + ri * 5, 31), X = mx + (v - 0.5) * size * 1.3, Y = my + (v2 - 0.5) * size, k = size * (0.6 + v2 * 0.55); if (land(X, Y) < 0.56 || !clear(X, Y, k * 0.62)) continue; const z = zones(X, Y), rock = z.desert > 0.5 ? desert.rock : z.winter > 0.4 ? winter.rock : summer.rock; add(Y, () => g.peak(X, Y, k * 0.95, k * 1.35, rock, z.winter > 0.4 ? snow * 0.6 : snow * 0.25, 0.2 + v * 0.8)); marks.push([X, Y, k * 0.42]); } }));
  // леса
  for (let j = 0; j < 90; j++) for (let i = 0; i < 128; i++) {
    const v = hash2(i, j, 3), X = i * 7.1 + (v - 0.5) * 6, Y = j * 6.1 + (hash2(i, j, 4) - 0.5) * 5; if (land(X, Y) < 0.56) continue; const z = zones(X, Y), f = fbm(X * 0.026, Y * 0.026, 3, 300) + (Math.hypot(X - 170, Y - 200) < 75 ? 0.13 : 0); if (f < (z.desert > 0.4 ? 0.75 : 0.53) && v > 0.022) continue;
    const r = 4.6 + v * 2; if (!clear(X, Y, r) || flow(X, Y) < 14 || lake(X, Y) < 1.25) continue; const look = z.winter > 0.45 ? winter : z.desert > 0.45 ? desert : z.autumn > hash2(i, j, 8) ? autumn : summer, n = look.trees.tint.length, c = look.trees.tint[Math.floor(vnoise(X * 0.03, Y * 0.03, 14) * 2.2 * n + v * 0.9) % n];
    add(Y, () => (look === winter ? g.pine(X, Y, r, c) : look === desert ? g.palm(X, Y, 0.55 + v * 0.2) : v > 0.88 && look === summer ? g.pine(X, Y, r, winter.trees.tint[0], false) : g.tree(X, Y, r, c)));
  }
  things.sort((p, q) => p.y - q.y).forEach((p) => p.draw());

  // ---------- море: корабль и роза ветров ----------
  g.at(408, 508, 0.85, () => { x.fillStyle = '#ffffff55'; x.beginPath(); x.ellipse(0, 3, 30, 4, 0, 0, 7); x.fill(); g.poly('#5b371d', -22, -7, 22, -7, 15, 3, -15, 3); g.poly('#83532c', -22, -7, 22, -7, 20, -4, -20, -4); x.strokeStyle = '#3a2412'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -7); x.lineTo(0, -40); x.stroke(); x.fillStyle = '#f6ecd6'; x.beginPath(); x.moveTo(-15, -35); x.quadraticCurveTo(-9, -23, -15, -12); x.lineTo(13, -12); x.quadraticCurveTo(21, -23, 13, -35); x.fill(); x.fillStyle = '#c8402a'; x.beginPath(); x.moveTo(-4, -35); x.quadraticCurveTo(2, -23, -4, -12); x.lineTo(4, -12); x.quadraticCurveTo(11, -23, 4, -35); x.fill(); g.poly('#c8402a', 0, -46, 0, -39, 12, -42); });
  g.at(70, 72, 1, () => { x.globalAlpha = 0.9; x.strokeStyle = '#f3e6c8'; x.lineWidth = 1.4; for (const r of [31, 27]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } for (const [n, r] of [[1, 20], [0, 38]]) for (let i = 0; i < 4; i++) { x.save(); x.rotate((i * Math.PI) / 2 + (n * Math.PI) / 4); g.poly('#f3e6c8', 0, -r, 0, 0, -r * 0.17, -r * 0.17); g.poly('#8e6a34', 0, -r, 0, 0, r * 0.17, -r * 0.17); x.restore(); } g.dot('#f3bd45', 0, 0, 4); });
  return (done = cv);
}
