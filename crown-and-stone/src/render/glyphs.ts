// Рисованные значки для карт: деревья, залежи, замки, горы. Точка (a, b) это основание значка.
type RGB = readonly number[];
export const css = (c: RGB, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join()})`;

export function glyphs(x: CanvasRenderingContext2D) {
  const poly = (fill: string | CanvasGradient, ...p: number[]) => { x.fillStyle = fill; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); x.fill(); };
  const dot = (fill: string, a: number, b: number, r: number, ry = r) => { x.fillStyle = fill; x.beginPath(); x.ellipse(a, b, r, ry, 0, 0, 7); x.fill(); };
  /** Рисует в своих координатах с масштабом s: основание в (0, 0). */
  const at = (a: number, b: number, s: number, draw: () => void) => { x.save(); x.translate(a, b); x.scale(s, s); x.lineJoin = 'round'; draw(); x.restore(); };

  const tree = (a: number, b: number, r: number, c: RGB) => {
    dot('#0000003a', a + 3, b + 2, r * 1.05, r * 0.5);
    // крона из трёх комков: тёмный низ и мягкий свет сверху слева
    const lump = (k: number, up: number, w: number) => { x.fillStyle = css(c, k); x.beginPath(); for (const [u, v, s] of [[-0.5, 0.1, 0.62], [0.5, 0.16, 0.58], [0.02, -0.34, 0.7]]) { x.moveTo(a + r * u + r * s * w, b - r * 0.5 + r * v - up); x.arc(a + r * u, b - r * 0.5 + r * v - up, r * s * w, 0, 7); } x.fill(); };
    lump(0.6, 0, 1.06); lump(0.86, 1.4, 0.92); x.save(); x.translate(-1.2, 0); lump(1.04, 3, 0.6); x.restore();
  };
  const pine = (a: number, b: number, r: number, c: RGB, snow = true) => {
    dot('#0000003a', a + 3, b + 2, r * 1.05, r * 0.5);
    for (const [t, w, g] of [[0, 1, 0.8], [0.62, 0.8, 1], [1.2, 0.58, 1.2]]) { const y = b - t * r; poly(css(c, g), a - r * w, y, a, y - r * 1.15, a + r * w, y); if (snow) poly('#ffffffc8', a - r * w * 0.42, y - r * 0.66, a, y - r * 1.15, a + r * w * 0.2, y - r * 0.8, a, y - r * 0.62); }
  };
  const palm = (a: number, b: number, s: number) => at(a, b, s, () => {
    dot('#0000003a', 4, 1, 11, 4); x.strokeStyle = '#7d5630'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(-1, -10, 4, -20); x.stroke();
    for (const [u, v, k] of [[-13, -15, 0], [-10, -26, 1], [2, -31, 1], [14, -26, 0], [16, -16, 0]]) { x.fillStyle = k ? '#7fae3c' : '#557f2a'; x.beginPath(); x.moveTo(4, -21); x.quadraticCurveTo((u + 4) / 2 - 2, v - 7, u, v); x.quadraticCurveTo((u + 4) / 2, v + 1, 4, -18); x.fill(); }
  });
  const pile = (a: number, b: number, dark: string, mid: string, lite: string) => {
    dot('#0000004a', a + 2, b + 5, 16, 6);
    for (const [u, v, s] of [[-7, 1, 9], [7, 1, 8], [0, 5, 10]]) { const p = a + u, q = b + v; poly(dark, p - s, q, p - s * 0.55, q - s * 1.1, p + s * 0.3, q - s * 1.35, p + s, q - s * 0.3, p + s * 0.7, q + s * 0.3, p - s * 0.6, q + s * 0.35); poly(mid, p - s, q, p - s * 0.55, q - s * 1.1, p + s * 0.3, q - s * 1.35, p + s * 0.1, q - s * 0.4, p - s * 0.6, q + s * 0.35); poly(lite, p - s * 0.55, q - s * 1.1, p + s * 0.3, q - s * 1.35, p + s * 0.1, q - s * 0.7); }
  };
  const gold = (a: number, b: number) => pile(a, b, '#a8640f', '#f0b02c', '#ffe58a'), stone = (a: number, b: number) => pile(a, b, '#5b6370', '#99a3b1', '#dfe5ec');

  const outline = () => { x.strokeStyle = '#1b2130'; x.lineWidth = 5; };
  const tower = (u: number, w: number, h: number, roof: number, color: string) => {
    x.beginPath(); x.rect(u - w / 2, -h, w, h); x.moveTo(u - w / 2 - 4, -h); x.lineTo(u, -h - roof); x.lineTo(u + w / 2 + 4, -h); x.closePath(); x.stroke();
    poly('#c9ced6', u - w / 2, -h, u + w / 2, -h, u + w / 2, 0, u - w / 2, 0); poly('#8b94a2', u + w * 0.1, -h, u + w / 2, -h, u + w / 2, 0, u + w * 0.1, 0); poly(color, u - w / 2 - 4, -h, u, -h - roof, u + w / 2 + 4, -h); poly('#0000003d', u, -h - roof, u + w / 2 + 4, -h, u + w * 0.1, -h);
  };
  const door = () => { x.fillStyle = '#4a2c17'; x.beginPath(); x.roundRect(-5, -13, 10, 13, [5, 5, 0, 0]); x.fill(); };
  const castle = (a: number, b: number, color: string, s = 1) => at(a, b, s, () => { dot('#00000055', 4, 1, 38, 12); outline(); tower(0, 24, 34, 24, color); tower(-21, 16, 23, 19, color); tower(21, 16, 23, 19, color); door(); });
  const keep = (a: number, b: number, color: string, s = 1) => at(a, b, s, () => { dot('#00000055', 3, 1, 18, 7); outline(); tower(0, 20, 32, 20, color); door(); });
  const wall = (a: number, b: number, color: string, s = 1) => at(a, b, s, () => {
    dot('#00000045', 4, 2, 46, 9); outline(); x.strokeRect(-36, -18, 72, 18); poly('#c9ced6', -36, -18, 36, -18, 36, 0, -36, 0); poly('#8b94a2', -36, -6, 36, -6, 36, 0, -36, 0);
    for (let u = -34; u < 32; u += 11) { x.strokeRect(u, -23, 6, 5); } for (let u = -34; u < 32; u += 11) poly('#c9ced6', u, -23, u + 6, -23, u + 6, -17, u, -17); tower(-38, 15, 27, 16, color); tower(38, 15, 27, 16, color); door();
  });
  const house = (a: number, b: number, color: string, s = 1) => at(a, b, s, () => {
    dot('#0000004a', 3, 1, 17, 6); outline(); x.lineWidth = 4; x.beginPath(); x.rect(-11, -13, 22, 13); x.moveTo(-15, -12); x.lineTo(-6, -26); x.lineTo(8, -26); x.lineTo(15, -12); x.closePath(); x.stroke();
    poly('#efe3cb', -11, -13, 11, -13, 11, 0, -11, 0); poly('#c9b48f', 4, -13, 11, -13, 11, 0, 4, 0); poly(color, -15, -12, -6, -26, 8, -26, 15, -12); poly('#0000002e', 3, -26, 8, -26, 15, -12, 7, -12); poly('#5b371d', -6, -9, 0, -9, 0, 0, -6, 0);
  });
  const tent = (a: number, b: number, color: string, s = 1) => at(a, b, s, () => { dot('#0000004a', 3, 1, 16, 5); outline(); x.lineWidth = 4; x.beginPath(); x.moveTo(-14, 0); x.lineTo(0, -21); x.lineTo(14, 0); x.closePath(); x.stroke(); poly(color, -14, 0, 0, -21, 14, 0); poly('#00000038', 0, -21, 14, 0, 4, 0); poly('#3a2412', -4, 0, 0, -12, 4, 0); });
  const cart = (a: number, b: number, s = 1) => at(a, b, s, () => { dot('#0000004a', 2, 3, 18, 5); outline(); x.lineWidth = 4; x.beginPath(); x.moveTo(-14, -6); x.quadraticCurveTo(-15, -23, 0, -23); x.quadraticCurveTo(15, -23, 14, -6); x.closePath(); x.stroke(); x.fillStyle = '#f3e6c8'; x.fill(); poly('#8a5a2e', -15, -10, 15, -10, 13, -3, -13, -3); for (const u of [-9, 9]) { dot('#1b2130', u, 0, 6.5); dot('#b07a40', u, 0, 4); dot('#1b2130', u, 0, 1.3); } });

  /** Гора: левый склон на свету, правый в тени, подножие растворяется в земле. */
  const peak = (a: number, b: number, w: number, h: number, rock: RGB, snow: number, v: number) => {
    const j = (k: number) => ((v * 977 * k) % 1) - 0.5, tx = a + j(1.7) * w * 0.25, ty = b - h, fade = (k: number) => { const g = x.createLinearGradient(0, ty, 0, b); g.addColorStop(0, css(rock, k)); g.addColorStop(0.62, css(rock, k)); g.addColorStop(1, css(rock, k).replace('rgb', 'rgba').replace(')', ',0)')); return g; };
    const L: number[] = [], R: number[] = [], S: number[] = []; const N = 6;
    for (let i = 1; i <= N; i++) { const t = i / N; L.push(tx + (a - w - tx) * t + j(i * 2.3) * w * 0.12 * (1 - t), ty + h * t); R.push(tx + (a + w - tx) * t + j(i * 3.1) * w * 0.12 * (1 - t), ty + h * t); S.push(tx + (a + w * 0.12 - tx) * t + (i % 2 ? 1 : -1) * w * 0.09 + j(i * 1.3) * w * 0.1, ty + h * t); }
    const rev = (p: number[], n = N) => { const o: number[] = []; for (let i = n - 1; i >= 0; i--) o.push(p[i * 2], p[i * 2 + 1]); return o; };
    poly(fade(1.32), tx, ty, ...L, ...rev(S)); poly(fade(0.66), tx, ty, ...R, ...rev(S));
    // складки на склонах
    for (const [k, t0, u] of [[1.5, 0.3, -0.45], [1.12, 0.45, -0.75], [0.5, 0.35, 0.5]]) { const y0 = ty + h * t0, m = tx + u * w * t0 * 0.9; poly(fade(k), m, y0, m - w * 0.05, y0 + h * 0.36, m + w * 0.09, y0 + h * 0.3); }
    if (snow > 0) { const n = Math.max(1, Math.round(snow * 4)); const zig = (p: number[], q: number[]) => { const o: number[] = []; const p0 = [p[n * 2 - 2], p[n * 2 - 1]], q0 = [q[n * 2 - 2], q[n * 2 - 1]]; for (let i = 0; i <= 4; i++) { const t = i / 4; o.push(p0[0] + (q0[0] - p0[0]) * t, p0[1] + (i % 2 ? h * 0.09 : -h * 0.03)); } return o; }; poly('#ffffff', tx, ty, ...L.slice(0, n * 2), ...zig(L, S), ...rev(S, n)); poly('#b9c9e2', tx, ty, ...S.slice(0, n * 2), ...zig(S, R), ...rev(R, n)); }
  };
  return { poly, dot, at, tree, pine, palm, gold, stone, castle, keep, wall, house, tent, cart, peak };
}
