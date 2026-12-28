// Лист старинной карты: пергамент, размывка акварелью, чернильные берега с линиями прибоя, рамка.
import { fbm, hash2, vnoise } from '../sim/rng';
import { INK } from './glyphs';

type RGB = readonly number[];
export const step = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Сглаживает поле w×hgt соседями, чтобы границы клеток не проступали ступеньками. */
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
/** Расстояние до ближайшей клетки, где inside = 0. */
function reach(inside: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h), D = Math.SQRT2; for (let i = 0; i < d.length; i++) d[i] = inside[i] ? 1e4 : 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; if (!d[o]) continue; if (i) d[o] = Math.min(d[o], d[o - 1] + 1); if (j) { d[o] = Math.min(d[o], d[o - w] + 1); if (i) d[o] = Math.min(d[o], d[o - w - 1] + D); if (i < w - 1) d[o] = Math.min(d[o], d[o - w + 1] + D); } }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const o = j * w + i; if (!d[o]) continue; if (i < w - 1) d[o] = Math.min(d[o], d[o + 1] + 1); if (j < h - 1) { d[o] = Math.min(d[o], d[o + w] + 1); if (i < w - 1) d[o] = Math.min(d[o], d[o + w + 1] + D); if (i) d[o] = Math.min(d[o], d[o + w - 1] + D); } }
  return d;
}

export interface Sheet {
  /** Размер листа в условных точках и сколько пикселей в одной. */ w: number; h: number; k: number; seed: number;
  /** Вода в этой точке. */ wet: (x: number, y: number) => boolean;
  /** Краска поверх пергамента: цвет и сила. */ wash: (x: number, y: number, c: number[]) => number;
}
/** Пергамент с размытой краской и берегами. Дальше поверх рисуют значки, а затем `finish`. */
export function sheet(cv: HTMLCanvasElement, s: Sheet): { x: CanvasRenderingContext2D; /** Меньше нуля на суше, больше нуля в воде. */ shore: (x: number, y: number) => number } {
  const { w, h, k } = s, W = Math.round(w * k), H = Math.round(h * k); cv.width = W; cv.height = H; const x = cv.getContext('2d')!;
  const wet = new Uint8Array(w * h), dry = new Uint8Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; dry[o] = (wet[o] = s.wet(i + 0.5, j + 0.5) ? 1 : 0) ? 0 : 1; }
  const a = reach(wet, w, h), b = reach(dry, w, h); for (let i = 0; i < a.length; i++) a[i] -= b[i]; const D = blur(a, w, 2, h), dist = sampler(D, w, h), shore = (u: number, v: number) => dist(u - 0.5, v - 0.5);
  // краска: по точке листа, при увеличении расплывается сама
  const low = document.createElement('canvas'); low.width = w; low.height = h; const lx = low.getContext('2d')!, im = lx.createImageData(w, h), px = im.data, c = [0, 0, 0], base = [0.925, 0.858, 0.7], sea = [0.5, 0.66, 0.66];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const o = j * w + i, d = D[o] + (vnoise(i * 0.11, j * 0.11, s.seed + 2) - 0.5) * 5, blot = fbm(i * 0.03, j * 0.03, 3, s.seed + 60); let r = base[0], g = base[1], u = base[2];
    const lay = (q: RGB, t: number) => { r += (q[0] - r) * t; g += (q[1] - g) * t; u += (q[2] - u) * t; }; const land = 1 - step(-0.6, 0.6, D[o]);
    if (land < 1) lay(sea, (0.3 + 0.55 * (1 - step(0, 30, d))) * (0.75 + 0.5 * blot) * (1 - land)); if (land > 0) { const t = s.wash(i, j, c); lay(c, Math.min(0.9, t * (0.62 + 0.76 * blot)) * land); lay([0.62, 0.45, 0.24], 0.3 * step(-9, 0, d) * land); }
    const q = o * 4; px[q] = r * 255; px[q + 1] = g * 255; px[q + 2] = u * 255; px[q + 3] = 255;
  }
  lx.putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(low, 0, 0, W, H);
  // чернила: берег и линии прибоя, которые редеют в открытую воду
  const ink = document.createElement('canvas'); ink.width = W; ink.height = H; const ix = ink.getContext('2d')!, m = ix.createImageData(W, H), q = m.data, RINGS = [4.2, 8.2, 13, 18.8, 25.6, 33.4];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = i / k, v = j / k, d = dist(u - 0.5, v - 0.5); if (d < -1.6 || d > 36) continue; let t = 0; const n = vnoise(u * 0.16, v * 0.16, s.seed + 5);
    if (d < 1.8) t = 0.9 * (1 - step(0.3 + n * 0.45, 0.75 + n * 0.5, Math.abs(d))); else for (let e = 0; e < RINGS.length; e++) { const f = Math.abs(d - RINGS[e] - (n - 0.5) * 1.3); if (f < 1) { t = (1 - step(0.24, 0.72, f)) * (0.62 - e * 0.085) * step(0.1 + e * 0.07, 0.34 + e * 0.07, vnoise(u * 0.07 + e * 9, v * 0.07, s.seed + 6)); break; } }
    if (t > 0) { const o = (j * W + i) * 4; q[o] = 52; q[o + 1] = 36; q[o + 2] = 24; q[o + 3] = t * 255; }
  }
  ix.putImageData(m, 0, 0); x.drawImage(ink, 0, 0); x.scale(k, k); return { x, shore };
}

const skins = new Map<string, HTMLCanvasElement>();
/** Старение листа: пятна, волокна, сгибы, потемневшие края. Одно на все листы одного размера. */
function skin(w: number, h: number): HTMLCanvasElement {
  const key = w + 'x' + h, old = skins.get(key); if (old) return old; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d')!, im = x.createImageData(w, h), p = im.data, folds = [w / 3, (w * 2) / 3];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const e = Math.min(i, j, w - 1 - i, h - 1 - j), stain = fbm(i * 0.011, j * 0.011, 4, 71), burn = 1 - step(0, 34 + 26 * stain, e + (fbm(i * 0.05, j * 0.05, 2, 72) - 0.5) * 26); let v = 1 - 0.2 * step(0.5, 0.78, stain) - 0.05 * vnoise(i * 0.9, j * 0.12, 73) - 0.05 * hash2(i, j, 74) - 0.42 * burn;
    for (const f of folds) { const q = i - f - Math.sin(j * 0.02) * 1.2; if (Math.abs(q) < 7) v += q < 0 ? 0.035 * (1 + q / 7) : -0.1 * (1 - q / 7); } { const q = j - h / 2 - Math.sin(i * 0.017) * 1.2; if (Math.abs(q) < 7) v += q < 0 ? 0.035 * (1 + q / 7) : -0.1 * (1 - q / 7); }
    const o = (j * w + i) * 4, t = Math.max(0, 1 - v); p[o] = 255 * (1 - t * 0.72); p[o + 1] = 255 * (1 - t); p[o + 2] = 255 * (1 - t * 1.32); p[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); skins.set(key, cv); return cv;
}
/** Рамка с делениями, старение и неровный край. */
export function finish(x: CanvasRenderingContext2D, s: Sheet, frame = 13) {
  const { w, h, k } = s; x.strokeStyle = INK;
  for (const [d, t] of [[frame - 4, 1.6], [frame, 0.8], [frame + 5, 0.8], [frame + 7.4, 1.8]]) { x.lineWidth = t; x.strokeRect(d, d, w - d * 2, h - d * 2); }
  const bar = (len: number, put: (a: number, l: number) => void) => { const n = Math.round(len / 26), l = len / n; for (let i = 0; i < n; i += 2) put(frame + i * l, l); }; x.fillStyle = INK; bar(w - frame * 2, (a, l) => { x.fillRect(a, frame, l, 5); x.fillRect(a, h - frame - 5, l, 5); }); bar(h - frame * 2, (a, l) => { x.fillRect(frame, a, 5, l); x.fillRect(w - frame - 5, a, 5, l); });
  x.save(); x.globalCompositeOperation = 'multiply'; x.drawImage(skin(w, h), 0, 0, w, h); x.restore();
  // край листа оборван неровно
  x.save(); x.globalCompositeOperation = 'destination-in'; x.beginPath(); const P = 2 * (w + h), at = (t: number): [number, number, number, number] => (t < w ? [t, 0, 0, 1] : t < w + h ? [w, t - w, -1, 0] : t < 2 * w + h ? [2 * w + h - t, h, 0, -1] : [0, P - t, 1, 0]);
  for (let t = 0; t < P; t += 1.6) { const [a, b, u, v] = at(t), r = 0.6 + 4.2 * fbm(t * 0.05, s.seed, 3, 9) + (vnoise(t * 0.035, 4, s.seed) > 0.86 ? 4 * vnoise(t * 0.3, 1, 3) : 0); x.lineTo(a + u * r, b + v * r); } x.closePath(); x.fill(); x.restore(); void k;
}

let table: string | null = null;
/** Доски стола под картами: адрес картинки для фона. */
export function wood(): string {
  if (table) return table; const w = 960, h = 640, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d')!, im = x.createImageData(w, h), p = im.data, B = 128;
  for (let j = 0; j < h; j++) { const row = (j / B) | 0, y = j % B, tone = 0.82 + 0.3 * hash2(row, 3, 8); for (let i = 0; i < w; i++) {
    const warp = fbm(i * 0.004 + row * 7, j * 0.02, 2, 81) * 26, g = fbm(i * 0.006 + row * 31, (j + warp) * 0.16, 3, 82), ring = 0.5 + 0.5 * Math.sin((j + warp * 2.4) * 0.32 + g * 7), fine = vnoise(i * 0.03, j * 1.3, 83); let v = tone * (0.62 + 0.3 * g + 0.12 * ring + 0.16 * fine);
    const seam = Math.min(y, B - y), cut = Math.abs(((i + row * 377) % 760) - 380); v *= 0.35 + 0.65 * step(0, 3.2, Math.min(seam, cut)); const o = (j * w + i) * 4; p[o] = 118 * v; p[o + 1] = 74 * v; p[o + 2] = 43 * v; p[o + 3] = 255; } }
  x.putImageData(im, 0, 0); return (table = cv.toDataURL('image/jpeg', 0.82));
}
