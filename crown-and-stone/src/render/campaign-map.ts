// Карта кампании: остров с четырьмя краями на листе старинной карты. Координаты те же, что у миссий: 900 × 540.
import { fbm, hash2, vnoise } from '../sim/rng';
import { glyphs } from './glyphs';
import { Sheet, blur, finish, sampler, sheet, step } from './parchment';
import { OLD, TINT } from './preview';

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
  const Q = 4, w = MAP_W / Q, h = MAP_H / Q, small = document.createElement('canvas'); small.width = w; small.height = h; const c0 = small.getContext('2d')!; c0.scale(1 / Q, 1 / Q); c0.translate(27, 21); c0.scale(0.94, 0.92); c0.fill(new Path2D(LAND));
  const a = c0.getImageData(0, 0, w, h).data, mask = new Float32Array(w * h); for (let i = 0; i < mask.length; i++) mask[i] = a[i * 4 + 3] / 255; const near = sampler(blur(mask, w, 9, h), w, h), river = curve(RIVER, 6);
  /** Больше 0.5 суша; берег изрезан шумом. */
  const land = (x: number, y: number) => { const v = near(x / Q - 0.5, y / Q - 0.5); return v < 0.02 ? v : v + (fbm(x * 0.028, y * 0.028, 4, 21) - 0.5) * 0.62 * step(0.02, 0.3, v); };
  const flow = (x: number, y: number) => { if (x < 225 || x > 312) return 99; let m = 99; for (let i = 1; i < river.length; i++) { const [px, py] = river[i - 1], [qx, qy] = river[i], u = qx - px, v = qy - py, t = Math.max(0, Math.min(1, ((x - px) * u + (y - py) * v) / (u * u + v * v))); m = Math.min(m, Math.hypot(x - px - u * t, y - py - v * t)); } return m; };
  const lake = (x: number, y: number) => { let m = 9; const n = (vnoise(x * 0.06, y * 0.06, 5) - 0.5) * 0.45; for (const l of LAKES) m = Math.min(m, oval(l, x, y) + n); return m; }, isle = (x: number, y: number) => oval(ISLE, x, y) + (vnoise(x * 0.09, y * 0.09, 6) - 0.5) * 0.4;
  /** Доли краёв: осень, пустыня, зима; остальное лето. */
  const zones = (x: number, y: number) => { const n = (fbm(x * 0.017, y * 0.017, 3, 41) - 0.5) * 110; return { autumn: step(292, 338, x + n), desert: step(362, 408, y + n * 0.7) * step(478, 540, x + n), winter: step(536, 590, x + n) * step(338, 288, y + n * 0.7) }; };
  const { summer, autumn, winter, desert } = TINT, FORDS = [262, 338, 410], cv = document.createElement('canvas');
  const s: Sheet = {
    w: MAP_W, h: MAP_H, k: 2, seed: 21, wet: (x, y) => land(x, y) < 0.5 || flow(x, y) + (vnoise(x * 0.12, y * 0.12, 3) - 0.5) * 2.6 < 4.6 || (lake(x, y) < 1 && isle(x, y) > 1),
    wash: (x, y, c) => { const z = zones(x, y), big = step(0.42, 0.64, fbm(x * 0.022, y * 0.022, 3, 90)); for (let q = 0; q < 3; q++) { const tone = (t: typeof summer) => t.land[q] + (t.lush[q] - t.land[q]) * big; let v = tone(summer); v += (tone(autumn) - v) * z.autumn; v += (tone(desert) - v) * z.desert; v += (tone(winter) - v) * z.winter; c[q] = v; } return 0.78; },
  };
  const { x, shore } = sheet(cv, s), g = glyphs(x), things: { y: number; draw: () => void }[] = [], add = (y: number, draw: () => void) => things.push({ y, draw });

  // ---------- море: румбы от розы ветров, корабль, змей ----------
  x.save(); x.beginPath(); x.rect(20, 20, MAP_W - 40, MAP_H - 40); x.clip(); x.strokeStyle = '#6b4a2a'; x.lineWidth = 0.6; x.globalAlpha = 0.55; const rose = { x: 86, y: 86 };
  for (const o of [rose]) for (let i = 0; i < 32; i++) { const t = (i * Math.PI) / 16; x.beginPath(); let on = false; for (let r = 30; r < 900; r += 4) { const u = o.x + Math.cos(t) * r, v = o.y + Math.sin(t) * r; if (shore(u, v) > 34 && u > 0 && v > 0 && u < MAP_W && v < MAP_H) { if (on) x.lineTo(u, v); else x.moveTo(u, v); on = true; } else on = false; } x.stroke(); } x.restore();
  g.compass(rose.x, rose.y, 46); g.ship(414, 500, 0.72); g.ship(470, 58, 0.5); g.serpent(806, 452, 0.78);

  // ---------- значки ----------
  const marks: [number, number, number][] = [], mark = (mx: number, my: number, r: number, draw: () => void) => { marks.push([mx, my, r]); add(my, draw); }, [blue, red, yellow] = OLD;
  // места миссий
  mark(154, 308, 17, () => g.house(154, 308, blue, 0.78)); mark(176, 322, 17, () => g.house(176, 322, blue, 0.78)); mark(96, 292, 17, () => g.house(96, 292, blue, 0.78));
  mark(212, 216, 15, () => g.tent(212, 216, '#a8462f', 0.74)); mark(230, 229, 15, () => g.tent(230, 229, '#8a6b3f', 0.74));
  mark(392, 266, 30, () => g.castle(394, 268, red, 0.8)); mark(400, 360, 14, () => g.at(402, 358, 0.62, () => g.gold(0, 0))); mark(464, 360, 14, () => g.at(462, 358, 0.62, () => g.gold(0, 0)));
  mark(560, 284, 17, () => g.cart(560, 284, 0.8)); mark(655, 443, 22, () => {}); mark(634, 450, 8, () => g.palm(632, 450, 0.8)); mark(672, 446, 8, () => g.palm(673, 446, 0.9)); mark(664, 464, 8, () => g.palm(664, 465, 0.75));
  mark(575, 194, 18, () => g.keep(577, 196, yellow, 0.8)); mark(762, 156, 34, () => g.wall(764, 156, blue, 0.74)); mark(806, 116, 30, () => g.castle(806, 126, yellow, 0.78));
  const clear = (mx: number, my: number, r: number) => marks.every(([p, q, k]) => Math.hypot(p - mx, (q - 6 - my) * 1.2) > k + r) && stops.every((p) => (Math.abs(p.x - mx) > 25 + r || my < p.y - 22 || my > p.y + 24 + r) && (Math.abs(p.x - mx) > 54 + r * 0.6 || my < p.y + 16 || my > p.y + 44 + r)), dry = (u: number, v: number, r: number) => shore(u, v) < -r && shore(u - r, v) < -2 && shore(u + r, v) < -2;
  // мосты через реку там, где идёт дорога
  for (const y of FORDS) { const f = river.reduce((p, q) => (Math.abs(q[1] - y) < Math.abs(p[1] - y) ? q : p)); g.at(f[0], f[1], 0.8, () => { g.poly('#cfae78', -13, 2, 0, -5, 13, 2, 13, 8, 0, 1, -13, 8); g.pen(1.1, -13, 2, 0, -5, 13, 2); g.pen(1.1, -13, 8, 0, 1, 13, 8); for (let i = -11; i < 13; i += 4) g.pen(0.6, i, 1 - 5 * (1 - Math.abs(i) / 13) + 1.5, i, 7 - 5 * (1 - Math.abs(i) / 13)); }); }
  // хребты
  const RANGES: [P[], number][] = [[[[548, 118], [562, 160], [548, 222], [566, 262]], 21], [[[606, 74], [650, 82], [668, 112], [664, 152]], 26], [[[700, 62], [752, 62], [776, 98]], 23], [[[668, 236], [708, 226], [752, 218], [800, 196], [838, 158]], 25], [[[700, 268], [752, 262]], 18], [[[700, 392], [742, 372], [770, 398]], 16], [[[98, 192], [118, 178]], 14], [[[600, 356], [640, 350]], 13]];
  RANGES.forEach(([p, size], ri) => curve(p, 3).forEach(([mx, my], i) => { for (let q = 0; q < 2; q++) { const v = hash2(i * 7 + q, ri, 12), v2 = hash2(i, q + ri * 5, 31), X = mx + (v - 0.5) * size * 1.5, Y = my + (v2 - 0.5) * size * 1.3, k = size * (0.6 + v2 * 0.5); if (!dry(X, Y, k * 0.6) || !clear(X, Y, k * 0.62)) continue; const z = zones(X, Y); add(Y, () => g.peak(X, Y, k * 0.85, k * 1.35, (z.desert > 0.5 ? desert : z.winter > 0.4 ? winter : summer).rock, z.winter > 0.4 ? 1 : 0, 0.2 + v * 0.8)); marks.push([X, Y, k * 0.36]); } }));
  // леса
  for (let j = 0; j < 66; j++) for (let i = 0; i < 96; i++) {
    const v = hash2(i, j, 3), X = i * 9.4 + (j % 2) * 4.7 + (v - 0.5) * 5, Y = j * 8 + (hash2(i, j, 4) - 0.5) * 4; if (X > MAP_W - 30 || !dry(X, Y, 6)) continue; const z = zones(X, Y), f = fbm(X * 0.026, Y * 0.026, 3, 300) + (Math.hypot(X - 170, Y - 200) < 75 ? 0.13 : 0); if (f < (z.desert > 0.4 ? 0.7 : 0.53) && v > 0.03) continue;
    const r = 5 + v * 1.4; if (!clear(X, Y, r)) continue; const look = z.winter > 0.45 ? winter : z.desert > 0.45 ? desert : z.autumn > hash2(i, j, 8) ? autumn : summer, c = look.leaf[Math.floor(vnoise(X * 0.03, Y * 0.03, 14) * 2 * look.leaf.length + v * 0.9) % look.leaf.length];
    add(Y, () => (look === winter ? g.pine(X, Y, r, c) : look === desert ? g.palm(X, Y, 0.55 + v * 0.2) : v > 0.85 && look === summer ? g.pine(X, Y, r, summer.leaf[2], false) : g.tree(X, Y, r, c)));
  }
  things.sort((p, q) => p.y - q.y).forEach((p) => p.draw()); finish(x, s, 11); return (done = cv);
}
