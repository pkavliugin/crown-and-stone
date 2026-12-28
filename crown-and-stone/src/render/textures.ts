import * as THREE from 'three';
import { hash2 } from '../sim/rng';

const S = 512;
let cache: THREE.DataTexture | null = null;

/**
 * Бесшовная текстура мелких деталей, рисуется один раз при запуске.
 * r: травинки, g: утоптанная земля с камешками, b: скала с трещинами, a: мягкие пятна.
 * Одна выборка из неё заменяет в шейдере несколько слоёв вычисляемого шума.
 */
export function detailTexture(): THREE.DataTexture {
  if (cache) return cache;
  const grass = drawGrass(), dirt = drawDirt(), out = new Uint8Array(S * S * 4), spots = new Float32Array(S * S), rock = new Float32Array(S * S);
  addNoise(spots, 4, 0.5, 11); addNoise(spots, 8, 0.27, 12); addNoise(spots, 16, 0.15, 13); addNoise(spots, 32, 0.08, 14);
  addNoise(rock, 5, 0.3, 31); addNoise(rock, 23, 0.1, 32); addNoise(rock, 64, 0.08, 33); addCracks(rock, 5, 0.42, 21, spots); addCracks(rock, 13, 0.2, 22, spots);
  for (let i = 0; i < S * S; i++) {
    const s = Math.max(0, Math.min(1, (spots[i] - 0.5) * 1.7 + 0.5));
    out[i * 4] = grass[i * 4]; out[i * 4 + 1] = dirt[i * 4] * (0.82 + 0.36 * s); out[i * 4 + 2] = Math.min(255, rock[i] * 255 * (0.8 + 0.3 * s)); out[i * 4 + 3] = s * 255;
  }
  const t = new THREE.DataTexture(out, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (cache = t);
}

/** Генератор для рисунка: одинаковый при каждом запуске. */
function random(seed: number) { let n = 0; return () => hash2(n++, seed, 77); }
function canvas(fill: string) { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true })!; x.fillStyle = fill; x.fillRect(0, 0, S, S); return x; }
/** Повторить рисунок у противоположных краёв, чтобы плитки сходились без шва. */
function wrapped(x: number, y: number, r: number, draw: (x: number, y: number) => void) { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) draw(x + dx, y + dy); }
const grey = (v: number, a: number) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

function drawGrass() {
  const x = canvas('rgb(96,96,96)'), r = random(1); x.lineCap = 'round';
  for (let i = 0; i < 7000; i++) {
    const px = r() * S, py = r() * S, a = r() * 6.283, l = 7 + r() * 13, bend = (r() - 0.5) * 9, v = 40 + (i / 7000) * 120 + r() * 70, w = 1.2 + r() * 1.6; x.strokeStyle = grey(v, 0.75); x.lineWidth = w;
    const ex = Math.cos(a) * l, ey = Math.sin(a) * l; wrapped(px, py, 24, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + ex * 0.5 - ey * bend * 0.06, Y + ey * 0.5 + ex * bend * 0.06, X + ex, Y + ey); x.stroke(); });
  }
  return x.getImageData(0, 0, S, S).data;
}
function drawDirt() {
  const x = canvas('rgb(128,128,128)'), r = random(2);
  for (let i = 0; i < 2600; i++) { const px = r() * S, py = r() * S, q = 1 + r() * 7, v = 90 + r() * 80; x.fillStyle = grey(v, 0.28); wrapped(px, py, 9, (X, Y) => { x.beginPath(); x.arc(X, Y, q, 0, 7); x.fill(); }); }
  for (let i = 0; i < 420; i++) {
    const px = r() * S, py = r() * S, k = r(), q = 1.6 + k * k * k * 6, sq = 0.65 + r() * 0.3, a = r() * 3.14, v = 150 + r() * 55;
    wrapped(px, py, 12, (X, Y) => { x.fillStyle = grey(50, 0.55); x.beginPath(); x.ellipse(X + 1, Y + 1.2, q + 0.8, q * sq + 0.8, a, 0, 7); x.fill(); x.fillStyle = grey(v, 1); x.beginPath(); x.ellipse(X, Y, q, q * sq, a, 0, 7); x.fill(); x.fillStyle = grey(v + 40, 0.7); x.beginPath(); x.ellipse(X - q * 0.2, Y - q * 0.2, q * 0.55, q * sq * 0.5, a, 0, 7); x.fill(); });
  }
  return x.getImageData(0, 0, S, S).data;
}
function addNoise(out: Float32Array, cells: number, amp: number, seed: number) {
  const k = cells / S; for (let y = 0; y < S; y++) { const v = y * k, j = v | 0; let fy = v - j; fy = fy * fy * (3 - 2 * fy); for (let x = 0; x < S; x++) {
    const u = x * k, i = u | 0; let fx = u - i; fx = fx * fx * (3 - 2 * fx); const i1 = (i + 1) % cells, j1 = (j + 1) % cells;
    const a = hash2(i, j, seed), b = hash2(i1, j, seed), c = hash2(i, j1, seed), d = hash2(i1, j1, seed); out[y * S + x] += amp * (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy);
  } }
}
/** Грани камня: у каждой свой наклон и тон, между ними тёмные трещины. */
function addCracks(out: Float32Array, cells: number, amp: number, seed: number, warp: Float32Array) {
  const k = cells / S, px = new Float32Array(cells * cells), py = new Float32Array(cells * cells), tone = new Float32Array(cells * cells); for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { const o = j * cells + i; px[o] = hash2(i, j, seed); py[o] = hash2(i, j, seed + 50); tone[o] = hash2(i, j, seed + 90); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    // пятна искривляют трещины и местами стирают их
    const q = warp[y * S + x], e = warp[((y + 170) % S) * S + ((x + 90) % S)], u = (x * k + q * 1.6) % cells, v = (y * k + e * 1.6) % cells, i = u | 0, j = v | 0, soft = Math.min(1, Math.max(0, (e - 0.38) * 4)); let d1 = 9, d2 = 9, t = 0, tilt = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const o = ((j + b + cells) % cells) * cells + ((i + a + cells) % cells), dx = i + a + px[o] - u, dy = j + b + py[o] - v, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; t = tone[o]; tilt = dx * (px[o] - 0.5) + dy * (py[o] - 0.5); } else if (d < d2) d2 = d; }
    const edge = Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) * 5); out[y * S + x] += amp * (1 - 0.7 * soft * (1 - edge)) * (0.62 + 0.3 * t + tilt * 0.45);
  }
}
