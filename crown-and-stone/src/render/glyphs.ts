// Значки старинных карт: рисунок чернилами с лёгкой подкраской. Точка (a, b) это основание значка.
import { hash2 } from '../sim/rng';
import type { LandId } from './land';

export type RGB = readonly number[];
export const INK = '#3a2413', PAPER = '#ecdcb4';
export const css = (c: RGB, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join()})`;

export function glyphs(x: CanvasRenderingContext2D) {
  let seed = 1; const j = (k: number) => (hash2(++seed, 7, 19) - 0.5) * k;
  const path = (p: number[], close = false) => { x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); if (close) x.closePath(); };
  /** Заливка краской: цвет ложится неровно и чуть мимо контура, как в раскрашенных гравюрах. */
  const poly = (fill: string, ...p: number[]) => { x.fillStyle = fill; path(p, true); x.fill(); };
  /** Линия пером: слегка дрожит. */
  const pen = (w: number, ...p: number[]) => {
    x.strokeStyle = INK; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) { const u = p[i - 2], v = p[i - 1], l = Math.hypot(p[i] - u, p[i + 1] - v) * 0.05; x.quadraticCurveTo((u + p[i]) / 2 + j(l), (v + p[i + 1]) / 2 + j(l), p[i], p[i + 1]); } x.stroke();
  };
  const dot = (fill: string, a: number, b: number, r: number, ry = r) => { x.fillStyle = fill; x.beginPath(); x.ellipse(a, b, r, ry, 0, 0, 7); x.fill(); };
  /** Рисует в своих координатах с масштабом s: основание в (0, 0). */
  const at = (a: number, b: number, s: number, draw: () => void) => { x.save(); x.translate(a, b); x.scale(s, s); seed = Math.round(a * 31 + b * 57); draw(); x.restore(); };
  /** Штриховка тени: n косых линий внутри прямоугольника. */
  const hatch = (u: number, v: number, w: number, h: number, n: number, k = 0.7) => { for (let i = 0; i < n; i++) { const y = v + (h * (i + 0.5)) / n; pen(k, u + j(1), y + 1.2, u + w, y - 1.2); } };
  const ground = (l: number, r: number) => { pen(0.9, l, 0.6, r, 0.4); pen(0.6, r - 4, 2.4, r + 7, 2.2); };

  const tree = (a: number, b: number, r: number, c: RGB) => at(a, b, r / 8, () => {
    x.fillStyle = PAPER; x.beginPath(); x.ellipse(0, -10, 7.6, 7, 0, 0, 7); x.fill(); x.globalAlpha = 0.72; x.fillStyle = css(c); x.beginPath(); x.ellipse(0.6, -9.6, 7.4, 6.8, 0, 0, 7); x.fill(); x.globalAlpha = 0.3; x.fillStyle = INK; x.beginPath(); x.ellipse(2.6, -7.8, 5, 4.8, 0, 0, 7); x.fill(); x.globalAlpha = 1;
    // кудрявый контур
    x.strokeStyle = INK; x.lineCap = 'round'; const N = 8; for (let i = 0; i < N; i++) { const t = (i / N) * 6.283 + 0.3, u = Math.cos(t), v = Math.sin(t); x.lineWidth = u + v > 0.2 ? 1.25 : 0.75; x.beginPath(); x.arc(u * 5.6 + j(0.8), -10 + v * 5 + j(0.8), 2.9, t - 1.35, t + 1.35); x.stroke(); }
    pen(0.7, -3, -11, -1, -12.4, 1, -11.2); pen(0.7, 1.5, -7.4, 3.6, -8.6, 5, -7.4); pen(1.5, 0, -3.4, 0.2, 0.4); pen(0.6, 1, 0.8, 8, 0.4); pen(0.5, 3, 2.2, 7, 2);
  });
  const pine = (a: number, b: number, r: number, c: RGB, snow = true) => at(a, b, r / 8, () => {
    poly(PAPER, -6.5, -2, 0, -20, 6.5, -2); x.globalAlpha = snow ? 0.42 : 0.7; poly(css(c), -5.8, -2, 0.4, -19, 6.6, -2); x.globalAlpha = 0.3; poly(INK, 0.6, -18, 6.4, -2, 1.4, -2); x.globalAlpha = 1;
    pen(0.8, 0, -20, -2.6, -14.4, -1.4, -14.2, -4.6, -8.4, -3, -8.2, -6.8, -2); pen(1.3, 0, -20, 2.8, -14.4, 1.7, -14, 4.8, -8.4, 3.2, -8, 6.8, -2, -6.8, -2);
    pen(0.6, 1.2, -14, 2.6, -11); pen(0.6, 1.4, -8.6, 3.8, -4); pen(0.6, -0.6, -8, 0.8, -4); pen(1.4, 0, -2, 0, 1); pen(0.6, 1, 1.2, 8, 0.8);
  });
  const cypress = (a: number, b: number, r: number, c: RGB) => at(a, b, r / 8, () => { const leaf = (k: number, m: number) => { x.beginPath(); x.moveTo(m, -24); x.bezierCurveTo(5.4 * k + m, -14, 4.8 * k + m, -4, 1.6 * k + m, -1.6); x.lineTo(-1.6 * k + m, -1.6); x.bezierCurveTo(-4.8 * k + m, -4, -5.4 * k + m, -14, m, -24); x.closePath(); }; x.fillStyle = PAPER; leaf(1, 0); x.fill(); x.globalAlpha = 0.78; x.fillStyle = css(c); leaf(1, 0.4); x.fill(); x.globalAlpha = 1; x.strokeStyle = INK; x.lineWidth = 1; leaf(1, 0); x.stroke(); pen(0.6, 1, -17, 1.6, -5); pen(0.6, -1, -12, -0.8, -5); pen(1.4, 0, -1.6, 0, 1); pen(0.6, 1, 1, 8, 0.8); });
  const palm = (a: number, b: number, s: number) => at(a, b, s, () => {
    pen(2, 0, 0, 0.4, -10, 3.4, -20); pen(0.6, 1, 0.6, 11, 0.4);
    for (const [u, v] of [[-13, -14], [-10, -26], [2, -32], [14, -27], [17, -15]]) { x.beginPath(); x.moveTo(3.6, -21); x.quadraticCurveTo((u + 4) / 2 - 2, v - 6, u, v); x.quadraticCurveTo((u + 4) / 2, v + 2, 3.6, -19); x.fillStyle = '#8f9a55'; x.fill(); x.strokeStyle = INK; x.lineWidth = 0.9; x.stroke(); }
  });
  const pile = (a: number, b: number, wash: string) => at(a, b, 1, () => {
    for (const [u, v, s] of [[-8, 0, 8], [8, 0.5, 7.5], [0, 4, 9.5]]) {
      const p = [u - s, v, u - s * 0.55, v - s * 1.1, u + s * 0.3, v - s * 1.35, u + s, v - s * 0.3, u + s * 0.7, v + s * 0.3, u - s * 0.6, v + s * 0.35]; poly(PAPER, ...p); x.globalAlpha = 0.85; poly(wash, ...p); x.globalAlpha = 1; pen(1.2, ...p, p[0], p[1]);
      pen(0.8, u - s * 0.55, v - s * 1.1, u + s * 0.1, v - s * 0.4, u + s, v - s * 0.3); pen(0.8, u + s * 0.1, v - s * 0.4, u - s * 0.05, v + s * 0.32); hatch(u + s * 0.22, v - s * 0.3, s * 0.45, s * 0.5, 3, 0.6);
    } pen(0.7, 8, 7.4, 19, 6.8);
  });
  const gold = (a: number, b: number) => pile(a, b, '#e0a63a'), stone = (a: number, b: number) => pile(a, b, '#b9b4a6');

  const tower = (u: number, w: number, h: number, roof: number, color: string) => {
    poly(PAPER, u - w / 2, -h, u + w / 2, -h, u + w / 2, 0, u - w / 2, 0); poly('#c9b48a', u + w * 0.12, -h, u + w / 2, -h, u + w / 2, 0, u + w * 0.12, 0); poly(PAPER, u - w / 2 - 3, -h, u, -h - roof, u + w / 2 + 3, -h);
    x.globalAlpha = 0.85; poly(color, u - w / 2 - 3, -h, u + 0.6, -h - roof + 1, u + w / 2 + 3.6, -h); x.globalAlpha = 0.28; poly(INK, u + 0.6, -h - roof, u + w / 2 + 3, -h, u + w * 0.12, -h); x.globalAlpha = 1;
    pen(1.1, u - w / 2, 0, u - w / 2, -h); pen(1.7, u + w / 2, -h, u + w / 2, 0); pen(1.3, u - w / 2 - 3.4, -h, u, -h - roof, u + w / 2 + 3.4, -h, u - w / 2 - 3.4, -h);
    hatch(u + w * 0.18, -h + 3, w * 0.3, h - 5, Math.round(h / 4.4)); pen(2, u - w * 0.14, -h * 0.66, u - w * 0.14, -h * 0.5);
  };
  const flag = (u: number, v: number, color: string) => { poly(color, u, v - 11, u + 10, v - 9.4, u + 6.4, v - 7.6, u + 10, v - 5.4, u, v - 4.6); pen(0.9, u, v, u, v - 12); pen(0.8, u, v - 11, u + 10, v - 9.4, u + 6.4, v - 7.6, u + 10, v - 5.4, u, v - 4.6); };
  const door = () => { x.fillStyle = INK; x.beginPath(); x.roundRect(-4.4, -12, 8.8, 12, [4.4, 4.4, 0, 0]); x.fill(); };
  const curtain = (u: number, w: number, h: number) => { poly(PAPER, u, -h, u + w, -h, u + w, 0, u, 0); poly('#d8c597', u, -h * 0.45, u + w, -h * 0.45, u + w, 0, u, 0); const p = [u, -h]; for (let q = u; q < u + w - 3; q += 6) p.push(q, -h - 3.4, q + 3, -h - 3.4, q + 3, -h, q + 6, -h); pen(1.1, ...p); for (let i = 0; i < w / 7; i++) pen(0.6, u + 2 + i * 7, -h * (0.25 + 0.5 * hash2(i, w, 3)), u + 5 + i * 7, -h * (0.25 + 0.5 * hash2(i, w, 3))); };
  /** Столб без крыши: стены с тенью. */
  const shaft = (u: number, w: number, y0: number, y1: number, w1 = w) => { poly(PAPER, u - w / 2, -y0, u - w1 / 2, -y1, u + w1 / 2, -y1, u + w / 2, -y0); poly('#c9b48a', u + w * 0.12, -y0, u + w1 * 0.12, -y1, u + w1 / 2, -y1, u + w / 2, -y0); pen(1.1, u - w / 2, -y0, u - w1 / 2, -y1, u + w1 / 2, -y1); pen(1.6, u + w1 / 2, -y1, u + w / 2, -y0); hatch(u + w * 0.18, -y1 + 2, w * 0.28, y1 - y0 - 3, Math.max(1, Math.round((y1 - y0) / 4.6))); };
  /** Купол: k = 1 полукруг, больше единицы луковица. */
  const cupola = (u: number, y: number, r: number, k: number, color: string) => { x.beginPath(); x.moveTo(u - r * 0.8, -y); x.bezierCurveTo(u - r * 1.35, -y - r * 0.9, u - r * 0.5, -y - r * 1.2 * k, u, -y - r * 1.55 * k); x.bezierCurveTo(u + r * 0.5, -y - r * 1.2 * k, u + r * 1.35, -y - r * 0.9, u + r * 0.8, -y); x.closePath(); x.fillStyle = PAPER; x.fill(); x.globalAlpha = 0.85; x.fillStyle = color; x.fill(); x.globalAlpha = 1; x.strokeStyle = INK; x.lineWidth = 1.2; x.stroke(); pen(1, u, -y - r * 1.55 * k, u, -y - r * 1.55 * k - 4); dot(INK, u, -y - r * 1.55 * k - 4.5, 1.1); };
  const spire = (u: number, w: number, y: number, h: number, color: string) => { poly(PAPER, u - w, -y, u, -y - h, u + w, -y); x.globalAlpha = 0.85; poly(color, u - w, -y, u, -y - h, u + w, -y); x.globalAlpha = 0.28; poly(INK, u, -y - h, u + w, -y, u + w * 0.3, -y); x.globalAlpha = 1; pen(1.2, u - w, -y, u, -y - h, u + w, -y, u - w, -y); };
  /** Замок в обычае края. */
  const REGION: Partial<Record<LandId, (c: string) => void>> = {
    lakes: (c) => { shaft(-13, 11, 0, 32); spire(-13, 9, 32, 13, c); cupola(-13, 44, 3.4, 1.2, c); shaft(14, 11, 0, 26); cupola(14, 26, 7.5, 1.2, c); shaft(0, 20, 0, 34); spire(0, 14, 34, 22, c); cupola(0, 55, 4.6, 1.2, c); shaft(-30, 11, 0, 20); cupola(-30, 20, 7, 1.2, c); shaft(30, 11, 0, 17); spire(30, 9, 17, 15, c); for (let i = 0; i < 6; i++) pen(0.6, -10, -5 - i * 5, 2, -5 - i * 5); },
    passes: (c) => { shaft(0, 24, 0, 40, 19); spire(0, 13, 40, 28, c); pen(1.2, -3, -66, 3, -73); pen(1.2, 3, -66, -3, -73); shaft(-20, 17, 0, 30, 14); spire(-20, 10, 30, 21, c); shaft(21, 17, 0, 24, 14); spire(21, 10, 24, 20, c); poly('#c9b48a', -37, 0, -30, -14, 32, -14, 39, 0); pen(1.3, -37, 0, -30, -14, 32, -14, 39, 0); hatch(12, -12, 20, 11, 4); },
    dunes: (c) => { shaft(0, 34, 0, 24); shaft(0, 20, 24, 30); cupola(0, 30, 12, 1, c); for (const s of [-1, 1]) { shaft(s * 14, 8, 0, 28); cupola(s * 14, 28, 4.4, 1.1, c); shaft(s * 30, 6, 0, 50, 4); pen(1.6, s * 30 - 5, -34, s * 30 + 5, -34); cupola(s * 30, 50, 3.6, 1.1, c); } curtain(-26, 52, 12); },
    sea: (c) => { shaft(-20, 13, 0, 52); pen(1.2, -28, -38, -12, -38); spire(-20, 10, 52, 12, c); poly(INK, -23, -41, -17, -41, -17, -48, -23, -48); shaft(10, 40, 0, 25); poly(PAPER, -13, -25, -6, -34, 28, -34, 34, -25); x.globalAlpha = 0.85; poly(c, -13, -25, -6, -34, 28, -34, 34, -25); x.globalAlpha = 1; pen(1.3, -13, -25, -6, -34, 28, -34, 34, -25, -13, -25); cupola(3, 34, 7, 0.8, c); for (let i = 0; i < 4; i++) poly(INK, 13 + i * 5, -14, 16 + i * 5, -14, 16 + i * 5, -20, 13 + i * 5, -20); curtain(-34, 70, 9); },
    isles: (c) => { shaft(-9, 14, 14, 58, 9); for (const y of [28, 42]) { x.globalAlpha = 0.85; poly(c, -15, -y, -15, -y - 6, -3, -y - 6, -3, -y); x.globalAlpha = 1; } cupola(-9, 60, 5, 0.8, c); shaft(9, 26, 0, 28, 23); spire(9, 15, 28, 15, '#c9a55a'); shaft(0, 66, 0, 15, 56); for (let q = -27; q < 26; q += 7) poly(INK, q, -15, q + 3.6, -15, q + 3.6, -18.6, q, -18.6); for (const u of [-22, 20]) dot(INK, u, -7, 1.8); },
  };
  const castle = (a: number, b: number, color: string, s = 1, land: LandId = 'valley') => REGION[land] ? at(a, b, s, () => { REGION[land]!(color); door(); ground(-42, 42); }) : at(a, b, s, () => { tower(-13, 12, 38, 17, color); tower(13, 12, 34, 16, color); flag(-13, -54, color); tower(0, 18, 47, 22, color); flag(0, -68, color); curtain(-29, 58, 16); tower(-30, 13, 24, 15, color); tower(30, 13, 24, 15, color); door(); ground(-42, 42); hatch(38, 1, 14, 6, 3, 0.6); });
  const keep = (a: number, b: number, color: string, s = 1) => at(a, b, s, () => { tower(0, 18, 34, 19, color); flag(0, -52, color); door(); ground(-15, 17); });
  const wall = (a: number, b: number, color: string, s = 1) => at(a, b, s, () => { curtain(-40, 80, 17); tower(-41, 14, 28, 16, color); tower(41, 14, 28, 16, color); tower(-11, 11, 25, 13, color); tower(11, 11, 25, 13, color); door(); ground(-52, 52); });
  const house = (a: number, b: number, color: string, s = 1) => at(a, b, s, () => {
    poly(PAPER, -11, -13, 11, -13, 11, 0, -11, 0); poly('#d0bb8e', 4, -13, 11, -13, 11, 0, 4, 0); poly(PAPER, -14, -12, -6, -25, 8, -25, 14, -12); x.globalAlpha = 0.85; poly(color, -14, -12, -6, -25, 8, -25, 14, -12); x.globalAlpha = 1;
    pen(1.2, -14, -12, -6, -25, 8, -25, 14, -12, -14, -12); pen(1.1, -11, -12, -11, 0, 11, 0, 11, -12); pen(0.7, -8, -16, 9, -16); pen(0.7, -7, -20, 8, -20); poly(INK, -6, -8, -1, -8, -1, 0, -6, 0); hatch(5, -10, 5, 9, 3); ground(-16, 16);
  });
  const tent = (a: number, b: number, color: string, s = 1) => at(a, b, s, () => { poly(PAPER, -14, 0, 0, -21, 14, 0); x.globalAlpha = 0.7; poly(color, -14, 0, 0, -21, 14, 0); x.globalAlpha = 1; pen(1.2, -14, 0, 0, -21, 14, 0, -14, 0); poly(INK, -4, 0, 0, -12, 4, 0); pen(0.8, 0, -21, 6, 0); hatch(7, -8, 4, 7, 3); pen(1, 0, -21, 1, -27); ground(-16, 16); });
  const cart = (a: number, b: number, s = 1) => at(a, b, s, () => { x.beginPath(); x.moveTo(-14, -6); x.quadraticCurveTo(-15, -23, 0, -23); x.quadraticCurveTo(15, -23, 14, -6); x.closePath(); x.fillStyle = '#f4e8c8'; x.fill(); x.strokeStyle = INK; x.lineWidth = 1.2; x.stroke(); for (const u of [-6, 3]) pen(0.7, u, -22, u - 1, -8); poly('#a97e49', -15, -9, 15, -9, 13, -3, -13, -3); pen(1.2, -15, -9, 15, -9, 13, -3, -13, -3, -15, -9); for (const u of [-9, 9]) { dot(PAPER, u, 0, 5.4); x.lineWidth = 1.3; x.beginPath(); x.arc(u, 0, 5.2, 0, 7); x.stroke(); pen(0.6, u - 5, 0, u + 5, 0); pen(0.6, u, -5, u, 5); } ground(-18, 20); });

  /** Гора: светлый склон слева, штриховка справа. v от 0 до 1 меняет форму. */
  const peak = (a: number, b: number, w: number, h: number, wash: RGB, snow: number, v: number) => at(a, b, 1, () => {
    const q = (k: number) => hash2(Math.round(v * 9999), k, 5) - 0.5, tx = q(1) * w * 0.3, N = 5, L: number[] = [], R: number[] = [], S: number[] = [];
    for (let i = 0; i <= N; i++) { const t = i / N, c = t * t * 0.25 + t * 0.75; L.push(tx + (-w - tx) * c + q(i + 10) * w * 0.13 * Math.sin(t * 3.1), -h * (1 - t)); R.push(tx + (w - tx) * c + q(i + 20) * w * 0.13 * Math.sin(t * 3.1), -h * (1 - t)); S.push(tx + w * 0.2 * t * (i % 2 ? 1.5 : 0.2) + q(i + 30) * w * 0.1 * t, -h * (1 - t * 0.86)); }
    const rev = (p: number[]) => { const o: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
    const fade = (c: string, k: number) => { const g = x.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, c); g.addColorStop(0.7, c); g.addColorStop(1, c + '00'); x.globalAlpha = k; x.fillStyle = g; x.fill(); x.globalAlpha = 1; };
    path([...L, ...rev(R)], true); fade(snow > 0 ? '#f7f1e2' : PAPER, 1); const hex = '#' + wash.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join(''); path([...L, ...rev(R)], true); fade(hex, snow > 0 ? 0.14 : 0.4); path([...S, ...rev(R)], true); fade(hex, 0.5); path([...S, ...rev(R)], true); fade(INK, 0.16);
    pen(Math.min(1.1, w * 0.045), ...L); pen(Math.min(2, w * 0.08), ...R); pen(Math.min(0.9, w * 0.04), ...S);
    // штрихи идут вдоль правого склона
    const n = Math.max(4, Math.round(h / 4)); for (let i = 1; i <= n; i++) { const t = i / (n + 1), e = Math.min(1, t + 0.2 + 0.14 * (i % 3)), f = (p: number[], k: number) => { const c = Math.min(N - 0.001, k * N), m = c | 0; return p[m * 2] + (p[m * 2 + 2] - p[m * 2]) * (c - m); }; const sx = f(S, t) + 1, ex = f(S, t) + (f(R, e) - f(S, t)) * (0.62 + 0.2 * q(i + 50)); pen(Math.min(0.8, w * 0.035), sx, -h * (1 - t * 0.9), ex, -h * (1 - e) - 1); }
    for (let i = 0; i < 2; i++) { const t = 0.42 + i * 0.24; pen(0.55, tx - w * t * (0.42 + 0.2 * q(i + 60)), -h * (1 - t), tx - w * t * 0.62, -h * (1 - t - 0.17)); }
  });
  const ship = (a: number, b: number, s: number) => at(a, b, s, () => {
    poly('#a97e49', -26, -9, -20, -11, 20, -11, 27, -15, 20, 3, -17, 3); pen(1.4, -26, -9, -20, -11, 20, -11, 27, -15, 20, 3, -17, 3, -26, -9); pen(0.7, -22, -6, 23, -7); pen(0.7, -19, -2, 21, -3); hatch(6, -7, 13, 8, 3, 0.6); pen(1.3, 0, -11, 0, -50); pen(1.1, -14, -11, -14, -36); pen(1.1, 14, -11, 14, -38); pen(0.6, 27, -15, 0, -50, -26, -9);
    const sail = (u: number, v: number, w: number, h: number, c: string) => { x.beginPath(); x.moveTo(u - w, v); x.quadraticCurveTo(u - w + 5, v + h / 2, u - w - 1, v + h); x.lineTo(u + w - 1, v + h); x.quadraticCurveTo(u + w + 7, v + h / 2, u + w, v); x.closePath(); x.fillStyle = c; x.fill(); x.strokeStyle = INK; x.lineWidth = 1.1; x.stroke(); pen(0.6, u + w * 0.5, v + 2, u + w * 0.5 + 3, v + h / 2, u + w * 0.5, v + h - 2); }; sail(-14, -34, 7, 17, '#f4e8c8'); sail(14, -36, 7, 18, '#f4e8c8'); sail(0, -46, 9, 13, '#c4553c'); sail(0, -31, 11, 16, '#f4e8c8'); poly('#b23a26', 0, -56, 11, -53, 0, -50); pen(0.8, 0, -50, 0, -56, 11, -53, 0, -50);
    for (const [u, v, w] of [[-32, 4, 12], [-12, 6, 16], [12, 5, 16], [30, 3, 12]]) { x.lineWidth = 0.9; x.beginPath(); x.arc(u, v + 5, w * 0.6, 3.6, 5.8); x.stroke(); }
  });
  /** Морской змей: три кольца над водой. */
  const serpent = (a: number, b: number, s: number) => at(a, b, s, () => {
    const hump = (u: number, r: number) => { x.beginPath(); x.arc(u, 0, r, 3.1416, 0); x.arc(u, 0, r * 0.46, 0, 3.1416, true); x.closePath(); x.fillStyle = '#93a47e'; x.fill(); x.strokeStyle = INK; x.lineWidth = 1.2; x.stroke(); for (let i = 1; i < 6; i++) { const t = 3.1416 + (i / 6) * 3.1416; pen(0.6, u + Math.cos(t) * r * 0.62, Math.sin(t) * r * 0.62, u + Math.cos(t + 0.1) * r, Math.sin(t + 0.1) * r); pen(0.8, u + Math.cos(t) * r, Math.sin(t) * r, u + Math.cos(t) * (r + 3), Math.sin(t) * (r + 3)); } }; hump(2, 13); hump(28, 9.5);
    x.beginPath(); x.moveTo(-31, 0); x.bezierCurveTo(-34, -18, -38, -24, -28, -31); x.bezierCurveTo(-24, -34, -34, -36, -44, -30); x.lineTo(-52, -31); x.bezierCurveTo(-50, -42, -32, -46, -21, -36); x.bezierCurveTo(-14, -27, -22, -14, -19, 0); x.closePath(); x.fillStyle = '#93a47e'; x.fill(); x.strokeStyle = INK; x.lineWidth = 1.3; x.stroke(); dot(INK, -36, -36.4, 1.4); pen(1, -52, -31, -60, -33, -57, -30, -61, -27); pen(0.8, -27, -40, -20, -47, -21, -37); for (let i = 0; i < 4; i++) pen(0.6, -30 + i, -5 - i * 6, -20 + i * 0.6, -6 - i * 6);
    pen(1.2, 42, 0, 45, -11, 39, -16, 47, -13, 53, -18, 50, -9, 49, 0); for (const [u, w] of [[-26, 13], [2, 18], [28, 13], [46, 8]]) { pen(0.8, u - w, 1.5, u - w / 3, 0, u + w / 3, 2, u + w, 0.6); pen(0.5, u - w * 0.6, 4.6, u + w * 0.6, 4.2); }
  });
  /** Роза ветров радиусом r. */
  const compass = (a: number, b: number, r: number) => at(a, b, r / 40, () => {
    dot(PAPER, 0, 0, 27); for (const [q, w] of [[27, 1.4], [23.5, 0.7]]) { x.strokeStyle = INK; x.lineWidth = w; x.beginPath(); x.arc(0, 0, q, 0, 7); x.stroke(); } for (let i = 0; i < 32; i++) { const t = (i * Math.PI) / 16; pen(0.7, Math.cos(t) * 23.5, Math.sin(t) * 23.5, Math.cos(t) * 27, Math.sin(t) * 27); }
    for (const [n, q, c] of [[0.5, 16, '#c9a55a'], [1, 24, '#7e98a0'], [0, 38, '#b23a26']] as [number, number, string][]) for (let i = 0; i < (n === 0.5 ? 8 : 4); i++) { x.save(); x.rotate((i * Math.PI) / (n === 0.5 ? 4 : 2) + (n === 0.5 ? Math.PI / 8 : (n * Math.PI) / 4)); const k = q * 0.16; poly('#f4e8c8', 0, -q, 0, 0, -k, -k); poly(c, 0, -q, 0, 0, k, -k); pen(0.8, 0, 0, -k, -k, 0, -q, k, -k, 0, 0, 0, -q); x.restore(); } dot(INK, 0, 0, 2.4); dot('#e0a63a', 0, 0, 1.4);
  });
  return { poly, pen, dot, at, tree, pine, palm, cypress, gold, stone, castle, keep, wall, house, tent, cart, peak, ship, serpent, compass };
}
